export const types = ['文章','笔记','项目']
export type Media={url:string,type:'image'|'video',poster?:string}
export type Post = {cover:number,id:string,type:string,title:string,summary:string,body:string,url:string,published:boolean,updated:number,media?:Media[]}
export const profile = {
  name:'RY',
  intro:'在这里记录技术与生活，\n也收藏灵感闪过的每个瞬间。',
  about:'我喜欢把值得记住的东西写下来。一个问题的来龙去脉，会整理成文章。一个随手试过的技巧，就留在笔记里。\n\n这里也是我的小型工作台。做出来的工具，无论大小，都可以放在项目页里，慢慢打磨。'
}
export type State = {owner:boolean, signedIn:boolean, claimed:boolean,samples:boolean,profile:typeof profile,posts:Post[]}
function sample(id:string,n:number,date:string,title:string,summary:string,body:string):Post{
 return {id,cover:['wiki','keys','tomato','walk','review','counter'].indexOf(id),type:types[n],title,summary,body,url:'',published:true,updated:Date.parse(date+'T08:00:00Z')}
}
export const examples = [
sample('wiki',0,'2026-12-20','为什么我开始写个人 Wiki','从一堆散落的收藏，到一个可以反复翻阅的知识库。',`上次想找一个处理图片的办法，我翻了浏览器收藏、聊天记录和桌面上的截图。找到原文后才想起来，里面真正有用的只有两行。

这两行值得有一个固定的地址。于是有了这个 Wiki。

## 用问题给笔记命名
“图片处理”听起来很周全，过两个月却不一定能帮我找回那条笔记。我更愿意把标题写成“怎样把三张截图拼成一张长图”。下次碰到同样的问题，搜索框里敲进去的词恰好也是这些。

## 给答案留一个例子
复制一段命令很快。更重要的是记下当时的输入、期望的输出，还有最容易出错的一步。哪怕只写三行，下次也能接着做。

## 让旧内容长出新链接
每写完一篇，回头找一篇和它有关的旧笔记。两篇之间加一句为什么值得一起读。这样，整理就变成了一件能在写作时顺手做完的小事。

比如，想把找回资料的过程再缩短一点，可以从[几个常用的快捷键](#read/keys)开始。`),
sample('keys',1,'2026-12-16','每天都在用的几个快捷键','把浏览器里反复用到的操作，交给手指记住。',`这张速查表只记三个场景，用熟一个再加一个。以下以 Windows 桌面浏览器为例。

## 不小心关掉了标签页
按 **Ctrl + Shift + T** 恢复刚刚关闭的标签页。连续按几次，可以找回更早关掉的页面。

## 在当前页面找一句话
按 **Ctrl + F**，输入还记得的几个字。按 Enter 跳到下一处，Shift + Enter 返回上一处。

## 直接开始下一次搜索
按 **Ctrl + L** 选中地址栏，再输入想搜的关键词。想在这个 Wiki 里找内容，可以试试 **Ctrl + K**。`),
sample('tomato',2,'2026-12-09','小番茄 · 极简专注计时器','一个留在浏览器里的小工具，陪你专心做完一件事。',`先选一件能在一轮内推进的小事。比如把“写文章”缩小到“写完开头的三句话”，再按下开始。

## 设计笔记
把剩余时间放在最显眼的地方，只留下开始、暂停和重置。专注结束后，切换到休息模式，站起来走几步。

计时器会参考实际经过的时间。离开此页面会结束这轮计时。`),
sample('walk',0,'2026-11-27','给散步留一点空白','出门时不戴耳机，听一听平时错过的声音。',`一条走过很多遍的路，换个时间走，听起来就很不一样。

早上，面包店门口有金属架子推过地砖的咔哒声。傍晚，路口的树上传来一阵阵鸟鸣。平时这些声音都藏在耳机里的播客后面。

## 一个小练习
找一段十分钟就能走完的路。去的时候留意脚下，回来的时候抬头看。到家后写下一件以前没有注意到的事。

今天记下的是一扇二楼的窗。玻璃上贴着一只纸剪的猫，日落的时候，影子刚好落在窗台上。`),
sample('review',1,'2026-11-14','周末复盘的三个问题','花十分钟，把这一周收个尾。',`## 哪一刻让我觉得时间过得很快？
写下当时在做什么，以及是什么让自己投入其中。

## 哪件事重复做了三次？
如果总在找同一个文件，可以给它建个快捷入口。如果总在解释同一件事，可以整理成一篇笔记。

## 下周一打开电脑，先做什么？
把答案写成一个具体动作。比如“打开文档，给第三节补上一张图”。`),
sample('counter',2,'2026-11-03','字里行间 · 文本统计','粘贴一段文字，快速查看字数和段落数。',`写短文时可以在这里检查篇幅。工具按 Unicode 码点统计非空白字符，按连续的非空行统计段落。

输入的文字只在当前页面计算，离开后清空。`)
]
export const blank:Post={cover:0,id:'',type:'文章',title:'',summary:'',url:'',body:'',updated:0,published:false}

