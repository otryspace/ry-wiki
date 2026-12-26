import Wiki from './wiki'
import {readState} from './data'
import {chatGPTSignInPath} from './chatgpt-auth'
export const dynamic='force-dynamic'
export default async function Home(){
 return <Wiki initial={await readState()} signIn={chatGPTSignInPath('/?write=1')}/>
}
