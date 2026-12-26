# ry.wiki 个人 Wiki · 双主题版

RY 的个人 Wiki，由两个主题合并在同一套代码里，可随时切换：

- **夏日海岸**（默认）— 海边插画、蓝色调、深色模式为夜色海面
- **橘猫书桌** — 橘猫书桌插画、暖色调，封面图与图标也随之切换

顶栏「主题」按钮弹出选单，选择结果保存在浏览器 `localStorage`，跨标签页同步；导出单文件版时默认主题会一并带上。

## 仓库内容

| 路径 | 说明 |
| --- | --- |
| `ry.wiki-themes.html` | 单文件本地版（双主题），浏览器直接打开即用，图片内嵌，含写作台 |
| `index.html` + `assets/` | 网站部署版（双主题，只读）：图片走 `/assets/` 外链可缓存，无写作台入口 |
| `使用说明.md` | 单文件版与 Sites 部署版的使用说明 |
| `ARTWORK.md` | 插画生成提示词记录 |
| `app/` | 前端源码：`wiki.tsx` 首页/搜索/阅读，`editor.tsx` 写作台，`appearance.tsx` 主题切换，`globals.css` 双主题样式，`api/wiki/` 作者验证接口 |
| `public/` | 两套插画与图标（`sky.webp` 海版、`cat-*.webp` 猫版） |
| `scripts/export-local.cjs` | 重新生成 `ry.wiki-themes.html` 单文件版 |
| `db/` `drizzle/` | D1 数据表与迁移 |

## 本地运行源码

Node.js ≥ 22.13，技术栈为 React 19 + [Vinext](https://github.com/cloudflare/vinext) + Cloudflare Workers + D1 + Drizzle，样式为 Tailwind 4 + shadcn/ui。

```sh
npm ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_burly_sentry.sql
npm run dev -- --hostname 127.0.0.1
```

在线部署版需要平台提供可信身份验证（写作台按 ChatGPT 账号 + 激活码鉴权），详见 `使用说明.md`。

## 单文件版注意

- 数据只保存在当前浏览器、当前文件地址下；移动文件、换浏览器或清理站点数据会丢内容，重要原稿请自行备份。
- 「写作台 → 导出公开网页」可生成只含已发布内容的静态 `index.html`，用于静态托管。
- 重新生成：`node scripts/export-local.cjs` 输出本地版 `ry.wiki-themes.html`；`node scripts/export-local.cjs --deploy` 输出网站版 `index.html` + `assets/`。不要覆盖自己的原稿。