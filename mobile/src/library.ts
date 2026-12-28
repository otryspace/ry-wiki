// Shared with the web reader. Keep this module independent of React Native and browser APIs.
export const types=['文章','笔记','项目']
export type Media={url:string,type:'image'|'video',poster?:string}
export type Post={
  id:string,cover:number,type:string,title:string,summary:string,body:string,
  url:string,published:boolean,updated:number,media?:Media[],tags?:string[],progress?:number
}

export const parseTags=(s:string)=>Array.from(new Set(s.normalize('NFKC').split(/[,，、#\s]+/).filter(Boolean).map(tag=>Array.from(tag).slice(0,24).join('')))).slice(0,12)
export const tagsOf=(posts:Post[])=>Array.from(new Set(posts.flatMap(p=>p.tags||[]))).sort()
export const progressOf=(v:unknown)=>Math.min(100,Math.max(0,Math.round(Number(v)||0)))
export const linkTo=(p:Post)=>'['+p.title.replace(/[\[\]\n]/g,' ')+'](#read/'+p.id+')'
export const date=(time:number)=>new Date(time+28800000).toISOString().slice(0,10).replaceAll('-','.')
export const thumbnail=(p:Post)=>p.media?.find(m=>m.type==='image')?.url || p.media?.find(m=>m.poster)?.poster
export const minutes=(p:Post)=>Math.max(1, Math.ceil(p.body.replace(/\s/g,'').length/350))
export const publicList=(posts:Post[],examples:Post[],samples:boolean,live:boolean)=>{
  const visible=posts.filter(p=>p.published===true&&types.includes(p.type))
  return (samples&&(!live||!visible.length)?visible.concat(examples):visible).sort((a,b)=>b.updated-a.updated)
}
export function toggleSaved(ids:string[],id:string){
  return ids.includes(id)?ids.filter(v=>v!==id):[id,...ids]
}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase()
export function createIndex(posts:Post[]){
  const index=posts.map(post=>({
    post,fields:[post.title,post.type,(post.tags||[]).map(t=>'#'+t).join(' '),post.summary,post.body].map(normalize),
    links:new Set(Array.from(post.body.matchAll(/\]\(#read\/([a-z0-9-]+)\)/gi),m=>m[1]))
  }))
  function search(query:string,category='全部',saved?:string[],tag=''){
    const words=Array.from(new Set(normalize(query).trim().split(/\s+/).filter(Boolean)))
    const allowed=saved&&new Set(saved)
    const results:{post:Post,score:number}[]=[]
    for(const {post,fields} of index){
      if(tag&&!post.tags?.includes(tag))continue
      if((category!=='全部'&&post.type!==category)||(allowed&&!allowed.has(post.id)))continue
      let score=0
      for(const word of words){
        const hit=fields.findIndex(text=>text.includes(word))
        if(hit<0){score=-1;break}
        score+=[10,6,5,4,1][hit]
      }
      if(score>=0)results.push({post,score})
    }
    return results.sort((a,b)=>b.score-a.score||b.post.updated-a.post.updated).map(r=>r.post)
  }
  function backlinks(id:string){
    return index.filter(row=>row.post.id!==id&&row.links.has(id)).map(row=>row.post)
  }
  return {search,backlinks}
}

export function savedChanges(previous:string[],current:string[]){
 const before=new Set(previous),after=new Set(current)
 return [...new Set([...previous,...current])].filter(id=>before.has(id)!==after.has(id)).map(id=>({id,saved:after.has(id)}))
}
export function reconcileOffline(cache:Post[],published:Post[]){
 const wanted=new Set(cache.map(p=>p.id))
 return published.filter(p=>p.published&&wanted.has(p.id))
}
export function sampleInfo(id:string){
 const map:Record<string,string[]>={wiki:['写作','工具'],keys:['工具','效率'],tomato:['效率','工具'],walk:['生活'],review:['生活','写作'],counter:['工具','写作']}
 return {tags:map[id]||[],progress:id==='tomato'?85:id==='counter'?100:undefined}
}
