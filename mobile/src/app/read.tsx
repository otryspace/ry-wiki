import {useState,useRef,useEffect} from 'react'
import {Alert,Linking,ScrollView,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {router,useLocalSearchParams} from 'expo-router'
import {reason} from '../api'
import {Body} from '../markdown'
import {VideoBlock} from '../video'
import {date,minutes,createIndex,publicList,sampleInfo,Post} from '../library'
import {useSaved} from '../storage'
import {back,useWiki} from '../session'
import {Bar,Button,s} from '../ui'

import {getProgress,putProgress,offline,cachePosts} from '../reading'
import samples from '../examples.json'
const examples=samples.map(p=>({...p,...sampleInfo(p.id)}))
export default function Read(){
  const {id}=useLocalSearchParams<{id:string}>()
  const {api,c,selected,select,author,art}=useWiki()
  const {ids,toggle}=useSaved(api.base)
  const [busy,setBusy]=useState(false)
  const [opened]=useState(selected)
  const p=selected?.id===id?selected:opened
  const [cached,mark]=useState(false)
  const [pool,setPool]=useState<Post[]>([])
  const [progress,show]=useState(0)
  const [resume,setResume]=useState(0)
  const view=useRef<React.ComponentRef<typeof ScrollView>>(null),height=useRef(0),frame=useRef(0),position=useRef(-1)
  useEffect(()=>{
    let active=true
    offline(api.base).then(rows=>{
      if(active){mark(rows.some(q=>q.id===id));setPool(old=>old.length?old:rows)}
    }).catch(()=>{})
    api.state().then(data=>{if(active)setPool(publicList(data.posts,examples,data.samples,true))}).catch(()=>{})
    getProgress(api.base,id).then(v=>{if(active){setResume(v);show(v)}}).catch(()=>{})
    function flush(){
      if(position.current>=0)putProgress(api.base,id,position.current).catch(()=>{})
      position.current=-1
    }
    const timer=setInterval(flush,1200)
    return ()=>{active=false;clearInterval(timer);flush()}
  },[api,id])
  function follow(target:string){
    if(target===id){view.current?.scrollTo({y:0});return}
    const next=pool.find(post=>post.id===target)
    if(!next){Alert.alert('无法打开','内容未发布、已撤回或本机没有离线副本。');return}
    select(next);router.push({pathname:'/read',params:{id:target}})
  }
  const refs=createIndex(pool).backlinks(id)
  if(!p||p.id!==id)return <Bar title="请从首页打开手记"/>
  const real=/^[0-9a-f-]{36}$/i.test(p.id)
  function remove(){
    if(!p || busy)return
    Alert.alert('删除这篇手记？','「'+p.title+'」在新版服务上将移至回收站，旧版服务会永久删除。已上传的文件会保留。',[
      {text:'取消',style:'cancel'},
      {text:'删除',style:'destructive',onPress:async()=>{
        setBusy(true)
        try{await api.remove(p.id,p.updated);select(undefined);back()}
        catch(e){Alert.alert('删除失败',reason(e));setBusy(false)}
      }}
    ])
  }
  return <View style={{flex:1}}>
    <Bar title={real?p.type:'示例 · '+p.type}>
      {author&&real&&<>
        <Button text="编辑" disabled={busy} onPress={()=>{select(p);router.push({pathname:'/write',params:{id:p.id}})}}/>
        <Button text="删除" danger disabled={busy} onPress={remove}/>
      </>}
    </Bar>
    <ScrollView ref={view} contentContainerStyle={s.page} scrollEventThrottle={160}
      onLayout={e=>{frame.current=e.nativeEvent.layout.height}} onContentSizeChange={(_,h)=>{height.current=h}}
      onScroll={e=>{
        const distance=height.current-frame.current
        if(distance<=0)return
        const percent=Math.min(100,Math.max(0,Math.round(100*e.nativeEvent.contentOffset.y/distance)))
        if(percent===0&&position.current===-1&&progress===0)return
        show(percent);position.current=percent
      }}>
      {!p.media?.length&&<Image source={art.covers[p.cover]} style={s.hero} contentFit="cover"/>}
      <View style={s.row}><Text style={{flex:1,color:c.accent}}>{p.published?'更新':'草稿'} · {date(p.updated)} · {minutes(p)} 分钟</Text>
        {p.published&&<Button text={ids.includes(p.id)?'已收藏':'收藏'} filled={ids.includes(p.id)} onPress={()=>toggle(p.id)}/>}</View>
      <Text selectable style={{fontSize:26,fontWeight:'800',lineHeight:36,color:c.ink}}>{p.title}</Text>
      <Text style={{color:c.accent}}>{p.tags?.map(t=>'#'+t).join('   ')} {p.type==='项目'&&p.progress!==undefined?'项目进度 '+p.progress+'%':''}</Text>
      <View style={[s.row,{flexWrap:'wrap'}]}>
       {p.published&&<Button text={cached?'移除离线正文':'保存离线正文'} onPress={()=>cachePosts(api.base,p).then(rows=>mark(rows.some(q=>q.id===id))).catch(()=>Alert.alert('存储失败，请检查可用空间'))}/>}
       {resume>0&&<Button text={'继续阅读 '+resume+'%'} onPress={()=>{view.current?.scrollTo({y:Math.max(0,height.current-frame.current)*resume/100});setResume(0)}}/>}
      </View>
      {p.media?.map((m,k)=>m.type==='video'?<VideoBlock key={m.url+k} m={m}/>:
        <Image key={m.url+k} source={{uri:api.mediaUrl(m.url)}} style={{width:'100%',aspectRatio:4/3,borderRadius:12,backgroundColor:c.soft}} contentFit="contain"/>)}
      <Body value={p.body} c={c} follow={follow}/>
      {!!refs.length&&<Text style={[s.section,{color:c.ink}]}>提到这篇手记的内容</Text>}
      {refs.map(q=><Button key={q.id} text={q.title+' ↗'} onPress={()=>follow(q.id)}/>)}
      {/^https?:\/\//i.test(p.url)&&<Button text="访问项目 ↗" filled onPress={()=>Linking.openURL(p.url).catch(()=>Alert.alert('无法打开链接'))}/>}
      {!real&&p.type==='项目'&&<Button text="在网页中试用 ↗" onPress={()=>Linking.openURL(api.base+'/#read/'+p.id).catch(()=>Alert.alert('无法打开链接'))}/>}
    </ScrollView>
    <View style={{height:3,width:(progress+'%') as `${number}%`,backgroundColor:c.accent}}/>
  </View>
}
