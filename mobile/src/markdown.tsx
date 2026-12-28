import React from 'react'
import {Text,View,Linking} from 'react-native'
import {useWiki} from './session'
import {Colors} from './theme'

// 与网站一致的简单 Markdown：# 标题、**粗体**、`代码`、- 列表、``` 代码块、[文字](链接)、段落
function renderInline(s:string,key:string,c:Colors,open:(href:string)=>void){
 const re=/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
 const out:React.ReactNode[]=[]
 let last=0,m:RegExpExecArray|null
 let i=0
 while((m=re.exec(s))){
  if(m.index>last)out.push(s.slice(last,m.index))
  const t=m[0]
  if(t.startsWith('**'))out.push(<Text key={key+i} style={{fontWeight:'700',color:c.ink}}>{t.slice(2,-2)}</Text>)
  else if(t.startsWith('`'))out.push(<Text key={key+i} style={{fontFamily:'monospace',fontSize:13,backgroundColor:c.soft,color:c.accent,paddingHorizontal:3,borderRadius:4}}>{t.slice(1,-1)}</Text>)
  else{
   const mm=t.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
   if(mm)out.push(<Text key={key+i} style={{color:c.accent,textDecorationLine:'underline'}} onPress={()=>open(mm[2])}>{mm[1]}</Text>)
   else out.push(t)
  }
  last=m.index+t.length
  i++
 }
 if(last<s.length)out.push(s.slice(last))
 return out
}

export function Body({value,c,follow}:{value:string,c:Colors,follow?:(id:string)=>void}){
 const {api}=useWiki()
 function open(url:string){
  if(/^#read\/[a-z0-9-]+$/i.test(url)){
   if(follow){follow(url.slice(6));return}
   Linking.openURL(api.base+'/'+url).catch(()=>{})
  }
  else if(/^https?:\/\//i.test(url))Linking.openURL(url).catch(()=>{})
 }
 const inline=(text:string,key:string,c:Colors)=>renderInline(text,key,c,open)
 const lines=value.split('\n')
 const out:React.ReactNode[]=[]
 let list:string[]|null=null
 let code:string[]|null=null
 let key=0
 const flushList=()=>{
  if(!list)return
  out.push(<View key={'l'+key++} style={{marginVertical:8,paddingLeft:4}}>
   {list.map((it,i)=><View key={i} style={{flexDirection:'row',marginVertical:3}}>
    <Text style={{color:c.accent,marginRight:8}}>•</Text>
    <Text style={{flex:1,color:c.sub,lineHeight:24}}>{inline(it,'li'+i+'-'+key,c)}</Text>
   </View>)}
  </View>)
  list=null
 }
 const flushCode=()=>{
  if(code===null)return
  out.push(<View key={'c'+key++} style={{backgroundColor:c.soft,borderRadius:12,padding:14,marginVertical:10,borderWidth:1,borderColor:c.line}}>
   <Text style={{fontFamily:'monospace',fontSize:13,color:c.ink,lineHeight:20}}>{code.join('\n')}</Text>
  </View>)
  code=null
 }
 for(const raw of lines){
  const line=raw.trimEnd()
  if(line.startsWith('```')){
   if(code===null){flushList();code=[]}else flushCode()
   continue
  }
  if(code!==null){code.push(raw);continue}
  if(/^#{1,3} /.test(line)){
   flushList()
   const level=line.match(/^#+/)![0].length
   out.push(<Text key={'h'+key++} style={{fontWeight:'700',color:c.ink,fontSize:level===1?22:level===2?19:17,marginTop:level===1?22:16,marginBottom:8}}>{inline(line.slice(level+1),'h'+key,c)}</Text>)
   continue
  }
  if(/^[-*] /.test(line)){
   if(list===null){list=[];flushCode()}
   list.push(line.slice(2))
   continue
  }
  flushList()
  if(line.trim()==='')continue
  out.push(<Text key={'p'+key++} style={{color:c.sub,lineHeight:26,marginVertical:7}}>{inline(line,'p'+key,c)}</Text>)
 }
 flushList()
 flushCode()
 return <View>{out}</View>
}
