# PMCS launcher 2.14.0

## 更新检查

- 启动后自动检查 GitHub Releases 最新版本。
- 发现新版本时，标题栏右侧显示「新版本 x.y.z」。
- 点击后显示：
  - 当前版本
  - 最新版本
  - 发布时间
  - Release 更新说明
- 支持手动重新检查。
- 点击「打开下载页」直接打开对应 Release。
- 网络失败时静默处理，不影响启动；手动检查才会提示错误。

## 实现说明

- 检查地址：

```text
https://api.github.com/repos/Wuliuqi0126/PMCS-launcher-releases/releases/latest
```

- 结果缓存 1 小时，避免频繁请求。
- 只读取公开 Release 信息，不上传任何本地数据。
- 当前阶段负责「发现更新 + 跳转下载」，安装仍由用户运行安装包完成。

## 验证

```text
npm test          14 passed
npm run lint      0 errors
npm run test:ui   Errors: 0
```

## 下载

- `PMCSLauncher-2.14.0-Setup.exe`
- `PMCSLauncher-2.14.0-Portable.zip`

## SHA256

```text
57AAC13E5CB9B5C5797A1284B78C973FA85FF9E21C25FCFDDB82CB7C9CB6FDF3  PMCSLauncher-2.14.0-Setup.exe
E0E41ADDD3AA46C5C2F9DFAB17F7E85F141D97E7BF78F8DAD34DE424A095FB49  PMCSLauncher-2.14.0-Portable.zip
```
