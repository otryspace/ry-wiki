// Run an isolated API instance and exercise the same requests the app sends.
'use strict'
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {once}=require('node:events'),{randomBytes}=require('node:crypto')
const assert=require('node:assert/strict')
const work=path.resolve(__dirname,'../work')
fs.mkdirSync(work,{recursive:true})
const dir=fs.mkdtempSync(path.join(work,'api-test-'))
const key=randomBytes(32).toString('hex')
fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify({token:key}),{mode:0o600})
fs.copyFileSync(path.join(__dirname,'../api/server.cjs'),path.join(dir,'server.cjs'))
process.env.RY_PORT='0'
const server=require(path.join(dir,'server.cjs'))
async function run(){
 await once(server,'listening')
 const base='http://127.0.0.1:'+server.address().port+'/api/'
 const headers={Authorization:'Bearer '+key}
 async function call(method,endpoint,body,status=200,auth=true){
  const r=await fetch(base+endpoint,{method,headers:auth?headers:{},body:Buffer.isBuffer(body)?body:JSON.stringify(body)})
  assert.equal(r.status,status,method+' '+endpoint+' returned '+r.status)
  return r.json()
 }
 const pub=()=>call('GET','state',undefined,200,false)
 assert.equal((await call('GET','health',undefined,200,false)).version,1)
 assert.deepEqual((await pub()).posts,[])
 for(const [method,endpoint] of [['GET','posts'],['POST','posts'],['DELETE','posts/abc'],['POST','profile'],['PUT','uploads?name=x.png'],['GET','media'],['DELETE','media/x.png']]){
  await call(method,endpoint,undefined,401,false)
 }
 console.log('PASS public state and seven owner-only routes')
 const profile={name:'RY',intro:'一束光',about:'测试'}
 await call('POST','profile',profile)
 assert.deepEqual((await pub()).profile,profile)
 const bytes=fs.readFileSync(path.join(__dirname,'../public/0.webp'))
 await call('PUT','uploads?name=x.txt',bytes,415)
 await call('PUT','uploads?name=empty.webp',Buffer.alloc(0),400)
 await call('PUT','uploads?name=oversize.png',Buffer.alloc(20*1024*1024+1),413)
 assert.deepEqual((await call('GET','media')).media,[])
 const img=await call('PUT','uploads?name=x.webp',bytes)
 assert.equal(img.size,bytes.length)
 assert.deepEqual(fs.readFileSync(path.join(dir,'media',img.name)),bytes)
 assert.equal((await call('GET','media')).media.length,1)
 const post={title:'未发布的手记',body:'这条手记仅用于本机验证。',media:[img],type:'笔记',published:false}
 const draft=(await call('POST','posts',{post})).post
 assert.equal((await pub()).posts.length,0)
 assert.deepEqual((await call('GET','posts')).posts,[draft])
 const live=(await call('POST','posts',{post:{...draft,published:true}})).post
 assert.equal((await pub()).posts[0].media[0].url,img.url)
 await call('POST','posts',{post:draft},409)
 assert.deepEqual((await pub()).posts,[live])
 const hidden=(await call('POST','posts',{post:{...live,published:false,media:[]}})).post
 assert.equal(hidden.media,undefined)
 assert.deepEqual((await pub()).posts,[])
 await call('DELETE','posts/'+live.id)
 await call('POST','posts',{post:live},409)
 assert.deepEqual((await pub()).posts,[])
 await call('DELETE','media/'+img.name)
 assert.deepEqual((await call('GET','media')).media,[])
 console.log('PASS profile, binary upload, draft, release, stale edit, withdrawal, deletion')
 // Deliberately split a Chinese character across HTTP chunks.
 const data=Buffer.from(JSON.stringify({post:{...post,media:[],body:'日影'.repeat(22000)}}))
 const split=data.indexOf(Buffer.from('日影'))+1
 const value=await new Promise((resolve,reject)=>{
  const req=http.request(base+'posts',{method:'POST',headers},res=>{
   const parts=[]
   res.on('data',b=>parts.push(b))
   res.on('end',()=>resolve(JSON.parse(Buffer.concat(parts)).post))
  })
  req.on('error',reject)
  req.write(data.subarray(0,split))
  setTimeout(()=>req.end(data.subarray(split)),45)
 })
 assert.ok(value.body==='日影'.repeat(22000),'multibyte content was corrupted')
 await call('POST','posts',{post:{...post,body:'文'.repeat(110000)}},413)
 const options=await fetch(base+'uploads',{method:'OPTIONS'})
 assert.match(options.headers.get('access-control-allow-methods'),/PUT/)
 console.log('PASS UTF-8 across packets, payload limit, upload preflight')
 await require('./check-mobile-api.cjs')(base,key,bytes)
}
run().catch(err=>{console.error(err.message);process.exitCode=1}).finally(()=>{
 server.close()
 server.closeAllConnections()
 // Only remove files created by this invocation under work/api-test-*.
 if(path.dirname(dir)===work&&/^api-test-[a-zA-Z0-9]+$/.test(path.basename(dir)))
  fs.rmSync(dir,{recursive:true,force:true})
})
