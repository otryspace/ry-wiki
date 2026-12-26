# ry.wiki 内容 API

给手机 app（及任何客户端）用的零依赖 REST API，跑在 ry.wiki 同一台服务器上。

## 部署形态

- 服务：`api/server.cjs` 单文件 Node 服务（无第三方依赖），监听 `127.0.0.1:8737`
- 位置：服务器 `/var/www/folio/ry-api/`，systemd 单元 `ry-wiki-api.service`（自动拉起）
- 入口：nginx 反代 `https://ry.wiki/api/` → 本机 8737
- 存储：`/var/www/folio/ry-api/data.json`（原子写入）
- 鉴权：`/var/www/folio/ry-api/config.json` 里的 token，**首次启动自动生成**，只在服务器上，不进仓库
- 网站在前台读取公开内容。部署前备份原程序，仅在 API 源码变化时重启对应服务

## 接口

所有响应均为 JSON，写接口需要请求头 `Authorization: Bearer <token>`。

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/health` | — | 健康检查 |
| GET | `/api/state` | — | `{profile, samples, posts}`，只含已发布文章，按更新时间倒序 |
| GET | `/api/posts` | ✓ | 全部文章（含草稿） |
| POST | `/api/posts` | ✓ | 新建或更新文章 |
| POST | `/api/profile` | ✓ | 更新 `{name, intro, about}` |
| DELETE | `/api/posts/:id` | ✓ | 删除文章 |
| PUT | `/api/uploads?name=<文件名>` | ✓ | 上传图片/视频，请求体为原始二进制，返回媒体 URL |
| GET | `/api/media` | ✓ | 已上传媒体列表 `{media:[{name,url,size}]}` |
| DELETE | `/api/media/<文件名>` | ✓ | 删除单个媒体文件 |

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

## 冒烟测试

```sh
TOKEN=$(ssh root@<server> "node -pe \"require('/var/www/folio/ry-api/config.json').token\"")
node scripts/api-test.cjs $TOKEN
```

13 项检查：health / state / 401 / 上传 / 415 / 建文 / 上屏 / 409 并发 / 更新 / 媒体列表 / 删文 / 删媒体 / 基线回归。

### POST /api/posts

请求体（可直接传对象，或包一层 `{"post":{...}}`）：

```json
{
  "cover": 0,          // 0-5 封面图编号（无 media 图片时使用）
  "type": "笔记",       // 文章 / 笔记 / 项目
  "title": "标题",      // 必填，≤100 字
  "summary": "摘要",    // ≤240 字
  "body": "正文",       // 必填，≤80000 字，支持简单 Markdown
  "url": "",            // 项目链接，http/https
  "published": true,    // 是否发布到网站
  "media": [{"url":"/media/xxxxxxxx.webp","type":"image"}],  // 可选，≤18 个，上传接口返回的 url
  "id": "",             // 新建留空；更新时传原 id
  "updated": 0          // 更新时传上次拿到的 updated 值（乐观并发，冲突返回 409）
}
```

响应 `{post, posts}`（更新后的完整列表）。校验失败 400，token 无效 401，并发冲突 409。

### 注意事项

- **请求体必须是 UTF-8**（`Content-Type: application/json; charset=utf-8`），带 BOM 或 GBK 会导致解析失败
- CORS 允许跨域访问。除公开接口外，其他读写请求都要验证 Bearer 令牌
- 服务器端只监听 127.0.0.1，外部一律走 nginx

## 本地验证

运行 `npm run test:api`。脚本会在项目 work 目录创建临时数据和随机令牌，使用本机随机端口，覆盖 9 个接口、权限、附件、草稿、409 冲突和长正文分块传输。不要对生产库执行写入型冒烟测试。

## 与网站的关系

网页加载、标签恢复可见、重新联网和前台每隔 60 秒会刷新公开内容。用户从手机发布或撤回后无需重新部署。RSS 单独在网站构建时生成快照。

原始媒体 URL 可被持有链接的人直接访问，删除文章不会删除文件。私密素材请勿上传。
