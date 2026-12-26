const CACHE='ry-wiki-0.0.1-v1'
const homes=['/','/manifest.webmanifest']
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(homes)).then(()=>self.skipWaiting()))
})
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys
    .filter(key=>key.startsWith('ry-wiki-')&&key!==CACHE)
    .map(key=>caches.delete(key)))).then(()=>self.clients.claim()))
})
self.addEventListener('fetch',event=>{
  const req=event.request,url=new URL(req.url)
  const asset=url.pathname.startsWith('/assets/')
  if(req.method!=='GET'||url.origin!==location.origin||req.headers.has('authorization')||
    (!asset&&!homes.includes(url.pathname))||url.search)return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    const cached=await cache.match(req)
    if(asset&&cached)return cached
    try{
      const response=await fetch(req)
      if(response.ok)await cache.put(req,response.clone()).catch(()=>{})
      return response
    }catch(error){
      if(cached)return cached
      throw error
    }
  })())
})
