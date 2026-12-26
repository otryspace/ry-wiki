const fs=require('fs'),esbuild=require('esbuild')
const read=f=>fs.readFileSync(f,'utf8')
const deploy=process.argv.includes('--deploy')
const resource=f=>'data:image/'+(f.endsWith('.svg')?'svg+xml':'webp')+';base64,'+fs.readFileSync('public/'+f).toString('base64')
const files=fs.readdirSync('public')
const assets=Object.fromEntries(files.map(f=>['/'+f,deploy?'/assets/'+f:resource(f)]))
if(deploy){fs.mkdirSync('assets',{recursive:true});for(const f of files)fs.copyFileSync('public/'+f,'assets/'+f)}
function defaultProfile(){
 const r=esbuild.buildSync({entryPoints:['app/content.ts'],bundle:true,write:false,format:'cjs',platform:'node'})
 const m={exports:{}}
 new Function('module','exports','require',r.outputFiles[0].text)(m,m.exports,require)
 return m.exports.profile
}
const seed=deploy?JSON.stringify({profile:defaultProfile(),owner:false,claimed:true,signedIn:false,samples:true,posts:[],appearance:'sea'}).replaceAll('<',String.fromCharCode(92)+'u003c'):'{}'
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
const html='<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>日影手记 · ry.wiki</title><link rel="icon" href="'+assets['/favicon.svg']+'"><style>'+read('app/globals.css')+'</style></head><body><div id="root"></div><script type="application/json" id="art">'+JSON.stringify(assets)+'</script><script type="application/json" id="content">'+seed+'</script><script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script></body></html>'
const out=deploy?'index.html':'ry.wiki-themes.html'
fs.writeFileSync(out,html)
console.log(deploy?'site':'offline',out,html.length,html.includes('/api/wiki'),html.includes('window.offlineSave'))
}
run()

