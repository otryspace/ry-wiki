import React,{useEffect,useState} from 'react'
import {ActivityIndicator,Alert,Linking,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native'
import {Api,Post} from '../api'
import {colors,tagColors,tagBg,date} from '../theme'

export function Settings({api,dark,site,token,onChange,onToggleDark,onEdit,onDeleted}:{
 api:Api,dark:boolean,site:string,token:string|null,
 onChange:(site:string,token:string|null)=>void,onToggleDark:()=>void,
 onEdit:(p:Post)=>void,onDeleted:()=>void
}){
 const c=colors(dark)
 const [siteDraft,setSiteDraft]=useState(site)
 const [tokenDraft,setTokenDraft]=useState(token||'')
 const [testing,setTesting]=useState(false)
 const [result,setResult]=useState('')
 const [posts,setPosts]=useState<Post[]|null>(null)

 const loadPosts=React.useCallback(async()=>{
  if(!token){setPosts(null);return}
  try{setPosts((await api.posts()).posts)}catch(e:any){setPosts(null)}
 },[api,token])
 useEffect(()=>{loadPosts()},[loadPosts])

 async function test(){
  setTesting(true);setResult('')
  const next={site:siteDraft.trim(),token:tokenDraft.trim()||null}
  onChange(next.site,next.token)
  try{
   const s=await (siteDraft.trim().replace(/\/+$/,'')?{posts:[]}:null as any)||null
   // 用当前 api 探测
   const st=await fetch(siteDraft.trim().replace(/\/+$/,'')+'/api/state').then(r=>r.json())
   let extra=''
   if(next.token){
    const r=await fetch(siteDraft.trim().replace(/\/+$/,'')+'/api/posts',{headers:{Authorization:'Bearer '+next.token}})
    extra=r.ok?' · 令牌有效':' · 令牌无效'
   }
   setResult('✓ 连接正常，'+(st.posts||[]).length+' 篇已发布'+extra)
  }catch(e:any){setResult('✗ '+String(e.message||e))}
  finally{setTesting(false)}
 }

 function remove(p:Post){
  Alert.alert('删除','删除「'+p.title+'」？',[
   {text:'取消',style:'cancel'},
   {text:'删除',style:'destructive',onPress:async()=>{
    try{await api.remove(p.id);onDeleted()}catch(e:any){Alert.alert('删除失败',String(e.message||e))}
   }}
  ])
 }

 return <View style={{flex:1,backgroundColor:c.bg}}>
  <View style={[styles.bar,{borderColor:c.line,backgroundColor:c.paper}]}>
   <Text style={[styles.head,{color:c.ink}]}>设置</Text>
  </View>
  <ScrollView contentContainerStyle={{padding:18,paddingBottom:60}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
   <Text style={[styles.label,{color:c.mute}]}>服务器</Text>
   <TextInput value={siteDraft} onChangeText={setSiteDraft} placeholder="https://ry.wiki" placeholderTextColor={c.mute} autoCapitalize="none" autoCorrect={false}
    style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.ink}]}/>
   <Text style={[styles.label,{color:c.mute}]}>访问令牌（写作台用，见服务器 ry-api/config.json）</Text>
   <TextInput value={tokenDraft} onChangeText={setTokenDraft} placeholder="粘贴 Bearer 令牌" placeholderTextColor={c.mute} autoCapitalize="none" autoCorrect={false} secureTextEntry
    style={[styles.input,{backgroundColor:c.paper,borderColor:c.line,color:c.ink,fontFamily:'monospace',fontSize:13}]}/>
   <Pressable onPress={test} style={[styles.btn,{backgroundColor:testing?c.mute:c.accent}]}>
    <Text style={{color:'#fff',fontWeight:'600'}}>{testing?'测试中…':'保存并测试'}</Text>
   </Pressable>
   {result?<Text style={{color:result.startsWith('✓')?c.accent:c.danger,marginTop:10,lineHeight:20}}>{result}</Text>:null}

   <Pressable onPress={onToggleDark} style={[styles.row,{backgroundColor:c.paper,borderColor:c.line}]}>
    <Text style={{flex:1,color:c.ink,fontWeight:'600'}}>深色模式</Text>
    <Pressable onPress={onToggleDark} style={[styles.switch,{backgroundColor:dark?c.accent:c.line}]}>
     <View style={[styles.knob,{alignSelf:dark?'flex-end':'flex-start',backgroundColor:'#fff'}]}/>
    </Pressable>
   </Pressable>

   {token&&<React.Fragment>
    <Text style={[styles.label,{color:c.mute}]}>我的内容（含草稿，点按编辑）</Text>
    {posts===null?<View style={{padding:16}}><ActivityIndicator color={c.accent}/></View>:
     posts.length===0?<Text style={{color:c.mute,marginBottom:8}}>还没有内容，回信息流点 ＋ 写一篇</Text>:
     <View style={{gap:10,marginBottom:8}}>
      {posts.map(p=><Pressable key={p.id} onPress={()=>onEdit(p)} style={[styles.row,{backgroundColor:c.paper,borderColor:c.line}]}>
       <View style={{flex:1}}>
        <View style={{flexDirection:'row',alignItems:'center',gap:8}}>
         <View style={[styles.tag,{backgroundColor:tagBg(dark)[['文章','笔记','项目'].indexOf(p.type)]}]}>
          <Text style={{color:tagColors(dark)[['文章','笔记','项目'].indexOf(p.type)],fontSize:11,fontWeight:'600'}}>{p.type}</Text>
         </View>
         {!p.published&&<View style={[styles.tag,{backgroundColor:c.soft}]}><Text style={{color:c.mute,fontSize:11}}>草稿</Text></View>}
         <Text style={{color:c.mute,fontSize:12}}>{date(p.updated)}</Text>
        </View>
        <Text style={{color:c.ink,fontWeight:'600',marginTop:6}} numberOfLines={1}>{p.title}</Text>
       </View>
       <Pressable onPress={()=>remove(p)} hitSlop={8} style={{padding:6}}><Text style={{color:c.danger,fontSize:16}}>🗑</Text></Pressable>
      </Pressable>)}
     </View>}
   </React.Fragment>}

   <Text style={[styles.label,{color:c.mute}]}>关于</Text>
   <Pressable style={[styles.row,{backgroundColor:c.paper,borderColor:c.line}]} onPress={()=>Linking.openURL(api.base)}>
    <Text style={{flex:1,color:c.ink,fontWeight:'600'}}>日影手记 · ry.wiki</Text>
    <Text style={{color:c.accent}}>打开网站 ↗</Text>@@@
   </Pressable>
   <Text style={{color:c.mute,fontSize:12,marginTop:10,lineHeight:18}}>
    令牌只存在这台设备上。拍照、录像、相册上传走 api/uploads；发布走 api/posts；已发布内容随下次部署同步到网站。
   </Text>
  </ScrollView>
 </View>
}

const styles=StyleSheet.create({
 bar:{paddingHorizontal:18,paddingVertical:14,borderBottomWidth:1},
 head:{fontSize:19,fontWeight:'700'},
 label:{fontSize:12,marginTop:18,marginBottom:8},
 input:{borderRadius:14,borderWidth:1,paddingHorizontal:14,paddingVertical:12},
 btn:{marginTop:12,alignSelf:'flex-start',borderRadius:999,paddingHorizontal:22,paddingVertical:10},
 row:{flexDirection:'row',alignItems:'center',borderRadius:14,borderWidth:1,padding:14,marginBottom:2},
 tag:{borderRadius:999,paddingHorizontal:8,paddingVertical:2},
 switch:{width:50,height:29,borderRadius:15,padding:3,justifyContent:'center'},
 knob:{width:23,height:23,borderRadius:12}
})