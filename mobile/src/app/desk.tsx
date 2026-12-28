import {useCallback,useMemo,useState} from 'react'
import {Alert,Pressable,ScrollView,Text,View,TextInput} from 'react-native'
import {router,useFocusEffect} from 'expo-router'
import {useWiki} from '../session'
import {Post,reason} from '../api'
import {createIndex,date} from '../library'
import {drafts,forgetDraft,LocalDraft} from '../storage'
import {Bar,Button,s,Tabs} from '../ui'

export default function Desk(){
  const {author,api,c,select}=useWiki()
  const [device,setDevice]=useState<LocalDraft[]>([])
  const [server,setServer]=useState<Post[]>([])
  const [status,message]=useState('')
  const [mode,choose]=useState('本机')
  const [query,search]=useState('')
  const [attempt,retry]=useState(0)
  useFocusEffect(useCallback(()=>{
    if(!author)return
    let active=true
    drafts(api.base).then(rows=>{if(active)setDevice(rows)})
      .catch(()=>{if(active)Alert.alert('无法读取本机草稿')})
    message(attempt?'正在刷新…':'正在同步…')
    api.posts().then(rows=>{if(active){setServer(rows);message('')}})
      .catch(error=>{if(active)message(reason(error))})
    return ()=>{active=false}
  },[author,api,attempt]))
  const remoteIndex=useMemo(()=>createIndex(server),[server])
  const localIndex=useMemo(()=>createIndex(device.map(d=>d.post)),[device])
  if(!author)return <Bar title="请先验证作者身份"/>
  const rows=mode==='本机'?[]:remoteIndex.search(query).filter(p=>p.published===(mode==='已发布'))
  const matches=new Set(localIndex.search(query))
  const local=device.filter(d=>matches.has(d.post))
  function resume(d:LocalDraft){
    select(d.post)
    router.push({pathname:'/write',params:{draft:d.key}})
  }
  function remove(d:LocalDraft){
    Alert.alert('删除本机草稿？','只删除这份本机副本，服务器上的内容不受影响。',[
      {text:'取消',style:'cancel'},
      {text:'删除',style:'destructive',onPress:async()=>{
        try{await forgetDraft(api.base,d.key);setDevice(old=>old.filter(item=>item.key!==d.key))}
        catch{Alert.alert('删除失败')}
      }}
    ])
  }
  return <View style={{flex:1}}>
    <Bar title="写作台"><Button text="＋ 新建" filled onPress={()=>{select(undefined);router.push('/write')}}/></Bar>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
      <Tabs values={['本机','云草稿','已发布']} value={mode} onPick={choose}/>
      <TextInput value={query} placeholderTextColor={c.mute} onChangeText={search} placeholder="搜索手记"
        style={[s.field,{backgroundColor:c.paper,color:c.ink,borderColor:c.line}]}/>
      {mode==='本机'?<>
        <Text style={[s.hint,{color:c.mute}]}>停笔后自动保存到本机。退出作者模式仍会保留本机副本。存为云草稿或发布成功后自动移除。</Text>
        {!local.length&&<Text style={{color:c.sub}}>{query?'没有匹配的草稿':'还没有未同步的修改'}</Text>}
        {local.map(d=><View key={d.key} style={[s.card,s.row,{backgroundColor:c.paper,borderColor:c.line}]}>
          <Pressable style={{flex:1,gap:6}} onPress={()=>resume(d)}>
            <Text style={{color:c.accent,fontSize:12}}>{d.post.type} · {date(d.modified)} · {d.post.id?'待更新':'未发布'}</Text>
            <Text style={[s.title,{color:c.ink}]} numberOfLines={2}>{d.post.title||d.post.body||'无标题'}</Text>
          </Pressable>
          <Button text="删除" danger onPress={()=>remove(d)}/>
        </View>)}
      </>:<>
        {status?<View style={s.row}><Text style={{color:c.sub,flex:1}}>{status}</Text><Button text="刷新" onPress={()=>retry(n=>n+1)}/></View>:null}
        {!status&&!rows.length&&<Text style={{color:c.mute}}>没有匹配的手记</Text>}
        {rows.map(p=><Pressable key={p.id} style={[s.card,{backgroundColor:c.paper,borderColor:c.line}]}
          onPress={()=>{select(p);router.push({pathname:'/read',params:{id:p.id}})}}>
          <Text style={{color:c.accent,fontSize:12}}>{p.type} · {date(p.updated)}</Text>
          <Text style={[s.title,{color:c.ink}]}>{p.title}</Text>
        </Pressable>)}
      </>}
    </ScrollView>
  </View>
}
