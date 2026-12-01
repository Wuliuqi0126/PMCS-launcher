# PMCS launcher 2.15.0

## 公告栏重构

- 公告栏分为两个主分类：
  - 更新公告
  - 其他
- 更新公告内分为：
  - 内容更新：联机、模组、光影、资源、存档、实例等游戏体验内容
  - 功能更新：启动器界面、构建、安全、任务中心、更新检查等功能
- 两个分类显示各自条目数量。
- 版本记录按分类过滤，只显示该分类下有内容的版本。
- 当前版本默认展开并标记。

## 其他

包含四组说明：

- 联机提示
- 目录迁移
- 已知限制
- 获取帮助

提供 Releases 入口，不涉及新的主进程逻辑。

## 排版与可访问性

- 延续 2.15 字号阶梯：所有文字不低于 12px。
- 主分类、子分类按钮使用 28–32px 热区。
- 分类按钮带 `role="tab"` 与 `aria-selected`。
- 首页对比度、侧栏导航 aria-label、弹窗 role 等修复一并包含。

## 下载

- `PMCSLauncher-2.15.0-Setup.exe`
- `PMCSLauncher-2.15.0-Portable.zip`

## SHA256

```text
87999FE4D503B1E5C18D5FA9A84FA303D08AC2D5ABE288FC4D678D9FB1E4AF59  PMCSLauncher-2.15.0-Setup.exe
8B3FA20558F467578E79E2E6B2D669E7768207397923F32ABC0755D2D7147CAF  PMCSLauncher-2.15.0-Portable.zip
```
