const fs=require('fs'),esbuild=require('esbuild'),crypto=require('crypto')
const read=f=>fs.readFileSync(f,'utf8')
const deploy=process.argv.includes('--deploy')
const resource=f=>'data:image/'+(f.endsWith('.svg')?'svg+xml':'webp')+';base64,'+fs.readFileSync('public/'+f).toString('base64')
const files=fs.readdirSync('public')
function hashed(f){const b=fs.readFileSync('public/'+f);const h=crypto.createHash('sha1').update(b).digest('hex').slice(0,8);const d=f.lastIndexOf('.');return f.slice(0,d)+'.'+h+f.slice(d)}
const assets=Object.fromEntries(files.map(f=>['/'+f,deploy?'/assets/'+hashed(f):resource(f)]))
if(deploy){fs.rmSync('assets',{recursive:true,force:true});fs.mkdirSync('assets');for(const f of files)fs.copyFileSync('public/'+f,'assets/'+hashed(f))}
function contentMod(){
 const r=esbuild.buildSync({entryPoints:['app/content.ts'],bundle:true,write:false,format:'cjs',platform:'node'})
 const m={exports:{}}
 new Function('module','exports','require',r.outputFiles[0].text)(m,m.exports,require)
 return m.exports
}
const mod=deploy?contentMod():null
const profile=mod?mod.profile:null
const apiState=deploy&&fs.existsSync('api-state.json')?JSON.parse(fs.readFileSync('api-state.json','utf8')):null
const seed=deploy?JSON.stringify({profile:apiState&&apiState.profile||profile,owner:false,claimed:true,signedIn:false,samples:true,posts:apiState&&Array.isArray(apiState.posts)?apiState.posts:[],appearance:'sea'}).replaceAll('<',String.fromCharCode(92)+'u003c'):'{}'
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
const intro=profile?profile.intro.replace(/\n+/g,' '):'RY 的个人 Wiki，记录技术与生活。'
const ogUrl='https://ry.wiki/'
const meta='<meta name="description" content="'+esc(intro)+'">'+(deploy
 ?'<link rel="canonical" href="'+ogUrl+'"><meta property="og:type" content="website"><meta property="og:site_name" content="日影手记"><meta property="og:title" content="日影手记 · ry.wiki"><meta property="og:description" content="'+esc(intro)+'"><meta property="og:url" content="'+ogUrl+'"><meta property="og:image" content="'+ogUrl+assets['/sky.webp'].slice(1)+'"><meta name="twitter:card" content="summary_large_image"><link rel="alternate" type="application/rss+xml" title="日影手记 · ry.wiki" href="'+ogUrl+'feed.xml"><link rel="preload" as="image" href="'+assets['/sky.webp']+'"><link rel="manifest" href="/manifest.webmanifest">'
 :'')
const source=`
import React from 'react'
import {createRoot} from 'react-dom/client'
import Wiki from './app/wiki'
import {profile} from './app/content'
const key='ry-wiki:posts:v1'
const seed=JSON.parse(document.getElementById('content').textContent)
window.ryImages=JSON.parse(document.getElementById('art').textContent)
window.viewOnly=seed.owner===false
window.ryDefaultStyle=seed.appearance
function local(){
 if(window.viewOnly)return seed
 try{return JSON.parse(localStorage.getItem(key))||{profile,owner:true,claimed:true,signedIn:true,samples:true,posts:[]}}catch{return {profile,owner:true,claimed:true,signedIn:true,samples:true,posts:[]}}
}
window.offlineSave=function(a){
 if(window.viewOnly)throw Error('只读文件')
 const data=local()
 if(a.action==='samples')data.samples=a.value
 if(a.action==='profile')data.profile={name:a.name,about:a.about,intro:a.intro}
 if(a.action==='save'||a.action==='remove'){
 const p=a.post||a
 if(p.id&&!data.posts.some(q=>q.id===p.id&&q.updated===p.updated))throw Error('内容已在其他页面变更，请刷新后重试。')
 data.posts=data.posts.filter(q=>q.id!==p.id)
 if(a.action==='save'){
 if(!p.title.trim()||!p.body.trim())throw Error('请填写标题和正文')
 if(p.url&&!['https:','http:'].includes(new URL(p.url).protocol))throw Error('请输入 http 或 https 链接')
 data.posts.unshift({...p,id:p.id||crypto.randomUUID(),updated:Date.now()})
 }
 }
 try{localStorage.setItem(key,JSON.stringify(data))}catch{throw Error('浏览器存储空间不足或不可用，请检查设置后再保存。')}
 return data
}
window.exportWiki=function(data,cat){
 const state={...data,appearance:cat?"cat":"sea",owner:false,claimed:true,signedIn:false,posts:data.posts.filter(p=>p.published)}
 const copy=document.documentElement.cloneNode(true)
 copy.querySelector('#root').replaceChildren()
 copy.querySelector('#content').textContent=JSON.stringify(state).replaceAll('<',String.fromCharCode(92)+'u003c')
 const file=new Blob(['<!doctype html>',copy.outerHTML],{type:'text/html;charset=utf-8'})
 const url=URL.createObjectURL(file),a=document.createElement('a')
 a.href=url;a.download='index.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),1500)
}
createRoot(document.getElementById('root')).render(<Wiki initial={local()} signIn=""/>)
`
async function run(){
const result=await esbuild.build({stdin:{contents:source,loader:'tsx',resolveDir:process.cwd()},jsx:'automatic',bundle:true,write:false,minify:true,define:{'process.env.NODE_ENV':'"production"'},plugins:[{
 name:'local-only',
 setup(build){
 build.onLoad({filter:/[\\/]app[\\/](wiki|editor)\.tsx$/},args=>{
 let s=read(args.path)
 .replace("page==='write'?<Editor","page==='write'&&!window.viewOnly?<Editor")
 .replace('<a href="#write"><PenLine/>写作台</a>','{!window.viewOnly&&<a href="#write"><PenLine/>本地写作台</a>}')
 .replace(/const r=await fetch[\s\S]+?refresh\(response\)/,'refresh(window.offlineSave(obj))')
 .replace(' {!data.signedIn?',` <p>本地版只保存在当前浏览器。发布后可以导出只读网页，草稿不会包含在网页中。</p>
 {!post&&<button onClick={()=>window.exportWiki(data,cat)}>导出公开网页</button>}
 {!data.signedIn?`)
 return {contents:s,loader:'tsx'}
 })
 }
}]})
const html='<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>日影手记 · ry.wiki</title>'+meta+'<link rel="icon" href="'+assets['/favicon.svg']+'"><style>'+read('app/globals.css')+'</style></head><body><div id="root"></div><script type="application/json" id="art">'+JSON.stringify(assets)+'</script><script type="application/json" id="content">'+seed+'</script><script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>'+(deploy?'<script>if("serviceWorker" in navigator)addEventListener("load",()=>navigator.serviceWorker.register("/sw.js"))</script>':'')+'</body></html>'
const out=deploy?'index.html':'ry.wiki-themes.html'
fs.writeFileSync(out,html)
if(deploy){
 fs.writeFileSync('404.html',`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>没找到这一页 · 日影手记</title>
<link rel="icon" href="${assets['/favicon.svg']}">
<style>
:root{--bg:#f6f9ff;--ink:#17294d;--sub:#465c7c;--mute:#637594;--accent:#2879f5}
@media(prefers-color-scheme:dark){:root{--bg:#101b33;--ink:#edf4ff;--sub:#c7dbfa;--mute:#a0b6d8;--accent:#73b8ff}}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:var(--bg);color:var(--ink);
 font:16px/1.7 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
main{text-align:center;padding:32px}
h1{margin:0;font:700 5rem/1 "Songti SC","STZhongsong","SimSun",serif;letter-spacing:.06em;color:var(--accent)}
p{margin:.9em 0 1.6em;color:var(--sub)}
a{display:inline-block;padding:10px 22px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-weight:600}
a:hover{opacity:.88}
</style>
</head>
<body>
<main>
<h1>404</h1>
<p>这一页不在日影手记里，也许它被收进了某篇文章。</p>
<a href="/">回到首页</a>
</main>
</body>
</html>
`)
 const xesc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
 const items=mod.examples.map(p=>'<item><title>'+xesc(p.title)+'</title><link>'+ogUrl+'#read/'+p.id+'</link><guid isPermaLink="false">'+p.id+'</guid><pubDate>'+new Date(p.updated).toUTCString()+'</pubDate><description>'+xesc(p.summary)+'</description></item>').join('')
 fs.writeFileSync('feed.xml','<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>日影手记 · ry.wiki</title><link>'+ogUrl+'</link><description>'+esc(intro)+'</description><language>zh-CN</language>'+items+'</channel></rss>')
 fs.writeFileSync('manifest.webmanifest',JSON.stringify({name:'日影手记 · ry.wiki',short_name:'日影手记',lang:'zh-CN',start_url:'/',scope:'/',display:'standalone',background_color:'#f6f9ff',theme_color:'#f6f9ff',icons:[{src:assets['/favicon.svg'],sizes:'any',type:'image/svg+xml',purpose:'any'}]}))
 fs.writeFileSync('sw.js',
  'const CACHE="ry-wiki-v2"\n'
 +'self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(CACHE).then(c=>c.addAll(["/","/manifest.webmanifest"])))})\n'
 +'self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))})\n'
 +'self.addEventListener("fetch",e=>{\n'
 +' if(e.request.method!=="GET"||new URL(e.request.url).origin!==location.origin)return\n'
 +' if(new URL(e.request.url).pathname.startsWith("/assets/")){\n'
 +'  e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{const c=res.clone();caches.open(CACHE).then(ca=>ca.put(e.request,c));return res})))\n'
 +' }else{\n'
 +'  e.respondWith(fetch(e.request).then(res=>{const c=res.clone();caches.open(CACHE).then(ca=>ca.put(e.request,c));return res}).catch(()=>caches.match(e.request).then(r=>r||caches.match("/"))))\n'
 +' }\n'
 +'})\n')
}
 fs.writeFileSync('app-download.html',`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>App 下载 · 日影手记</title>
<link rel="icon" href="${assets['/favicon.svg']}">
<style>
:root{--bg:#f6f9ff;--ink:#17294d;--sub:#465c7c;--mute:#637594;--line:#e0e8f6;--soft:#edf4ff;--accent:#2879f5}
@media(prefers-color-scheme:dark){:root{--bg:#101b33;--ink:#edf4ff;--sub:#c7dbfa;--mute:#a0b6d8;--line:#2b4060;--soft:#213354;--accent:#73b8ff}}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:var(--bg);color:var(--ink);
 font:16px/1.7 "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}
main{text-align:center;padding:32px;max-width:420px}
.badge{display:inline-block;font:600 13px/1 "Segoe UI",sans-serif;letter-spacing:.15em;color:var(--mute);border:1px solid var(--line);border-radius:999px;padding:8px 14px;margin-bottom:22px}
h1{margin:0 0 6px;font:700 2.2rem/1.3 "Songti SC","STZhongsong","SimSun",serif;letter-spacing:.06em}
p.meta{margin:0 0 26px;color:var(--mute);font-size:14px}
a.dl{display:inline-flex;align-items:center;gap:8px;padding:14px 34px;border-radius:999px;background:var(--accent);color:#fff;text-decoration:none;font-weight:600;font-size:17px}
a.dl:hover{opacity:.88}
p.note{margin:22px 0 0;color:var(--sub);font-size:13.5px;line-height:1.9}
a.home{display:inline-block;margin-top:18px;color:var(--mute);font-size:13.5px;text-decoration:none;border-bottom:1px solid var(--line)}
a.home:hover{color:var(--accent)}
</style>
</head>
<body>
<main>
<span class="badge">ANDROID</span>
<h1>日影手记</h1>
<p class="meta">ry.wiki 手机 App · v1.0.0 · APK 约 76MB</p>
<a class="dl" href="ry-notes.apk" download>⬇ 下载 APK</a>
<p class="note">写笔记、拍照录像、发布到 ry.wiki。<br>安装时如提示「未知来源」，允许即可。</p>
<a class="home" href="/">← 回到日影手记</a>
</main>
</body>
</html>
`)
console.log(deploy?'site':'offline',out,html.length,html.includes('/api/wiki'),html.includes('window.offlineSave'))
}
run()

