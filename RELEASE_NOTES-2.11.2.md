# PMCS launcher 2.11.2

## 安全与工程门禁

- 生产构建关闭 DevTools，仅 `--dev` 模式允许调试。
- 渲染进程开启 Electron `sandbox`。
- 剪贴板改为通过主进程 IPC 写入，兼容沙箱 preload。
- `renderer/react-bundle.js` 不再进入 Git，改为构建时生成。
- `npm run test:ui` 现在会先构建渲染层，避免读取旧产物。
- 关闭窗口的兜底等待从 8 秒缩短到 1.5 秒。

## 可读性

- 提高全局弱化文字对比度，`--muted-2` 从 `#647269` 调整为 `#7f9186`。
- 将大量 7–9.5px 辅助文字提升到 10.5–11px，正文字号同步上调。
- 新增字号设计令牌：
  - `--fs-xs: 10.5px`
  - `--fs-sm: 11.5px`
  - `--fs-md: 12.5px`
  - `--fs-lg: 14px`
  - `--fs-xl: 18px`
  - `--fs-2xl: 28px`
- 设置页描述列加宽，避免字号变大后过度换行。
- 增加全局 `:focus-visible` 键盘焦点描边。
- 补充 1240px 以下窗口的内边距适配。

## README

- 项目结构更新为当前 React 外壳 + 原生 DOM 业务视图。
- 安全边界补充 `sandbox` 与生产 DevTools 说明。
- 删除“无框架渲染层”的过期描述。

## 下载

- `PMCSLauncher-2.11.2-Setup.exe`
- `PMCSLauncher-2.11.2-Portable.zip`

## SHA256

```text
E2FD5318750AA5008B8C5DBBA249C416D3B1F457DEDD24FF740F7869C98AD328  PMCSLauncher-2.11.2-Setup.exe
0A01A8DFCCE9CD5EEFD20228F2DB57AD4AA560A7F5876AF31B8441CB50554731  PMCSLauncher-2.11.2-Portable.zip
```
