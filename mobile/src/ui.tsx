import {Pressable,StyleSheet,Text,View} from 'react-native'
import {back,useWiki} from './session'

export function Button({text,onPress,filled=false,disabled=false,danger=false}:{text:string,onPress:()=>void,filled?:boolean,disabled?:boolean,danger?:boolean}){
  const {c}=useWiki()
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.button,{backgroundColor:filled?c.accent:c.soft,opacity:disabled?0.5:pressed?0.68:1}]}>
    <Text style={{color:filled?c.onAccent:danger?c.danger:c.accent,fontWeight:'600'}}>{text}</Text>
  </Pressable>
}

export function Bar({title,children}:{title:string,children?:React.ReactNode}){
  const {c}=useWiki()
  return <View style={[s.row,{paddingHorizontal:16,paddingVertical:10,borderBottomWidth:1,borderColor:c.line}]}>
    <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="返回" hitSlop={8} style={{minWidth:34}}>
      <Text style={{fontSize:30,lineHeight:36,color:c.ink}}>‹</Text>
    </Pressable>
    <Text style={{flex:1,fontSize:18,fontWeight:'700',color:c.ink}} numberOfLines={1}>{title}</Text>
    {children}
  </View>
}
export function Tabs({values,value,onPick}:{values:string[],value:string,onPick:(value:string)=>void}){
  return <View style={[s.row,{flexWrap:'wrap'}]}>
    {values.map(item=><Button key={item} text={item} filled={value===item} onPress={()=>onPick(item)}/>)}
  </View>
}
export const s=StyleSheet.create({
  page:{padding:18,paddingBottom:48,gap:14},
  row:{flexDirection:'row',alignItems:'center',gap:8},
  button:{minHeight:44,maxWidth:'100%',borderRadius:22,paddingHorizontal:12,paddingVertical:8,justifyContent:'center',alignItems:'center'},
  card:{borderRadius:18,borderWidth:1,padding:14,gap:8},
  field:{borderRadius:14,borderWidth:1,paddingHorizontal:14,paddingVertical:12,fontSize:15},
  section:{fontWeight:'700',fontSize:17,marginTop:8},
  title:{flexShrink:1,fontSize:17,lineHeight:24,fontWeight:'700'},
  hint:{fontSize:13,lineHeight:21},
  hero:{width:'100%',height:164,borderRadius:20,overflow:'hidden',justifyContent:'flex-end'},
  thumb:{height:86,width:'29%',borderRadius:12}
})
