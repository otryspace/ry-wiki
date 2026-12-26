import {z} from 'zod'
import {access,readState} from '../../data'
import {settings,posts} from '@/db/schema'
import {eq,and} from 'drizzle-orm'
import {digest} from './verify'
export const dynamic='force-dynamic'
const reply=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>reply({error},status)
const slug=z.string().uuid()
const edit=z.object({
 cover:z.number().int().min(0).max(5),id:z.union([z.literal(''),slug]), title:z.string().trim().min(1).max(100),
 summary:z.string().trim().max(240),body:z.string().trim().min(1).max(80000),
 type:z.enum(['文章','笔记','项目']),updated:z.number().int().nonnegative(),
 url:z.union([z.literal(''),z.string().max(1500).url().regex(/^https?:\/\//i)]),
 published:z.boolean()
})
const action=z.discriminatedUnion('action',[
 z.object({action:z.literal('claim'),code:z.string().max(80)}),
 z.object({action:z.literal('profile'),name:z.string().trim().min(1).max(18),intro:z.string().trim().min(1).max(120),about:z.string().trim().min(1).max(5000)}),
 z.object({action:z.literal('samples'),value:z.boolean()}),
 z.object({action:z.literal('remove'),id:slug,updated:z.number()}),
 z.object({action:z.literal('save'),post:edit})
])
export async function POST(request:Request){
 if(request.headers.get('x-wiki')!=='editor'||request.headers.get('sec-fetch-site')==='cross-site')return fail('请求来源无效',403)
 const {user,owner,config,db}=await access()
 if(!user)return fail('请先登录',401)
 const input=action.safeParse(await request.json().catch(()=>null))
 if(!input.success)return fail('请检查标题、正文和链接格式，项目链接需要以 https:// 或 http:// 开头。')
 const a=input.data
 if(a.action==='claim'){
  if(config)return fail('站点已绑定作者',409)
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(a.code.trim()))
  if(Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')!==digest)return fail('激活码不正确',403)
  await db.insert(settings).values({id:1,owner:user.userId}).onConflictDoNothing()
 }else{
  if(!owner)return fail('仅作者可以编辑',403)
  if(a.action==='profile')await db.update(settings).set({profile:JSON.stringify({name:a.name,intro:a.intro,about:a.about})}).where(eq(settings.id,1))
  if(a.action==='samples')await db.update(settings).set({samples:a.value}).where(eq(settings.id,1))
  if(a.action==='save'||a.action==='remove'){
   const p=a.action==='save'?a.post:a
   const where=and(eq(posts.id,p.id),eq(posts.updated,p.updated))
   const changed=a.action==='remove'?await db.delete(posts).where(where).returning({id:posts.id}):
    a.post.id?await db.update(posts).set({...a.post,updated:Date.now()}).where(where).returning({id:posts.id}):
    await db.insert(posts).values({...a.post,id:crypto.randomUUID(),updated:Date.now()}).returning({id:posts.id})
   if(!changed.length)return fail('内容已在其他页面变更，请复制当前内容并刷新后重试。',409)
  }
 }
 return reply(await readState())
}
