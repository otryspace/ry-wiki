import {useCallback,useMemo,useState} from 'react'
import {Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {Image} from 'expo-image'
import {router,useFocusEffect} from 'expo-router'
import {WikiState,reason} from '../../api'
import {useWiki} from '../../session'
import {date,createIndex,publicList,thumbnail,Post} from '../../library'
import {offline,cachePosts,progressList,Progress} from '../../reading'
import {drafts} from '../../storage'
import {s} from '../../ui'
import samples from '../../examples.json'
const examples=samples.map(p=>({...p}))

function Row({p,note,open}:{p:Post,note?:string,open:()=>void}){
  const {api,c,art,select}=useWiki()
  const thumb=thumbnail(p)
  return <Pressable onPress={()=>{select(p);open()}}
    style={({pressed})=>[s.card,s.row,{gap:14,borderColor:c.line,backgroundColor:pressed?c.soft:c.paper}]}>
    <View style={{flex:1,gap:5}}>
      <Text style={{fontSize:12,color:c.accent,fontWeight:'600'}}>{p.type} · {date(p.updated)}{note?' · '+note:''}</Text>
      <Text numberOfLines={2} style={[s.title,{color:c.ink}]}>{p.title}</Text>
      <Text numberOfLines={2} style={[s.hint,{color:c.sub}]}>{p.summary||p.body}</Text>
    </View>
    <Image source={thumb?{uri:api.mediaUrl(thumb)}:art.covers[p.cover%6]} style={s.thumb} contentFit="cover"/>
  </Pressable>
}

export default function Today(){
  const {api,c,author,select}=useWiki()
  const [state,setState]=useState<WikiState>()
  const [pool,setPool]=useState<Post[]>([])
  const [progress,setProgress]=useState<Progress[]>([])
  const [boxes,setBoxes]=useState(0)
  const [query,setQuery]=useState('')
  const [error,setError]=useState('')
  const load=useCallback(async()=>{
    offline(api.base).then(rows=>setPool(rows)).catch(()=>{})
    progressList(api.base).then(setProgress).catch(()=>{})
    drafts(api.base).then(rows=>setBoxes(rows.length)).catch(()=>{})
    try{
      const data=await api.state()
      setState(data);setError('')
      const list=publicList(data.posts,examples,data.samples,true)
      setPool(old=>{
        const merged=[...list]
        for(const p of old)if(!merged.some(q=>q.id===p.id))merged.push(p)
        return merged
      })
      cachePosts(api.base,list).catch(()=>{})
    }catch(e){setError(reason(e))}
  },[api])
  useFocusEffect(useCallback(()=>{load()},[load]))
  const index=useMemo(()=>createIndex(pool),[pool])
  const results=useMemo(()=>query.trim()?index.search(query).slice(0,12):[],[query,index])
  const reading=useMemo(()=>{
    const map=new Map(pool.map(p=>[p.id,p]))
    return progress.slice(0,3).map(q=>({...q,post:map.get(q.id)})).filter(q=>q.post)
  },[progress,pool])
  const recent=useMemo(()=>pool.filter(p=>p.published).slice(0,5),[pool])
  function randomPick(){
    const options=pool.filter(p=>p.published)
    if(!options.length)return
    const pick=options[Math.floor(Math.random()*options.length)]
    select(pick)
    router.push({pathname:'/read',params:{id:pick.id}})
  }
  function openDesk(){router.push('/desk')}
  return <ScrollView contentContainerStyle={[s.page,{gap:16}]} refreshControl={undefined}>
    <View style={s.row}>
      <Text style={{flex:1,fontSize:22,fontWeight:'800',letterSpacing:2,color:c.ink}}>今天</Text>
      {author&&<Pressable onPress={openDesk}><Text style={{color:c.accent,fontWeight:'600'}}>写作台</Text></Pressable>}
    </View>
    <TextInput value={query} onChangeText={setQuery} placeholder="搜索标题、摘要和正文" clearButtonMode="while-editing"
      placeholderTextColor={c.mute} style={[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]} returnKeyType="search"/>
    {error&&<View style={s.row}><Text style={{flex:1,color:c.danger}}>{error}</Text><Pressable onPress={load}><Text style={{color:c.accent}}>重试</Text></Pressable></View>}
    {query.trim()?<>
      <Text style={[s.section,{color:c.ink}]}>找到 {results.length} 条</Text>
      {results.map(p=><Row key={p.id} p={p} open={()=>router.push({pathname:'/read',params:{id:p.id}})}/>)}
      {!results.length&&<Text style={[s.hint,{color:c.mute}]}>没有匹配的内容</Text>}
    </>:<>
      {reading.length>0&&<>
        <Text style={[s.section,{color:c.ink}]}>继续读</Text>
        {reading.map(q=><Row key={q.id} p={q.post!} note={'读到 '+q.v+'%'} open={()=>router.push({pathname:'/read',params:{id:q.id}})}/>)}
      </>}
      <View style={s.row}>
        <Text style={[s.section,{flex:1,color:c.ink}]}>最近</Text>
        {boxes>0&&<Pressable onPress={()=>router.push('/capture')}><Text style={{color:c.accent,fontWeight:'600'}}>收件箱 {boxes} ✎</Text></Pressable>}
      </View>
      {recent.map(p=><Row key={p.id} p={p} open={()=>router.push({pathname:'/read',params:{id:p.id}})}/>)}
      {!recent.length&&!state&&<Text style={[s.hint,{color:c.mute}]}>正在翻开手记…</Text>}
      <Pressable onPress={randomPick} style={[s.card,{borderColor:c.line,backgroundColor:c.soft,alignItems:'center'}]}>
        <Text style={{color:c.accent,fontWeight:'700'}}>🎲 随机回顾一篇旧笔记</Text>
      </Pressable>
    </>}
  </ScrollView>
}