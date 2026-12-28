import AsyncStorage from '@react-native-async-storage/async-storage'
import {useCallback,useState} from 'react'
import {useFocusEffect} from 'expo-router'
import {Alert} from 'react-native'
import {syncSaved} from './reading'
import {Post,toggleSaved} from './library'

export type LocalDraft={key:string,post:Post,modified:number}
const prefix=(site:string)=>'ry:drafts:v1:'+encodeURIComponent(site)+':'
let pending=Promise.resolve()
function queue(job:()=>Promise<void>){
  const done=pending.then(job)
  pending=done.catch(()=>{})
  return done
}
export function writeDraft(site:string,key:string,post:Post){
  const encoded=JSON.stringify({key,post,modified:Date.now()})
  return queue(()=>AsyncStorage.setItem(prefix(site)+key,encoded))
}
export function forgetDraft(site:string,key:string){
  return queue(()=>AsyncStorage.removeItem(prefix(site)+key))
}
export async function drafts(site:string):Promise<LocalDraft[]>{
  await pending
  const keys=(await AsyncStorage.getAllKeys()).filter(k=>k.startsWith(prefix(site)))
  if(!keys.length)return []
  const values=await AsyncStorage.getMany(keys)
  const list:LocalDraft[]=[]
  for(const value of Object.values(values)){
    if(!value)continue
    const draft=JSON.parse(value)
    if(draft.post&&draft.key)list.push(draft)
  }
  return list.sort((a,b)=>b.modified-a.modified)
}
export function useSaved(site:string){
  const key='ry:saved:v1:'+encodeURIComponent(site)
  const [value,set]=useState<{key:string,ids:string[]}>()
  const ids=value?.key===key?value.ids:[]
  useFocusEffect(useCallback(()=>{
    let active=true
    pending.then(()=>AsyncStorage.getItem(key)).then(raw=>{
      const data=JSON.parse(raw||'[]')
      if(active)set({key,ids:Array.isArray(data)?data:[]})
    }).catch(()=>Alert.alert('无法读取本机收藏'))
    return ()=>{active=false}
  },[key]))
  const [syncError,report]=useState(false)
  useFocusEffect(useCallback(()=>{
    let active=true
    pending.then(()=>syncSaved(site)).then(ids=>{
      if(active){report(false);if(ids)set({key,ids})}
    }).catch(()=>{if(active)report(true)})
    return ()=>{active=false}
  },[key,site]))
  function toggle(id:string){
    if(value?.key!==key)return
    const next=toggleSaved(ids,id)
    set({key,ids:next})
    queue(()=>AsyncStorage.setItem(key,JSON.stringify(next))).then(()=>{
      syncSaved(site).then(()=>report(false)).catch(()=>report(true))
    },()=>{
      set({key,ids})
      Alert.alert('无法保存收藏')
    })
  }
  return {ids,toggle,syncError}
}
