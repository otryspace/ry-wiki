"use client"
import {Fragment,useEffect,useState} from 'react'
import {Pause,Play,RotateCcw} from 'lucide-react'
export function Tomato(){
 const [duration,setDuration]=useState(1500)
 const [remaining,setRemaining]=useState(duration)
 const [end,setEnd]=useState(0)
 function reset(n:number){setDuration(n);setEnd(0);setRemaining(n)}
 useEffect(()=>{
  if(!end)return
  const tick=()=>{
   const n=Math.max(0,Math.ceil((end-Date.now())/1000))
   setRemaining(n); if(!n)setEnd(0)
  }
  const id=setInterval(tick,250)
  return ()=>clearInterval(id)
 },[end])
 return <section className="tool">
 <div className="actions">{[1500,300].map(n=><button className={duration===n?'solid':''} key={n} onClick={()=>reset(n)}>{n===1500?'专注':'休息'}</button>)}</div>
 <strong>{String(Math.floor(remaining/60)).padStart(2,'0')}:{String(remaining%60).padStart(2,'0')}</strong>
 {!remaining&&<p role="status">本轮结束了！</p>}
 <div className="actions"><button onClick={()=>{if(end)setEnd(0);else{setRemaining(remaining||duration);setEnd(Date.now()+(remaining||duration)*1000)}}}>{end?<Pause/>:<Play/>}{end?'暂停':remaining&&remaining!==duration?'继续':'开始'}</button><button onClick={()=>reset(duration)}><RotateCcw/>重置</button></div>
 </section>
}
export function Counter(){
 const [value,set]=useState('')
 return <section className="tool">
 <textarea rows={6} aria-label="需要统计的文本" placeholder="输入或粘贴一段文字…" value={value} onChange={e=>set(e.target.value)}/>
 <p aria-live="polite">{Array.from(value.replace(/\s/g,'')).length} 个非空白字符 · {value.trim()?value.trim().split(/\n\s*\n/).length:0} 段</p></section>
}
function inline(line:string){
 return line.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\((?:https?:\/\/|#read\/)[^\s)]+\)|`[^`]+`)/g).map((s,i)=>{
 const link=s.match(/^\[([^\]]+)\]\(((?:https?:\/\/|#read\/)[^\s)]+)\)$/)
 if(link)return <a key={i} href={link[2]} target={link[2].startsWith('#')?undefined:'_blank'} rel="noopener noreferrer">{link[1]}</a>
 if(s.startsWith('**')&&s.endsWith('**'))return <b key={i}>{s.slice(2,-2)}</b>
 if(s.startsWith('`')&&s.endsWith('`'))return <code key={i}>{s.slice(1,-1)}</code>
 return <Fragment key={i}>{s}</Fragment>
 })
}
export function Body({value}:{value:string}){
 const blocks:React.ReactNode[]=[]
 let code:string[]|null=null, lines:string[]=[]
 function flush(){
 if(lines.length)blocks.push(<p key={blocks.length}>{inline(lines.join('\n'))}</p>)
 lines=[]
 }
 for(const line of value.split('\n')){
 if(line.startsWith('```')){
 flush()
 if(code){blocks.push(<pre key={blocks.length}>{code.join('\n')}</pre>);code=null}else code=[]
 }else if(code)code.push(line)
 else if(/^#{1,3} /.test(line)){flush();blocks.push(<h2 key={blocks.length}>{inline(line.replace(/^#+ /,''))}</h2>)}
 else if(line.startsWith('- ')){flush();blocks.push(<div className="bullet" key={blocks.length}>{inline(line.slice(2))}</div>)}
 else if(!line.trim())flush()
 else lines.push(line)
 }
 flush()
 if(code)blocks.push(<pre key={blocks.length}>{code.join('\n')}</pre>)
 return <div className="prose">{blocks}</div>
}
