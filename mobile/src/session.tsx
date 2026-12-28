import React,{createContext,useContext,useEffect,useMemo,useState} from 'react'
import {ActivityIndicator,Alert,useColorScheme,View} from 'react-native'
import {router} from 'expo-router'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import {Account,Api,home,makeApi,origin,Post} from './api'
import {artwork,colors,Colors} from './theme'
import {expo} from '../app.json'

export const version=expo.version+' 内测'
const prefsKey='ry-app:v1'
const authKey='ry.author.v2'
const guestKey='ry-app:guest'
type Config={site:string,token:string|null,mode:'系统'|'浅色'|'深色',cat:boolean}
type Look=Pick<Config,'mode'|'cat'>
const initial:Config={site:home,token:null,mode:'系统',cat:false}
async function storePrefs({site,cat,mode}:Config){
  await AsyncStorage.setItem(prefsKey,JSON.stringify({site,cat,mode}))
}
async function storeKey(site:string,token:string|null){
  if(token) await SecureStore.setItemAsync(authKey,JSON.stringify({site,token}))
  else await SecureStore.deleteItemAsync(authKey)
}
async function restore():Promise<Config>{
  const old=JSON.parse(await AsyncStorage.getItem(prefsKey)||'{}')
  const site=origin(old.site||home)
  const mode=old.mode??(old.auto===false?(old.dark?'深色':'浅色'):'系统')
  let saved=JSON.parse(await SecureStore.getItemAsync(authKey)||'{}')
  if(old.token && !saved.token){
    await storeKey(site,old.token)
    saved={site,token:old.token}
  }
  const cfg={site,cat:!!old.cat,mode,token:saved.site===site?saved.token:null}
  if('token' in old)await storePrefs(cfg)
  return cfg
}

type Session=Look & {
  api:Api,c:Colors,art:typeof artwork[number],dark:boolean,author:boolean,
  changeLook:(value:Partial<Look>)=>void,connect:(site:string,token:string|null)=>Promise<void>,
  selected?:Post,select:(post?:Post)=>void,
  account:Account|null,authed:boolean,guest:boolean,
  signIn:(token:string,account:Account)=>Promise<void>,
  signOut:()=>Promise<void>,visitAsGuest:()=>Promise<void>
}
const Context=createContext<Session|null>(null)
export function useWiki(){
  const value=useContext(Context)
  if(!value)throw Error('请在站点内打开此页')
  return value
}
export function back(){
  if(router.canGoBack()) router.back()
  else router.replace('/')
}
export function WikiProvider({children}:{children:React.ReactNode}){
  const scheme=useColorScheme()
  const [cfg,setCfg]=useState<Config|null>(null)
  const [selected,select]=useState<Post>()
  const [account,setAccount]=useState<Account|null>(null)
  const [guest,setGuest]=useState(false)
  useEffect(()=>{
    restore().then(async cfg=>{
      setCfg(cfg)
      if(cfg.token){
        try{
          const data=await makeApi(cfg.site,cfg.token).me()
          setAccount(data.account)
        }catch(e){
          // 只有令牌确实失效才退回欢迎页；网络问题保留会话
          if(/令牌|会话/.test(String(e instanceof Error?e.message:''))){
            await storeKey(cfg.site,null)
            setCfg({...cfg,token:null})
          }
        }
      }else setGuest((await AsyncStorage.getItem(guestKey))==='1')
    }).catch(()=>{
      Alert.alert('无法读取设置','已进入访客模式，请重新连接站点。')
      setCfg(initial)
    })
  },[])
  const {site,token,cat,mode}=cfg||initial
  const api=useMemo(()=>makeApi(site,token),[site,token])
  const dark=mode==='系统'?scheme==='dark':mode==='深色'
  const c=colors(dark,cat)
  if(!cfg)return <View style={{flex:1,backgroundColor:c.bg,justifyContent:'center'}}><ActivityIndicator color={c.accent}/></View>
  function changeLook(value:Partial<Look>){
    const next={site,token,cat,mode,...value}
    setCfg(next)
    storePrefs(next).catch(()=>Alert.alert('外观暂时无法保存'))
  }
  async function connect(nextSite:string,nextToken:string|null){
    const next={site:nextSite,token:nextToken,cat,mode}
    await storeKey(nextSite,nextToken)
    await storePrefs(next)
    select(undefined)
    setCfg(next)
    if(!nextToken)setAccount(null)
  }
  async function signIn(nextToken:string,nextAccount:Account){
    await storeKey(site,nextToken)
    await AsyncStorage.setItem(guestKey,'0')
    select(undefined)
    setCfg({site,token:nextToken,cat,mode})
    setAccount(nextAccount)
    setGuest(false)
  }
  async function signOut(){
    if(token)makeApi(site,token).logout().catch(()=>{})
    await connect(site,null)
  }
  async function visitAsGuest(){
    await AsyncStorage.setItem(guestKey,'1')
    setGuest(true)
  }
  return <Context.Provider value={{api,c,art:artwork[+cat],dark,author:!!token,cat,mode,changeLook,connect,selected,select,
    account,authed:!!(token||guest),guest,signIn,signOut,visitAsGuest}}>{children}</Context.Provider>
}
