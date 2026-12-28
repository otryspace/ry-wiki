import {useCallback,useState} from 'react'
import {Alert,Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {router,useFocusEffect} from 'expo-router'
import {useWiki} from '../../session'
import {date,Post} from '../../library'
import {drafts,forgetDraft,writeDraft,LocalDraft} from '../../storage'
import {Button,s} from '../../ui'

export default function Capture(){
  const {api,c,author,select}=useWiki()
  const [text,setText]=useState('')
  const [boxes,setBoxes]=useState<LocalDraft[]>([])
  const [busy,setBusy]=useState(false)
  const load=useCallback(()=>{drafts(api.base).then(setBoxes).catch(()=>{})},[api])
  useFocusEffect(useCallback(()=>{load()},[load]))
  async function save(){
    const body=text.trim()
    if(!body||busy)return
    setBusy(true)
    try{
      const first=body.split('\n').map(l=>l.trim()).find(Boolean)||''
      const post:Post={id:'',updated:0,published:false,cover:0,type:'笔记',
        title:(first||'随手记').slice(0,60),summary:body.replace(/\s+/g,' ').slice(0,120),body,url:''}
      const key='d-'+Date.now()+'-'+Math.random().toString(36).slice(2)
      await writeDraft(api.base,key,post)
      setText('')
      load()
    }catch{Alert.alert('保存失败','本机存储空间可能不足。')}
    finally{setBusy(false)}
  }
  function edit(d:LocalDraft){
    if(!author){Alert.alert('需要作者身份','在「我的」里登录后即可编辑和发布收件箱内容。');return}
    select(d.post)
    router.push({pathname:'/write',params:{draft:d.key}})
  }
  function discard(d:LocalDraft){
    Alert.alert('丢弃这条记录？','只删除本机副本。',[
      {text:'取消',style:'cancel'},
      {text:'丢弃',style:'destructive',onPress:async()=>{
        try{await forgetDraft(api.base,d.key);load()}catch{Alert.alert('删除失败')}
      }}
    ])
  }
  return <ScrollView contentContainerStyle={[s.page,{gap:14}]} keyboardShouldPersistTaps="handled">
    <Text style={{fontSize:22,fontWeight:'800',letterSpacing:2,color:c.ink}}>记录</Text>
    <Text style={[s.hint,{color:c.mute,marginTop:-8}]}>先收进来，之后在写作台养成手记。一条链接、一句话、一张图都行。</Text>
    <TextInput value={text} onChangeText={setText} multiline placeholder="此刻想到什么…"
      placeholderTextColor={c.mute} style={[s.field,{minHeight:130,textAlignVertical:'top',color:c.ink,backgroundColor:c.paper,borderColor:c.line}]}/>
    <View style={s.row}>
      <Button filled text={busy?'保存中…':'收进收件箱'} disabled={busy||!text.trim()} onPress={save}/>
    </View>
    <Text style={[s.section,{color:c.ink}]}>收件箱 · {boxes.length}</Text>
    {boxes.map(d=><View key={d.key} style={[s.card,s.row,{backgroundColor:c.paper,borderColor:c.line,gap:10}]}>
      <Pressable style={{flex:1,gap:5}} onPress={()=>edit(d)}>
        <Text style={{color:c.accent,fontSize:12}}>{date(d.modified)} · {d.post.title}</Text>
        <Text numberOfLines={2} style={[s.hint,{color:c.sub}]}>{d.post.body}</Text>
      </Pressable>
      <Button text="丢弃" danger onPress={()=>discard(d)}/>
    </View>)}
    {!boxes.length&&<Text style={[s.hint,{color:c.mute}]}>收件箱空着。上面写点什么试试。</Text>}
  </ScrollView>
}