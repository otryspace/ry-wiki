export type Media={url:string,type:'image'|'video',poster?:string}
export type Post={
 id:string,cover:number,type:string,title:string,summary:string,body:string,
 url:string,published:boolean,updated:number,media?:Media[]
}
export type Profile={name:string,intro:string,about:string}
export type WikiState={profile:Profile,samples:boolean,posts:Post[]}
export type UploadResult={url:string,name:string,size:number,type:'image'|'video',mime:string,poster?:string}

export type Api=ReturnType<typeof makeApi>

export function makeApi(site:string,getToken:()=>Promise<string|null>){
 const base=site.replace(/\/+$/,'')
 async function json(r:Response){
  let data:any=null
  try{data=await r.json()}catch{}
  if(!r.ok)throw Error((data&&data.error)||('请求失败（'+r.status+'）'))
  return data
 }
 async function auth(method:string,path:string,body?:unknown){
  const token=await getToken()
  if(!token)throw Error('还没有设置访问令牌，去「设置」里填一下')
  const r=await fetch(base+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json; charset=utf-8'},body:body===undefined?undefined:JSON.stringify(body)})
  return json(r)
 }
 return {
  base,
  /** 公开读：已发布内容 */
  state():Promise<WikiState>{return fetch(base+'/api/state').then(json)},
  /** 全部文章（含草稿），需要令牌 */
  posts():Promise<{posts:Post[]}>{return auth('GET','/api/posts')},
  /** 新建或更新文章 */
  save(post:Partial<Post>&{title:string,body:string}):Promise<{post:Post,posts:Post[]}>{
   return auth('POST','/api/posts',{post})
  },
  remove(id:string):Promise<{removed:string}>{return auth('DELETE','/api/posts/'+id)},
  saveProfile(p:Profile):Promise<{profile:Profile}>{return auth('POST','/api/profile',p)},
  /** 上传媒体：RN 的 fetch 支持 {uri} 二进制体 */
  upload(asset:{uri:string,name?:string,mimeType?:string,width?:number,height?:number}):Promise<UploadResult>{
   const mime=asset.mimeType||'application/octet-stream'
   const ext=(mime.split('/')[1]||'bin').replace(';charset=utf-8','')
   const name=asset.name||('media.'+ext)
   return fetch(base+'/api/uploads?name='+encodeURIComponent(name),{
    method:'PUT',
    headers:{'Content-Type':mime},
    body:{uri:asset.uri,name,type:mime} as any
   }).then(json)
  }
 }
}