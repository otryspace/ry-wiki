import React,{useState} from 'react'
import {ActivityIndicator,Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native'
import {Image} from 'expo-image'
import * as ImagePicker from 'expo-image-picker'
import {Api,Media,Post,UploadResult} from '../api'
import {colors,tagColors,tagBg,coverColors} from '../theme'

const TYPES=['文章','笔记','项目']

type Picked={media:Media,uploading:boolean,result?:UploadResult,error?:string}

export function Write({api,post,dark,onBack,onSaved}:{api:Api,post?:Post,dark:boolean,onBack:()=>void,onSaved:()=>void}){
 const c=colors(dark)
 const [type,setType]=useState(post?.type||'笔记')
 const [title,setTitle]=useState(post?.title||'')
 const [summary,setSummary]=useState(post?.summary||'')
 const [body,setBody]=useState(post?.body||'')
 const [url,setUrl]=useState(post?.url||'')
 const [published,setPublished]=useState(post?post.published:true)
 const [cover,setCover]=useState(post?.cover??0)
 const [items,setItems]=useState<Picked[]>((post?.media||[]).map(m=>({media:m,uploading:false})))
 const [saving,setSaving]=useState(false)
 const [status,setStatus]=useState('')

 async function pick(kind:'camera'|'video'|'library'){
  const opts:any=kind==='video'
   ?{mediaTypes:['videos' as const],quality:0.9}
   :kind==='camera'
   ?{mediaTypes:['images' as const],quality:0.9}
   :{mediaTypes:['images' as const,'videos' as const],quality:0.9,allowsMultipleSelection:true,allowsEditing:false}
  const r=kind==='library'?await ImagePicker.launchImageLibraryAsync(opts):await ImagePicker.launchCameraAsync(opts)
  if(r.canceled||!r.assets.length)return
  const start=items.length
  for(let i=0;i<r.assets.length;i++){
   const a=r.assets[i]
   const isVideo=(a.type==='video')||(a.mimeType||'').startsWith('video')
   const entry:Picked={media:{url:'',type:isVideo?'video':'image'},uploading:true}
   setItems(prev=>[...prev,entry])
   try{
    const res=await api.upload({uri:a.uri,name:a.fileName||undefined,mimeType:a.mimeType||undefined})
    entry.result=res
    entry.media={url:res.url,type:res.type,poster:res.poster}
    entry.uploading=false
   }catch(e:any){
    entry.uploading=false
    entry.error=String(e.message||e)
   }
   setItems(prev=>[...prev.slice(0,start+i),{...entry},...prev.slice(start+i+1)])
  }
 }

 async function save(){
  if(!title.trim()){Alert.alert('还差个标题','给这条内容起个名字吧');return}
  if(!body.trim()){Alert.alert('还差正文','写点什么再发布');return}
  const bad=items.find(x=>x.uploading)
  if(bad){Alert.alert('媒体还在上传','等上传完成再保存');return}
  const failed=items.filter(x=>x.error)
  if(failed.length){Alert.alert('有媒体上传失败',failed.length+' 个媒体没传上去，移除或重试后再保存');return}
  setSaving(true)
  try{
   const media=items.filter(x=>x.result).map(x=>x.media)
   await api.save({
    id:post?.id||'',cover,type,title:title.trim(),summary:summary.trim(),body:body.trim(),
    url:type==='项目'?url.trim():'',published,updated:post?.updated,
    ...(media.length?{media}:{})
   })
   onSaved()
  }catch(e:any){Alert.alert('保存失败',String(e.message||e))}
  finally{setSaving(false)}
 }

 return <KeyboardAvoidingView style={{flex:1,backgroundColor:c.bg}} behavior={Platform.OS==='ios'?'padding':undefined}>
  <View style={[styles.bar,{borderColor:c.line,backgroundColor:c.paper}]}>
   <Pressable onPress={onBack} hitSlop={10} style={styles.back}><Text style={{fontSize:22,color:c.ink}}>‹</Text><Text style={{color:c.sub,fontWeight:'600'}}>{post?'编辑':'写新内容'}</Text></Pressable>
   <Pressable onPress={save} style={[styles.save,{backgroundColor:saving||!title.trim()||!body.trim()?c.mute:c.accent}]}>
    <Text style={{color:'#fff',fontWeight:'600'}}>{saving?'保存中…':'发布'}</Text>
   </Pressable>
  </View>
  <ScrollView contentContainerStyle={{padding:18,paddingBottom:60}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   {/* 类型 */}
   <View style={{flexDirection:'row',gap:8,marginBottom:16}}>
    {TYPES.map((t,k)=>{
     const on=type===t
     return <Pressable key={t} onPress={()=>setType(t)} style={[styles.seg,{backgroundColor:on?tagBg(dark)[k]:c.paper,borderColor:on?tagColors(dark)[k]:c.line}]}>
      <Text style={{color:on?tagColors(dark)[k]:c.sub,fontWeight:'600'}}>{t}</Text>
     </Pressable>
    })}
   </View>
   <TextInput value={title} onChangeText={setTitle} placeholder="标题" placeholderTextColor={c.mute}
    style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.ink,fontSize:19,fontWeight:'700'}]}/>
   <TextInput value={summary} onChangeText={setSummary} placeholder="摘要（可选，不填用正文开头）" placeholderTextColor={c.mute}
    style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.sub,marginTop:10}]}/>
   {/* 媒体 */}
   <Text style={[styles.label,{color:c.mute}]}>媒体（可选，最多 18 个）</Text>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{marginBottom:4}}>
    <View style={{flexDirection:'row',gap:10,paddingVertical:4}}>
     {items.map((it,k)=>
      <View key={k} style={[styles.media,{borderColor:c.line,backgroundColor:c.paper}]}>
       {it.uploading?<View style={styles.mediaBox}><ActivityIndicator color={c.accent}/></View>:
        it.result&&it.media.type==='video'
         ?<View style={[styles.mediaBox,{backgroundColor:'#000',alignItems:'center',justifyContent:'center'}]}>
            {it.media.poster?<Image source={{uri:it.media.poster}} style={StyleSheet.absoluteFill} contentFit="cover"/>:null}
            <Text style={{color:'#fff',fontSize:20}}>▶</Text>
          </View>:
         it.result?<Image source={{uri:it.media.url}} style={styles.mediaBox} contentFit="cover"/>:
         <View style={[styles.mediaBox,{alignItems:'center',justifyContent:'center',backgroundColor:'#3a1f1f'}]}><Text style={{color:'#fda4af',fontSize:11,textAlign:'center',padding:4}}>失败</Text></View>}
       <Pressable onPress={()=>setItems(prev=>prev.filter((_,j)=>j!==k))} style={[styles.rm,{backgroundColor:c.paper,borderColor:c.line}]}>
        <Text style={{color:c.danger,fontSize:12,fontWeight:'700'}}>✕</Text>
       </Pressable>
      </View>)}
     <Pressable onPress={()=>{
      Alert.alert('添加媒体','', [
       {text:'拍照',onPress:()=>pick('camera')},
       {text:'录视频',onPress:()=>pick('video')},
       {text:'从相册选择',onPress:()=>pick('library')},
       {text:'取消',style:'cancel'}
      ])
     }} style={[styles.media,{borderColor:c.line,backgroundColor:c.soft,alignItems:'center',justifyContent:'center'}]}>
      <View style={styles.mediaBox}><Text style={{color:c.accent,fontSize:26}}>＋</Text></View>
     </Pressable>
    </View>
   </ScrollView>
   {status?null:null}
   {/* 正文 */}
   <Text style={[styles.label,{color:c.mute}]}>正文（支持 # 标题、**粗体**、`代码`、- 列表、``` 代码块、链接）</Text>
   <TextInput value={body} onChangeText={setBody} placeholder="写点什么……" placeholderTextColor={c.mute}
    multiline style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.ink,minHeight:220,textAlignVertical:'top',lineHeight:24}]}/>
   {type==='项目'&&<TextInput value={url} onChangeText={setUrl} placeholder="项目链接 https://…" placeholderTextColor={c.mute} autoCapitalize="none"
    style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.sub,marginTop:10}]}/>}
   {/* 封面 + 发布 */}
   <Text style={[styles.label,{color:c.mute}]}>封面（没有媒体图时使用）</Text>
   <View style={{flexDirection:'row',gap:8,marginBottom:18}}>
    {[0,1,2,3,4,5].map(n=><Pressable key={n} onPress={()=>setCover(n)}
     style={[styles.cover,{backgroundColor:coverColors(dark)[n],borderWidth:cover===n?2:0,borderColor:c.accent}]}>
     {cover===n?<Text style={{color:'#fff',fontWeight:'700'}}>✓</Text>:null}
    </Pressable>)}
   </View>
   <Pressable onPress={()=>setPublished(!published)} style={[styles.row,{backgroundColor:c.paper,borderColor:c.line}]}>
    <View style={{flex:1}}>
     <Text style={{color:c.ink,fontWeight:'600'}}>{published?'发布':'草稿'}</Text>
     <Text style={{color:c.mute,fontSize:13,marginTop:2}}>{published?'发布后出现在网站和信息流':'只有你在 app 里看得到'}</Text>
    </View>
    <Pressable onPress={()=>setPublished(!published)} style={[styles.switch,{backgroundColor:published?c.accent:c.line}]}>
     <View style={[styles.knob,{alignSelf:published?'flex-end':'flex-start',backgroundColor:'#fff'}]}/>
    </Pressable>
   </Pressable>
  </ScrollView>
 </KeyboardAvoidingView>
}

const styles=StyleSheet.create({
 bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,paddingVertical:10,borderBottomWidth:1},
 back:{flexDirection:'row',alignItems:'center',gap:4,padding:4},
 save:{borderRadius:999,paddingHorizontal:20,paddingVertical:8},
 seg:{borderRadius:999,paddingHorizontal:18,paddingVertical:8,borderWidth:1},
 input:{borderRadius:14,borderWidth:1,paddingHorizontal:14,paddingVertical:12},
 label:{fontSize:12,marginTop:18,marginBottom:8},
 media:{borderRadius:14,overflow:'hidden',borderWidth:1},
 mediaBox:{width:96,height:96},
 rm:{position:'absolute',top:4,right:4,width:22,height:22,borderRadius:11,borderWidth:1,alignItems:'center',justifyContent:'center'},
 cover:{width:44,height:44,borderRadius:12,alignItems:'center',justifyContent:'center'},
 row:{flexDirection:'row',alignItems:'center',borderRadius:14,borderWidth:1,padding:14},
 switch:{width:50,height:29,borderRadius:15,padding:3,justifyContent:'center'},
 knob:{width:23,height:23,borderRadius:12}
})