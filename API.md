# ry.wiki 内容 API

给手机 app（及任何客户端）用的零依赖 REST API，跑在 ry.wiki 同一台服务器上。

## 部署形态

- 服务：`api/server.cjs` 单文件 Node 服务（无第三方依赖），监听 `127.0.0.1:8737`
- 位置：服务器 `/var/www/folio/ry-api/`，systemd 单元 `ry-wiki-api.service`（自动拉起）
- 入口：nginx 反代 `https://ry.wiki/api/` → 本机 8737
- 存储：`/var/www/folio/ry-api/data.json`（原子写入）
- 鉴权：`/var/www/folio/ry-api/config.json` 里的 token，**首次启动自动生成**，只在服务器上，不进仓库
- 随 `npm run deploy` 一起安装/更新/重启；部署时会拉取 `/api/state`，把 app 写的已发布文章合并进网站种子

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

### POST /api/posts

请求体（可直接传对象，或包一层 `{"post":{...}}`）：

```json
{
  "cover": 0,          // 0-5 封面图编号
  "type": "笔记",       // 文章 / 笔记 / 项目
  "title": "标题",      // 必填，≤100 字
  "summary": "摘要",    // ≤240 字
  "body": "正文",       // 必填，≤80000 字，支持简单 Markdown
  "url": "",            // 项目链接，http/https
  "published": true,    // 是否发布到网站
  "id": "",             // 新建留空；更新时传原 id
  "updated": 0          // 更新时传上次拿到的 updated 值（乐观并发，冲突返回 409）
}
```

响应 `{post, posts}`（更新后的完整列表）。校验失败 400，token 无效 401，并发冲突 409。

### 注意事项

- **请求体必须是 UTF-8**（`Content-Type: application/json; charset=utf-8`），带 BOM 或 GBK 会导致解析失败
- CORS 全开（`*`），GET 可被任意页面读取
- 服务器端只监听 127.0.0.1，外部一律走 nginx

## 快速验证

```sh
TOKEN=$(ssh root@<server> "node -pe \"require('/var/www/folio/ry-api/config.json').token\"")
curl https://ry.wiki/api/state
curl -X POST https://ry.wiki/api/posts -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json; charset=utf-8" \
  -d '{"post":{"cover":1,"type":"笔记","title":"测试","summary":"s","body":"b","url":"","published":true}}'
```

## 与网站的关系

网站首页 = 静态种子（`app/content.ts` 默认内容）+ **API 里的已发布文章**（部署时合并）。
所以 app 发布文章 → `npm run deploy` → 网站同步显示；删掉再部署则从网站消失。