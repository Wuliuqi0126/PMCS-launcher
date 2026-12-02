# PMCS launcher 隐私说明

最后更新：2026-12-02

PMCS launcher 是一个开源的 Minecraft Java 版第三方启动器。本说明解释启动器会处理哪些数据、数据保存在哪里，以及你可以如何删除这些数据。

## 1. 我们不收集什么

PMCS launcher 没有自建账号服务器，也没有内置遥测或行为分析。

我们不会收集或上传：

- 你的微软账号密码
- 你的 Minecraft 密码
- 你的游戏存档
- 你的聊天记录
- 你的浏览记录
- 你的通讯录
- 你的精确位置

启动器不会出售、出租或交换用户数据。

## 2. 本地保存的数据

以下数据只保存在你的电脑上：

| 数据 | 位置 | 用途 |
|---|---|---|
| 启动器配置 | 启动器数据目录 | 游戏目录、内存、语言、下载源等 |
| 账号列表 | 启动器数据目录 | 显示离线账号和微软账号 |
| 微软令牌 | 启动器数据目录，加密保存 | 避免每次启动都重新登录 |
| 游戏实例 | 你选择的游戏目录 | 版本、模组、存档、配置 |
| 游戏日志 | 游戏目录或日志目录 | 排查启动失败和模组崩溃 |
| 缓存 | 启动器缓存目录 | 加快重复下载和资源读取 |

微软刷新令牌使用本机密钥加密。启动器不会把令牌发送到 PMCS 的服务器。

## 3. 微软账号登录

使用微软账号登录时，启动器采用微软 OAuth 2.0 设备代码流。

流程：

```text
启动器向微软请求设备代码
→ 你在 microsoft.com/link 输入代码并登录
→ 微软返回访问令牌和刷新令牌
→ 启动器用令牌向 Xbox Live 和 Minecraft 认证
→ 启动器只在本机保存加密后的刷新令牌
```

启动器不会看到或保存你的微软密码。

微软、Xbox Live 和 Minecraft 服务会按照它们各自的隐私政策处理认证数据：

- https://privacy.microsoft.com/
- https://www.minecraft.net/privacy

## 4. 网络请求

启动器会根据你的操作访问以下第三方服务：

| 服务 | 用途 |
|---|---|
| Mojang / Microsoft | 版本清单、游戏文件、账号认证 |
| BMCLAPI、腾讯云 Maven、阿里云 Maven、华为云 Maven | 下载镜像 |
| GitHub | 版本检查、更新包、源码 |
| Modrinth、CurseForge / MCIM | 模组、光影、整合包搜索与下载 |
| Adoptium、清华 TUNA | Java 运行时下载 |
| ipify、icanhazip | 检测公网 IPv6 地址 |
| Tailscale、playit.gg | 仅在你主动启用外网联机时使用 |

这些请求会包含正常的网络信息，例如 IP 地址、User-Agent 和请求的 URL。

启动器不运营这些第三方服务，也不控制它们的隐私做法。

## 5. 局域网发现

局域网联机使用 UDP 发现端口，只广播启动器房间信息，例如：

- 房间名称
- 游戏版本
- 加载器
- 端口
- 主机显示名称

广播只发生在同一局域网内，不会上传到外网。

公网联机使用你主动选择的 IPv6、Tailscale 或 playit.gg 通道。使用这些通道时，对端可能看到你的 IP 地址或隧道地址。

## 6. 日志和诊断

游戏日志可能包含：

- 游戏输出
- 模组名称
- 服务器地址
- 玩家名称
- 错误堆栈

日志默认保存在本机。

如果你主动把日志发送给开发者或发布到 Issue，日志内容会离开你的电脑。分享前请自行删除敏感信息。

## 7. 更新检查

启动器会访问 GitHub Releases 和更新清单，检查新版本。

检查请求不包含账号令牌、游戏存档或聊天内容。

更新包下载后会做 SHA-256 校验；校验失败不会安装。

## 8. 数据删除

你可以自行删除：

- 启动器配置和账号数据
- 游戏目录
- 日志目录
- 缓存目录

在启动器中移除账号，会删除对应的本地账号记录。

卸载启动器时，安装程序可能保留游戏目录和配置目录，以避免误删存档。你可以在卸载后手动删除这些目录。

## 9. 儿童隐私

Minecraft 账号和微软账号受 Microsoft 账户条款约束。

PMCS launcher 不面向 13 岁以下儿童单独收集数据，也不建立儿童档案。

## 10. 安全

- 启动器启用 Electron sandbox 和 contextIsolation
- 渲染进程不能直接访问 Node.js
- 外部链接只允许 http/https
- 文件操作限制在游戏目录和启动器数据目录内
- 微软令牌加密保存在本机

没有任何软件能保证绝对安全。请从官方 Release 页面下载安装包，并核对 SHA-256。

## 11. 变更

本说明可能随功能更新而调整。重大变更会在项目 Release 说明中注明。

## 12. 联系方式

问题、数据删除请求或安全报告：

https://github.com/Wuliuqi0126/PMCS-launcher/issues

---

## English Summary

PMCS launcher is an open-source Minecraft Java Edition launcher. It has no analytics or telemetry and does not sell user data. Launcher configuration, accounts, encrypted Microsoft refresh tokens, game instances and logs are stored locally on the user's computer. Microsoft authentication uses OAuth 2.0 device code flow; the launcher never receives the user's Microsoft password. Network requests are made to Mojang/Microsoft, download mirrors, GitHub, Modrinth/CurseForge, Adoptium and optional LAN/tunnel services as described above. Users can delete local data at any time. Contact: the GitHub Issues page.
