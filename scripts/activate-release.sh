#!/usr/bin/env bash
# Existing ry.wiki deployment only. Never stage site data, media or signing keys.
set -Eeuo pipefail
umask 077
base=/var/www/folio
web=$base/ry
api=$base/ry-api
stage=$1
version=$2
digest=$3
old=809c696a5a4aa43629fa9d94d2ab02cb14e6ad67c37a83eec626f829cce67e3b
[[ "$stage" =~ ^/var/www/folio/\.ry-release-[a-zA-Z0-9]+$ ]]
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && "$digest" =~ ^[0-9a-f]{64}$ ]]
cd "$stage"
exec 9>"$base/.ry-release.lock"
flock -n 9
sha256sum --check --quiet SHA256SUMS
node --check server.cjs
test -f "$api/config.json" && test -f "$api/data.json" || exit 1
systemctl is-active --quiet ry-wiki-api
test -d "$web/app"
test -d "$web/assets"
hash(){ sha256sum "$1" | cut -d' ' -f1; }
current="$web/app/ry-notes.apk"
previous="$web/app/ry-notes-1.0.0.apk"
target="$web/app/ry-notes-$version.apk"
if [[ -f "$previous" ]]; then
  [[ "$(hash "$previous")" == "$old" ]]
else
  [[ "$(hash "$current")" == "$old" ]]
fi
if [[ -f "$target" ]]; then
  [[ "$(hash "$target")" == "$digest" ]]
else
  [[ -f release.apk && "$(hash release.apk)" == "$digest" ]]
fi
# Verify the files observed before the upload still match before replacing any.
(cd "$base" && sha256sum --check --quiet "$stage/baseline")
backup="$stage/before.tar"
tar -cpf "$backup" -C "$base" ry/index.html ry/404.html ry/manifest.webmanifest ry/feed.xml ry/sw.js ry/app/index.html ry/app/ry-notes.apk ry-api/server.cjs
tar -tf "$backup" >/dev/null
printf 'Backup %s\n' "$backup"
apiChanged=0
rollback(){
  trap - ERR
  echo 'Restoring previous site and API' >&2
  tar -xpf "$backup" -C "$base"
  if ((apiChanged)); then systemctl restart ry-wiki-api; fi
  exit 1
}
trap rollback ERR
publish(){
  local src=$1 dest=$2
  install -m 0644 -o www-data -g www-data "$src" "$stage/next"
  mv -fT "$stage/next" "$dest"
}
for file in assets/*; do
  dest="$web/$file"
  if [[ -e "$dest" ]]; then cmp -s "$file" "$dest"; else publish "$file" "$dest"; fi
done
if [[ ! -e "$previous" ]]; then publish "$current" "$previous"; fi
if [[ ! -e "$target" ]]; then publish release.apk "$target"; fi
if ! cmp -s server.cjs "$api/server.cjs"; then
  install -m 0644 server.cjs "$stage/service.next"
  mv -fT "$stage/service.next" "$api/server.cjs"
  apiChanged=1
  systemctl restart ry-wiki-api
fi
curl -fsS --retry 5 --retry-connrefused --retry-delay 1 http://127.0.0.1:8737/api/health | grep -q '"ok":true'
curl -fsS http://127.0.0.1:8737/api/state | node -e 'let s="";process.stdin.setEncoding("utf8");process.stdin.on("data",x=>s+=x).on("end",()=>{const o=JSON.parse(s);if(!Array.isArray(o.posts)||o.posts.some(p=>!p.published))process.exit(1);console.log("Published posts",o.posts.length)})'
if ! cmp -s "$target" "$current"; then publish "$target" "$current"; fi
for file in 404.html manifest.webmanifest feed.xml; do publish "$file" "$web/$file"; done
publish app-download.html "$web/app/index.html"
publish index.html "$web/index.html"
publish sw.js "$web/sw.js"
origin(){ curl -fsS --max-time 35 --resolve ry.wiki:443:127.0.0.1 "https://ry.wiki$1"; }
origin / > home.check
origin /app/ > app.check
cmp -s home.check index.html
cmp -s app.check app-download.html
origin /api/health | grep -q '"ok":true'
origin "/app/ry-notes-$version.apk" | sha256sum | grep -q "^$digest "
origin /app/ry-notes-1.0.0.apk | sha256sum | grep -q "^$old "
systemctl is-active ry-wiki-api
trap - ERR
echo "Released $version"

