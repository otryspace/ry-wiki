# 日影手记 Android · 0.0.1 内测

[下载页面](https://ry.wiki/app/) · [功能规划和测试清单](../ROADMAP.md)

默认服务为 https://ry.wiki。阅读、搜索、分类和外观切换无需登录。在「设置」中验证作者令牌即可使用写作台。「我的」可以打开草稿和已发布手记。网站自动读取公开内容。

## 构建信息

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

- `src/app` 提供首页、阅读、写作与设置路由。
- `src/session.tsx` 管理站点地址、令牌迁移及明暗模式，令牌存入 SecureStore。
- `src/api.ts` 处理作者鉴权、二进制上传与展示地址。发送给服务端时保留原始媒体相对路径。
- `src/examples.json` 和 `assets/covers` 是网站示例与双主题插画的本地副本。
- `src/markdown.tsx` 和 `src/video.tsx` 处理正文格式和按需播放。

## 内测边界

- 正文需要主动保存。相册选择和拍摄后立即上传，草稿的媒体 URL 也可直接访问。
- 查看文章和保存草稿需要网络。切换设备发生冲突时，请先复制修改的文字，再刷新原稿。
- 本轮只有安卓 APK，iOS 暂未构建。
