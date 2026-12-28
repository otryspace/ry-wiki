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
const DIR=process.env.RY_DATA_DIR||__dirname
fs.mkdirSync(DIR,{recursive:true,mode:0o700})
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
 if(Array.isArray(p.tags))post.tags=[...new Set(p.tags.filter(t=>typeof t==='string').flatMap(t=>t.normalize('NFKC').split(/[,，、#\s]+/)).filter(Boolean).map(t=>Array.from(t).slice(0,24).join('')))].slice(0,12)
 if(type==='项目'&&Number.isFinite(p.progress))post.progress=Math.max(0,Math.min(100,Math.round(p.progress)))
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

const BACKUPS=path.join(DIR,'backups'),SHELVES=path.join(DIR,'shelves.json')
const names=()=>fs.existsSync(MEDIA)?fs.readdirSync(MEDIA).filter(f=>FILE_RE.test(f)):[]
function remember(s,p){
 s.history??=[]
 s.history.unshift(p)
}
function references(s,name){
 const url='/media/'+name
 const check=p=>p.media?.some(m=>m.url===url||m.poster===url)||p.body.includes(url)
 return [...new Set([...s.posts,...(s.trash||[]),...(s.history||[])].filter(check).map(p=>p.title))]
}
const snapshotRe=/^\d{13}-[a-f0-9]{8}$/
const hashFile=file=>{
 const h=crypto.createHash('sha256'),fd=fs.openSync(file,'r'),buf=Buffer.alloc(1024*1024)
 try{for(let n;(n=fs.readSync(fd,buf,0,buf.length,null));)h.update(buf.subarray(0,n))}
 finally{fs.closeSync(fd)}
 return h.digest('hex')
}
function snapshot(){
 load()
 const id=Date.now()+'-'+crypto.randomBytes(4).toString('hex')
 const root=path.join(BACKUPS,id),temp=root+'.partial'
 fs.mkdirSync(path.join(temp,'media'),{recursive:true,mode:0o700})
 const manifest={}
 for(const rel of ['data.json',...names().map(f=>'media/'+f)]){
  const dest=path.join(temp,rel)
  fs.copyFileSync(path.join(DIR,rel),dest,fs.constants.COPYFILE_FICLONE)
  manifest[rel]=hashFile(dest)
 }
 fs.writeFileSync(path.join(temp,'manifest.json'),JSON.stringify(manifest))
 fs.renameSync(temp,root)
 return id
}
function restoreBackup(id){
 const root=path.join(BACKUPS,id)
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'))
 if(!manifest['data.json'])throw Error('invalid snapshot')
 for(const [rel,hash] of Object.entries(manifest)){
  if(rel!=='data.json'&&!MEDIA_RE.test('/'+rel))throw Error('invalid file')
  if(hashFile(path.join(root,rel))!==hash)throw Error('damaged backup')
 }
 const s=JSON.parse(fs.readFileSync(path.join(root,'data.json'),'utf8'))
 if(!Array.isArray(s.posts))throw Error('bad data')
 const before=snapshot()
 fs.mkdirSync(MEDIA,{recursive:true})
 // Immutable upload names. Keep newer uploads until the author cleans the library.
 for(const rel of Object.keys(manifest)){
  if(rel==='data.json')continue
  const dest=path.join(DIR,rel)
  if(fs.existsSync(dest)){
   if(hashFile(dest)!==manifest[rel])throw Error('media conflict')
   continue
  }
  const tmp=path.join(DIR,id+'.restore')
  fs.copyFileSync(path.join(root,rel),tmp)
  fs.renameSync(tmp,dest)
 }
 const current=load()
 const stamp=Math.max(Date.now(),...current.posts.map(p=>p.updated+1))
 for(const p of s.posts)p.updated=Math.max(stamp,p.updated+1)
 save(s)
 return before
}
function shelves(){
 return fs.existsSync(SHELVES)?JSON.parse(fs.readFileSync(SHELVES,'utf8')):[]
}
function saveShelves(items){
 fs.writeFileSync(SHELVES+'.tmp',JSON.stringify(items),{mode:0o600})
 fs.renameSync(SHELVES+'.tmp',SHELVES)
}

// GitHub Trending（每周）抓取 + 缓存
const TRENDING=path.join(DIR,'trending.json'),TREND_MS=6*60*60*1000
function loadTrend(){
 try{const t=JSON.parse(fs.readFileSync(TRENDING,'utf8'));return Array.isArray(t.items)&&t.items.length?t:null}
 catch{return null}
}
function parseTrend(html){
 const dec=s=>s.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n))
 return html.split(/<article[^>]+class="[^"]*\bBox-row/).slice(1).map(block=>{
  const repo=(block.match(/<h2[^>]*>[\s\S]*?href="\/([\w.-]+\/[\w.-]+)"/)||[])[1]
  if(!repo)return null
  const desc=dec(((block.match(/<p[^>]*>([\s\S]*?)<\/p>/)||[])[1]||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim()).replace(/^(Sponsor\s+)?Star\s+[\w.-]+\s*\/\s*[\w.-]+\s*/,'').slice(0,220)
  const lang=dec((block.match(/itemprop="programmingLanguage"[^>]*>([^<]+)</)||[])[1]||'').trim()
  const week=((block.match(/([\d,]+)\s+stars this week/)||[])[1]||'').replace(/,/g,'')
  const stars=dec(((block.match(/\/stargazers"[^>]*>([\s\S]*?)<\/a>/)||[])[1]||'').replace(/<[^>]+>/g,'').replace(/\s+/g,'').trim())
  return {repo,desc,lang,stars,week}
 }).filter(Boolean).slice(0,10)
}
let trendFlight=null
function trending(){
 const cached=loadTrend()
 if(cached&&Date.now()-cached.saved<TREND_MS)return cached
 if(trendFlight)return trendFlight
 trendFlight=(async()=>{
  const r=await fetch('https://github.com/trending?since=weekly',{headers:{'user-agent':'ry.wiki/1.0 (+https://ry.wiki)','accept':'text/html'}})
  if(!r.ok)throw Error('trending '+r.status)
  const items=parseTrend(await r.text())
  if(items.length<5)throw Error('trending parse')
  const t={saved:Date.now(),items}
  fs.writeFileSync(TRENDING+'.tmp',JSON.stringify(t));fs.renameSync(TRENDING+'.tmp',TRENDING)
  return t
 })().finally(()=>{trendFlight=null})
 return trendFlight
}
const digest=v=>crypto.createHash('sha256').update(v).digest('hex')

// —— 账号：scrypt 密码、令牌哈希存储、邀请码、按 IP 限速 ——
const ACCOUNTS=path.join(DIR,'accounts.json')
function loadAccounts(){
 try{
  const a=JSON.parse(fs.readFileSync(ACCOUNTS,'utf8'))
  if(Array.isArray(a.accounts))return a
 }catch{}
 // 首次启动：config.json 里的现有令牌迁移为站长账号（旧令牌继续可用）
 const conf=readConf()
 const owner={id:crypto.randomUUID(),name:conf.name||'RY',role:'owner',created:Date.now(),pass:null}
 const a={accounts:[owner],tokens:{},invites:[],settings:{openRegister:false}}
 if(conf.token)a.tokens[digest(conf.token)]={account:owner.id,created:Date.now(),legacy:true}
 saveAccounts(a)
 return a
}
function saveAccounts(a){const t=ACCOUNTS+'.tmp';fs.writeFileSync(t,JSON.stringify(a));fs.renameSync(t,ACCOUNTS)}
function makePass(pw){const salt=crypto.randomBytes(16);return{salt:salt.toString('hex'),hash:crypto.scryptSync(pw,salt,64).toString('hex')}}
function checkPass(acc,pw){
 try{
  const mine=crypto.scryptSync(pw,Buffer.from(acc.pass.salt,'hex'),64)
  const want=Buffer.from(acc.pass.hash,'hex')
  return mine.length===want.length&&crypto.timingSafeEqual(mine,want)
 }catch{return false}
}
function issue(a,acc){
 const token=crypto.randomBytes(24).toString('base64url')
 a.tokens[digest(token)]={account:acc.id,created:Date.now()}
 saveAccounts(a)
 return token
}
const publicAcc=({id,name,role,created})=>({id,name,role,created})
function session(a,bearer){
 const t=a.tokens[digest(bearer)]
 const acc=t&&a.accounts.find(q=>q.id===t.account)
 return acc?{a,acc}:null
}
const gates=new Map()
function gate(key,limit){
 const now=Date.now(),g=gates.get(key)
 if(!g||now-g.reset>15*60*1000){gates.set(key,{n:1,reset:now});return true}
 return ++g.n<=limit
}
const clientIp=req=>((req.headers['x-forwarded-for']||'')+'').split(',')[0].trim()||req.socket.remoteAddress||'?'
const web=process.env.RY_WEB_ROOT
function serveLocal(u,res){
 const p=u.pathname
 const media=MEDIA_RE.test(p)
 const file=media?path.join(DIR,p.slice(1)):p==='/'||/^\/p\/[\w-]+\/?$/.test(p)?path.join(web,'index.html'):
  /^\/(assets\/[\w.-]+\.(?:webp|svg|png)|sw\.js|manifest\.webmanifest)$/.test(p)?path.join(web,p.slice(1)):null
 if(!file||!fs.existsSync(file))return json(res,{error:'文件不存在'},404)
 const ext=path.extname(file).slice(1)
 res.writeHead(200,{'content-type':EXT[ext]||({html:'text/html; charset=utf-8',js:'text/javascript',svg:'image/svg+xml',webmanifest:'application/manifest+json'})[ext]||'application/octet-stream','x-content-type-options':'nosniff','cache-control':'no-cache','x-frame-options':'DENY'})
 fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
}
boot()
async function handle(req,res){
 const u=new URL(req.url,'http://local')
 if(web&&req.method==='GET'&&!u.pathname.startsWith('/api/')&&u.pathname!=='/feed.xml')return serveLocal(u,res)
 if(u.pathname==='/feed.xml'||u.pathname==='/api/feed'){
  const esc=t=>t.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const items=load().posts.filter(p=>p.published).sort((a,b)=>b.updated-a.updated).map(p=>'<item><title>'+esc(p.title)+'</title><link>https://ry.wiki/p/'+p.id+'</link><guid isPermaLink="false">'+p.id+'</guid><pubDate>'+new Date(p.updated).toUTCString()+'</pubDate><description>'+esc(p.summary)+'</description></item>').join('')
  res.writeHead(200,{'Content-Type':'application/rss+xml; charset=utf-8','Cache-Control':'no-store'})
  return res.end('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>日影手记</title><link>https://ry.wiki/</link><description>日影手记</description>'+items+'</channel></rss>')
 }
 if(req.method==='OPTIONS')return json(res,{ok:true})
 if(u.pathname==='/api/health')return json(res,{ok:true,version:1})

 const bearer=(req.headers.authorization||'').match(/^Bearer (.+)$/),conf=readConf()
 const owner=!!bearer&&!!conf.token&&bearer[1]===conf.token

 // 账号：注册 / 登录（公开）
 if(u.pathname==='/api/accounts/register'&&req.method==='POST'){
  const input=await body(req)||{}
  const name=String(input.name||'').trim()
  const pw=String(input.password||'')
  if(!/^[a-zA-Z0-9_\u4e00-\u9fa5-]{2,24}$/.test(name))return json(res,{error:'用户名 2-24 位：中文、字母、数字、短横线或下划线'},400)
  if(pw.length<6||pw.length>72)return json(res,{error:'密码需要 6-72 位'},400)
  if(!gate('r'+clientIp(req),5))return json(res,{error:'尝试次数过多，请 15 分钟后再试'},429)
  const a=loadAccounts()
  if(a.accounts.some(q=>q.name.toLowerCase()===name.toLowerCase()))return json(res,{error:'这个用户名已被占用'},409)
  if(a.settings.openRegister!==true){
   const inv=a.invites.find(v=>v.code===String(input.invite||'').trim()&&!v.revoked&&v.uses<10)
   if(!inv)return json(res,{error:'需要有效的邀请码'},403)
   inv.uses++
  }
  const acc={id:crypto.randomUUID(),name,role:'writer',created:Date.now(),pass:makePass(pw)}
  a.accounts.push(acc)
  return json(res,{token:issue(a,acc),account:publicAcc(acc)})
 }
 if(u.pathname==='/api/accounts/login'&&req.method==='POST'){
  const input=await body(req)||{}
  const name=String(input.name||'').trim().toLowerCase()
  if(!gate('l'+clientIp(req),10))return json(res,{error:'尝试次数过多，请 15 分钟后再试'},429)
  const a=loadAccounts()
  const acc=a.accounts.find(q=>q.name.toLowerCase()===name)
  if(!acc||!acc.pass||!checkPass(acc,String(input.password||'')))return json(res,{error:'用户名或密码不正确'},401)
  return json(res,{token:issue(a,acc),account:publicAcc(acc)})
 }
 // 账号会话（无需站长权限）
 if(bearer&&/^\/api\/accounts\/(me|logout|password)$/.test(u.pathname)){
  const a=loadAccounts(),s=session(a,bearer[1])
  if(!s)return json(res,{error:'会话已失效，请重新登录'},401)
  if(u.pathname==='/api/accounts/me'&&req.method==='GET')
   return json(res,{account:publicAcc(s.acc),invites:s.acc.role==='owner'?a.invites:undefined})
  if(u.pathname==='/api/accounts/logout'&&req.method==='POST'){
   delete a.tokens[digest(bearer[1])]
   saveAccounts(a)
   return json(res,{ok:true})
  }
  if(u.pathname==='/api/accounts/password'&&req.method==='POST'){
   const input=await body(req)||{}
   if(!checkPass(s.acc,String(input.current||'')))return json(res,{error:'当前密码不正确'},401)
   if(String(input.next||'').length<6||String(input.next||'').length>72)return json(res,{error:'新密码需要 6-72 位'},400)
   s.acc.pass=makePass(String(input.next))
   delete a.tokens[digest(bearer[1])]
   a.tokens[digest(bearer[1])]={account:s.acc.id,created:Date.now()}
   saveAccounts(a)
   return json(res,{ok:true})
  }
 }

 if(u.pathname==='/api/state'&&req.method==='GET'){
  const s=load()
  return json(res,{profile:s.profile||DEF_PROFILE,samples:true,libraryVersion:2,posts:s.posts.filter(p=>p.published).sort((a,b)=>b.updated-a.updated)})
 }
 if(u.pathname==='/api/trending'&&req.method==='GET'){
  try{return json(res,await trending())}
  catch{
   const cached=loadTrend()
   if(cached)return json(res,cached)
   return json(res,{error:'热榜暂时取不到，请稍后重试'},502)
  }
 }
 if(u.pathname==='/api/shelf'&&req.method==='POST'){
  const input=await body(req)
  const all=shelves()
  const shelf=bearer&&all.find(x=>x.hash===digest(bearer[1]))
  if(!shelf)return json(res,{error:'同步码无效或已撤销'},401)
  if(!Array.isArray(input?.changes)||input.changes.length>3000)return json(res,{error:'同步内容无效'},400)
  const ids=new Set(shelf.ids)
  for(const c of input.changes){
   if(typeof c?.id!=='string'||!/^[a-z0-9-]{1,64}$/i.test(c.id)||typeof c.saved!=='boolean')return json(res,{error:'收藏格式不正确'},400)
   if(c.saved)ids.add(c.id)
   else ids.delete(c.id)
  }
  if(ids.size>3000)return json(res,{error:'收藏数量超过 3000'},400)
  if(input.changes.length){shelf.ids=[...ids];saveShelves(all)}
  return json(res,{ids:shelf.ids})
 }
 if(!owner)return json(res,{error:'缺少或无效的 Bearer token'},401)
 if(u.pathname==='/api/accounts/invite'&&req.method==='GET')return json(res,{invites:loadAccounts().invites})
 if(u.pathname==='/api/accounts/invite'&&req.method==='POST'){
  const a=loadAccounts()
  const item={code:'ry_'+crypto.randomBytes(9).toString('base64url'),created:Date.now(),uses:0}
  a.invites.unshift(item)
  saveAccounts(a)
  return json(res,{invite:item})
 }
 if(u.pathname==='/api/accounts/invite/revoke'&&req.method==='POST'){
  const {code}=await body(req)||{}
  const a=loadAccounts()
  const inv=a.invites.find(v=>v.code===code)
  if(!inv)return json(res,{error:'邀请码不存在'},404)
  inv.revoked=true
  saveAccounts(a)
  return json(res,{revoked:code})
 }
 if(u.pathname==='/api/shelves'&&req.method==='POST'){
  const all=shelves(),code='ry_'+crypto.randomBytes(24).toString('base64url')
  const item={id:crypto.randomUUID(),created:Date.now(),hash:digest(code),ids:[]}
  all.push(item);saveShelves(all)
  return json(res,{code,id:item.id})
 }
 if(u.pathname.startsWith('/api/shelves/')&&req.method==='DELETE'){
  const id=u.pathname.split('/').pop()
  saveShelves(shelves().filter(v=>v.id!==id))
  return json(res,{removed:id})
 }
 if(u.pathname==='/api/manage'&&req.method==='GET'){
  const s=load()
  return json(res,{posts:s.posts,profile:s.profile||DEF_PROFILE,trash:s.trash||[],history:s.history||[],
   backups:fs.existsSync(BACKUPS)?fs.readdirSync(BACKUPS).filter(f=>snapshotRe.test(f)).sort().reverse():[],
   shelves:shelves().map(({id,created,ids})=>({id,created,count:ids.length}))})
 }
 if(u.pathname==='/api/backups'&&req.method==='POST')return json(res,{id:snapshot()})
 if(u.pathname==='/api/backups/restore'&&req.method==='POST'){
  const {id,confirm}=await body(req)||{}
  if(typeof id!=='string'||!snapshotRe.test(id)||confirm!==id||!fs.existsSync(path.join(BACKUPS,id)))return json(res,{error:'请确认备份编号'},400)
  return json(res,{before:restoreBackup(id)})
 }
 if(u.pathname==='/api/restore'&&req.method==='POST'){
  const {id,revision,updated}=await body(req)||{},s=load()
  const current=s.posts.find(p=>p.id===id)
  const deleted=s.trash?.find(p=>p.id===id)
  const src=revision===undefined?deleted:s.history?.find(p=>p.id===id&&p.updated===revision)
  if(!src)return json(res,{error:'找不到对应版本'},404)
  if((current||deleted)?.updated!==updated||(!current&&!deleted))return json(res,{error:'原稿已经变更，请刷新'},409)
  if(current)remember(s,current)
  const p={...src,published:false,updated:Math.max(Date.now(),updated+1)}
  delete p.deletedAt
  s.posts=[p,...s.posts.filter(q=>q.id!==id)]
  s.trash=(s.trash||[]).filter(q=>q.id!==id)
  save(s)
  return json(res,{post:p})
 }
 if(u.pathname==='/api/purge'&&req.method==='POST'){
  const {id,updated}=await body(req)||{},s=load()
  if(!s.trash?.some(p=>p.id===id&&p.updated===updated))return json(res,{error:'回收站内容已变更'},409)
  s.trash=s.trash.filter(p=>p.id!==id)
  s.history=(s.history||[]).filter(p=>p.id!==id)
  save(s)
  return json(res,{removed:id})
 }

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
  const s=load()
  const list=names().map(f=>({name:f,url:'/media/'+f,size:fs.statSync(path.join(MEDIA,f)).size,type:VIDEOS.has(f.split('.').pop())?'video':'image',refs:references(s,f)}))
  return json(res,{media:list})
 }
 const md=u.pathname.match(/^\/api\/media\/([0-9a-zA-Z_-]+\.[a-z0-9]+)$/i)
 if(md&&req.method==='DELETE'){
  if(!md[1].match(FILE_RE)&&!md[1].endsWith('-p.webp'))return json(res,{error:'文件名无效'},400)
  const target=path.join(MEDIA,path.basename(md[1]))
  if(!fs.existsSync(target))return json(res,{error:'媒体不存在'},404)
  if(references(load(),md[1]).length)return json(res,{error:'正文、回收站或历史版本仍在引用这个文件'},409)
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
   const prev=s.posts[i],raw=input.post||input
   if(!Object.hasOwn(raw,'tags')&&prev.tags)post.tags=prev.tags
   if(post.type==='项目'&&!Object.hasOwn(raw,'progress')&&prev.progress!==undefined)post.progress=prev.progress
   remember(s,prev)
   s.posts[i]=post
  }else{
   if((input.post?.id||input.id)&&Number.isFinite(input.post?.updated??input.updated))
    return json(res,{error:'这篇手记已被删除，请刷新后再试'},409)
   if(s.trash?.some(q=>q.id===post.id))return json(res,{error:'这篇手记已移到回收站'},409)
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
  const entry=s.posts.find(q=>q.id===m[1].toLowerCase())
  if(entry&&u.searchParams.has('updated')&&Number(u.searchParams.get('updated'))!==entry.updated)return json(res,{error:'原稿已经变更'},409)
  const before=s.posts.length
  s.posts=s.posts.filter(q=>q.id!==m[1].toLowerCase())
  if(s.posts.length===before)return json(res,{error:'文章不存在'},404)
  s.trash??=[]
  s.trash.unshift({...entry,deletedAt:Date.now()})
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
