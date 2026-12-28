# 日影手记 Android · 0.0.1 内测

[下载页面](https://ry.wiki/app/) · [功能规划和测试清单](../ROADMAP.md)

默认服务为 https://ry.wiki。阅读、搜索、分类、收藏和外观切换无需登录。预览版中，先在「设置」验证作者令牌，再从首页打开「写作台」，切换本机、云草稿、已发布。作者操作会写入所连接的站点。

本地并行测试用单独的 mobile 副本，在预构建前将其中 app.json 的 expo.name、scheme、android.package、android.versionCode 分别设为 `日影手记·预览`、`rywiki-preview`、`wiki.ry.notes.preview`、`3`。临时调试签名仅供测试，保留正式项目配置。两个安装包各自保存设置与草稿。

## 已发布的 0.0.1 构建信息

| 项目 | 值 |
| --- | --- |
| 系统 | Expo SDK 58、React Native 0.88、Expo Router |
| 包名 | wiki.ry.notes |
| 应用版本 | 0.0.1 内测 |
| Android versionCode | 2，旧版 1.0.0 使用 1 |
| 签名 | 沿用 1.0.0 的 Android 证书，签名密钥单独管理 |

## 本地运行与检查

在 mobile 目录使用 Node 22.13 以上版本，运行以下命令。

```sh
npm ci
npx expo lint --no-cache
npx tsc --noEmit
npx expo export --platform android
```

最后一步输出 Android 离线资源，APK 需要额外运行原生构建。使用本地 JDK、Android SDK、NDK 和 Gradle，在干净的临时工作副本中运行 `npx expo prebuild --platform android --no-install`。切换到生成的 android 目录，在 Windows 下执行 `.\gradlew.bat :app:assembleRelease`。Windows 下建议使用短路径。

发布前必须用原证书签名，并运行 `apksigner verify --verbose --print-certs` 对比新旧 APK。请勿分发预构建模板的调试签名包。签名材料、开发令牌和本地配置都不要加入 Git。此轮采用本机编译，保留已有 EAS 项目配置供后续使用。

本项目使用原版 App 的 AsyncStorage 3.2.1 读取已有设置。Expo 版本检查会提示 2.2.0，切换前需要先验证旧数据是否可读。原生模块使用 SDK 58 匹配的 Worklets 0.13.3 和 Reanimated 4.7.1，请用锁文件安装。测试优先使用原生安装包。

## 源码

- `src/app` 提供首页、阅读、写作台、编辑与设置路由。
- `src/library.ts` 提供与网站共享的内容索引和可见性规则。修改后在仓库根目录运行 `npm run test:library`。
- `src/storage.ts` 按站点隔离本机草稿和收藏，串行处理写入和删除。
- `src/session.tsx` 管理站点地址、令牌迁移及明暗模式，令牌存入 SecureStore。
- `src/api.ts` 处理作者鉴权、二进制上传与展示地址。发送给服务端时保留原始媒体相对路径。
- `src/examples.json` 和 `assets/covers` 是网站示例与双主题插画的本地副本。
- `src/markdown.tsx` 和 `src/video.tsx` 处理正文格式和按需播放。

## 本轮功能

- 首页按标签、类型或收藏过滤，开启「离线」可只看已保存的正文。阅读页支持跳转、反向引用、项目进度与继续阅读。进度只留在设备。
- 设置里的收藏同步码只用于同一站点的收藏夹。配对后在网页或 App 增删收藏，另一端回到列表时拉取。连接新版 HTTPS 服务才能使用。
- 写作时可引用其他公开手记并设置标签和项目进度。旧服务无法保存新字段时，保留本机副本。上传失败可在当前编辑器重试。旧服务可能永久删除内容。
- 预览包使用原来的独立测试包名，和 0.0.1 正式包的数据分开。

## 内测边界

- 停笔约 600 毫秒或退到后台尝试保存本机草稿。离开编辑器可保留或放弃。草稿未额外加密，退出作者模式仍会保留，卸载或清除数据可能丢失。
- 未缓存正文、远程附件、保存云草稿与发布需要网络。出现版本冲突可另存为新云草稿。相册选择和拍摄后立即上传，草稿的媒体 URL 也可直接访问。
- 本轮只有安卓 APK，iOS 暂未构建。
