import {useCallback,useRef,useState} from 'react'
import {FlatList,Pressable,Text,TextInput,View,StyleSheet} from 'react-native'
import {Image} from 'expo-image'
import {router,useFocusEffect} from 'expo-router'
import {Post,reason,WikiState} from '../api'
import {useWiki,version} from '../session'
import {date,types} from '../theme'
import {Button,s,Tabs} from '../ui'
import examples from '../examples.json'

export default function Feed(){
  const {api}=useWiki()
  return <Timeline key={api.base}/>
}

function Timeline(){
  const {api,c,author,art,select}=useWiki()
  const [state,setState]=useState<WikiState>()
  const [refreshing,setRefreshing]=useState(false)
  const [error,setError]=useState('')
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('全部')
  const generation=useRef(0)
  const load=useCallback(async()=>{
    const id=++generation.current
    setRefreshing(true)
    try {
      const data=await api.state()
      if(id===generation.current){setState(data);setError('')}
    } catch(e){if(id===generation.current)setError(reason(e))}
    finally{if(id===generation.current)setRefreshing(false)}
  },[api])
  useFocusEffect(useCallback(()=>{
    load()
    return ()=>{generation.current++}
  },[load]))
  const demo=state?.samples===true && state.posts.length===0
  const list:Post[]=demo?examples:state?.posts||[]
  const needle=query.trim().toLowerCase()
  const results=list.filter(p=>(category==='全部'||p.type===category)
    && (!needle||[p.title,p.summary,p.body].some(v=>v.toLowerCase().includes(needle))))
  return <>
    <View style={[s.row,{paddingHorizontal:18,paddingVertical:10}]}>
      <Text style={{flex:1,fontSize:21,fontWeight:'800',letterSpacing:2,color:c.ink}}>日影手记</Text>
      {author&&<Button text="＋ 写作" filled onPress={()=>{select(undefined);router.push('/write')}}/>}
      <Button text={author?'我的':'设置'} onPress={()=>router.push('/settings')}/>
    </View>
    <FlatList data={results} keyExtractor={p=>p.id} contentContainerStyle={[s.page,{paddingTop:6}]}
      refreshing={refreshing} onRefresh={load} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
      ListHeaderComponent={<View style={{gap:14}}>
        <View style={[s.hero,{backgroundColor:c.soft}]}>
          <Image source={art.hero} contentFit="cover" style={StyleSheet.absoluteFill}/>
          <View style={{padding:16,backgroundColor:'rgba(18,32,50,0.44)'}}>
            <Text style={{color:'white',fontSize:19,fontWeight:'700'}}>{state?.profile.name||'RY'} 的个人 Wiki</Text>
            <Text style={{color:'white',lineHeight:20,marginTop:4,fontSize:13}} numberOfLines={3}>{state?.profile.intro||'记录技术与生活，收藏灵感闪过的瞬间。'}</Text>
          </View>
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder="搜索标题、摘要和正文" clearButtonMode="while-editing"
          placeholderTextColor={c.mute} style={[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]} returnKeyType="search"/>
        <Tabs values={['全部',...types]} value={category} onPick={setCategory}/>
        {error?<View style={s.row}><Text style={{flex:1,color:c.danger}}>{error}</Text><Button text="重试" onPress={load}/></View>:null}
        {demo&&<Text style={{color:c.mute,fontSize:13}}>示例手记 · 第一篇正式内容发布后自动隐藏</Text>}
      </View>}
      ListEmptyComponent={<Text style={{textAlign:'center',color:c.mute,padding:18}}>
        {refreshing?'正在翻开手记…':!list.length?'暂无公开内容':'没有匹配的内容，试试别的关键词'}
      </Text>}
      ListFooterComponent={<Text style={{textAlign:'center',color:c.mute,fontSize:12,padding:12}}>日影手记   ·   {version}</Text>}
      renderItem={({item:p})=>{
        const thumb=p.media?.find(m=>m.type==='image')?.url||p.media?.[0]?.poster
        return <Pressable onPress={()=>{select(p);router.push({pathname:'/read',params:{id:p.id}})}}
          style={({pressed})=>[s.card,s.row,{gap:14,borderColor:c.line,backgroundColor:pressed?c.soft:c.paper}]}>
          <View style={{flex:1,gap:5}}>
            <Text style={{fontSize:12,color:c.accent,fontWeight:'600'}}>{p.type}   ·   {date(p.updated)}</Text>
            <Text numberOfLines={2} style={[s.title,{color:c.ink}]}>{p.title}</Text>
            <Text numberOfLines={2} style={[s.hint,{color:c.sub}]}>{p.summary||p.body}</Text>
          </View>
          <Image source={thumb?{uri:api.mediaUrl(thumb)}:art.covers[p.cover]} style={s.thumb} contentFit="cover"/>
        </Pressable>
      }}/>
  </>
}
