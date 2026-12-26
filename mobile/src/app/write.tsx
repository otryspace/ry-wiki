import {useRef,useState} from 'react'
import {Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native'
import {useLocalSearchParams,usePreventRemove} from 'expo-router'
import {Image} from 'expo-image'
import * as Picker from 'expo-image-picker'
import {Media,Post,reason} from '../api'
import {back,useWiki} from '../session'
import {types} from '../theme'
import {Bar,Button,s,Tabs} from '../ui'

export default function Write(){
  const {id}=useLocalSearchParams<{id?:string}>()
  const {author,selected}=useWiki()
  if(!author|| (id && (selected?.id!==id || !/^[0-9a-f-]{36}$/i.test(id))))return <Bar title="请从写作台打开"/>
  return <Editor post={id?selected:undefined}/>
}

function Editor({post}:{post?:Post}){
  const {c,api,art,select}=useWiki()
  const [type,setType]=useState(post?.type||'笔记')
  const [title,setTitle]=useState(post?.title||'')
  const [summary,setSummary]=useState(post?.summary||'')
  const [body,setBody]=useState(post?.body||'')
  const [url,setUrl]=useState(post?.url||'')
  const [cover,setCover]=useState(post?.cover??0)
  const [media,setMedia]=useState<Media[]>(post?.media||[])
  const [busy,setBusy]=useState('')
  const lock=useRef(false)
  const [leaving,setLeaving]=useState(false)
  const dirty=title!==(post?.title||'') || summary!==(post?.summary||'') || body!==(post?.body||'') ||
    url!==(post?.url||'') || cover!==(post?.cover??0) || type!==(post?.type||'笔记') ||
    JSON.stringify(media)!==JSON.stringify(post?.media||[])
  const disablePrevention=usePreventRemove(!leaving&&(dirty||!!busy),({repeat})=>{
    if(lock.current){Alert.alert('请等待操作完成');return}
    Alert.alert('放弃未保存的修改？','已上传的媒体会保留在服务器。',[
      {text:'继续编辑',style:'cancel'},
      {text:'放弃',style:'destructive',onPress:()=>{setLeaving(true);repeat()}}
    ])
  })
  async function pick(kind:'camera'|'video'|'library'){
    if(lock.current || media.length>=18)return
    lock.current=true
    setBusy('正在选择媒体…')
    try{
      if(kind!=='library'&&!(await Picker.requestCameraPermissionsAsync()).granted){
        Alert.alert('无法使用相机','请在系统设置中允许访问相机，或改从相册选择。');return
      }
      const remaining=18-media.length
      const result=kind==='library'
        ?await Picker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.9,allowsMultipleSelection:true,selectionLimit:remaining})
        :await Picker.launchCameraAsync({mediaTypes:kind==='video'?['videos']:['images'],quality:0.9})
      if(result.canceled)return
      if(result.assets.length>remaining)throw Error('每篇最多添加 18 个媒体文件')
      for(const [index,asset] of result.assets.entries()){
        setBusy('正在上传 '+(index+1)+' / '+result.assets.length)
        const uploaded=await api.upload(asset)
        setMedia(prev=>[...prev,uploaded])
      }
    }catch(e){Alert.alert('添加媒体失败',reason(e)+'。已完成的文件会保留，请重新选择其余文件。')}
    finally{lock.current=false;setBusy('')}
  }
  async function save(published:boolean){
    if(lock.current)return
    if(!title.trim()||!body.trim()){Alert.alert('请先填写标题和正文');return}
    if(type==='项目'&&url.trim()&&!/^https?:\/\/\S+$/i.test(url.trim())){Alert.alert('请填写有效的 HTTP 或 HTTPS 链接');return}
    lock.current=true
    setBusy(published?'正在发布…':'正在保存草稿…')
    try{
      const result=await api.save({
        id:post?.id,updated:post?.updated,type,title:title.trim(),summary:summary.trim(),
        body:body.trim(),url:type==='项目'?url.trim():'',cover,media,published
      })
      select(result.post)
      setLeaving(true)
      disablePrevention()
      back()
      if(!published&&!post)Alert.alert('草稿已保存','可以在「我的」里继续编辑。')
    }catch(e){Alert.alert('保存失败',reason(e));lock.current=false;setBusy('')}
  }
  function draft(){
    if(!post?.published){save(false);return}
    Alert.alert('将公开手记转为草稿？','保存后将从公开列表中移除。',[
      {text:'取消',style:'cancel'},{text:'转为草稿',onPress:()=>save(false)}
    ])
  }
  const field=[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <Bar title={post?'编辑':'写作'}>
      <Button text={post?.published?'转草稿':'存草稿'} disabled={!!busy} onPress={draft}/>
      <Button filled text={post?.published?'更新':'发布'} disabled={!!busy} onPress={()=>save(true)}/>
    </Bar>
    {busy?<Text style={{padding:12,textAlign:'center',color:c.accent}}>{busy}</Text>:null}
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <View pointerEvents={busy?'none':'auto'} style={{gap:14}}>
        <Tabs values={types} value={type} onPick={setType}/>
        <TextInput editable={!busy} value={title} onChangeText={setTitle} placeholder="标题" placeholderTextColor={c.mute}
          maxLength={100} style={[field,{fontSize:19,fontWeight:'700'}]}/>
        <TextInput editable={!busy} value={summary} onChangeText={setSummary} placeholder="摘要（可选）" placeholderTextColor={c.mute}
          maxLength={240} multiline style={field}/>
        {type==='项目'&&<TextInput editable={!busy} value={url} onChangeText={setUrl} placeholder="项目链接 https://…"
          placeholderTextColor={c.mute} autoCapitalize="none" style={field}/>}
        <TextInput editable={!busy} value={body} onChangeText={setBody} placeholder="写点什么吧，支持 Markdown…" placeholderTextColor={c.mute}
          maxLength={80000} multiline style={[field,{minHeight:200,textAlignVertical:'top',lineHeight:25}]}/>
        <Text style={{color:c.sub}}>媒体 · {media.length} / 18</Text>
        {media.length>0&&<ScrollView horizontal contentContainerStyle={{gap:10}}>
          {media.map((m,index)=>{
            const src=m.type==='video'?m.poster:m.url
            return <View key={m.url+index} style={{width:108,height:98,backgroundColor:c.soft,borderRadius:12,overflow:'hidden'}}>
              {src&&<Image source={{uri:api.mediaUrl(src)}} contentFit="cover" style={StyleSheet.absoluteFill}/>}
              {m.type==='video'&&<Text style={{color:'#fff',backgroundColor:'#0009',padding:6}}>▶ 视频</Text>}
              <Pressable accessibilityLabel="移除此附件" onPress={()=>setMedia(ms=>ms.filter((_,i)=>i!==index))}
                style={{position:'absolute',right:4,top:4,padding:6,borderRadius:16,backgroundColor:c.paper}}>
                <Text style={{color:c.danger,fontWeight:'700'}}> × </Text>
              </Pressable>
            </View>
          })}
        </ScrollView>}
        <View style={s.row}>
          <Button text="相册" disabled={media.length>=18} onPress={()=>pick('library')}/>
          <Button text="拍照" disabled={media.length>=18} onPress={()=>pick('camera')}/>
          <Button text="录像" disabled={media.length>=18} onPress={()=>pick('video')}/>
        </View>
        <Text style={[s.hint,{color:c.mute}]}>图片限 20 MB，视频限 200 MB。选择后立即上传，持有媒体链接的人可以访问文件，草稿中的附件也一样。</Text>
        <Text style={{color:c.sub}}>默认封面</Text>
        <View style={[s.row,{flexWrap:'wrap'}]}>
          {art.covers.map((src,i)=><Pressable key={i} onPress={()=>setCover(i)} accessibilityLabel={'封面 '+(i+1)}
            style={{width:'30%',borderWidth:2,borderColor:i===cover?c.accent:c.line,borderRadius:12,padding:2}}>
            <Image source={src} contentFit="cover" style={{width:'100%',height:66,borderRadius:8}}/>
          </Pressable>)}
        </View>
      </View>
    </ScrollView>
  </KeyboardAvoidingView>
}
