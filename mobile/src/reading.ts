import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import {makeApi} from './api'
import {Post,savedChanges,reconcileOffline} from './library'

const syncKey='ry.shelf.v1'
const offlineKey=(site:string)=>'ry:offline:v1:'+encodeURIComponent(site)
const progressKey=(site:string,id:string)=>'ry:progress:v1:'+encodeURIComponent(site)+':'+id
export type Progress={id:string,v:number,at:number}
const readValue=(raw:string|null)=>{
  if(!raw)return 0
  try{
    const p=JSON.parse(raw)
    return typeof p==='object'&&p?Math.min(100,Math.max(0,Math.round(Number(p.v)||0))):Number(raw)||0
  }catch{return Number(raw)||0}
}
export const getProgress=async(site:string,id:string)=>readValue(await AsyncStorage.getItem(progressKey(site,id)))
export const putProgress=(site:string,id:string,v:number)=>AsyncStorage.setItem(progressKey(site,id),JSON.stringify({v,at:Date.now()}))
export async function progressList(site:string):Promise<Progress[]>{
  const pre='ry:progress:v1:'+encodeURIComponent(site)+':'
  const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(pre)&&k.length>pre.length)
  const out:Progress[]=[]
  for(const k of keys){
    const raw=await AsyncStorage.getItem(k)
    let at=0
    try{const p=JSON.parse(raw||'');if(typeof p==='object'&&p)at=Number(p.at)||0}catch{}
    const v=readValue(raw)
    if(v>0)out.push({id:k.slice(pre.length),v,at})
  }
  return out.sort((a,b)=>b.at-a.at)
}
export async function offline(site:string):Promise<Post[]>{
 const list=JSON.parse(await AsyncStorage.getItem(offlineKey(site))||'[]')
 return Array.isArray(list)?list.filter(p=>p?.published===true):[]
}
let tasks=Promise.resolve(),network=Promise.resolve()
function serial<T>(fn:()=>Promise<T>){
 const result=tasks.then(fn)
 tasks=result.then(()=>{},()=>{})
 return result
}
export function cachePosts(site:string,posts:Post[]|Post){
 return serial(async()=>{
  const entries=await offline(site)
  const rows=Array.isArray(posts)?reconcileOffline(entries,posts):
    entries.some(p=>p.id===posts.id)?entries.filter(p=>p.id!==posts.id):[posts,...entries]
  await AsyncStorage.setItem(offlineKey(site),JSON.stringify(rows))
  return rows
 })
}
export async function paired(site:string){
 const pair=JSON.parse(await SecureStore.getItemAsync(syncKey)||'null')
 return pair?.site===site?String(pair.code):''
}
export async function unlink(){
 await SecureStore.deleteItemAsync(syncKey)
}
export const savedKey=(site:string)=>'ry:saved:v1:'+encodeURIComponent(site)
export function syncSaved(site:string,code?:string){
 const job=network.then(async()=>{
  const key=savedKey(site),last=key+':previous'
  const secret=code||await paired(site)
  if(!secret)return
  if(!/^ry_[\w-]{32}$/.test(secret))throw Error('请填写网页后台生成的收藏同步码')
  const ids:string[]=JSON.parse(await AsyncStorage.getItem(key)||'[]')
  const before:string[]=code?[]:JSON.parse(await AsyncStorage.getItem(last)||'[]')
  const result=await makeApi(site,secret).sync(savedChanges(before,ids))
  if(!Array.isArray(result.ids))throw Error('站点尚未支持同步')
  if(code)await SecureStore.setItemAsync(syncKey,JSON.stringify({site,code}))
  if(await paired(site)!==secret)return
  const latest=JSON.parse(await AsyncStorage.getItem(key)||'[]')
  const merged=new Set(result.ids)
  for(const op of savedChanges(ids,latest)){
   if(op.saved)merged.add(op.id)
   else merged.delete(op.id)
  }
  await AsyncStorage.setItem(key,JSON.stringify([...merged]))
  await AsyncStorage.setItem(last,JSON.stringify(result.ids))
  return [...merged]
 })
 network=job.then(()=>{},()=>{})
 return job
}
