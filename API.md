# ry.wiki 内容 API

给手机 app（及任何客户端）用的零依赖 REST API，跑在 ry.wiki 同一台服务器上。

本文件描述本地新版接口。新字段 tags 最多 12 个字符串，项目 progress 为 0 到 100 的整数。老客户端省略字段时保留已存值。服务端须使用单进程和独立可写目录，禁止将 data.json、config.json、shelves.json、backups 作为静态资源公开。上线前将 scripts/ry-routes.nginx.conf 的独立地址和动态订阅路由合并至现有 Nginx 站点，核对 /api/ 和 /media/ 路由并执行 nginx -t。仓库的发布脚本不自动改 Nginx。

## 部署形态

- 服务：`api/server.cjs` 单文件 Node 服务（无第三方依赖），监听 `127.0.0.1:8737`
- 位置：服务器 `/var/www/folio/ry-api/`，systemd 单元 `ry-wiki-api.service`（自动拉起）
- 入口：nginx 反代 `https://ry.wiki/api/` → 本机 8737
- 存储：`/var/www/folio/ry-api/data.json`（原子写入）
- 鉴权：`/var/www/folio/ry-api/config.json` 里的 token，**首次启动自动生成**，只在服务器上，不进仓库
- 网站在前台读取公开内容。部署前备份原程序，仅在 API 源码变化时重启对应服务

## 接口

除 RSS 外响应为 JSON，写接口需要请求头 `Authorization: Bearer <token>`。

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/health` | — | 健康检查 |
| GET | `/api/state` | — | `{profile, samples, posts, libraryVersion:2}`，只含已发布文章，按更新时间倒序 |
| GET | `/api/posts` | ✓ | 全部文章（含草稿） |
| POST | `/api/posts` | ✓ | 新建或更新文章 |
| POST | `/api/profile` | ✓ | 更新 `{name, intro, about}` |
| DELETE | `/api/posts/:id?updated=…` | ✓ | 移入回收站，传入 updated 可拒绝过期操作 |
| GET | `/api/feed` | — | 当前已发布文章的 RSS |
| GET | `/api/manage` | ✓ | 文章、资料、回收站、历史、快照和收藏夹摘要 |
| POST | `/api/restore` | ✓ | {id,updated} 从回收站恢复，可传 revision 指定历史版本。结果是草稿 |
| POST | `/api/purge` | ✓ | {id,updated} 彻底删除回收站文章及其修订 |
| POST | `/api/backups` | ✓ | 创建本机内容和媒体快照 |
| POST | `/api/backups/restore` | ✓ | {id,confirm} 两个值须为同一个快照编号。返回恢复前自动备份的编号 |
| POST | `/api/shelves` | ✓ | 新建收藏夹并仅返回一次同步码 |
| DELETE | `/api/shelves/:id` | ✓ | 移除收藏夹，吊销配对 |
| POST | `/api/shelf` | 同步码 | {changes:[{id,saved}]} 返回合并后的 ids，传空数组读取。上限 3000 条 |
| PUT | `/api/uploads?name=<文件名>` | ✓ | 上传图片/视频，请求体为原始二进制，返回媒体 URL |
| POST | `/api/accounts/register` | 邀请码 | {name,password,invite} 注册，返回 `{token,account}`。用户名 2-24 位，密码 6-72 位；`openRegister` 打开前需要有效邀请码（每码 10 次） |
| POST | `/api/accounts/login` | — | {name,password} 登录，返回新令牌 |
| GET | `/api/accounts/me` | 账号 | 当前账号 `{account}`；站长额外返回邀请码列表 |
| POST | `/api/accounts/logout` | 账号 | 撤销当前令牌 |
| POST | `/api/accounts/password` | 账号 | {current,next} 修改密码 |
| GET | `/api/accounts/invite` | ✓ | 站长：邀请码列表 |
| POST | `/api/accounts/invite` | ✓ | 站长：生成邀请码 |
| POST | `/api/accounts/invite/revoke` | ✓ | 站长：{code} 撤销邀请码 |
| GET | `/api/media` | ✓ | 已上传媒体列表 `{media:[{name,url,size,type,refs}]}`，refs 包括历史和回收站 |
| DELETE | `/api/media/<文件名>` | ✓ | 删除未引用媒体文件，有引用时返回 409 |

### 媒体上传（app 发笔记/视频用）

手机拍照、相册选图、录像都可以走这个接口——把文件的原始二进制 `PUT` 上来即可（不需要 multipart）：

```
PUT /api/uploads?name=photo.jpg
Authorization: Bearer <token>
Content-Type: image/jpeg      ← 随意，服务端只看 name 的扩展名

<文件二进制>
```

返回：

```json
{"url":"/media/xxxxxxxx.webp","name":"xxxxxxxx.webp","size":70688,"type":"image","mime":"image/webp","poster":"/media/xxxxxxxx-p.webp"}
```

- 图片 ≤20MB、视频 ≤200MB，超限 413
- 支持 jpg/jpeg/png/webp/gif/avif/heic（图）与 mp4/m4v/mov/webm（视频），其他 415
- **视频**上传后服务端用 ffmpeg 自动截取 0.5s 处的封面（≤720px webp），响应带 `poster` 字段；把 `poster` 一起放进 `media` 项，网站视频播放器会显示封面图
- 返回的 `url` 放进文章的 `media` 数组即可；网站端会自动渲染（卡片用首图，阅读页显示图片/视频播放器）
- 媒体文件经 nginx `/media/` 直出（一年强缓存），不过 API 服务
- 删除文章不会删媒体文件；用 `DELETE /api/media/<文件名>` 清理（孤儿文件无害，定期清一下即可）

上传多个媒体就多次调用，把返回的 url（视频含 poster）依次放进 `media`。

### 注意事项

- **请求体必须是 UTF-8**（`Content-Type: application/json; charset=utf-8`），带 BOM 或 GBK 会导致解析失败
- CORS 允许跨域访问。除公开接口外，其他读写请求都要验证 Bearer 令牌
- 服务器端只监听 127.0.0.1，外部一律走 nginx

## 本地验证

运行 `npm run test:api`。脚本会在项目 work 目录创建临时数据和随机令牌，使用本机随机端口，覆盖权限、附件、草稿、409 冲突、长正文分块传输、标签、历史、回收站、备份、同步及弱网重试。不要对生产库执行写入型冒烟测试。

## 与网站的关系

网页加载、标签恢复可见、重新联网和前台每隔 60 秒会刷新公开内容。用户从手机发布或撤回后无需重新部署。新版 RSS 可从 /api/feed 动态获取，旧 /feed.xml 应按路由说明转发。

原始媒体 URL 可被持有链接的人直接访问，删除文章不会删除文件。私密素材请勿上传。
