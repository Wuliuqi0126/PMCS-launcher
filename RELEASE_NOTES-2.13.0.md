# PMCS launcher 2.13.0

## app.js 按路由拆分

原先 7,700 行的 `renderer/app.js` 拆分为 10 个源文件：

```text
renderer/src/app/
├─ 00-core.js       状态、DOM、格式化、图标与通用工具
├─ 10-router.js     路由分发与页面骨架
├─ 20-home.js       首页
├─ 30-instances.js  实例管理
├─ 40-versions.js   版本库
├─ 50-mods.js       模组市场
├─ 60-share.js      共享资源
├─ 70-lan.js        联机游玩
├─ 80-settings.js   设置
└─ 90-actions.js    事件委托与启动
```

构建时由 `scripts/build-app.js` 按文件名顺序拼接为：

```text
renderer/app.js
```

- `renderer/app.js` 不再进入 Git
- 单独的模块文件可独立阅读和修改
- 运行时仍是单文件，不改变加载方式，避免一次性迁移到 ES Module 带来的回归

## 构建链

```powershell
npm run build:app       # 只拼接业务视图
npm run build:renderer  # app.js + React 渲染层
```

`npm start`、`npm run test:ui`、`npm run dist:dir` 都会自动执行 `build:app`。

## 验证

```text
npm run test:ui   Errors: 0
npm run lint      0 errors
npm test          13 passed
```

## 下载

- `PMCSLauncher-2.13.0-Setup.exe`
- `PMCSLauncher-2.13.0-Portable.zip`

## SHA256

```text
D69EEF35909F21539C81A8EEAB93991E2650CE21E0D131C81028B6F6932F046E  PMCSLauncher-2.13.0-Setup.exe
66A603602622DA81D729EE7219BD3061544E257D4A190023FA7213FD8AC561FF  PMCSLauncher-2.13.0-Portable.zip
```
