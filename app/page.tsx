import Workspace from './workspace'
export const dynamic='force-dynamic'
export default function Page(){return <Workspace hasAI={!!process.env.GEMINI_API_KEY}/>}
