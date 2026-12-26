import type { Metadata } from 'next'
import './globals.css'
export const metadata: Metadata = {
  title:'日影手记 · ry.wiki',
  description:'日影手记，RY 的个人 Wiki，分享技术文章、日常笔记和独立项目。',
  icons:{icon:'/favicon.svg'}
}
export default function Layout({children}:{children:React.ReactNode}) {
  return <html lang="zh-CN"><body>{children}</body></html>
}
