import {useEffect,useState} from 'react'
import {Alert,Linking,Pressable,ScrollView,Text,View} from 'react-native'
import {Image} from 'expo-image'
import {router} from 'expo-router'
import {reason} from '../../api'
import {useWiki,version} from '../../session'
import {artwork} from '../../theme'
import {paired} from '../../reading'
import {Button,s,Tabs} from '../../ui'

export default function Me(){
  const {api,c,cat,mode,author,account,changeLook,signOut}=useWiki()
  const [pair,setPair]=useState('')
  useEffect(()=>{paired(api.base).then(v=>setPair(v)).catch(()=>{})},[api])
  return <ScrollView contentContainerStyle={[s.page,{gap:16}]}>
    <Text style={{fontSize:22,fontWeight:'800',letterSpacing:2,color:c.ink}}>我的</Text>

    <View style={[s.card,{backgroundColor:author?c.paper:c.soft,borderColor:author?c.line:c.line,gap:10}]}>
      <View style={s.row}>
        <View style={{width:44,height:44,borderRadius:22,backgroundColor:author?c.accent:c.line,alignItems:'center',justifyContent:'center'}}>
          <Text style={{fontSize:19,fontWeight:'800',color:author?c.onAccent:c.mute}}>{(account?.name||'访').slice(0,1)}</Text>
        </View>
        <View style={{flex:1}}>
          <Text style={{fontSize:17,fontWeight:'700',color:c.ink}}>{account?.name||'访客'}</Text>
          <Text style={{fontSize:12,color:c.mute}}>{author?(account?.role==='owner'?'站长 · 可管理整站':'写作者 · 可记录与发布'):'未登录 · 可阅读公开内容'}</Text>
        </View>
        {author&&<Button text="退出" danger onPress={()=>Alert.alert('退出登录？','本机草稿、收藏和阅读进度都会保留。',[
          {text:'取消',style:'cancel'},
          {text:'退出',style:'destructive',onPress:()=>signOut().catch(()=>Alert.alert('退出失败',reason(new Error(''))))}
        ])}/>}
      </View>
      {author&&<Button text="写作台" filled onPress={()=>router.push('/desk')}/>}
    </View>

    <Text style={[s.section,{color:c.ink}]}>主题</Text>
    <View style={s.row}>
      {artwork.map((item,i)=><Pressable accessibilityRole="radio" accessibilityState={{checked:+cat===i}} key={item.name}
        onPress={()=>changeLook({cat:!!i})} style={{flex:1,borderRadius:15,padding:4,borderWidth:2,borderColor:+cat===i?c.accent:c.line}}>
        <Image source={item.hero} contentFit="cover" style={{width:'100%',height:70,borderRadius:10}}/>
        <Text style={{color:+cat===i?c.accent:c.sub,textAlign:'center',fontWeight:'600',padding:7}}>{item.name}</Text>
      </Pressable>)}
    </View>
    <Tabs values={['系统','浅色','深色']} value={mode} onPick={v=>changeLook({mode:v as typeof mode})}/>

    <Text style={[s.section,{color:c.ink}]}>账号与同步</Text>
    <Text style={[s.hint,{color:c.sub}]}>收藏同步码在网页管理台生成；连接后网页与 App 的收藏互相合并。阅读进度和离线正文只存本机。</Text>
    <Text style={[s.hint,{color:pair?c.accent:c.mute}]}>{pair?'收藏同步已连接 '+api.base:'收藏同步：仅在本机（到设置里粘贴同步码）'}</Text>
    <View style={s.row}>
      <Button text="站点设置" onPress={()=>router.push('/settings')}/>
      <Button text="打开网站" onPress={()=>Linking.openURL(api.base).catch(()=>Alert.alert('无法打开'))}/>
    </View>

    <Text style={{color:c.mute,fontSize:12,textAlign:'center',paddingTop:6}}>日影手记 · {version}</Text>
  </ScrollView>
}