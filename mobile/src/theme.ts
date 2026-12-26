export const types=['文章','笔记','项目']
const palettes={
  sea:[
    {bg:'#f2f6fd',paper:'#ffffff',ink:'#17294d',sub:'#465c7c',mute:'#61728d',line:'#dbe6f5',soft:'#e6f0ff',accent:'#2464c6',danger:'#bf3232',onAccent:'#ffffff'},
    {bg:'#101b31',paper:'#192744',ink:'#edf4ff',sub:'#c7dbfa',mute:'#a0b6d8',line:'#2b4060',soft:'#213354',accent:'#92c6ff',danger:'#ff9898',onAccent:'#132745'}
  ],
  cat:[
    {bg:'#faf6ed',paper:'#fffdf7',ink:'#422f22',sub:'#695040',mute:'#826752',line:'#eddfcc',soft:'#f8ead5',accent:'#954718',danger:'#b23528',onAccent:'#ffffff'},
    {bg:'#211c1a',paper:'#2f2622',ink:'#fff1df',sub:'#e7cdb1',mute:'#c8ac90',line:'#4f4036',soft:'#453429',accent:'#ffb980',danger:'#ff9898',onAccent:'#3b281c'}
  ]
}
export const colors=(dark:boolean,cat=false)=>palettes[cat?'cat':'sea'][dark?1:0]
export type Colors=ReturnType<typeof colors>
export const date=(updated:number)=>new Date(updated+28800000).toISOString().slice(0,10).replaceAll('-','.')
export const artwork=[
  {hero:require('../assets/covers/sky.webp'),name:'夏日海岸',covers:[require('../assets/covers/0.webp'),require('../assets/covers/1.webp'),require('../assets/covers/2.webp'),require('../assets/covers/3.webp'),require('../assets/covers/4.webp'),require('../assets/covers/5.webp')]},
  {hero:require('../assets/covers/cat-desk.webp'),name:'橘猫书桌',covers:[require('../assets/covers/cat-0.webp'),require('../assets/covers/cat-1.webp'),require('../assets/covers/cat-2.webp'),require('../assets/covers/cat-3.webp'),require('../assets/covers/cat-4.webp'),require('../assets/covers/cat-5.webp')]}
]
