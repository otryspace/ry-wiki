import {useCallback,useMemo,useState} from 'react'
import {Pressable,ScrollView,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {router,useFocusEffect} from 'expo-router'
import {reason} from '../../api'
import {useWiki} from '../../session'
import {date,thumbnail,publicList,Post} from '../../library'
import {offline,cachePosts,progressList,Progress} from '../../reading'
import {useSaved} from '../../storage'
import {s,Tabs} from '../../ui'
import samples from '../../examples.json'
const examples=samples.map(p=>({...p}))

export default function Shelf(){
  const {api,c,select}=useWiki()
  const [group,setGroup]=useState('收藏')
  const {ids}=useSaved(api.base)
  const [rows,setRows]=useState<Post[]>([])
  const [history,setHistory]=useState<Progress[]>([])
  const [error,setError]=useState('')
  const load=useCallback(async()=>{
    offline(api.base).then(setRows).catch(()=>{})
    progressList(api.base).then(setHistory).catch(()=>{})
    try{
      const data=await api.state()
      const list=publicList(data.posts,examples,data.samples,true)
      setRows(old=>{
        const merged=[...old]
        for(const p of list)if(!merged.some(q=>q.id===p.id))merged.push(p)
        return merged
      })
      cachePosts(api.base,list).catch(()=>{})
      setError('')
    }catch(e){setError(reason(e))}
  },[api])
  useFocusEffect(useCallback(()=>{load()},[load]))
  const map=useMemo(()=>new Map(rows.map(p=>[p.id,p])),[rows])
  function open(id:string){
    const p=map.get(id)
    if(!p)return
    select(p)
    router.push({pathname:'/read',params:{id}})
  }
  const items=group==='收藏'
    ? ids.map(id=>({p:map.get(id),note:''}))
    : group==='离线'
      ? rows.filter(p=>p.published).map(p=>({p,note:'离线'}))
      : history.map(q=>({p:map.get(q.id),note:'读到 '+q.v+'%'}))
  return <ScrollView contentContainerStyle={[s.page,{gap:14}]}>
    <Text style={{fontSize:22,fontWeight:'800',letterSpacing:2,color:c.ink}}>书架</Text>
    <Tabs values={['收藏','离线','历史']} value={group} onPick={setGroup}/>
    {error&&<Text style={{color:c.danger}}>{error}</Text>}
    {items.filter(x=>x.p).map(({p,note})=><Row key={p!.id} p={p!} note={note} onOpen={open}/>)}
    {!items.filter(x=>x.p).length&&<Text style={[s.hint,{color:c.mute,paddingTop:8}]}>
      {group==='收藏'?'还没有收藏。打开一篇手记，点击「收藏」就能出现在这里。'
        :group==='离线'?'还没有离线正文。阅读页点「保存离线正文」即可。'
        :'还没有阅读记录。'}
    </Text>}
  </ScrollView>
}
function Row({p,note,onOpen}:{p:Post,note:string,onOpen:(id:string)=>void}){
  const {api,c,art}=useWiki()
  const thumb=thumbnail(p)
  return <Pressable onPress={()=>onOpen(p.id)}
    style={({pressed})=>[s.card,s.row,{gap:14,borderColor:c.line,backgroundColor:pressed?c.soft:c.paper}]}>
    <View style={{flex:1,gap:5}}>
      <Text style={{fontSize:12,color:c.accent,fontWeight:'600'}}>{p.type} · {date(p.updated)}{note?' · '+note:''}</Text>
      <Text numberOfLines={2} style={[s.title,{color:c.ink}]}>{p.title}</Text>
      <Text numberOfLines={2} style={[s.hint,{color:c.sub}]}>{p.summary||p.body}</Text>
    </View>
    <Image source={thumb?{uri:api.mediaUrl(thumb)}:art.covers[p.cover%6]} style={s.thumb} contentFit="cover"/>
  </Pressable>
}