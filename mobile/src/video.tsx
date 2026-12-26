import {useState} from 'react'
import {Pressable,StyleSheet,Text,View} from 'react-native'
import {VideoView,useVideoPlayer} from 'expo-video'
import {Image} from 'expo-image'
import {Media} from './api'
import {useWiki} from './session'

function Player({url}:{url:string}){
  const player=useVideoPlayer({uri:url},p=>p.play())
  return <VideoView player={player} style={styles.box} nativeControls/>
}

export function VideoBlock({m}:{m:Media}){
  const {api,c}=useWiki()
  const [playing,setPlaying]=useState(false)
  if(playing)return <Player url={api.mediaUrl(m.url)}/>
  return <Pressable accessibilityLabel="播放视频" onPress={()=>setPlaying(true)} style={[styles.box,{backgroundColor:c.soft}]}>
    {m.poster?<Image source={{uri:api.mediaUrl(m.poster)}} style={StyleSheet.absoluteFill} contentFit="cover"/>:null}
    <View style={[styles.circle,{backgroundColor:c.accent}]}><Text style={{color:c.onAccent,fontSize:20}}>▶</Text></View>
  </Pressable>
}
const styles=StyleSheet.create({
  box:{width:'100%',aspectRatio:16/9,borderRadius:14,overflow:'hidden',alignItems:'center',justifyContent:'center'},
  circle:{width:52,height:52,borderRadius:26,alignItems:'center',justifyContent:'center'}
})
