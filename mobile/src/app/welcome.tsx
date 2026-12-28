import {useState} from 'react'
import {Alert,KeyboardAvoidingView,Platform,Pressable,ScrollView,Text,TextInput,View} from 'react-native'
import {Image} from 'expo-image'
import {reason} from '../api'
import {useWiki} from '../session'
import {Button,s,Tabs} from '../ui'

export default function Welcome(){
  const {c,art,api,signIn,visitAsGuest}=useWiki()
  const [mode,setMode]=useState<'登录'|'注册'>('登录')
  const [name,setName]=useState('')
  const [password,setPassword]=useState('')
  const [invite,setInvite]=useState('')
  const [busy,setBusy]=useState(false)
  const field=[s.field,{color:c.ink,backgroundColor:c.paper,borderColor:c.line}]
  async function submit(){
    if(busy)return
    const user=name.trim(),pass=password
    if(!user||!pass){Alert.alert('请填写用户名和密码');return}
    setBusy(true)
    try{
      const data=mode==='登录'
        ? await api.login(user,pass)
        : await api.register(user,pass,invite.trim())
      await signIn(data.token,data.account)
    }catch(e){
      Alert.alert(mode+'失败',reason(e))
    }finally{setBusy(false)}
  }
  return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
    <ScrollView contentContainerStyle={[s.page,{justifyContent:'center',gap:16,maxWidth:460,width:'100%',alignSelf:'center'}]} keyboardShouldPersistTaps="handled">
      <View style={[s.hero,{height:130,backgroundColor:c.soft}]}>
        <Image source={art.hero} contentFit="cover" style={{...({} as object),position:'absolute',left:0,right:0,top:0,bottom:0}}/>
        <View style={{padding:14,backgroundColor:'rgba(18,32,50,0.42)'}}>
          <Text style={{color:'white',fontSize:21,fontWeight:'800',letterSpacing:2}}>日影手记</Text>
          <Text style={{color:'white',fontSize:12,marginTop:3}}>口袋里的个人 Wiki · ry.wiki</Text>
        </View>
      </View>
      <Tabs values={['登录','注册']} value={mode} onPick={v=>setMode(v as typeof mode)}/>
      <TextInput value={name} onChangeText={setName} autoCapitalize="none" autoCorrect={false} placeholder="用户名"
        placeholderTextColor={c.mute} style={field}/>
      <TextInput value={password} onChangeText={setPassword} placeholder="密码（至少 6 位）" secureTextEntry
        placeholderTextColor={c.mute} style={field} onSubmitEditing={submit} returnKeyType="go"/>
      {mode==='注册'&&<TextInput value={invite} onChangeText={setInvite} autoCapitalize="none" autoCorrect={false}
        placeholder="邀请码（向站长索取）" placeholderTextColor={c.mute} style={field}/>}
      <Button filled text={busy?'连接中…':mode==='登录'?'登录':'注册'} disabled={busy} onPress={submit}/>
      <Pressable onPress={visitAsGuest} accessibilityRole="button" style={{alignItems:'center',paddingVertical:6}}>
        <Text style={{color:c.sub,fontSize:14}}>先逛逛，暂不登录 →</Text>
      </Pressable>
      <Text style={{color:c.mute,fontSize:12,textAlign:'center',lineHeight:19}}>
        注册需要站长发出的邀请码{'\n'}登录状态保存在本机安全存储中
      </Text>
    </ScrollView>
  </KeyboardAvoidingView>
}