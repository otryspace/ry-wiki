import {useEffect,useMemo,useRef,useState} from 'react'
import {Alert,AppState,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native'
import {useLocalSearchParams,usePreventRemove} from 'expo-router'
import {Image} from 'expo-image'
import * as Picker from 'expo-image-picker'
import {Media,Post,reason} from '../api'
import {back,useWiki} from '../session'
import {Body} from '../markdown'
import {forgetDraft,writeDraft} from '../storage'
import {parseTags,progressOf,linkTo} from '../library'
import {types} from '../theme'
import {Bar,Button,s,Tabs} from '../ui'

export default function Write(){
  const {id,draft}=useLocalSearchParams<{id?:string,draft?:string}>()
  const {author,selected}=useWiki()
  if(!author || (draft&&(!selected||!/^d-[0-9]+-[a-z0-9]+$/.test(draft))) || (id && (selected?.id!==id || !/^[0-9a-f-]{36}$/i.test(id))))return <Bar title="请从写作台打开"/>
  return <Editor post={id||draft?selected:undefined} recovered={draft}/>
}

function Editor({post,recovered}:{post?:Post,recovered?:string}){
  const {c,api,art,select}=useWiki()
  const [type,setType]=useState(post?.type||'笔记')
  const [title,setTitle]=useState(post?.title||'')
  const [summary,setSummary]=useState(post?.summary||'')
  const [body,setBody]=useState(post?.body||'')
  const [url,setUrl]=useState(post?.url||'')
  const [tags,setTags]=useState(post?.tags?.join(' ')||'')
  const [progress,setProgress]=useState(String(post?.progress??0))
  const [links,showLinks]=useState<Post[]>([])
  const [failed,setFailed]=useState<Picker.ImagePickerAsset[]>([])
  async function linkPicker(){
    if(links.length){showLinks([]);return}
    try{
      const others=(await api.posts()).filter(p=>p.id!==post?.id&&p.published)
      if(!others.length)Alert.alert('还没有可引用的其他公开手记')
      showLinks(others)
    }catch(e){Alert.alert('无法获取手记',reason(e))}
  }
  const [cover,setCover]=useState(post?.cover??0)
  const [media,setMedia]=useState<Media[]>(post?.media||[])
  const [busy,setBusy]=useState('')
  const lock=useRef(false)
  const [leaving,setLeaving]=useState(false)
  const [key]=useState(()=>recovered||'d-'+Date.now()+'-'+Math.random().toString(36).slice(2))
  const [preview,showPreview]=useState(false)
  const [notice,notify]=useState(recovered?'已恢复本机草稿':'')
  const finished=useRef(false)
  const touched=useRef(false)
  const copy=useMemo<Post>(()=>({id:post?.id||'',updated:post?.updated||0,published:!!post?.published,tags:parseTags(tags),progress:progressOf(progress),type,title,body,summary,media,url,cover}),
    [post,type,title,body,summary,media,url,cover,tags,progress])
  const dirty=tags!==(post?.tags?.join(' ')||'')||progress!==String(post?.progress??0)||!!recovered || title!==(post?.title||'') || summary!==(post?.summary||'') || body!==(post?.body||'') ||
    url!==(post?.url||'') || cover!==(post?.cover??0) || type!==(post?.type||'笔记') ||
    JSON.stringify(media)!==JSON.stringify(post?.media||[])
  useEffect(()=>{
    if(leaving)return
    if(!dirty){
      if(touched.current)forgetDraft(api.base,key).then(()=>notify('')).catch(()=>notify('清理本机副本失败'))
      return
    }
    touched.current=true
    let active=true
    const persist=()=>{
      if(finished.current)return
      writeDraft(api.base,key,copy).then(()=>{if(active)notify('已保存到本机')})
        .catch(()=>{if(active)notify('本机保存失败，请保留原文')})
    }
    const timer=setTimeout(persist,600)
    const subscription=AppState.addEventListener('change',state=>{if(state!=='active')persist()})
    return ()=>{active=false;clearTimeout(timer);subscription.remove()}
  },[api.base,key,copy,dirty,leaving])
  const disablePrevention=usePreventRemove(!leaving&&(dirty||!!busy),({repeat})=>{
    if(lock.current){Alert.alert('请等待操作完成');return}
    async function exit(keep:boolean){
      if(lock.current)return
      lock.current=true
      finished.current=true
      try{
        if(keep)await writeDraft(api.base,key,copy)
        else await forgetDraft(api.base,key)
        setLeaving(true)
        repeat()
      }catch(e){lock.current=false;finished.current=false;Alert.alert('本机操作失败',reason(e))}
    }
    Alert.alert('离开编辑器？','本机草稿可在写作台继续编辑，已上传的媒体会保留。',[
      {text:'继续编辑',style:'cancel'},
      {text:'放弃修改',style:'destructive',onPress:()=>exit(false)},
      {text:'保留草稿',onPress:()=>exit(true)}
    ])
  })
  async function upload(assets:Picker.ImagePickerAsset[]){
    for(const [index,asset] of assets.entries()){
      setBusy('正在上传 '+(index+1)+' / '+assets.length)
      try{
        const uploaded=await api.upload(asset)
        setMedia(prev=>[...prev,uploaded])
      }catch(e){setFailed(assets.slice(index));throw e}
    }
    setFailed([])
  }
  async function pick(kind:'camera'|'video'|'library'|'retry'){
    if(lock.current || media.length>=18)return
    lock.current=true
    setBusy('正在选择媒体…')
    try{
      if(kind==='retry'){await upload(failed.slice(0,18-media.length));return}
      if(kind!=='library'&&!(await Picker.requestCameraPermissionsAsync()).granted){
        Alert.alert('无法使用相机','请在系统设置中允许访问相机，或改从相册选择。');return
      }
      const remaining=18-media.length
      const result=kind==='library'
        ?await Picker.launchImageLibraryAsync({mediaTypes:['images','videos'],quality:0.9,allowsMultipleSelection:true,selectionLimit:remaining})
        :await Picker.launchCameraAsync({mediaTypes:kind==='video'?['videos']:['images'],quality:0.9})
      if(result.canceled)return
      if(result.assets.length>remaining)throw Error('每篇最多添加 18 个媒体文件')
      await upload(result.assets)
    }catch(e){Alert.alert('添加媒体失败',reason(e)+'。已完成的文件会保留，可重试未完成的上传。')}
    finally{lock.current=false;setBusy('')}
  }
  async function save(published:boolean,asNew=false){
    if(lock.current)return
    if(!title.trim()||!body.trim()){Alert.alert('请先填写标题和正文');return}
    if(type==='项目'&&url.trim()&&!/^https?:\/\/\S+$/i.test(url.trim())){Alert.alert('请填写有效的 HTTP 或 HTTPS 链接');return}
    lock.current=true
    setBusy(published?'正在发布…':'正在保存草稿…')
    try{
      if((parseTags(tags).length||(type==='项目'&&progressOf(progress)>0))&&((await api.state()).libraryVersion||0)<2){
        throw Error('当前站点还不支持标签或项目进度。请保留本机草稿，服务升级后重试。')
      }
      const result=await api.save({
        tags:parseTags(tags),progress:type==='项目'?progressOf(progress):undefined,
        id:asNew?undefined:post?.id||undefined,updated:asNew?undefined:post?.updated||undefined,type,title:title.trim(),summary:summary.trim(),
        body:body.trim(),url:type==='项目'?url.trim():'',cover,media,published
      })
      finished.current=true
      await forgetDraft(api.base,key).catch(()=>Alert.alert('已同步，请在写作台手动移除本机副本'))
      // The underlying reader still points to the original ID after saving a conflict copy.
      select(asNew?result.posts.find(p=>p.id===post?.id):result.post)
      setLeaving(true)
      disablePrevention()
      back()
      if(!published&&(!post?.id||asNew))Alert.alert('云草稿已保存','可以在写作台的「云草稿」里继续编辑。')
    }catch(e){
      lock.current=false;setBusy('')
      if(e instanceof Error&&e.name==='Conflict'){
        Alert.alert('原稿已有变更',reason(e)+'。可保留原稿并将当前内容另存为新草稿。',[
          {text:'继续编辑',style:'cancel'},{text:'另存云草稿',onPress:()=>save(false,true)}
        ])
      }else Alert.alert('保存失败',reason(e))
    }
  }
  function draft(){
    if(!post?.published){save(false);return}
    Alert.alert('将公开手记转为草稿？','保存后将从公开列表中移除。',[
      {text:'取消',style:'cancel'},{text:'转为草稿',onPress:()=>save(false)}
    ])
  }
  const field=[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':'height'}>
    <Bar title={post?'编辑':'写作'}>
      <Button text={post?.published?'转草稿':'存云草稿'} disabled={!!busy} onPress={draft}/>
      <Button filled text={post?.published?'更新':'发布'} disabled={!!busy} onPress={()=>save(true)}/>
    </Bar>
    {busy?<Text style={{padding:12,textAlign:'center',color:c.accent}}>{busy}</Text>:null}
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <View pointerEvents={busy?'none':'auto'} style={{gap:14}}>
        <View style={s.row}>
          <Text style={[s.hint,{flex:1,color:c.mute}]}>{body.trim().length} 字{notice?' · '+notice:''}</Text>
          <Button text={preview?'继续编辑':'预览正文'} onPress={()=>showPreview(!preview)}/>
        </View>
        {preview?<View style={[s.card,{backgroundColor:c.paper,borderColor:c.line}]}>
          <Text style={[s.title,{color:c.ink}]}>{title||'无标题'}</Text>
          <Body value={body||'还没有正文'} c={c}/>
        </View>:<>
        <Tabs values={types} value={type} onPick={setType}/>
        <TextInput editable={!busy} value={title} onChangeText={setTitle} placeholder="标题" placeholderTextColor={c.mute}
          maxLength={100} style={[field,{fontSize:19,fontWeight:'700'}]}/>
        <TextInput editable={!busy} value={summary} onChangeText={setSummary} placeholder="摘要（可选）" placeholderTextColor={c.mute}
          maxLength={240} multiline style={field}/>
        <TextInput style={field} editable={!busy} value={tags} onChangeText={setTags} maxLength={300} placeholder="标签 · 空格分隔，最多 12 个" placeholderTextColor={c.mute}/>
        {type==='项目'&&<View style={s.row}><Text style={{color:c.sub}}>项目进度 %</Text>
          <TextInput style={[field,{flex:1}]} value={progress} keyboardType="number-pad" maxLength={3} onChangeText={v=>setProgress(v.replace(/\D/g,''))} onBlur={()=>setProgress(String(progressOf(progress)))}/></View>}
        {type==='项目'&&<TextInput editable={!busy} value={url} onChangeText={setUrl} placeholder="项目链接 https://…"
          placeholderTextColor={c.mute} autoCapitalize="none" style={field}/>}
        <TextInput editable={!busy} value={body} onChangeText={setBody} placeholder="写点什么吧，支持 Markdown…" placeholderTextColor={c.mute}
          maxLength={80000} multiline style={[field,{minHeight:200,textAlignVertical:'top',lineHeight:25}]}/>
        <Button text={links.length?'收起手记列表':'引用站内手记'} onPress={linkPicker}/>
        {links.map(p=><Button key={p.id} text={p.title} onPress={()=>{setBody(old=>old+'\n'+linkTo(p));showLinks([])}}/>)}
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
        {!!failed.length&&<View style={s.row}>
          <Button text={'重试上传 '+failed.length+' 项'} onPress={()=>pick('retry')}/>
          <Button text="放弃重试" onPress={()=>setFailed([])}/>
        </View>}
        <View style={[s.row,{flexWrap:'wrap'}]}>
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
        </>}
      </View>
    </ScrollView>
  </KeyboardAvoidingView>
}
