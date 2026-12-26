import {useState} from 'react'
import {Alert,Linking,ScrollView,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {router,useLocalSearchParams} from 'expo-router'
import {reason} from '../api'
import {Body} from '../markdown'
import {VideoBlock} from '../video'
import {date} from '../theme'
import {back,useWiki} from '../session'
import {Bar,Button,s} from '../ui'

export default function Read(){
  const {id}=useLocalSearchParams<{id:string}>()
  const {api,c,selected:p,select,author,art}=useWiki()
  const [busy,setBusy]=useState(false)
  if(!p||p.id!==id)return <Bar title="请从首页打开手记"/>
  const real=/^[0-9a-f-]{36}$/i.test(p.id)
  function remove(){
    if(!p || busy)return
    Alert.alert('删除这篇手记？','「'+p.title+'」删除后无法恢复，已上传的媒体文件会保留。',[
      {text:'取消',style:'cancel'},
      {text:'删除',style:'destructive',onPress:async()=>{
        setBusy(true)
        try{await api.remove(p.id);select(undefined);back()}
        catch(e){Alert.alert('删除失败',reason(e));setBusy(false)}
      }}
    ])
  }
  return <View style={{flex:1}}>
    <Bar title={real?p.type:'示例 · '+p.type}>
      {author&&real&&<>
        <Button text="编辑" disabled={busy} onPress={()=>router.push({pathname:'/write',params:{id:p.id}})}/>
        <Button text="删除" danger disabled={busy} onPress={remove}/>
      </>}
    </Bar>
    <ScrollView contentContainerStyle={s.page}>
      {!p.media?.length&&<Image source={art.covers[p.cover]} style={s.hero} contentFit="cover"/>}
      <Text style={{color:c.accent}}>{p.published?'发布于':'草稿'}  ·  {date(p.updated)}</Text>
      <Text selectable style={{fontSize:26,fontWeight:'800',lineHeight:36,color:c.ink}}>{p.title}</Text>
      {p.media?.map((m,k)=>m.type==='video'?<VideoBlock key={m.url+k} m={m}/>:
        <Image key={m.url+k} source={{uri:api.mediaUrl(m.url)}} style={{width:'100%',aspectRatio:4/3,borderRadius:12,backgroundColor:c.soft}} contentFit="contain"/>)}
      <Body value={p.body} c={c}/>
      {/^https?:\/\//i.test(p.url)&&<Button text="访问项目 ↗" filled onPress={()=>Linking.openURL(p.url).catch(()=>Alert.alert('无法打开链接'))}/>}
      {!real&&p.type==='项目'&&<Button text="在网页中试用 ↗" onPress={()=>Linking.openURL(api.base+'/#read/'+p.id).catch(()=>Alert.alert('无法打开链接'))}/>}
    </ScrollView>
  </View>
}
