'use client'
import {useEffect,useRef,useState,useMemo} from 'react'
import {Dices,Search,Sun,Moon,Sparkles,Shuffle,UserRound,PenLine,LayoutGrid,List,FileText,NotebookPen,FolderOpen,X,Menu,CalendarDays,BookOpen,Clock3,TrendingUp} from 'lucide-react'
import {State,Post,types,examples,profile as defaults} from './content'
import {version} from '../package.json'
import {Body,Tomato,Counter} from './widgets'
import Manage from './manage'
import {useOffline,Pairing,ReadPosition,readCache} from './reading'
import {createIndex,publicList,thumbnail,tagsOf} from '../mobile/src/library'
import {ArchiveList,LibraryFilter,ReadingTools,useBookmarks} from './library'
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
function Info({p}:{p:Post}){
 return <div className="post-info">
  {p.tags?.map(t=><span key={t}>#{t}</span>)}
  {p.type==='项目'&&p.progress!==undefined&&<span className="project-level"><progress max={100} value={p.progress}/> {p.progress}%</span>}
 </div>
}
function Cover({p,cat}:{p:Post,cat:boolean}){
 const image=thumbnail(p)
 return <img className="cover" loading="lazy" src={image||coverPath(cat,p.cover)} alt=""/>
}
function Card({p,cat}:{p:Post,cat:boolean}){
 return <a className="card" href={'#read/'+p.id}>
 <Cover p={p} cat={cat}/><div className="copy"><Meta p={p}/><h3>{p.title}</h3><p>{p.summary||p.body.replace(/[#*`]/g,'').slice(0,85)}</p><Info p={p}/></div>
 </a>
}
function Logo({cat}:{cat:boolean}){
 return <a className="logo" href="#home" aria-label="日影手记 首页"><img src={siteIcon(cat)} alt=""/><span className="identity">日影手记<small>ry.wiki</small></span></a>
}

type Trend={repo:string;desc:string;lang:string;stars:string;week:string}
function Trending({live}:{live:boolean}){
 const [items,set]=useState<Trend[]|null>(null)
 useEffect(()=>{
  if(!live)return
  let on=true
  fetch('/api/trending',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(on&&d?.items)set(d.items)}).catch(()=>{})
  return ()=>{on=false}
 },[live])
 if(!live||!items)return null
 return <aside className="trending" aria-label="GitHub 本周热榜"><div className="trending-head"><h2><TrendingUp/>GitHub 本周热榜<span className="deco-star" aria-hidden="true">✦</span></h2><small>每 6 小时自动更新</small></div><svg className="deco-wave" viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true"><path d="M0 7Q20 1 40 7T80 7T120 7T160 7T200 7T240 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" opacity=".4"/></svg><svg className="deco-paw" viewBox="0 0 24 20" aria-hidden="true" fill="currentColor"><circle cx="6.2" cy="6.8" r="2.5"/><circle cx="11.4" cy="4.9" r="2.5"/><circle cx="17" cy="6.4" r="2.5"/><path d="M11.8 10.2c3 .4 5.6 2.6 5.3 5.2-.3 2.4-2.6 3.4-5 3.3-2.5-.1-5-1-5.4-3.4-.4-2.7 2.2-5.5 5.1-5.1Z"/></svg>
 <ol>{items.map((t,i)=><li key={t.repo}><a href={'https://github.com/'+t.repo} target="_blank" rel="noopener noreferrer">
 <span className="rank">{i+1}</span><span className="body"><b className="repo">{t.repo}</b><span className="desc">{t.desc}</span>
 <span className="stats">{t.lang&&<><i className="dot"/>{t.lang}</>}<b>{t.week?'+'+t.week:t.stars} ★</b></span></span></a></li>)}</ol>
 <a className="trending-more" href="https://github.com/trending?since=weekly" target="_blank" rel="noopener noreferrer">查看完整榜单 ↗</a></aside>
}

export default function Wiki({initial,signIn,live=false}:{initial:State,signIn:string,live?:boolean}){
 const {cat,select}=useAppearance()
 const [data,refresh]=useState(initial),[path,route]=useState('home'),[list,view]=useState(false),[dark,theme]=useState(false)
 const [menu,toggle]=useState(false),[query,search]=useState(''),[max,limit]=useState(6)
 const [sync,setSync]=useState(live?'loading':'ok')
 const dialog=useRef<HTMLDialogElement>(null),box=useRef<HTMLInputElement>(null)
 const [page,id]=path.split('/'),profile=data.profile
 const posts=useMemo(()=>publicList(data.posts,examples,data.samples,live),[data.posts,data.samples,live])
 const library=useMemo(()=>createIndex(posts),[posts])
 const bookmarks=useBookmarks(live)
 const offline=useOffline()
 const [tag,setTag]=useState('')
 const [cached,showOffline]=useState(false)
 const tags=tagsOf(posts)
 const activeTag=tags.includes(tag)?tag:''
 const offlineIds=offline.cache.map(p=>p.id)
 const [term,filter]=useState(''),[category,choose]=useState('全部'),[onlySaved,showSaved]=useState(false)
 function resetFilters(){setTag('');showOffline(false);filter('');choose('全部');showSaved(false);limit(6)}
 const count=posts.filter(p=>bookmarks.saved.includes(p.id)).length
 const selected=posts.find(p=>p.id===id), index=sections.indexOf(page)
 const filtered=library.search(term,index>0&&index<4?labels[index]:category,onlySaved?bookmarks.saved:undefined,activeTag).filter(p=>!cached||offlineIds.includes(p.id))
 const found=library.search(query)
 const refs=selected?library.backlinks(selected.id):[]
 const controls=<><LibraryFilter query={term} change={value=>{filter(value);limit(6)}} category={category}
   choose={value=>{choose(value);limit(6)}} onlySaved={onlySaved} flip={()=>{showSaved(!onlySaved);limit(6)}}
   count={count} showTypes={index===0||page==='archive'}/>
   <div className="topic-bar">
    <button aria-pressed={cached} onClick={()=>{showOffline(!cached);limit(6)}}>离线 {offline.cache.length}</button>
    {tags.map(t=><button key={t} aria-pressed={activeTag===t} onClick={()=>{setTag(activeTag===t?'':t);limit(6)}}>#{t}</button>)}
   </div></>
 const empty=(term||cached||activeTag||onlySaved||category!=='全部')?<div className="shelf-empty"><p>{cached&&!offline.cache.length?'打开手记，选择「保存离线正文」即可离线阅读。':onlySaved&&!count?'还没有收藏。打开手记，点击「收藏」就能在这里找到它。':'没有匹配的内容。'}</p><button onClick={resetFilters}>清除筛选</button></div>:<p className="empty">这里还没有发布内容。</p>
 const title=page==='manage'?'作者管理台':page==='pair'?'收藏同步':page==='read'?selected?.title:page==='about'?'关于我':page==='write'?window.viewOnly?'内容不存在':'写作台':labels[index]
 function find(){toggle(false);search('');dialog.current?.showModal();box.current?.focus()}
 useEffect(()=>{
  if(!live)return
  let active=true,pending=false,last=''
  let controller:AbortController|undefined
  async function update(){
   if(document.hidden||pending)return
   pending=true
   controller=new AbortController()
   const timeout=setTimeout(()=>controller?.abort(),15000)
   try{
    const response=await fetch('/api/state',{cache:'no-store',signal:controller.signal})
    if(!response.ok)throw Error()
    const text=await response.text()
    if(!active)return
    if(last===text){setSync('ok');return}
    const remote=JSON.parse(text) as Pick<State,'posts'|'profile'|'samples'>
    if(!Array.isArray(remote.posts)||!remote.profile?.name)throw Error()
    const published=remote.posts.filter((p:Post)=>p.published===true && types.includes(p.type))
    if(!active)return
    offline.reconcile(publicList(published,examples,remote.samples,true))
    last=text
    const {name,intro,about}=remote.profile
    refresh(prev=>({...prev,profile:{name,intro,about:about||defaults.about},
     posts:published,samples:remote.samples===true&&published.length===0}))
    setSync('ok')
   }catch{if(active){
    if(!last)refresh(prev=>({...prev,samples:false,posts:readCache()}))
    setSync('offline')
   }}
   finally{clearTimeout(timeout);pending=false}
  }
  update()
  const timer=setInterval(update,60000)
  document.addEventListener('visibilitychange',update)
  window.addEventListener('online',update)
  window.addEventListener('ry-update',update)
  return ()=>{
   active=false
   controller?.abort()
   clearInterval(timer)
   document.removeEventListener('visibilitychange',update)
   window.removeEventListener('online',update)
   window.removeEventListener('ry-update',update)
  }
 },[live])
 useEffect(()=>{
 let previous=''
 const change=()=>{const article=live&&location.pathname.match(/^\/p\/([a-z0-9-]+)\/?$/i)
 const next=location.hash.slice(1)||(article?'read/'+article[1]:'home')
 if(live&&/^read\/[a-z0-9-]+$/i.test(next)){
   history.replaceState(null,'','/p/'+next.slice(5))
 }else if(article)history.replaceState(null,'','/#'+next)
 if(!next.startsWith('read/')&&next!==previous){resetFilters();previous=next}route(next);toggle(false);dialog.current?.close();window.scrollTo(0,0)}
 if(location.search==='?write=1')history.replaceState(null,'','/#write')
 change()
 try{view(localStorage.layout==='list');theme(localStorage.theme==='dark')}catch{}
 function key(e:KeyboardEvent){
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find()}
 if(e.key==='Escape')toggle(false)
 }
 window.addEventListener('popstate',change);window.addEventListener('hashchange',change);window.addEventListener('keydown',key)
 return ()=>{window.removeEventListener('popstate',change);window.removeEventListener('hashchange',change);window.removeEventListener('keydown',key)}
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
 {bookmarks.syncError&&<p className="sync-note">收藏暂未同步，已保留本机修改。<a href="#pair">检查同步</a></p>}
 {offline.warning&&<p className="sync-note">保存失败，请检查浏览器可用空间。</p>}
 {bookmarks.warning&&<p role="status" className="sync-note">浏览器无法持久保存收藏，本次仅在页面内生效。</p>}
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
 {index>=0&&index<4?<div className={index===0&&live?' home-cols':undefined}>
 <section className={index?'collection':'recent'}>
 <div className="sectionTitle"><h2>{cat?<svg width="29" height="29" viewBox="0 0 30 30" aria-hidden="true" className="burst" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round"><path d="M13 3L17 27M3 17L27 13M5 8L25 22M8 25L22 5"/></svg>:<Sparkles className="burst"/>}{index?title:'最近更新'}{live&&data.samples&&<small className="sample-label">示例</small>}</h2>
 <div className="switch"><button aria-label="卡片视图" aria-pressed={!list} onClick={()=>layout(false)}><LayoutGrid/></button><button aria-label="列表视图" aria-pressed={list} onClick={()=>layout(true)}><List/></button></div></div>
 {controls}
 <div className={list?'list':'grid'}>{filtered.slice(0,max).map(p=><Card p={p} key={p.id} cat={cat}/>)}</div>
 {!filtered.length&&empty}
 {max<filtered.length&&<button className="more" onClick={()=>limit(max+6)}>加载更多</button>}</section>{index===0&&<Trending live={live}/>}</div>:
 page==='manage'&&live?<Manage update={()=>window.dispatchEvent(new Event('ry-update'))}/>:
 page==='pair'&&live?<Pairing/>:
 page==='write'?<Editor cat={cat} data={data} refresh={refresh} signIn={signIn}/>:
 page==='about'?<section className="reader about"><img src={siteIcon(cat)} alt=""/><h1>关于 {profile.name}</h1><Body value={profile.about}/><a href="#archive" className="btn"><CalendarDays/>浏览归档</a></section>:
 page==='archive'?<section className="reader archive-page"><h1>归档</h1>{controls}{filtered.length?<ArchiveList posts={filtered}/>:empty}</section>:
 page==='read'&&selected?<article className="reader" key={id}><Meta p={selected}/><h1>{selected.title}</h1>{examples.includes(selected)&&<small>示例内容</small>}
 <Info p={selected}/><ReadingTools post={selected} saved={bookmarks.saved.includes(selected.id)} toggle={()=>bookmarks.toggle(selected.id)} share={live}><ReadPosition post={selected} stored={offlineIds.includes(selected.id)} toggle={()=>offline.toggle(selected)}/></ReadingTools>
 {selected.media&&selected.media.length>0&&<div className="media">{selected.media.map(m=><figure key={m.url}>{m.type==='video'?<video src={m.url} poster={m.poster} controls playsInline preload="metadata"/>:<img src={m.url} alt="" loading="lazy"/>}</figure>)}</div>}
  {id==='tomato'&&<Tomato/>}{id==='counter'&&<Counter/>}
 <Body value={selected.body}/>{selected.url&&<a href={selected.url} rel="noopener noreferrer" target="_blank" className="btn solid">访问项目</a>}
 {refs.length>0&&<section className="backlinks"><h2>提到这篇手记的内容</h2>{refs.map(item=><a key={item.id} href={'#read/'+item.id}>{item.title} ↗</a>)}</section>}
 <div className="actions bottom"><a href={'#'+sections[1+types.indexOf(selected.type)]} className="btn"><BookOpen/>全部{selected.type}</a><a href="#archive" className="btn"><Clock3/>归档</a></div></article>:
 <section className="reader"><h1>{sync==='loading'?'正在打开手记…':'没有找到这篇内容'}</h1><a href="#home" className="btn">回到首页</a></section>}
 </main>
 <footer className="wrap"><span>© {new Date().getFullYear()} 日影手记 · {version} 内测</span><a href={live?'/app/':'https://ry.wiki/app/'}>安卓 App 下载 ↗</a>{live&&<><a href="#pair">收藏同步</a><a href="#manage"><PenLine/>作者管理台</a></>}<a href="#write"><PenLine/>写作台</a></footer>
 <dialog ref={dialog} aria-label="搜索" onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
 <div className="query"><Search/><input ref={box} autoComplete="off" aria-label="搜索关键词" placeholder="搜索文章、笔记和项目…" value={query} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&found.length){location.hash='read/'+found[0].id;dialog.current?.close()}}} onChange={e=>search(e.target.value)}/><button className="icon" aria-label="关闭搜索" onClick={()=>dialog.current?.close()}><X/></button></div>
 <div className="results"><small>{query?'找到 '+found.length+' 条内容':'最近更新'}</small>
 {found.map(p=><a href={'#read/'+p.id} key={p.id} onClick={()=>dialog.current?.close()}>{p.title}<span>{p.type}</span></a>)}
 {!found.length&&<p>没有匹配的内容，试试其他关键词。</p>}</div></dialog>
 </div>
}
