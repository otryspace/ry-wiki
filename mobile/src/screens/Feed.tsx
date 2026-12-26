import React,{useState} from 'react'
import {ActivityIndicator,FlatList,Pressable,RefreshControl,StyleSheet,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {Api,Post} from '../api'
import {Body} from '../markdown'
import {VideoBlock} from '../video'
import {colors,tagColors,tagBg,coverColors,date} from '../theme'

function Tag({p,dark}:{p:Post,dark:boolean}){
 const i=['文章','笔记','项目'].indexOf(p.type)
 return <View style={[styles.tag,{backgroundColor:tagBg(dark)[i]}]}>
  <Text style={{color:tagColors(dark)[i],fontSize:12,fontWeight:'600'}}>{p.type}</Text>
 </View>
}

function Thumb({p,dark}:{p:Post,dark:boolean}){
 const img=p.media&&p.media.find(x=>x.type==='image')
 const vid=p.media&&p.media.find(x=>x.type==='video')
 const i=['文章','笔记','项目'].indexOf(p.type)
 if(img)return <Image source={{uri:img.url}} style={styles.thumb} contentFit="cover" transition={200}/>
 if(vid)return <View>
  {vid.poster?<Image source={{uri:vid.poster}} style={styles.thumb} contentFit="cover"/>:<View style={[styles.thumb,{backgroundColor:coverColors(dark)[p.cover%6],alignItems:'center',justifyContent:'center'}]}><Text style={{fontSize:26,color:'#fff'}}>▶</Text></View>}
  <View style={styles.vidBadge}><Text style={{color:'#fff',fontSize:11,fontWeight:'600'}}>视频</Text></View>
 </View>
 return <View style={[styles.thumb,{backgroundColor:coverColors(dark)[p.cover%6],alignItems:'center',justifyContent:'center'}]}>
  <Text style={{fontSize:30,fontWeight:'700',color:'rgba(255,255,255,.85)'}}>{p.title.slice(0,1)}</Text>
 </View>
}

export function Feed({api,dark,token,onOpen,onWrite,onSettings,onReload}:{
 api:Api,dark:boolean,token:string|null,onOpen:(p:Post)=>void,onWrite:()=>void,onSettings:()=>void,onReload:()=>void
}){
 const c=colors(dark)
 const [data,setData]=useState<Awaited<ReturnType<Api['state']>>|null>(null)
 const [err,setErr]=useState('')
 const [refreshing,setRefreshing]=useState(false)
 const load=React.useCallback(async(pull=false)=>{
  if(pull)setRefreshing(true)
  try{const s=await api.state();setData(s);setErr('')}catch(e:any){setErr(String(e.message||e))}
  finally{setRefreshing(false)}
 },[api])
 React.useEffect(()=>{load()},[load])
 const posts=data?data.posts:[]
 return <View style={{flex:1,backgroundColor:c.bg}}>
  <View style={[styles.bar,{borderColor:c.line,backgroundColor:c.paper}]}>
   <View style={{flexDirection:'row',alignItems:'center',gap:10}}>
    <View style={[styles.dot,{backgroundColor:c.accent}]}/>
    <Text style={[styles.wordmark,{color:c.ink}]}>日影手记<Text style={{fontSize:13,color:c.mute,fontWeight:'500'}}>  ry.wiki</Text></Text>
   </View>
   <Pressable onPress={onSettings} hitSlop={10} style={styles.gear}><Text style={{fontSize:20,color:c.sub}}>⚙</Text></Pressable>
  </View>
  {err&&!data?<View style={styles.center}>
   <Text style={{color:c.sub,textAlign:'center',lineHeight:22,paddingHorizontal:32}}>连不上 {api.base}{'\n'}{err}</Text>
   <Pressable onPress={()=>load()} style={[styles.btn,{backgroundColor:c.accent}]}><Text style={styles.btnText}>重试</Text></Pressable>
  </View>:
  <FlatList
   data={posts}
   keyExtractor={p=>p.id}
   contentContainerStyle={{padding:16,paddingBottom:96}}
   showsVerticalScrollIndicator={false}
   refreshControl={<RefreshControl refreshing={refreshing} onRefresh={()=>load(true)} tintColor={c.accent}/>}
   ListEmptyComponent={<View style={{paddingTop:80,alignItems:'center'}}>{!refreshing&&!err?<Text style={{color:c.mute}}>还没有发布的内容</Text>:null}</View>}
   renderItem={({item:p})=>{
    const first=p.media&&p.media[0]
    return <Pressable onPress={()=>onOpen(p)} style={({pressed})=>[styles.card,{backgroundColor:c.paper,borderColor:c.line,opacity:pressed?.92:1}]}>
     <Thumb p={p} dark={dark}/>
     <View style={{padding:14,gap:7}}>
      <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
       <Tag p={p} dark={dark}/>
       {!p.published&&<View style={[styles.tag,{backgroundColor:c.soft}]}><Text style={{color:c.mute,fontSize:12}}>草稿</Text></View>}
       <Text style={{color:c.mute,fontSize:12,marginLeft:'auto'}}>{date(p.updated)}</Text>
      </View>
      <Text style={[styles.title,{color:c.ink}]} numberOfLines={2}>{p.title}</Text>
      <Text style={{color:c.sub,fontSize:14,lineHeight:20}} numberOfLines={2}>{p.summary||p.body.replace(/[#*`>-]/g,'').slice(0,80)}</Text>
      {first&&first.type==='video'?null:null}
     </View>
    </Pressable>
   }}
  />}
  {token&&<Pressable onPress={onWrite} style={[styles.fab,{backgroundColor:c.accent}]}><Text style={{color:'#fff',fontSize:28,lineHeight:32,marginTop:-3}}>＋</Text></Pressable>}
 </View>
}

const styles=StyleSheet.create({
 bar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:18,paddingVertical:14,borderBottomWidth:1},
 dot:{width:10,height:10,borderRadius:5},
 wordmark:{fontSize:19,fontWeight:'700',letterSpacing:.5},
 gear:{padding:4},
 center:{flex:1,alignItems:'center',justifyContent:'center',gap:16},
 btn:{paddingHorizontal:26,paddingVertical:11,borderRadius:999},
 btnText:{color:'#fff',fontWeight:'600'},
 card:{borderRadius:18,overflow:'hidden',borderWidth:1,marginBottom:14},
 thumb:{width:'100%',height:180},
 vidBadge:{position:'absolute',top:10,right:10,backgroundColor:'rgba(0,0,0,.55)',borderRadius:999,paddingHorizontal:9,paddingVertical:3},
 tag:{borderRadius:999,paddingHorizontal:9,paddingVertical:3},
 title:{fontSize:17,fontWeight:'700',lineHeight:24},
 fab:{position:'absolute',right:20,bottom:28,width:56,height:56,borderRadius:28,alignItems:'center',justifyContent:'center',elevation:4,boxShadow:'0 4px 14px rgba(0,0,0,.25)',shadowColor:'#000',shadowOpacity:.25,shadowRadius:8,shadowOffset:{width:0,height:3}}
})