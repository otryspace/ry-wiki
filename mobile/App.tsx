import React,{useCallback,useEffect,useMemo,useState} from 'react'
import {ActivityIndicator,StatusBar,View} from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import {useColorScheme} from 'react-native'
import {SafeAreaProvider,useSafeAreaInsets} from 'react-native-safe-area-context'
import {makeApi,Post} from './src/api'
import {colors} from './src/theme'
import {Feed} from './src/screens/Feed'
import {Read} from './src/screens/Read'
import {Write} from './src/screens/Write'
import {Settings} from './src/screens/Settings'

const KEY='ry-app:v1'
type Screen='feed'|'read'|'write'|'settings'

function Inner(){
 const scheme=useColorScheme()
 const insets=useSafeAreaInsets()
 const [cfg,setCfg]=useState<{site:string,token:string|null,dark:boolean,auto:boolean}|null>(null)
 const [view,setView]=useState<Screen>('feed')
 const [reading,setReading]=useState<Post|null>(null)
 const [editing,setEditing]=useState<Post|undefined>(undefined)
 const [tick,setTick]=useState(0)

 useEffect(()=>{
  AsyncStorage.getItem(KEY).then(raw=>{
   if(raw){const v=JSON.parse(raw);setCfg({site:v.site||'https://ry.wiki',token:v.token??null,dark:!!v.dark,auto:v.auto!==false})}
   else setCfg({site:'https://ry.wiki',token:null,dark:scheme==='dark',auto:true})
  }).catch(()=>setCfg({site:'https://ry.wiki',token:null,dark:scheme==='dark',auto:true}))
 },[])
 const persist=useCallback((next:{site:string,token:string|null,dark:boolean,auto:boolean})=>{
  setCfg(next)
  AsyncStorage.setItem(KEY,JSON.stringify(next)).catch(()=>{})
 },[])
 const api=useMemo(()=>cfg?makeApi(cfg.site,()=>Promise.resolve(cfg.token)):null,[cfg?.site,cfg?.token])

 if(!cfg||!api)return <View style={{flex:1,backgroundColor:colors(scheme==='dark').bg,alignItems:'center',justifyContent:'center'}}>
  <ActivityIndicator color={colors(scheme==='dark').accent}/>
 </View>

 const dark=cfg.auto?scheme==='dark':cfg.dark
 const c=colors(dark)
 const onChanged=()=>setTick(t=>t+1)

 return <View style={{flex:1,backgroundColor:c.bg,paddingTop:insets.top}}>
  <StatusBar/>
  {view==='feed'&&<Feed
   api={api} dark={dark} token={cfg.token}
   onOpen={p=>{setReading(p);setView('read')}}
   onWrite={()=>{setEditing(undefined);setView('write')}}
   onSettings={()=>setView('settings')}
   onReload={onChanged}
  />}
  {view==='read'&&reading&&<Read
   api={api} post={reading} dark={dark} token={cfg.token} hasToken={!!cfg.token}
   onBack={()=>setView('feed')}
   onEdit={()=>{setEditing(reading);setView('write')}}
   onChanged={onChanged}
  />}
  {view==='write'&&<Write
   api={api} post={editing} dark={dark}
   onBack={()=>setView(editing?'read':'feed')}
   onSaved={()=>{onChanged();setView(editing?'read':'feed')}}
  />}
  {view==='settings'&&<Settings
   api={api} dark={dark} site={cfg.site} token={cfg.token}
   onChange={(site,token)=>persist({...cfg,site,token})}
   onToggleDark={()=>{if(cfg.auto)persist({...cfg,dark:!dark,auto:false});else persist({...cfg,dark:!cfg.dark})}}
   onEdit={p=>{setEditing(p);setReading(p);setView('write')}}
   onDeleted={onChanged}
  />}
 </View>
}

export default function App(){
 return <SafeAreaProvider><Inner/></SafeAreaProvider>
}