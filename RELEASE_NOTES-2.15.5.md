# PMCS launcher 2.15.5

## 启动与下载性能

- splash 最短等待从 1200ms 调整为 550ms。
- 依赖库下载并发从 256 调整为 64。
- 游戏资源下载并发独立为 64。
- 大文件分片上限从 64 调整为 32。

## 主进程卡顿优化

- 模组元数据扫描从“每 24 个文件让出”改为按 40ms 时间片让出。
- 日志读取复用 256KB Buffer，使用长度截断转字符串。

## 下载

- `PMCSLauncher-2.15.5-Setup.exe`
- `PMCSLauncher-2.15.5-Portable.zip`

## SHA256

```text
2A259B1F7CE7F003002702E14DBE3DA4194EABA09967C51607CBFDD772D1428E  PMCSLauncher-2.15.5-Setup.exe
48872C66F1B0F13158F32BAF095E6A0A07629C9C98B90E512C6179D197943967  PMCSLauncher-2.15.5-Portable.zip
```
