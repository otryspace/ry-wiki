'use client'
import {useEffect,useRef,useState} from 'react'
import {Dices,Search,Sun,Moon,Sparkles,Shuffle,UserRound,PenLine,LayoutGrid,List,FileText,NotebookPen,FolderOpen,X,Menu,CalendarDays,BookOpen,Clock3} from 'lucide-react'
import {State,Post,types,examples,profile as defaults} from './content'
import {version} from '../package.json'
import {Body,Tomato,Counter} from './widgets'
import Editor from './editor'
import {Appearance,useAppearance,imagePath,siteIcon,coverPath} from './appearance'
function Rays(){
 return <svg className="rays" viewBox="0 0 40 40" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><path d="M7 19L10 5M17 24L30 11M21 33L36 30"/></svg>
}


const sections=['home','articles','notes','projects','archive']
const labels=['首页',...types,'归档']
const icons=[FileText,NotebookPen,FolderOpen]
const date=(p:Post)=>new Date(p.updated+28800000).toISOString().slice(0,10).replaceAll('-','.')
function Meta({p}:{p:Post}){
 const i=types.indexOf(p.type), Icon=icons[i]
 return <div className="meta"><span className={'tag t'+i}><Icon/>{p.type}</span><time>{date(p)}</time></div>
}
function Cover({p,cat}:{p:Post,cat:boolean}){
 const image=p.media?.find(x=>x.type==='image')?.url||p.media?.find(x=>x.poster)?.poster
 return <img className="cover" loading="lazy" src={image||coverPath(cat,p.cover)} alt=""/>
}
function Card({p,cat}:{p:Post,cat:boolean}){
 return <a className="card" href={'#read/'+p.id}>
 <Cover p={p} cat={cat}/><div className="copy"><Meta p={p}/><h3>{p.title}</h3><p>{p.summary||p.body.replace(/[#*`]/g,'').slice(0,85)}</p></div>
 </a>
}
function Logo({cat}:{cat:boolean}){
 return <a className="logo" href="#home" aria-label="日影手记 首页"><img src={siteIcon(cat)} alt=""/><span className="identity">日影手记<small>ry.wiki</small></span></a>
}

export default function Wiki({initial,signIn,live=false}:{initial:State,signIn:string,live?:boolean}){
 const {cat,select}=useAppearance()
 const [data,refresh]=useState(initial),[path,route]=useState('home'),[list,view]=useState(false),[dark,theme]=useState(false)
 const [menu,toggle]=useState(false),[query,search]=useState(''),[max,limit]=useState(6)
 const [sync,setSync]=useState(live?'loading':'ok')
 const dialog=useRef<HTMLDialogElement>(null),box=useRef<HTMLInputElement>(null)
 const [page,id]=path.split('/'),profile=data.profile
 const posts=[...data.posts.filter(p=>p.published),...(data.samples?examples:[])].sort((a,b)=>b.updated-a.updated)
 const selected=posts.find(p=>p.id===id), index=sections.indexOf(page)
 const filtered=index===0?posts:posts.filter(p=>p.type===labels[index])
 const found=posts.filter(p=>(p.title+' '+p.summary+' '+p.type+' '+p.body).toLowerCase().includes(query.trim().toLowerCase()))
 const title=page==='read'?selected?.title:page==='about'?'关于我':page==='write'?window.viewOnly?'内容不存在':'写作台':labels[index]
 function find(){toggle(false);search('');dialog.current?.showModal();box.current?.focus()}
 useEffect(()=>{
  if(!live)return
  let active=true,pending=false
  let controller:AbortController|undefined
  async function update(){
   if(document.hidden||pending)return
   pending=true
   controller=new AbortController()
   const timeout=setTimeout(()=>controller?.abort(),15000)
   try{
    const response=await fetch('/api/state',{cache:'no-store',signal:controller.signal})
    if(!response.ok)throw Error()
    const remote=await response.json() as Pick<State,'posts'|'profile'|'samples'>
    if(!Array.isArray(remote.posts)||!remote.profile?.name)throw Error()
    const published=remote.posts.filter((p:Post)=>p.published===true && types.includes(p.type))
    if(!active)return
    const {name,intro,about}=remote.profile
    refresh(prev=>({...prev,profile:{name,intro,about:about||defaults.about},
     posts:published,samples:remote.samples===true&&published.length===0}))
    setSync('ok')
   }catch{if(active)setSync('offline')}
   finally{clearTimeout(timeout);pending=false}
  }
  update()
  const timer=setInterval(update,60000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('online',update)
  return ()=>{
   active=false
   controller?.abort()
   clearInterval(timer)
   document.removeEventListener('visibilitychange',update)
   window.removeEventListener('online',update)
  }
 },[live])
 useEffect(()=>{
 const change=()=>{route(location.hash.slice(1)||'home');toggle(false);limit(6);dialog.current?.close();window.scrollTo(0,0)}
 if(location.search==='?write=1')history.replaceState(null,'','/#write')
 change()
 try{view(localStorage.layout==='list');theme(localStorage.theme==='dark')}catch{}
 function key(e:KeyboardEvent){
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
 if(e.key==='Escape')toggle(false)
 }
 window.addEventListener('hashchange',change);window.addEventListener('keydown',key)
 return ()=>{window.removeEventListener('hashchange',change);window.removeEventListener('keydown',key)}
 },[])
 useEffect(()=>{document.title=(page==='home'?'日影手记 · ry.wiki':(title||'内容不存在')+' · 日影手记')},[page,title,profile.name])
 function layout(value:boolean){view(value);try{localStorage.layout=value?'list':'grid'}catch{}}
 return <div className={'site '+(cat?'cat':'coast')+(dark?' dark':'')}>
 <header><div className="bar wrap"><Logo cat={cat}/>
 <nav className={menu?'open':''}>{sections.map((s,i)=><a key={s} href={'#'+s} onClick={()=>toggle(false)} aria-current={(page===s||page==='read'&&labels[i]===selected?.type)?'page':undefined}>{labels[i]}</a>)}{live&&<a href="/app/" className="app-link">App ↗</a>}</nav>
 <div className="controls">
 <button className="search" aria-label="搜索站内内容" onClick={find}><Search/><span>搜索</span><kbd>Ctrl K</kbd></button>
 <Appearance cat={cat} select={select} closeMenu={()=>toggle(false)}/>
 <button className="icon" aria-label={dark?'浅色模式':'深色模式'} onClick={()=>{theme(!dark);try{localStorage.theme=dark?'light':'dark'}catch{}}}>{dark?<Sun/>:<Moon/>}</button>
 <button className="icon mobile" onClick={()=>toggle(!menu)} aria-expanded={menu} aria-label="导航菜单">{menu?<X/>:<Menu/>}</button>
 </div></div></header>
 <main className="wrap">
 {sync==='offline'&&<p role="status" className="sync-note">暂时无法连接服务器，内容可能有延迟。恢复连接后会自动刷新。</p>}
 {page==='home'&&(cat?<section className="hero"><div>
 <h1>你好，我是 <em>{profile.name}<svg className="underline" viewBox="0 0 110 15" preserveAspectRatio="none" aria-hidden="true"><path d="M4 11Q43 0 106 6Q52 6 24 13" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg><Rays/></em></h1>
 <p>{profile.intro}</p>
 <div className="actions">{posts.length>0&&<button className="solid" onClick={()=>location.hash='read/'+posts[Math.floor(Math.random()*posts.length)].id}><Dices/>随便逛逛</button>}<a href="#about" className="btn"><UserRound/>关于我</a></div></div>
 <img className="desk" fetchPriority="high" src={imagePath("/cat-desk.webp")} width="1774" height="887" alt="桌上放着书和微笑的电脑，一只橘猫在旁边打盹"/></section>:<section className="hero"><div className="welcome">
 <span className="kicker"><Sparkles/> RY.WIKI  /  个人知识库</span>
 <h1>你好，我是 <em>{profile.name}<span className="twinkle" aria-hidden="true">✦</span></em></h1>
 <p>{profile.intro}</p>
 <div className="actions">{posts.length>0&&<button className="solid" onClick={()=>location.hash='read/'+posts[Math.floor(Math.random()*posts.length)].id}><Shuffle/>随便逛逛</button>}<a href="#about" className="btn"><UserRound/>关于我</a></div></div>
 <img className="sky" fetchPriority="high" src={imagePath("/sky.webp")} width="2172" height="724" alt="夏日海边，戴着耳机的蓝发女孩倚着栏杆回眸"/>
 <svg className="tide" viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true"><path fill="currentColor" opacity=".48" d="M0 10Q260 39 565 23T1020 26T1440 17V49H0Z"/><path fill="currentColor" d="M0 24C250 65 465 9 790 31S1220 52 1440 19V49H0Z"/></svg></section>)}
 {index>=0&&index<4?<section className={index?'collection':'recent'}>
 <div className="sectionTitle"><h2>{cat?<svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true" className="burst" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round"><path d="M13 3L17 27M3 17L27 13M5 8L25 22M8 25L22 5"/></svg>:<Sparkles className="burst"/>}{index?title:'最近更新'}{live&&data.samples&&<small className="sample-label">示例</small>}</h2>
 <div className="switch"><button aria-label="卡片视图" aria-pressed={!list} onClick={()=>layout(false)}><LayoutGrid/></button><button aria-label="列表视图" aria-pressed={list} onClick={()=>layout(true)}><List/></button></div></div>
 <div className={list?'list':'grid'}>{filtered.slice(0,max).map(p=><Card p={p} key={p.id} cat={cat}/>)}</div>
 {!filtered.length&&<p className="empty">这里还没有发布内容。</p>}
 {max<filtered.length&&<button className="more" onClick={()=>limit(max+6)}>加载更多</button>}</section>:
 page==='write'?<Editor cat={cat} data={data} refresh={refresh} signIn={signIn}/>:
 page==='about'?<section className="reader about"><img src={siteIcon(cat)} alt=""/><h1>关于 {profile.name}</h1><Body value={profile.about}/><a href="#archive" className="btn"><CalendarDays/>浏览归档</a></section>:
 page==='archive'?<section className="reader archive"><h1>归档</h1><p>共 {posts.length} 条内容</p>{posts.map((p,i)=><div key={p.id}>{(i===0||date(p).slice(0,4)!==date(posts[i-1]).slice(0,4))&&<h2>{date(p).slice(0,4)}</h2>}<a href={'#read/'+p.id}><time>{date(p).slice(5)}</time><b>{p.title}</b><span>{p.type}</span></a></div>)}</section>:
 page==='read'&&selected?<article className="reader" key={id}><Meta p={selected}/><h1>{selected.title}</h1>{examples.includes(selected)&&<small>示例内容</small>}
 {selected.media&&selected.media.length>0&&<div className="media">{selected.media.map(m=><figure key={m.url}>{m.type==='video'?<video src={m.url} poster={m.poster} controls playsInline preload="metadata"/>:<img src={m.url} alt="" loading="lazy"/>}</figure>)}</div>}
  {id==='tomato'&&<Tomato/>}{id==='counter'&&<Counter/>}
 <Body value={selected.body}/>{selected.url&&<a href={selected.url} rel="noopener noreferrer" target="_blank" className="btn solid">访问项目</a>}
 <div className="actions bottom"><a href={'#'+sections[1+types.indexOf(selected.type)]} className="btn"><BookOpen/>全部{selected.type}</a><a href="#archive" className="btn"><Clock3/>归档</a></div></article>:
 <section className="reader"><h1>{sync==='loading'?'正在打开手记…':'没有找到这篇内容'}</h1><a href="#home" className="btn">回到首页</a></section>}
 </main>
 <footer className="wrap"><span>© {new Date().getFullYear()} 日影手记 · {version} 内测</span><a href={live?'/app/':'https://ry.wiki/app/'}>安卓 App 下载 ↗</a><a href="#write"><PenLine/>写作台</a></footer>
 <dialog ref={dialog} aria-label="搜索" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
 <div className="query"><Search/><input ref={box} autoComplete="off" aria-label="搜索关键词" placeholder="搜索文章、笔记和项目…" value={query} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&found.length){location.hash='read/'+found[0].id;dialog.current?.close()}}} onChange={e=>search(e.target.value)}/><button className="icon" aria-label="关闭搜索" onClick={()=>dialog.current?.close()}><X/></button></div>
 <div className="results"><small>{query?'找到 '+found.length+' 条内容':'最近更新'}</small>
 {found.map(p=><a href={'#read/'+p.id} key={p.id} onClick={()=>dialog.current?.close()}>{p.title}<span>{p.type}</span></a>)}
 {!found.length&&<p>没有匹配的内容，试试其他关键词。</p>}</div></dialog>
 </div>
}
