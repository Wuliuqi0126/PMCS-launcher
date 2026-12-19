# React 渲染进程

## 当前结构

- `main.jsx`：React 根组件，负责 Splash、标题栏、侧边栏、窗口外壳、路由视图桥接以及 `#view` 容器。
- `views/HomePage.jsx`：已迁移的首页视图，包含状态概览、实例入口和快捷操作。
- `views/InstancesPage.jsx`：已迁移的实例管理页面，通过 `data-action` 复用现有业务动作。
- `views/SettingsPage.jsx`：已迁移的设置主页面，表单仍复用现有保存和迁移逻辑。
- `views/VersionsPage.jsx`：已迁移的版本库主页面，包含最新版、筛选、列表和已下载视图。
- `views/ModsPage.jsx`：已迁移的模组市场页面，包含搜索结果、已安装列表、光影、皮肤和分页状态。
- `react-bundle.js`：由 `scripts/build-renderer.js` 使用 esbuild 打包生成，`index.html` 只加载这个入口。
- `../app.js`：现有业务引擎（路由、IPC、任务、实例、联机等），由 React 根组件在挂载后动态导入，继续管理 `#view` 内容。

## 为什么采用桥接

启动器已有 4000+ 行业务渲染和事件委托逻辑，直接全量重写风险很高。当前采用渐进式迁移：

1. React 先接管渲染根、窗口外壳和侧边栏。
2. 业务视图保留现有引擎，按页面逐步挂载独立 React 视图。
3. 后续可以按页面把 `#view` 内的渲染逐步替换为独立 React 页面组件。

## 构建

```bash
npm run build:renderer
```

生产包由 `npm run dist:dir` 自动先构建 React bundle。

## 迁移建议

优先迁移低耦合页面，例如首页、设置页；联机、任务、下载等强状态页面最后迁移。
