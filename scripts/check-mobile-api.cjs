'use strict'
// Use the mobile TypeScript implementation with an in-memory File adapter and a loopback API.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {transformSync}=require('esbuild')
const code=transformSync(fs.readFileSync('mobile/src/api.ts','utf8'),{loader:'ts',format:'cjs'}).code
module.exports=async function checkClient(base,token,bytes){
 const site='https://ry.wiki'
 let uploadCalled=false
 const request=async(url,init)=>{
  assert.ok(url.startsWith(site+'/api/'))
  if(url.endsWith('/state')) assert.equal(init.headers.Authorization,undefined)
  else assert.equal(init.headers.Authorization,'Bearer '+token)
  if(init.method==='PUT'){
   assert.ok(init.body instanceof Blob)
   assert.equal(init.headers['Content-Type'],'image/webp')
   uploadCalled=true
  }
  return fetch(base+url.slice((site+'/api/').length),init)
 }
 class LocalFile extends Blob{
  constructor(){super([bytes],{type:'image/webp'});this.extension='.webp'}
 }
 const bundle={exports:{}}
 const modules={'expo-file-system':{File:LocalFile},'expo/fetch':{fetch:request}}
 new Function('module','exports','require','fetch',code)(bundle,bundle.exports,name=>modules[name],request)
 const {makeApi}=bundle.exports
 const author=makeApi(site+'/',token),guest=makeApi(site,null)
 assert.throws(()=>makeApi('http://ry.wiki',null))
 assert.throws(()=>makeApi('https://ry.wiki/other',null))
 await assert.rejects(guest.posts())
 const image=await author.upload({uri:'file:///sample.webp'})
 assert.ok(uploadCalled)
 const media=[image]
 const draft=(await author.save({title:'测试笔记',body:'移动端',type:'笔记',media,published:false})).post
 assert.equal((await guest.state()).posts.length,0)
 assert.equal((await author.posts())[0].id,draft.id)
 const saved=(await author.save({...draft,published:true})).post
 const page=(await guest.state()).posts[0]
 assert.equal(page.media[0].url,image.url)
 assert.equal(author.mediaUrl(image.url),site+image.url)
 assert.equal((await author.save({...saved,title:'再次修改'})).post.media[0].url,image.url)
 await assert.rejects(author.save({...saved,title:'过期修改'}),/其他设备/)
 await author.remove(saved.id)
 assert.equal((await guest.state()).posts.length,0)
 console.log('PASS mobile client contract with local File adapter, no network outside loopback')
}
