import {getDb} from '@/db'
import {settings,posts} from '@/db/schema'
import {eq,desc} from 'drizzle-orm'
import {getChatGPTUser} from './chatgpt-auth'
import {profile,State} from './content'

export async function access(){
 const db=getDb()
 const user=await getChatGPTUser()
 const [config]=await db.select().from(settings).limit(1)
 return {db,config,user,owner:!!user && config?.owner===user.userId}
}
export async function readState():Promise<State>{
 const {db,user,config,owner}=await access()
 const records=await db.select().from(posts).where(owner?undefined:eq(posts.published,true)).orderBy(desc(posts.updated))
 return {signedIn:!!user,owner,claimed:!!config,samples:config?.samples??true,profile:{...profile,...JSON.parse(config?.profile||'{}')},posts:records}
}
