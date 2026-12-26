# 日影手记 · ry.wiki 0.0.1 内测

[访问网站](https://ry.wiki/) · [安卓下载](https://ry.wiki/app/) · [内测规划](ROADMAP.md) · [接口清单](API.md)

当前线上部署使用 Nginx 静态站与独立的 Node 内容服务。手机发布后网页会自动读取公开内容。

- 在根目录使用 `npm run test:api` 做隔离测试，使用 `npm run export:site` 仅生成网站文件。
- `npm run deploy` 用于更新已有服务器，会通过 SSH 备份后发布，并核对已登记 Android 安装包。新 APK 先检查包名、签名和版本，更新 `android-release.json` 后使用 RY_APK 指向本地签名文件。仅发布网页时可复用服务器同版本安装包。
- 线上网站、App、单文件写作版及早期 Sites 环境的数据边界见规划文档。

RY 的个人 Wiki，由两个主题合并在同一套代码里，可随时切换：

- **夏日海岸**（默认）— 海边插画、蓝色调、深色模式为夜色海面
- **橘猫书桌** — 橘猫书桌插画、暖色调，封面图与图标也随之切换

顶栏「主题」按钮弹出选单，选择结果保存在浏览器 `localStorage`，跨标签页同步；导出单文件版时默认主题会一并带上。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| `ry.wiki-themes.html` | 单文件本地版（双主题），浏览器直接打开即用，图片内嵌，含写作台 |
| `index.html` + `assets/` + `404.html` | 网站部署版（双主题，只读）：图片带内容哈希走 `/assets/` 一年强缓存，含 SEO/OG 标签，无写作台入口 |
| `feed.xml` / `sw.js` / `manifest.webmanifest` | 部署版附属：RSS 订阅源、Service Worker（离线缓存、可安装 PWA）、站点清单 |
| `使用说明.md` | 单文件版与 Sites 部署版的使用说明 |
| `ARTWORK.md` | 插画生成提示词记录 |
| `app/` | 前端源码：`wiki.tsx` 首页/搜索/阅读，`editor.tsx` 写作台，`appearance.tsx` 主题切换，`globals.css` 双主题样式，`api/wiki/` 作者验证接口 |
| `public/` | 两套插画与图标（`sky.webp` 海版、`cat-*.webp` 猫版） |
| `scripts/export-local.cjs` | 生成两个版本：默认输出本地版，`--deploy` 输出网站版（哈希资源 + 404 页） |
| `scripts/deploy.cjs` | 默认调用 `scripts/release.cjs`，备份、校验并逐文件替换。旧的初始化脚本仅保留给单独配置新环境使用 |
| `api/server.cjs` | 内容 REST API（手机 app 用），零依赖单文件，详见 `API.md` |
| `mobile/` | 手机 App（Expo / React Native）「日影手记」，详见 `mobile/README.md` |
| `db/` `drizzle/` | D1 数据表与迁移 |

## 可选的 Vinext 和 Sites 开发环境

Node.js ≥ 22.13，技术栈为 React 19 + [Vinext](https://github.com/cloudflare/vinext) + Cloudflare Workers + D1 + Drizzle，样式为 Tailwind 4 + shadcn/ui。

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_burly_sentry.sql
npm run dev -- --hostname 127.0.0.1
```

此开发环境需要平台提供可信身份验证（写作台按 ChatGPT 账号 + 激活码鉴权），详见 `使用说明.md`。

## 单文件版注意

- 数据只保存在当前浏览器、当前文件地址下；移动文件、换浏览器或清理站点数据会丢内容，重要原稿请自行备份。
- 「写作台 → 导出公开网页」可生成只含已发布内容的静态 `index.html`，用于静态托管。
- 重新生成：`node scripts/export-local.cjs` 输出本地版 `ry.wiki-themes.html`；`node scripts/export-local.cjs --deploy` 输出网站版 `index.html` + `assets/` + `404.html`。不要覆盖自己的原稿。

## 部署

`npm run deploy` 一键上线到 ry.wiki（`RY_HOST` 环境变量可换服务器）：重新生成网站版 → scp 上传到暂存目录 → 原子换入 `assets/`（旧目录直接删除，不留旧哈希文件）→ 线上校验 OG 标签、只读种子、哈希资源、缓存头、RSS 与 PWA 文件。需要本机有该服务器的 SSH 密钥。

部署版附带：`https://ry.wiki/feed.xml`（RSS）、Service Worker（图片缓存优先、页面离线可读，可「安装」为应用）、hero 图 preload。插画按显示 2 倍宽重压过（`public/` 内即压缩版）。

改内容后想上线：编辑 `app/content.ts`（或本地版写作台）→ `npm run deploy`。

## 内容 API（手机 app）

`https://ry.wiki/api/` 提供内容读写（Bearer token 鉴权），app 写的已发布文章会在下次部署时合并进网站。完整接口说明见 **`API.md`**；token 在服务器 `/var/www/folio/ry-api/config.json`。