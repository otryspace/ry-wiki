export type Colors={
 bg:string;paper:string;ink:string;sub:string;mute:string;line:string;soft:string;accent:string;danger:string
}
const sea={
 light:{bg:'#f6f9ff',paper:'#ffffff',ink:'#17294d',sub:'#465c7c',mute:'#637594',line:'#e0e8f6',soft:'#edf4ff',accent:'#2879f5',danger:'#dc2626'},
 dark:{bg:'#101b33',paper:'#192744',ink:'#edf4ff',sub:'#c7dbfa',mute:'#a0b6d8',line:'#2b4060',soft:'#213354',accent:'#73b8ff',danger:'#f87171'}
}
export const colors=(dark:boolean):Colors=>dark?sea.dark:sea.light
// 文章 / 笔记 / 项目
export const tagColors=(dark:boolean)=>dark?['#fbbf24','#2dd4bf','#a78bfa']:['#b45309','#0f766e','#6d28d9']
export const tagBg=(dark:boolean)=>dark?['#3a2f14','#0f2e2b','#2a2140']:['#fdf3e3','#e4f5f2','#efeafc']
export const coverColors=(dark:boolean)=>dark?['#2e4a7a','#4a3a6e','#2e6a5e','#6e4a3a','#3a4a6e','#5e3a56']:['#c7d9f5','#ddd2f0','#c9e8e0','#f0dcc9','#cfd9f2','#e8cfd9']
export const date=(updated:number)=>new Date(updated+28800000).toISOString().slice(0,10).replaceAll('-','.')