# PMCS launcher 2.17.0

## 下载源优化

- 自动测速移除 FMM，避免每次固定等待失败连接。
- meta、assets、libraries 分别排名，不再共用一个资源排名。
- 每个用途优先使用自己的最快源。
- 依赖库标准构件优先尝试腾讯云、阿里云、华为云 Maven。
- com.mojang、Fabric、Forge、NeoForge、Quilt、LiteLoader 专用构件保留专用源，不会被错误路由到普通 Maven。
- BMCLAPI 增加 Fabric / Forge / NeoForge Maven 映射。

## 下载

- `PMCSLauncher-2.17.0-Setup.exe`
- `PMCSLauncher-2.17.0-Portable.zip`

## SHA256

```text
5B804CB6314BF3869F719FC27AA688A19297017C02860A88E61588BAB635A83F  PMCSLauncher-2.17.0-Setup.exe
1A9CA6605F4A5A8A258CC949E1238A5C33B971277B1AFA8995C7E327581F0532  PMCSLauncher-2.17.0-Portable.zip
```
