// ry.wiki 内容 API · 零依赖单文件服务（Node ≥ 18）
// GET  /api/health          健康检查
// GET  /api/state           公开读：个人介绍 + 已发布文章
// GET  /api/posts           需 token：全部文章（含草稿）
// POST /api/posts           需 token：新建/更新（乐观并发：带 updated 校验）
// POST /api/profile         需 token：更新个人介绍
// DELETE /api/posts/:id     需 token：删除
// 鉴权：Authorization: Bearer <token>，token 存 config.json（首次启动自动生成）
'use strict'
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawn}=require('child_process')
const DIR=__dirname
const DATA=path.join(DIR,'data.json'),CONF=path.join(DIR,'config.json'),MEDIA=path.join(DIR,'media')
const PORT=+(process.env.RY_PORT||8737)
const LIMIT=300*1024
const EXT={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',heic:'image/heic',mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'}
const VIDEOS=new Set(['mp4','m4v','mov','webm'])
const MAX_IMG=20*1024*1024,MAX_VIDEO=200*1024*1024
const MEDIA_RE=/^\/media\/[0-9a-zA-Z_-]+\.(jpg|jpeg|png|webp|gif|avif|heic|mp4|m4v|mov|webm)$/i
const FILE_RE=/^[0-9a-zA-Z_-]+\.(jpg|jpeg|png|webp|gif|avif|heic|mp4|m4v|mov|webm)$/i
function poster(src,dest,cb){
 let done=false
 const finish=ok=>{if(!done){done=true;cb(ok&&fs.existsSync(dest))}}
 try{
  const p=spawn('ffmpeg',['-y','-ss','0.5','-i',src,'-frames:v','1','-vf','scale=min(720\\,iw):-2','-c:v','libwebp','-quality','78',dest],{stdio:'ignore'})
  p.on('close',code=>finish(code===0))
  p.on('error',()=>finish(false))
 }catch{finish(false)}
 setTimeout(()=>finish(false),15000)
}

function boot(){
 if(!fs.existsSync(CONF)){
  const token=crypto.randomBytes(24).toString('base64url')
  fs.writeFileSync(CONF,JSON.stringify({token}),{mode:0o600})
  console.log('Created private API configuration')
 }
 if(!fs.existsSync(DATA))fs.writeFileSync(DATA,JSON.stringify({profile:null,posts:[]}))
}
const readConf=()=>{try{return JSON.parse(fs.readFileSync(CONF,'utf8'))}catch{return {token:''}}}
function load(){
 const state=JSON.parse(fs.readFileSync(DATA,'utf8'))
 if(!Array.isArray(state.posts))throw Error('invalid storage')
 return state
}
function save(state){const t=DATA+'.tmp';fs.writeFileSync(t,JSON.stringify(state));fs.renameSync(t,DATA)}

const TYPES=['文章','笔记','项目']
const DEF_PROFILE={name:'RY',intro:'在这里记录技术与生活，\n也收藏灵感闪过的每个瞬间。',about:''}
function normPost(p){
 if(!p||typeof p!=='object')return null
 const type=TYPES.includes(p.type)?p.type:'笔记'
 const url=typeof p.url==='string'?p.url:''
 const post={
  id:typeof p.id==='string'&&p.id?(/^[0-9a-f-]{36}$/i.test(p.id)?p.id:crypto.randomUUID()):crypto.randomUUID(),
  cover:Number.isInteger(p.cover)&&p.cover>=0&&p.cover<=5?p.cover:0,
  type,
  title:typeof p.title==='string'?p.title.trim().slice(0,100):'',
  summary:typeof p.summary==='string'?p.summary.trim().slice(0,240):'',
  body:typeof p.body==='string'?p.body.trim().slice(0,80000):'',
  url:/^https?:\/\//i.test(url)?url:'',
  published:p.published===true,
  updated:Number.isFinite(p.updated)?p.updated:Date.now()
 }
 if(Array.isArray(p.media)){
  post.media=p.media.filter(m=>m&&typeof m.url==='string'&&MEDIA_RE.test(m.url)).slice(0,18).map(m=>{
   const item={url:m.url,type:VIDEOS.has(m.url.split('.').pop().toLowerCase())?'video':'image'}
   if(typeof m.poster==='string'&&MEDIA_RE.test(m.poster))item.poster=m.poster
   return item
  })
  if(!post.media.length)delete post.media
 }
 if(!post.title||!post.body)return null
 return post
}
const json=(res,data,status)=>{
 res.writeHead(status||200,{
  'content-type':'application/json; charset=utf-8',
  'cache-control':'no-store',
  'access-control-allow-origin':'*',
  'access-control-allow-headers':'authorization, content-type',
  'access-control-allow-methods':'GET, POST, PUT, DELETE, OPTIONS'
 })
 res.end(JSON.stringify(data))
}
async function body(req){
 let size=0
 const chunks=[]
 for await(const chunk of req){
  size+=chunk.length
  if(size<=LIMIT)chunks.push(chunk)
 }
 if(size>LIMIT)throw Object.assign(Error('正文过大'),{status:413})
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return null}
}

boot()
async function handle(req,res){
 const u=new URL(req.url,'http://local')
 if(req.method==='OPTIONS')return json(res,{ok:true})
 if(u.pathname==='/api/health')return json(res,{ok:true,version:1})

 const bearer=(req.headers.authorization||'').match(/^Bearer (.+)$/),conf=readConf()
 const owner=!!bearer&&!!conf.token&&bearer[1]===conf.token

 if(u.pathname==='/api/state'&&req.method==='GET'){
  const s=load()
  return json(res,{profile:s.profile||DEF_PROFILE,samples:true,posts:s.posts.filter(p=>p.published).sort((a,b)=>b.updated-a.updated)})
 }
 if(!owner)return json(res,{error:'缺少或无效的 Bearer token'},401)

 if(u.pathname==='/api/uploads'&&req.method==='PUT'){
  const name=(u.searchParams.get('name')||'').toLowerCase()
  const dot=name.lastIndexOf('.')
  const ext=dot>=0?name.slice(dot+1):''
  if(!Object.hasOwn(EXT,ext))return json(res,{error:'支持的格式：jpg/jpeg/png/webp/gif/avif/heic/mp4/m4v/mov/webm'},415)
  const max=VIDEOS.has(ext)?MAX_VIDEO:MAX_IMG
  const id=crypto.randomBytes(9).toString('base64url')
  const dest=path.join(MEDIA,id+'.'+ext)
  fs.mkdirSync(MEDIA,{recursive:true})
  const tooLarge=()=>json(res,{error:'文件过大，上限 '+Math.round(max/1048576)+' MB'},413)
  if(Number(req.headers['content-length'])>max){req.resume();return tooLarge()}
  let size=0,complete=false
  const temp=path.join(DIR,id+'.upload')
  const file=await fs.promises.open(temp,'wx',0o644)
  try{
   try{
    for await(const chunk of req){
     size+=chunk.length
     if(size<=max)await file.writeFile(chunk)
    }
   }finally{await file.close()}
   if(size>max)return tooLarge()
   if(!size)return json(res,{error:'文件为空'},400)
   await fs.promises.rename(temp,dest)
   complete=true
  }finally{if(!complete)await fs.promises.rm(temp,{force:true})}
  const reply=extra=>json(res,{url:'/media/'+id+'.'+ext,name:id+'.'+ext,size,type:VIDEOS.has(ext)?'video':'image',mime:EXT[ext],...extra})
  if(VIDEOS.has(ext)){
   const pdest=path.join(MEDIA,id+'-p.webp')
   return poster(dest,pdest,ok=>reply(ok?{poster:'/media/'+id+'-p.webp'}:{}))
  }
  return reply({})
 }

 if(u.pathname==='/api/media'&&req.method==='GET'){
  const list=fs.existsSync(MEDIA)?fs.readdirSync(MEDIA).filter(f=>FILE_RE.test(f)).map(f=>({name:f,url:'/media/'+f,size:fs.statSync(path.join(MEDIA,f)).size})):[]
  return json(res,{media:list})
 }
 const md=u.pathname.match(/^\/api\/media\/([0-9a-zA-Z_-]+\.[a-z0-9]+)$/i)
 if(md&&req.method==='DELETE'){
  if(!md[1].match(FILE_RE)&&!md[1].endsWith('-p.webp'))return json(res,{error:'文件名无效'},400)
  const target=path.join(MEDIA,path.basename(md[1]))
  if(!fs.existsSync(target))return json(res,{error:'媒体不存在'},404)
  fs.rmSync(target)
  return json(res,{removed:path.basename(md[1])})
 }

 if(u.pathname==='/api/posts'&&req.method==='GET'){
  const s=load()
  return json(res,{posts:[...s.posts].sort((a,b)=>b.updated-a.updated)})
 }
 if(u.pathname==='/api/posts'&&req.method==='POST'){
  const input=await body(req)
  const post=normPost(input&&input.post?input.post:input)
  if(!post)return json(res,{error:'请检查标题、正文、类型（文章/笔记/项目）与链接格式'},400)
  const s=load()
  const i=s.posts.findIndex(q=>q.id===post.id)
  if(i>=0){
   const expect=[input.updated,input.post&&input.post.updated].find(Number.isFinite)
   if(s.posts[i].updated!==expect&&post.id)return json(res,{error:'内容已在其他设备变更，请拉取最新内容后重试'},409)
   post.id=s.posts[i].id
   post.updated=Math.max(Date.now(),s.posts[i].updated+1)
   s.posts[i]=post
  }else{
   if((input.post?.id||input.id)&&Number.isFinite(input.post?.updated??input.updated))
    return json(res,{error:'这篇手记已被删除，请刷新后再试'},409)
   post.updated=Date.now()
   s.posts.unshift(post)
  }
  save(s)
  return json(res,{post,posts:[...s.posts].sort((a,b)=>b.updated-a.updated)})
 }
 if(u.pathname==='/api/profile'&&req.method==='POST'){
  const input=await body(req)||{}
  const name=typeof input.name==='string'?input.name.trim().slice(0,18):''
  const intro=typeof input.intro==='string'?input.intro.trim().slice(0,120):''
  const about=typeof input.about==='string'?input.about.trim().slice(0,5000):''
  if(!name||!intro)return json(res,{error:'name 与 intro 必填'},400)
  const s=load()
  s.profile={name,intro,about}
  save(s)
  return json(res,{profile:s.profile})
 }
 const m=u.pathname.match(/^\/api\/posts\/([0-9a-f-]{36})$/i)
 if(m&&req.method==='DELETE'){
  const s=load()
  const before=s.posts.length
  s.posts=s.posts.filter(q=>q.id!==m[1].toLowerCase())
  if(s.posts.length===before)return json(res,{error:'文章不存在'},404)
  save(s)
  return json(res,{removed:m[1].toLowerCase()})
 }
 return json(res,{error:'未找到'},404)
}
module.exports=http.createServer((req,res)=>{
 handle(req,res).catch(error=>{
  if(res.headersSent||res.destroyed)return
  if(error.status===413)return json(res,{error:'请求超过 300 KB'},413)
  console.error('API request failed:',error.code||error.name)
  json(res,{error:'读取或保存失败，请稍后重试'},503)
 })
}).listen(PORT,'127.0.0.1',function(){
 console.log('ry.wiki api listening on 127.0.0.1:'+this.address().port)
})
