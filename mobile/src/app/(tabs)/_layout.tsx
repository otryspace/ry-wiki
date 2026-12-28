import {Tabs} from 'expo-router'
import {Text} from 'react-native'
import {useWiki} from '../../session'

function Glyph({g,color}:{g:string,color:string}){
  return <Text style={{fontSize:19,lineHeight:24,color}}>{g}</Text>
}
export default function TabLayout(){
  const {c}=useWiki()
  return <Tabs screenOptions={{
    headerShown:false,
    tabBarActiveTintColor:c.accent,
    tabBarInactiveTintColor:c.mute,
    tabBarLabelStyle:{fontSize:11,fontWeight:'600'},
    tabBarStyle:{backgroundColor:c.paper,borderTopColor:c.line},
  }}>
    <Tabs.Screen name="index" options={{title:'今天',tabBarIcon:({color}:{color:string})=><Glyph g="☀" color={color}/>} as never}/>
    <Tabs.Screen name="shelf" options={{title:'书架',tabBarIcon:({color}:{color:string})=><Glyph g="📚" color={color}/>} as never}/>
    <Tabs.Screen name="capture" options={{title:'记录',tabBarIcon:({color}:{color:string})=><Glyph g="✎" color={color}/>} as never}/>
    <Tabs.Screen name="me" options={{title:'我的',tabBarIcon:({color}:{color:string})=><Glyph g="👤" color={color}/>} as never}/>
  </Tabs>
}
