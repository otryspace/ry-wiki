'use client'
import {useState} from 'react'
import {Eye,PenLine,Plus,Trash2} from 'lucide-react'
import {Post,State,types,blank} from './content'
import {coverPath} from './appearance'
import {Body} from './widgets'
export default function Editor({cat,data,refresh,signIn}:{cat:boolean,data:State,refresh:(d:State)=>void,signIn:string}){
 const [post,set]=useState<Post|null>(null),[error,notify]=useState(''),[busy,wait]=useState(false)
 const [preview,toggle]=useState(false),[code,enter]=useState(''),[bio,change]=useState(data.profile)
 async function send(obj:object){
 wait(true);notify('')
 try{
  const r=await fetch('/api/wiki',{method:'POST',headers:{'Content-Type':'application/json','X-Wiki':'editor'},body:JSON.stringify(obj)})
  const response=await r.json() as State & {error?:string}
  if(!r.ok)throw Error(response.error||'暂时无法保存')
  refresh(response);set(null);toggle(false);notify('已保存')
 }catch(e){notify(e instanceof Error?e.message:'请求失败，请稍后重试')}finally{wait(false)}
 }
 function edit(p:Post|null){set(p);notify('');toggle(false);window.scrollTo(0,0)}
 return <section className="reader editor">
 <h1>{post?(post.id?'编辑':'新建')+post.type:'写作台'}</h1>
 {!data.signedIn?<a className="btn solid" href={signIn} target="_top">登录作者账号</a>:!data.owner?
 data.claimed?<p>请使用已绑定的作者账号登录。</p>:
 <form onSubmit={e=>{e.preventDefault();send({action:'claim',code})}}>
 <p>首次使用时，请输入随网站交付的激活码，将当前登录账号绑定为唯一作者。之后可直接写作。</p>
 <input required autoComplete="off" type="password" placeholder="首次写作激活码" aria-label="激活码" value={code} onChange={e=>enter(e.target.value)}/>
 <button disabled={busy} className="solid">绑定并开始写作</button></form>:
 post?<form onSubmit={e=>{e.preventDefault();send({action:'save',post:{...post,published:(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='publish'}})}}>
 <div className="actions">{types.map(t=><button type="button" key={t} className={post.type===t?'solid':''} onClick={()=>set({...post,type:t,cover:post.id?post.cover:types.indexOf(t),url:t==='项目'?post.url:''})}>{t}</button>)}</div>
 <label>标题<input required maxLength={100} value={post.title} onChange={e=>set({...post,title:e.target.value})}/></label>
 <fieldset><legend>封面</legend><div className="picker">{(cat?['手账','键盘','番茄','球鞋','日历','打字机']:['海边道口','日落笔记','流星夜','樱花巷','夏日列车','深夜书桌']).map((name,i)=><button key={i} type="button" aria-pressed={post.cover===i} onClick={()=>set({...post,cover:i})}><img alt={name} src={coverPath(cat,i)}/></button>)}</div></fieldset>
 <label>摘要<input maxLength={240} value={post.summary} onChange={e=>set({...post,summary:e.target.value})}/></label>
 {post.type==='项目'&&<label>项目链接（可选）<input type="url" placeholder="https://" value={post.url} onChange={e=>set({...post,url:e.target.value})}/></label>}
 <div className="sectionTitle">正文<button type="button" onClick={()=>toggle(!preview)}>{preview?<PenLine/>:<Eye/>}{preview?'编辑':'预览'}</button></div>
 {preview?<Body value={post.body}/>:<textarea required aria-label="正文" rows={14} maxLength={80000} value={post.body} placeholder="支持 ## 小标题、**粗体**、- 列表、代码块和 [链接](https://…)" onChange={e=>set({...post,body:e.target.value})}/>}
 <div className="actions"><button className="solid" disabled={busy} value="publish">{post.published?'更新发布':'发布'}</button>
 <button disabled={busy} value="draft">{post.published?'转为草稿':'存草稿'}</button><button disabled={busy} type="button" onClick={()=>{if(confirm('放弃未保存的修改？'))edit(null)}}>取消</button></div>
 </form>:<>
 <div className="actions"><button className="solid" onClick={()=>edit(blank)}><Plus/>写新内容</button><button disabled={busy} onClick={()=>send({action:'samples',value:!data.samples})}>{data.samples?'隐藏':'显示'}示例内容</button></div>
 <details><summary>编辑个人介绍</summary>
 <form onSubmit={e=>{e.preventDefault();send({action:'profile',...bio})}}>
 <label>署名<input required value={bio.name} maxLength={18} onChange={e=>change({...bio,name:e.target.value})}/></label>
 <label>首页简介<textarea required value={bio.intro} maxLength={120} rows={3} onChange={e=>change({...bio,intro:e.target.value})}/></label>
 <label>关于我<textarea required value={bio.about} rows={8} maxLength={5000} onChange={e=>change({...bio,about:e.target.value})}/></label>
 <button disabled={busy} className="solid">保存介绍</button></form></details>
 {data.posts.map(p=><div className="manage" key={p.id}><div><small>{p.type} · {p.published?'已发布':'草稿'}</small><br/>{p.title}</div><button onClick={()=>edit(p)}>编辑</button><button aria-label={'删除'+p.title} disabled={busy} onClick={()=>{if(confirm('永久删除《'+p.title+'》？'))send({action:'remove',id:p.id,updated:p.updated})}}><Trash2/></button></div>)}
 </>}
 <p role="status">{busy?'保存中…':error}</p>
 </section>
}

