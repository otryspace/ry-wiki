// ry.wiki API 冒烟测试：node scripts/api-test.cjs <token>
// 覆盖 health/state/上传/建文/改文/并发冲突/删文/媒体列表/删媒体
const {execFileSync}=require('child_process')
const SITE=process.env.RY_SITE||'https://ry.wiki'
const TOKEN=process.argv[2]
if(!TOKEN){console.log('用法: node scripts/api-test.cjs <token>');process.exit(1)}
const H={'Authorization':'Bearer '+TOKEN}
const results=[]
const check=(name,ok,extra)=>{results.push([name,ok,extra]);console.log((ok?'PASS':'FAIL')+'  '+name+(extra?'  · '+extra:''))}
async function req(method,path,body,opts){
 const headers={}
 if(!(opts&&opts.noauth))headers.Authorization='Bearer '+TOKEN
 if(body&&opts&&opts.json)headers['content-type']='application/json; charset=utf-8'
 const r=await fetch(SITE+path,{method,headers,body:body&&(opts&&opts.json?JSON.stringify(body):body)})
 let data=null;try{data=await r.json()}catch{}
 return {status:r.status,data}
}
;(async()=>{
 // 公开读
 let r=await req('GET','/api/health')
 check('health',r.status===200&&r.data.ok===true)
 r=await req('GET','/api/state')
 const base=r.data&&Array.isArray(r.data.posts)?r.data.posts.length:-1
 check('state',r.status===200&&base>=0,base+' posts')
 // 无 token 写应 401
 r=await req('POST','/api/posts',{post:{title:'x',body:'y'}},{json:1,noauth:1})
 check('无 token 401',r.status===401)
 // 上传图片
 const img=execFileSync('cmd.exe',['/c','echo','ry-wiki-smoke-test'])
 r=await req('PUT','/api/uploads?name=smoke.webp',img)
 const media=r.data&&r.data.url
 check('上传图片',r.status===200&&!!media&&r.data.size>0,(media||'')+' '+((r.data||{}).size)+'B')
 // 坏扩展名
 r=await req('PUT','/api/uploads?name=evil.exe',img)
 check('坏扩展名 415',r.status===415)
 // 建文（带媒体）
 const post={cover:1,type:'笔记',title:'冒烟测试笔记',summary:'api-test',body:'smoke body',url:'',published:true,media:media?[{url:media,type:'image'}]:undefined}
 r=await req('POST','/api/posts',{post},{json:1})
 const id=r.data&&r.data.post&&r.data.post.id
 check('创建文章',r.status===200&&!!id,id||'')
 // 出现在 state
 r=await req('GET','/api/state')
 check('state 含新文',r.data.posts.some(p=>p.id===id))
 // 更新：错误的 updated → 409
 r=await req('POST','/api/posts',{post:{...post,id,updated:1,title:'冒烟测试笔记2'}},{json:1})
 check('并发冲突 409',r.status===409)
 // 更新：重新拉取最新 updated 再改
 r=await req('GET','/api/posts')
 const current=((r.data||{}).posts||[]).find(p=>p.id===id)||{}
 r=await req('POST','/api/posts',{post:{...post,id,updated:current.updated,title:'冒烟测试笔记2'}},{json:1})
 check('更新文章',r.status===200&&(r.data.post||{}).title==='冒烟测试笔记2')
 // 媒体列表
 r=await req('GET','/api/media')
 check('媒体列表',r.status===200&&Array.isArray(r.data.media)&&r.data.media.some(m=>m.name===media.split('/').pop()))
 // 删文
 r=await req('DELETE','/api/posts/'+id)
 check('删除文章',r.status===200&&r.data.removed===id)
 // 删媒体
 r=await req('DELETE','/api/media/'+media.split('/').pop())
 check('删除媒体',r.status===200)
 // 收尾核对
 r=await req('GET','/api/state')
 check('state 回到基线',r.data.posts.length===base)
 const fails=results.filter(x=>!x[1]).length
 console.log(fails?fails+' FAILED':'ALL '+results.length+' PASSED')
 process.exit(fails?1:0)
})().catch(e=>{console.error(e);process.exit(1)})