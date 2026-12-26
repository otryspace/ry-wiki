# 日影手记 · 手机 App

ry.wiki 的移动客户端（Expo / React Native），配合同一套内容 API 使用：刷信息流、写文章笔记、拍照录像上传、发布到网站。

## 功能

- **信息流**：已发布内容列表（下拉刷新），卡片显示媒体首图/视频封面/封面色块，类型标签 + 日期
- **阅读**：图片、视频（带 poster 封面，点击播放）、简单 Markdown（# 标题、**粗体**、`代码`、列表、代码块、链接）、项目外链
- **写作**：标题/摘要/正文/类型（文章·笔记·项目）/项目链接/发布或草稿/封面编号；**媒体上传**——拍照、录视频、相册多选，逐个上传显示进度，可删除重传
- **设置**：服务器地址、访问令牌（本机保存）、连接测试、深色模式（跟随系统或手动）、我的内容（含草稿，编辑/删除）

## 运行

需要 Node ≥ 22.13（和网站一致）。手机上装 **Expo Go**（App Store / 各应用商店搜 Expo Go）。

```sh
cd mobile
npm install
npm start          # 起 Metro，终端出二维码
```

手机 Expo Go 扫码即可实时预览。改代码热更新。

### 配置

首次进入点右下角 ⚙：

1. 服务器保持 `https://ry.wiki`
2. 粘贴访问令牌（服务器 `/var/www/folio/ry-api/config.json` 里的 token）
3. 「保存并测试」——令牌有效后信息流出现 ＋ 按钮，可开始写作

### 发布流程

app 里写好 → 发布 → `npm run deploy`（仓库根目录）→ 网站同步显示。
草稿只有 app 里可见。

## 打包（EAS 云构建，已配置）

项目已链接 EAS：`@jiusang/ry-notes`（projectId 在 app.json）。token 存在用户环境变量 `EXPO_TOKEN`。

```sh
cd mobile
npx eas-cli build -p android --profile preview --non-interactive
```

- `preview` 出 **APK**（内部安装），`production` 出 AAB（上架用），`development` 出开发客户端
- 构建完从输出链接下载 APK，或 `eas build:view <id>` 查 artifacts
- 2026-12-27 首次构建成功，产物 76MB

## 代码结构

```
App.tsx              导航与配置（AsyncStorage 持久化）
src/api.ts           API 客户端（state/posts/save/remove/upload）
src/theme.ts         双主题色板（随网站）
src/markdown.tsx     Markdown 渲染（与网站同款语法）
src/video.tsx        视频块（poster 封面 + 点击播放，expo-video）
src/screens/         Feed / Read / Write / Settings
```

## 注意

- 令牌只存本机 AsyncStorage，不进仓库
- 媒体上传走 `PUT /api/uploads`（原始二进制），视频服务端自动截封面
- 上传中的媒体不能保存（会提示）；失败的可以移除重传
- 类型检查：`npx tsc --noEmit`；打包验证：`npx expo export --platform android`