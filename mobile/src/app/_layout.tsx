import {Stack} from 'expo-router'
import {StatusBar} from 'expo-status-bar'
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context'
import {useWiki,WikiProvider} from '../session'
import Welcome from './welcome'

function Layout(){
  const {dark,c,authed}=useWiki()
  return <SafeAreaView style={{flex:1,backgroundColor:c.bg}}>
    <StatusBar style={dark?'light':'dark'}/>
    {authed
      ? <Stack screenOptions={{headerShown:false,contentStyle:{backgroundColor:c.bg}}}/>
      : <Welcome/>}
  </SafeAreaView>
}
export default function Root(){
  return <SafeAreaProvider><WikiProvider><Layout/></WikiProvider></SafeAreaProvider>
}