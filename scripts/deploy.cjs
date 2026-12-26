// Legacy provisioning script. Use the staged release for the existing site.
if(!process.argv.includes('--provision')){
 require('./release.cjs')
 return
}
const {spawnSync,execFileSync}=require('child_process')
const fs=require('fs')
const HOST=process.env.RY_HOST||'root@8.210.142.152'
const DIR='/var/www/folio/ry'
const APIDIR='/var/www/folio/ry-api'
const SITE='https://ry.wiki'
const sleep=()=>{execFileSync('cmd.exe',['/c','ping','-n','1','-w','2000','127.0.0.1'],{stdio:'ignore'})}
function step(label,args){
 for(let i=1;i<=5;i++){
  console.log(label+(i>1?' (retry '+i+')':''))
  const r=spawnSync(args[0],args.slice(1),{stdio:'inherit'})
  if(r.status===0)return true
  sleep()
 }
 console.error('FAILED:',label)
 process.exit(1)
}
const curl=(...a)=>{try{return execFileSync('curl.exe',['-s','--retry','3','--retry-delay','3',...a],{encoding:'utf8',maxBuffer:64e6})}catch{return ''}}

// 1. 拉取 API 内容（app 写的文章合并进网站种子；API 不可用则跳过）
let merged=0
try{
 const state=JSON.parse(curl(SITE+'/api/state'))
 if(Array.isArray(state.posts)){fs.writeFileSync('api-state.json',JSON.stringify(state));merged=state.posts.length}
}catch{}
if(!fs.existsSync('api-state.json'))try{fs.rmSync('api-state.json')}catch{}
console.log('api merge:',merged,'posts')

// 2. 构建
step('export',['node','scripts/export-local.cjs','--deploy'])

// 3. 静态文件
step('clean staging',['ssh','-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,'rm -rf '+DIR+'/assets.new; mkdir -p '+APIDIR+'/media; mkdir -p '+DIR+'/app'])
step('upload assets',['scp','-r','-o','BatchMode=yes','-o','ConnectTimeout=20','assets',HOST+':'+DIR+'/assets.new'])
step('upload pages',['scp','-o','BatchMode=yes','-o','ConnectTimeout=20','index.html','404.html','feed.xml','sw.js','manifest.webmanifest',HOST+':'+DIR+'/'])
step('upload app page',['scp','-o','BatchMode=yes','-o','ConnectTimeout=20','app-download.html',HOST+':'+DIR+'/app/index.html'])
if(process.env.RY_APK)step('upload apk',['scp','-o','BatchMode=yes','-o','ConnectTimeout=20',process.env.RY_APK,HOST+':'+DIR+'/app/ry-notes.apk'])
step('swap',['ssh','-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,
 'set -e; cd '+DIR+'; rm -rf assets.old; if [ -d assets ]; then mv assets assets.old; fi; mv assets.new assets; chown -R www-data:www-data .; rm -rf assets.old; echo SWAP-OK'])

// 4. API 服务：上传 server.cjs、装 systemd、重启
const unit='[Unit]\nDescription=ry.wiki content API\nAfter=network.target\n\n[Service]\nWorkingDirectory='+APIDIR+'\nExecStart=/usr/bin/node '+APIDIR+'/server.cjs\nRestart=always\nRestartSec=3\n\n[Install]\nWantedBy=multi-user.target'
step('upload api',['scp','-o','BatchMode=yes','-o','ConnectTimeout=20','api/server.cjs',HOST+':'+APIDIR+'/server.cjs'])
step('install api',['ssh','-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,
 'set -e; mkdir -p '+APIDIR+
 '; if [ ! -f /etc/systemd/system/ry-wiki-api.service ]; then printf '+JSON.stringify(unit)+' > /etc/systemd/system/ry-wiki-api.service; systemctl daemon-reload; systemctl enable ry-wiki-api; fi'
 +'; systemctl restart ry-wiki-api; sleep 1; systemctl is-active ry-wiki-api'])

// 5. nginx 反代 /api/ + /media/
const nginxScript=[
'p="/etc/nginx/sites-enabled/rywiki.conf"',
's=open(p).read()',
'if "location /media/" not in s:',
'    block="    location /media/ {\\n        alias /var/www/folio/ry-api/media/;\\n        add_header Cache-Control \\"public, max-age=31536000, immutable\\";\\n    }\\n\\n"',
'    s=s.replace("    location /assets/ {",block+"    location /assets/ {",1)',
'if "client_max_body_size" not in s:',
'    s=s.replace("    location /api/ {\\n","    location /api/ {\\n        client_max_body_size 208m;\\n",1)',
'open(p,"w").write(s)',
'mt="/etc/nginx/mime.types"',
'm=open(mt).read()',
'if "package-archive" not in m:',
'    m=m.replace("application/manifest+json webmanifest;","application/manifest+json webmanifest;\\n\\tapplication/vnd.android.package-archive apk;",1)',
'    open(mt,"w").write(m)',
'print("nginx patched")',
''].join('\n')
for(let i=1;i<=5;i++){
 console.log('nginx api proxy'+(i>1?' (retry '+i+')':''))
 const r=spawnSync('ssh',['-o','BatchMode=yes','-o','ConnectTimeout=20',HOST,'python3 - && nginx -t && systemctl reload nginx && echo NGINX-OK'],{input:nginxScript,stdio:['pipe','inherit','inherit']})
 if(r.status===0)break
 sleep()
}

// 6. 线上校验
const html=curl(SITE+'/')
const checks=[['page 200 + og:image',html.includes('og:image')],['viewOnly seed',html.includes('"owner":false')]]
const img=html.match(/\/assets\/sky\.[0-9a-f]+\.webp/)[0]
const head=curl('-sI',SITE+img)
checks.push(['hashed asset 200',head.split('\r\n')[0].includes('200')],['asset immutable cache',/cache-control: public, max-age=31536000/i.test(head)],['rss link + sw + manifest',html.includes('application/rss+xml')&&html.includes('serviceWorker')&&html.includes('manifest.webmanifest')])
const feed=curl(SITE+'/feed.xml')
checks.push(['feed.xml valid',feed.includes('<rss version="2.0">')])
const health=curl(SITE+'/api/health')
checks.push(['api health',health.includes('"ok":true')])
const state=curl(SITE+'/api/state')
checks.push(['api state',state.includes('"posts"')])
const appPage=curl(SITE+'/app/')
checks.push(['app download page',appPage.includes('ry-notes-'+require('../package.json').version+'.apk')])
checks.push(['footer app link',html.includes('"/app/"')])
if(process.env.RY_APK){
 const apk=curl('-sI',SITE+'/app/ry-notes.apk')
 checks.push(['apk 200 + type',apk.split('\r\n')[0].includes('200')&&/package-archive/i.test(apk)])
}
for(const [name,ok] of checks)console.log((ok?'PASS':'FAIL')+'  '+name)
console.log('deployed',img,'· merged api posts:',merged)
process.exit(checks.every(c=>c[1])?0:1)
