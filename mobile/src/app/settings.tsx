import {useCallback,useState} from 'react'
import {Alert,Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {router,useFocusEffect} from 'expo-router'
import {Image} from 'expo-image'
import {makeApi,origin,Post,reason} from '../api'
import {useWiki,version} from '../session'
import {Bar,Button,s,Tabs} from '../ui'
import {artwork,date} from '../theme'

export default function Settings(){
  const {api,c,connect,author,cat,mode,changeLook,select}=useWiki()
  const [site,setSite]=useState(api.base)
  const [key,setKey]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [posts,setPosts]=useState<Post[]>([])
  const [loading,setLoading]=useState('')
  useFocusEffect(useCallback(()=>{
    let active=true
    setPosts([])
    if(author){
      setLoading('正在读取写作列表…')
      api.posts().then(list=>{if(active){setPosts(list);setLoading('')}})
        .catch(e=>{if(active)setLoading(reason(e))})
    }
    return ()=>{active=false}
  },[api,author]))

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
      if(token||reuse)setPosts(await client.posts())
      if(!reuse)await connect(base,token)
      setSite(base)
      setKey('')
      setLoading('')
      setNotice((token||reuse?'作者身份已验证':'已连接，访客模式')+' · '+data.posts.length+' 篇已发布')
    }catch(e){Alert.alert('连接失败',reason(e))}
    finally{setBusy(false)}
  }
  async function signOut(){
    try{
      await connect(api.base,null)
      setPosts([]);setKey('');setSite(api.base);setNotice('已移除本机令牌')
    }catch(e){Alert.alert('退出失败',reason(e))}
  }
  const field=[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]
  return <View style={{flex:1}}>
    <Bar title={author?'我的手记':'设置'}/>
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
      {author&&<>
        <View style={[s.row,{marginTop:8}]}>
          <Text style={{flex:1,fontSize:17,fontWeight:'700',color:c.ink}}>写作台</Text>
          <Button text="＋ 新建" filled onPress={()=>{select(undefined);router.push('/write')}}/>
        </View>
        {loading||!posts.length?<Text style={{color:c.mute}}>{loading||'还没有手记，写下第一个想法吧。'}</Text>:null}
        {posts.map(p=><Pressable key={p.id} onPress={()=>{select(p);router.push({pathname:'/read',params:{id:p.id}})}}
          style={[s.card,{backgroundColor:c.paper,borderColor:c.line}]}>
          <Text style={{color:c.accent,fontSize:12}}>{p.published?'已发布':'草稿'}   ·   {p.type}   ·   {date(p.updated)}</Text>
          <Text style={[s.title,{color:c.ink}]} numberOfLines={2}>{p.title}</Text>
        </Pressable>)}
      </>}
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
      {notice?<Text style={{color:c.accent}}>{notice}</Text>:null}
      <Pressable onPress={()=>Linking.openURL(api.base).catch(()=>Alert.alert('无法打开站点'))} style={[s.row,{marginTop:14}]}>
        <Text style={{flex:1,color:c.sub}}>日影手记 · {version}</Text><Text style={{color:c.accent}}>打开网站 ↗</Text>
      </Pressable>
    </ScrollView>
  </View>
}
