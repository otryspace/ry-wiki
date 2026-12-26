import React,{useState} from 'react'
import {Alert,Linking,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {Api,Post} from '../api'
import {Body} from '../markdown'
import {VideoBlock} from '../video'
import {colors,tagColors,tagBg,date} from '../theme'

export function Read({api,post,dark,token,hasToken,onBack,onEdit, onChanged}:{
 api:Api,post:Post,dark:boolean,token:string|null,hasToken:boolean,onBack:()=>void,onEdit:()=>void,onChanged:()=>void
}){
 const c=colors(dark)
 const i=['文章','笔记','项目'].indexOf(post.type)
 const [busy,setBusy]=useState(false)
 async function remove(){
  if(!token)return
  Alert.alert('删除','删除「'+post.title+'」？媒体文件不会被删除。',[
   {text:'取消',style:'cancel'},
   {text:'删除',style:'destructive',onPress:async()=>{
    setBusy(true)
    try{await api.remove(post.id);onChanged();onBack()}catch(e:any){Alert.alert('删除失败',String(e.message||e))}
    finally{setBusy(false)}
   }}
  ])
 }
 return <View style={{flex:1,backgroundColor:c.bg}}>
  <View style={[styles.bar,{borderColor:c.line,backgroundColor:c.paper}]}>
   <Pressable onPress={onBack} hitSlop={10} style={styles.back}><Text style={{fontSize:22,color:c.ink}}>‹</Text><Text style={{color:c.sub,fontWeight:'600'}}>返回</Text></Pressable>
   {hasToken&&<View style={{flexDirection:'row',gap:8}}>
    <Pressable onPress={onEdit} style={[styles.mini,{borderColor:c.line,backgroundColor:c.soft}]}><Text style={{color:c.accent,fontWeight:'600'}}>编辑</Text></Pressable>
    <Pressable onPress={remove} style={[styles.mini,{borderColor:c.line,backgroundColor:c.soft}]}><Text style={{color:c.danger,fontWeight:'600'}}>{busy?'…':'删除'}</Text></Pressable>
   </View>}
  </View>
  <ScrollView contentContainerStyle={{padding:18,paddingBottom:60}} showsVerticalScrollIndicator={false}>
   <View style={{flexDirection:'row',alignItems:'center',gap:8,marginBottom:12}}>
    <View style={[styles.tag,{backgroundColor:tagBg(dark)[i]}]}><Text style={{color:tagColors(dark)[i],fontSize:12,fontWeight:'600'}}>{post.type}</Text></View>
    {!post.published&&<View style={[styles.tag,{backgroundColor:c.soft}]}><Text style={{color:c.mute,fontSize:12}}>草稿</Text></View>}
    <Text style={{color:c.mute,fontSize:13}}>{date(post.updated)}</Text>
   </View>
   <Text style={[styles.title,{color:c.ink}]}>{post.title}</Text>
   {post.media&&post.media.length>0&&<View style={{gap:12,marginVertical:16}}>
    {post.media.map((m,k)=><View key={k}>
     {m.type==='video'?<VideoBlock m={m} c={c}/>:<Image source={{uri:m.url}} style={styles.img as any} contentFit="contain" transition={200}/>}
    </View>)}
   </View>}
   <View style={{marginTop:6}}>
    <Body value={post.body} c={c}/>
   </View>
   {post.url?<Pressable onPress={()=>Linking.openURL(post.url)} style={[styles.link,{backgroundColor:c.accent}]}>
    <Text style={{color:'#fff',fontWeight:'600'}}>访问项目 ↗</Text>
   </Pressable>:null}
  </ScrollView>
 </View>
}

const styles=StyleSheet.create({
 bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14,paddingVertical:10,borderBottomWidth:1},
 back:{flexDirection:'row',alignItems:'center',gap:4,padding:4},
 mini:{borderRadius:999,paddingHorizontal:14,paddingVertical:6,borderWidth:1},
 tag:{borderRadius:999,paddingHorizontal:9,paddingVertical:3},
 title:{fontSize:24,fontWeight:'700',lineHeight:34},
 img:{width:'100%',aspectRatio:4/3,borderRadius:14},
 link:{alignSelf:'flex-start',marginTop:18,paddingHorizontal:22,paddingVertical:11,borderRadius:999}
})