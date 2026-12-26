const {spawnSync,execFileSync}=require('child_process')
const HOST=process.env.RY_HOST||'root@8.210.142.152'
const DIR='/var/www/folio/ry'
const SITE='https://ry.wiki'
const sleep=ms=>{execFileSync('cmd.exe',['/c','ping','-n','1','-w','2000','127.0.0.1'],{stdio:'ignore'})}
function step(label,args){
 for(let i=1;i<=5;i++){
  console.log(label+(i>1?' (retry '+i+')':''))
  const r=spawnSync(args[0],args.slice(1),{stdio:'inherit'})
  if(r.status===0)return true
  sleep(4000)
 }
 console.error('FAILED:',label)
 process.exit(1)
}
step('export',['node','scripts/export-local.cjs','--deploy'])
step('clean staging',['ssh','-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,'rm -rf '+DIR+'/assets.new'])
step('upload assets',['scp','-r','-o','BatchMode=yes','-o','ConnectTimeout=20','assets',HOST+':'+DIR+'/assets.new'])
step('upload pages',['scp','-o','BatchMode=yes','-o','ConnectTimeout=20','index.html','404.html','feed.xml','sw.js','manifest.webmanifest',HOST+':'+DIR+'/'])
step('swap',['ssh','-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,
 'set -e; cd '+DIR+'; rm -rf assets.old; if [ -d assets ]; then mv assets assets.old; fi; mv assets.new assets; chown -R www-data:www-data .; rm -rf assets.old; echo SWAP-OK'])
const html=execFileSync('curl.exe',['-s','--retry','4','--retry-delay','3',SITE+'/'],{encoding:'utf8',maxBuffer:64e6})
const checks=[['page 200 + og:image',html.includes('og:image')],['viewOnly seed',html.includes('"owner":false')]]
const img=html.match(/\/assets\/sky\.[0-9a-f]+\.webp/)[0]
const head=execFileSync('curl.exe',['-sI','--retry','4','--retry-delay','3',SITE+img],{encoding:'utf8'})
checks.push(['hashed asset 200',head.split('\r\n')[0].includes('200')],['asset immutable cache',/cache-control: public, max-age=31536000/i.test(head)],['rss link + sw + manifest',html.includes('application/rss+xml')&&html.includes('serviceWorker')&&html.includes('manifest.webmanifest')])
const feed=execFileSync('curl.exe',['-s','--retry','4','--retry-delay','3',SITE+'/feed.xml'],{encoding:'utf8'})
checks.push(['feed.xml valid',feed.includes('<rss version="2.0">')&&(feed.match(/<item>/g)||[]).length>=6])
for(const [name,ok] of checks)console.log((ok?'PASS':'FAIL')+'  '+name)
console.log('deployed',img)
process.exit(checks.every(c=>c[1])?0:1)