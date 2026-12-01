# PMCS launcher 2.11.3

## 质量门禁

- 新增 ESLint 9 配置与 `npm run lint`。
- 新增 Node 原生 `node:test` 单元测试。
- 新增 GitHub Actions CI 模板：
  - `npm ci --ignore-scripts`
  - `npm run lint`
  - `npm test`
  - Changelog 版本校验
- 新增 `npm run check`，一次跑完 lint、单元测试和公告校验。

## 单元测试

覆盖：

- 路径穿越判断 `isPathInside`
- 文件名清理 `sanitizeFileName`
- 字节格式化 `formatBytes`
- Java 主版本解析 `parseJavaMajor`
- 离线 UUID
- 多算法文件哈希
- Maven 版本范围
- Fabric 版本谓词
- 联机密钥创建、解析、重签与 AES-GCM 校验
- package.json 与 changelog 版本一致性

当前结果：

```text
13 tests passed
```

## 依赖锁修复

- 修复 package-lock 中损坏的依赖版本范围。
- 重新生成锁文件，`npm ci` 可以正常安装。
- 修复 `mod-search-i18n.js` 中三个重复键。

## 下载

- `PMCSLauncher-2.11.3-Setup.exe`
- `PMCSLauncher-2.11.3-Portable.zip`

## SHA256

```text
4A00860D376ABDF874E85A13A48E7A3848F9CC4E58F3FA0291A1A60372D342EE  PMCSLauncher-2.11.3-Setup.exe
938A99681112FFA6E56116B4A014BF6907F0AF1402A2458CBF6378ED5E42CAD9  PMCSLauncher-2.11.3-Portable.zip
```
