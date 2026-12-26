// ry.wiki 内容 API · 零依赖单文件服务（Node ≥ 18）
// GET  /api/health          健康检查
// GET  /api/state           公开读：个人介绍 + 已发布文章
// GET  /api/posts           需 token：全部文章（含草稿）
// POST /api/posts           需 token：新建/更新（乐观并发：带 updated 校验）
// POST /api/profile         需 token：更新个人介绍
// DELETE /api/posts/:id     需 token：删除
// 鉴权：Authorization: Bearer <token>，token 存 config.json（首次启动自动生成）
'use strict'
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto')
const DIR=__dirname
const DATA=path.join(DIR,'data.json'),CONF=path.join(DIR,'config.json')
const PORT=+(process.env.RY_PORT||8737)
const LIMIT=300*1024

function boot(){
 if(!fs.existsSync(CONF)){
  const token=crypto.randomBytes(24).toString('base64url')
  fs.writeFileSync(CONF,JSON.stringify({token}),{mode:0o600})
  console.log('generated API token:',token)
 }
 if(!fs.existsSync(DATA))fs.writeFileSync(DATA,JSON.stringify({profile:null,posts:[]}))
}
const readConf=()=>{try{return JSON.parse(fs.readFileSync(CONF,'utf8'))}catch{return {token:''}}}
const load=()=>{try{return JSON.parse(fs.readFileSync(DATA,'utf8'))}catch{return {profile:null,posts:[]}}}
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
 if(!post.title||!post.body)return null
 return post
}
const json=(res,data,status)=>{
 res.writeHead(status||200,{
  'content-type':'application/json; charset=utf-8',
  'cache-control':'no-store',
  'access-control-allow-origin':'*',
  'access-control-allow-headers':'authorization, content-type',
  'access-control-allow-methods':'GET, POST, DELETE, OPTIONS'
 })
 res.end(JSON.stringify(data))
}
const body=req=>new Promise(resolve=>{
 let size=0,buf=''
 req.on('data',c=>{size+=c;if(size>LIMIT){req.destroy();resolve(null)}else buf+=c})
 req.on('end',()=>{try{resolve(JSON.parse(buf))}catch{resolve(null)}})
 req.on('error',()=>resolve(null))
})

boot()
http.createServer(async(req,res)=>{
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
   const expect=Number.isFinite(input.updated)?input.updated:s.posts[i].updated
   if(s.posts[i].updated!==expect&&post.id)return json(res,{error:'内容已在其他设备变更，请拉取最新内容后重试'},409)
   post.id=s.posts[i].id
   post.updated=Date.now()
   s.posts[i]=post
  }else{
   if(input.id&&input.id!==''&&!s.posts.some(q=>q.id===input.id)){}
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
}).listen(PORT,'127.0.0.1',()=>console.log('ry.wiki api listening on 127.0.0.1:'+PORT))