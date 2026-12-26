'use strict'
// Staged update of the existing installation. No provisioning or web server changes.
const {execFileSync}=require('node:child_process')
const {createHash}=require('node:crypto')
const fs=require('node:fs'),path=require('node:path')
const assert=require('node:assert/strict')
const {version}=require('../package.json')
const android=require('../android-release.json')
const apk=process.env.RY_APK
const host=process.env.RY_HOST||'root@8.210.142.152'
const args=['-o','BatchMode=yes','-o','ConnectTimeout=20','-o','ServerAliveInterval=15']
const ssh=(cmd,options)=>execFileSync('ssh',[...args,host,cmd],{encoding:'utf8',...options})
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
const write=(p,data)=>fs.writeFileSync(p,data)
const run=s=>execFileSync(process.execPath,s,{stdio:'inherit'})
assert.match(host,/^[a-zA-Z0-9_.]+@[a-zA-Z0-9.-]+$/)
assert.match(version,/^\d+\.\d+\.\d+$/)
assert.equal(android.version,version)
assert.equal(android.build,require('../mobile/app.json').expo.android.versionCode)
assert.match(android.sha256,/^[a-f0-9]{64}$/)
if(apk)assert.equal(hash(apk),android.sha256,'APK differs from the verified build')
const base='/var/www/folio'
const names='ry/index.html ry/app/index.html ry/app/ry-notes.apk ry-api/server.cjs'
const baseline=ssh('cd '+base+' && sha256sum '+names)
assert.equal(baseline.trim().split('\n').length,4)
const state=JSON.parse(ssh('curl -fsS http://127.0.0.1:8737/api/state',{maxBuffer:64*1024*1024}))
assert.ok(Array.isArray(state.posts)&&state.posts.every(p=>p.published===true))
write('api-state.json',JSON.stringify(state))
run(['scripts/export-local.cjs','--deploy'])
const html=fs.readFileSync('index.html','utf8')
assert.ok(html.includes('/api/state')&&html.includes('"owner":false')&&!html.includes('/api/wiki'))
const app=fs.readFileSync('app-download.html','utf8')
assert.ok(app.includes('/app/ry-notes-'+version+'.apk')&&app.includes(android.sha256)&&app.includes('/app/ry-notes-1.0.0.apk'))
fs.mkdirSync('work',{recursive:true})
const tmp=fs.mkdtempSync(path.resolve('work','publish-'))
fs.mkdirSync(path.join(tmp,'assets'))
const files=['index.html','404.html','feed.xml','manifest.webmanifest','sw.js','app-download.html']
for(const f of files)fs.copyFileSync(f,path.join(tmp,f))
fs.copyFileSync('api/server.cjs',path.join(tmp,'server.cjs'))
files.push('server.cjs')
const art=JSON.parse(html.match(/id="art">([^<]+)<\/script>/)[1])
for(const url of Object.values(art)){
  assert.match(url,/^\/assets\/[a-z0-9-]+\.[0-9a-f]{8}\.(webp|svg)$/)
  const f=url.slice(1)
  fs.copyFileSync(f,path.join(tmp,f))
  files.push(f)
}
if(apk){fs.copyFileSync(apk,path.join(tmp,'release.apk'));files.push('release.apk')}
write(path.join(tmp,'baseline'),baseline.replaceAll('\r',''))
files.push('baseline')
write(path.join(tmp,'SHA256SUMS'),files.map(f=>hash(path.join(tmp,f))+'  '+f+'\n').join(''))
const stage=ssh('umask 077 && mktemp -d /var/www/folio/.ry-release-XXXXXXXX').trim()
assert.match(stage,/^\/var\/www\/folio\/\.ry-release-[a-zA-Z0-9]+$/)
console.log('Upload',stage)
execFileSync('scp',['-r',...args,...fs.readdirSync(tmp),host+':'+stage+'/'],{cwd:tmp,stdio:'inherit'})
ssh('bash -se -- '+stage+' '+version+' '+android.sha256,{
 input:fs.readFileSync('scripts/activate-release.sh','utf8').replaceAll('\r',''),
 stdio:['pipe','inherit','inherit']
})

