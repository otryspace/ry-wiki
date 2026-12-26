'use client'
import {useEffect, useRef, useState} from 'react'
import {Check, Palette} from 'lucide-react'

declare global {
  interface Window {
    ryImages?: Record<string,string>
    ryDefaultStyle?: string
    viewOnly?: boolean
  }
}
export function imagePath(path:string) {
  return typeof window === 'undefined' ? path : window.ryImages?.[path] ?? path
}
export function coverPath(cat:boolean, n:number) {
  return imagePath('/'+(cat?'cat-':'')+n+'.webp')
}
export function siteIcon(cat:boolean) {
  return imagePath(cat?'/cat-favicon.svg':'/favicon.svg')
}
const preference='ry-wiki:appearance:v1'

export function useAppearance() {
  const [cat,setCat]=useState(false)
  useEffect(()=>{
    let choice=window.ryDefaultStyle
    try { choice=localStorage.getItem(preference) || choice } catch {}
    setCat(choice==='cat')
    function sync(event:StorageEvent) {
      if(event.key===preference)setCat((event.newValue || window.ryDefaultStyle)==='cat')
    }
    window.addEventListener('storage',sync)
    return ()=>window.removeEventListener('storage',sync)
  },[])
  useEffect(()=>{
    document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]').forEach(link=>{ link.href=siteIcon(cat) })
  },[cat])
  function select(value:boolean){
    setCat(value)
    try {localStorage.setItem(preference,value?'cat':'sea')} catch {}
  }
  return {cat,select}
}

export function Appearance({cat,select,closeMenu}:{cat:boolean,select:(cat:boolean)=>void,closeMenu:()=>void}){
  const [visible,show]=useState(false)
  const group=useRef<HTMLDivElement>(null)
  const button=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!visible)return
    function closeOutside(e:Event){
      if(!group.current?.contains(e.target as Node))show(false)
    }
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){show(false);button.current?.focus()}
    }
    document.addEventListener('pointerdown',closeOutside)
    document.addEventListener('focusin',closeOutside)
    document.addEventListener('keydown',escape)
    return ()=>{
      document.removeEventListener('pointerdown',closeOutside)
      document.removeEventListener('focusin',closeOutside)
      document.removeEventListener('keydown',escape)
    }
  },[visible])
  return <div className="appearance" ref={group}>
    <button type="button" className="style-trigger" aria-expanded={visible} aria-controls="styles" ref={button}
      title="切换主题" aria-label="切换主题" onClick={()=>{ closeMenu();show(!visible) }}>
      <Palette/><span>主题</span>
    </button>
    <div id="styles" className="styles" role="group" aria-label="网站主题" hidden={!visible}>
      {visible&&[false,true].map(isCat=><button type="button" key={String(isCat)} aria-pressed={isCat===cat}
        onClick={()=>{select(isCat);show(false);button.current?.focus()}}>
        <img className={isCat?'desk-preview':'sea-preview'} alt="" src={imagePath(isCat?'/cat-desk.webp':'/sky.webp')}/>
        <span>{isCat?'橘猫书桌':'夏日海岸'}{cat===isCat&&<Check/>}</span>
      </button>)}
    </div>
  </div>
}
