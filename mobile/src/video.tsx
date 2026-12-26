import React,{useState} from 'react'
import {Pressable,StyleSheet,Text,View} from 'react-native'
import {VideoView,useVideoPlayer} from 'expo-video'
import {Image} from 'expo-image'
import {Colors} from './theme'
import {Media} from './api'

// 视频块：有 poster 先显示封面，点播放再挂载播放器
export function VideoBlock({m,c,ratio='16/9'}:{m:Media,c:Colors,ratio?:string}){
 const [playing,setPlaying]=useState(false)
 const player=useVideoPlayer({uri:m.url})
 if(!playing)return <Pressable onPress={()=>{setPlaying(true);player.play()}} style={[styles.box,{aspectRatio:ratio as any,borderColor:c.line,backgroundColor:c.soft}]}>
  {m.poster?<Image source={{uri:m.poster}} style={StyleSheet.absoluteFill} contentFit="cover" transition={200}/>:null}
  <View style={styles.play}>
   <View style={[styles.circle,{backgroundColor:c.accent}]}>
    <Text style={{color:'#fff',fontSize:20,marginLeft:3}}>▶</Text>
   </View>
  </View>
 </Pressable>
 return <VideoView player={player} style={{width:'100%',aspectRatio:ratio as any,borderRadius:14,borderWidth:1,borderColor:c.line}} nativeControls/>
}
const styles=StyleSheet.create({
 box:{width:'100%',borderRadius:14,overflow:'hidden',borderWidth:1},
 play:{...StyleSheet.absoluteFill,alignItems:'center',justifyContent:'center'},
 circle:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center',opacity:.92}
})