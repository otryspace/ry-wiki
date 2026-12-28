import {paired,syncSaved,unlink} from '../reading'
import {useEffect,useState} from 'react'
import {Alert,Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {Image} from 'expo-image'
import {makeApi,origin,reason} from '../api'
import {useWiki,version} from '../session'
import {Bar,Button,s,Tabs} from '../ui'
import {artwork} from '../theme'

export default function Settings(){
  const {api,c,connect,author,cat,mode,changeLook}=useWiki()
  const [site,setSite]=useState(api.base)
  const [key,setKey]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [pair,setPair]=useState('')
  const [connected,mark]=useState(false)
  useEffect(()=>{paired(api.base).then(v=>mark(!!v)).catch(()=>mark(false))},[api.base])
  async function connectShelf(disconnect=false){
    setBusy(true)
    try{
      if(disconnect)await unlink()
      else await syncSaved(api.base,pair.trim())
      mark(!disconnect);setPair('')
      setNotice(disconnect?'已停止同步，保留本机收藏':'收藏已同步')
    }catch(e){Alert.alert('同步未完成',reason(e))}
    finally{setBusy(false)}
  }
  async function check(){
    if(busy)return
    setBusy(true)
    setNotice('')
    try{
      const base=origin(site)
      const same=base===api.base
      const token=key.trim()||null
      const reuse=same&&!token&&author
      const client=reuse?api:makeApi(base,token)
      const data=await client.state()
      if(token||reuse)await client.posts()
      if(!reuse)await connect(base,token)
      setSite(base)
      setKey('')
      setNotice((token||reuse?'作者身份已验证':'已连接，访客模式')+' · '+data.posts.length+' 篇已发布')
    }catch(e){Alert.alert('连接失败',reason(e))}
    finally{setBusy(false)}
  }
  async function signOut(){
    try{
      await connect(api.base,null)
      setKey('');setSite(api.base);setNotice('已移除本机令牌')
    }catch(e){Alert.alert('退出失败',reason(e))}
  }
  const field=[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]
  return <View style={{flex:1}}>
    <Bar title="设置"/>
    <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <Text style={[s.section,{color:c.ink}]}>主题</Text>
      <View style={s.row}>
        {artwork.map((item,i)=><Pressable accessibilityRole="radio" accessibilityState={{checked:+cat===i}} key={item.name}
          onPress={()=>changeLook({cat:!!i})} style={{flex:1,borderRadius:15,padding:4,borderWidth:2,borderColor:+cat===i?c.accent:c.line}}>
          <Image source={item.hero} contentFit="cover" style={{width:'100%',height:76,borderRadius:10}}/>
          <Text style={{color:+cat===i?c.accent:c.sub,textAlign:'center',fontWeight:'600',padding:8}}>{item.name}</Text>
        </Pressable>)}
      </View>
      <Tabs values={['系统','浅色','深色']} value={mode} onPick={v=>changeLook({mode:v as typeof mode})}/>

      <Text style={[s.section,{color:c.ink}]}>站点与作者</Text>
      <Text style={[s.hint,{color:c.sub}]}>阅读无需登录。仅在你信任的站点使用作者令牌，验证通过后保存在本机的安全存储中。</Text>
      <TextInput editable={!busy} value={site} onChangeText={v=>{setSite(v);setKey('');setNotice('')}} autoCapitalize="none"
        autoCorrect={false} style={field} placeholder="https://ry.wiki" placeholderTextColor={c.mute}/>
      <TextInput editable={!busy} value={key} onChangeText={v=>{setKey(v);setNotice('')}} autoCapitalize="none" autoCorrect={false}
        style={field} placeholder={author&&site===api.base?'已保存，留空继续使用':'作者令牌（可选）'} secureTextEntry placeholderTextColor={c.mute}/>
      <View style={s.row}>
        <Button filled text={busy?'验证中…':'验证并保存'} disabled={busy} onPress={check}/>
        {author&&<Button danger text="退出作者模式" disabled={busy} onPress={signOut}/>}
      </View>
      <Text style={[s.section,{color:c.ink}]}>收藏同步 · {connected?'已连接':'仅在本机'}</Text>
      <Text style={[s.hint,{color:c.sub}]}>在网页管理台生成同步码，连接 {api.base}。首次连接会合并收藏。阅读进度和离线正文仅存本机。</Text>
      {!connected&&<TextInput style={field} value={pair} onChangeText={setPair} secureTextEntry autoCapitalize="none" placeholderTextColor={c.mute} placeholder="收藏同步码"/>}
      <View style={[s.row,{flexWrap:'wrap'}]}>
       <Button text={connected?'立即同步':'连接并合并'} disabled={busy||(!connected&&!pair.trim())} onPress={()=>connectShelf()}/>
       {connected&&<Button text="停止同步" disabled={busy} onPress={()=>connectShelf(true)}/>}
      </View>
      {notice?<Text style={{color:c.accent}}>{notice}</Text>:null}
      <Pressable onPress={()=>Linking.openURL(api.base).catch(()=>Alert.alert('无法打开站点'))} style={[s.row,{marginTop:14}]}>
        <Text style={{flex:1,color:c.sub}}>日影手记 · {version}</Text><Text style={{color:c.accent}}>打开网站 ↗</Text>
      </Pressable>
    </ScrollView>
  </View>
}
