import { File } from 'expo-file-system'
import { fetch as uploadFetch } from 'expo/fetch'

import type {Media,Post} from './library'
export type {Media,Post} from './library'
export type Profile = {name:string,intro:string,about:string}
export type Account = {id:string,name:string,role:'owner'|'writer',created:number}
export type WikiState = {libraryVersion?:number,profile:Profile,samples:boolean,posts:Post[]}
export type Api = ReturnType<typeof makeApi>
export const home = 'https://ry.wiki'
export const reason = (error:unknown) => error instanceof Error ? error.message : '网络异常，请稍后再试'

export function origin(value:string) {
  let url:URL
  try { url=new URL(value.trim()) } catch { throw Error('请输入完整的 HTTPS 站点地址') }
  if (url.protocol!=='https:' || url.username || url.password || url.search || url.hash || url.pathname!=='/') {
    throw Error('请输入 HTTPS 站点根地址，例如 https://ry.wiki')
  }
  return url.origin
}

type Result = {ok:boolean,status:number,json():Promise<unknown>}
async function decode<T>(r:Result):Promise<T> {
  const body=await r.json().catch(()=>null)
  if (r.status===401) throw Error('访问令牌无效，请在设置里重新连接')
  if (r.status===409) throw Object.assign(Error((body as {error?:string})?.error||'请刷新原稿'),{name:'Conflict'})
  if (r.status===413) throw Error('内容过大，请减小文件或正文大小')
  if (!r.ok) throw Error((body as {error?:string})?.error || '请求失败（'+r.status+'）')
  if (!body || typeof body!=='object') throw Error('站点未返回可用的手记数据')
  return body as T
}

export function makeApi(site:string,token:string|null) {
  const base=origin(site)
  const headers=()=>{
    if (!token) throw Error('写作前，请先在设置里验证访问令牌')
    return {Authorization:'Bearer '+token}
  }
  async function request<T>(path:string,method='GET',body?:unknown,retry=true):Promise<T> {
    const controller=new AbortController()
    const stop=setTimeout(()=>controller.abort(),20000)
    try {
      const r=await fetch(base+'/api/'+path,{
        method,signal:controller.signal,
        headers:{...(path==='state'?{}:headers()),'Content-Type':'application/json; charset=utf-8'},
        body:body===undefined?undefined:JSON.stringify(body)
      })
      return await decode<T>(r)
    } catch(e){
      if(method==='GET'&&retry&&(e instanceof TypeError||controller.signal.aborted)){
        await new Promise(resolve=>setTimeout(resolve,750))
        return request<T>(path,method,body,false)
      }
      if(controller.signal.aborted||e instanceof TypeError)throw Error('网络暂不可用，请检查连接后重试')
      throw e
    } finally {clearTimeout(stop)}
  }
  return {
    base,
    mediaUrl:(url:string)=>url.startsWith('/media/') ? base+url : url,
    async accountRequest<T>(path:string,body?:Record<string,string>):Promise<T>{
      const controller=new AbortController(),stop=setTimeout(()=>controller.abort(),20000)
      try{
        const r=await fetch(base+'/api/accounts/'+path,{
          method:body?'POST':'GET',signal:controller.signal,
          headers:{'Content-Type':'application/json; charset=utf-8',...(token?{Authorization:'Bearer '+token}:{})},
          body:body?JSON.stringify(body):undefined
        })
        return await decode<T>(r)
      }catch(e){
        if(controller.signal.aborted||e instanceof TypeError)throw Error('网络暂不可用，请检查连接后重试')
        throw e
      }finally{clearTimeout(stop)}
    },
    register(name:string,password:string,invite=''){return this.accountRequest<{token:string,account:Account}>('register',{name,password,invite})},
    login(name:string,password:string){return this.accountRequest<{token:string,account:Account}>('login',{name,password})},
    me(){return this.accountRequest<{account:Account,invites?:{code:string,created:number,uses:number,revoked?:boolean}[]}>('me')},
    logout(){return this.accountRequest<{ok:boolean}>('logout',{})},
    changePassword(current:string,next:string){return this.accountRequest<{ok:boolean}>('password',{current,next})},
    async state(){
      const data=await request<WikiState>('state')
      if (!Array.isArray(data.posts) || !data.profile?.name) throw Error('请确认这是日影手记的站点地址')
      return {...data,posts:data.posts.filter(p=>p.published===true)}
    },
    async posts(){
      const data=await request<{posts:Post[]}>('posts')
      if (!Array.isArray(data.posts)) throw Error('无法读取写作列表')
      return data.posts
    },
    save:(post:Partial<Post>&{title:string,body:string})=>request<{post:Post,posts:Post[]}>('posts','POST',{post}),
    remove:(id:string,updated?:number)=>request<{removed:string}>('posts/'+encodeURIComponent(id)+(updated?'?updated='+updated:''),'DELETE'),
    sync:(changes:{id:string,saved:boolean}[])=>request<{ids:string[]}>('shelf','POST',{changes}),
    saveProfile:(profile:Profile)=>request<{profile:Profile}>('profile','POST',profile),
    async upload(asset:{uri:string,fileName?:string|null,mimeType?:string|null}) {
      const file=new File(asset.uri)
      const mime=asset.mimeType||file.type||'application/octet-stream'
      const ext=(file.extension || asset.fileName?.match(/\.[^.]+$/)?.[0] || '.'+mime.split('/')[1]).toLowerCase()
        .replace('.quicktime','.mov')
      if (!/^\.(jpg|jpeg|png|webp|gif|avif|heic|mp4|m4v|mov|webm)$/.test(ext)) throw Error('暂不支持这种媒体格式')
      const max=/^\.(mp4|m4v|mov|webm)$/.test(ext)?200:20
      if (!file.size || file.size>max*1048576) throw Error('文件为空或超过 '+max+' MB')
      const ctrl=new AbortController(),stop=setTimeout(()=>ctrl.abort(),180000)
      try{
      const r=await uploadFetch(base+'/api/uploads?name=media'+ext,{
        method:'PUT',signal:ctrl.signal, headers:{...headers(),'Content-Type':mime},body:file
      })
      const {url,type,poster}=await decode<Media>(r)
      if (!url?.startsWith('/media/')) throw Error('上传失败，请重试')
      return {url,type,poster}
      }finally{clearTimeout(stop)}
    }
  }
}
