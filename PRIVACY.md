# PMCS launcher 隐私说明

最后更新：2026-12-19

PMCS launcher 是一个开源的 Minecraft Java 版第三方启动器。本说明解释启动器会处理哪些数据、数据保存在哪里，以及你可以如何删除这些数据。

## 1. 我们不收集什么

PMCS launcher 没有内置遥测或行为分析。使用月七通行证登录时，账号资料与本地皮肤库会同步到月七工作室的官网服务器；使用微软账号登录时，相关认证数据只提交给微软，不经过我们的服务器。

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
| 账号列表 | 启动器数据目录 | 显示月七通行证与微软账号 |
| 微软令牌 | 启动器数据目录，加密保存 | 避免每次启动都重新登录 |
| 游戏实例 | 你选择的游戏目录 | 版本、模组、存档、配置 |
| 游戏日志 | 游戏目录或日志目录 | 排查启动失败和模组崩溃 |
| 皮肤库 | 资源目录的 `skins` 文件夹 | 保存导入的 Minecraft 皮肤并应用到游戏 |
| 缓存 | 启动器缓存目录 | 加快重复下载和资源读取 |

微软刷新令牌使用本机密钥加密。启动器不会把令牌发送到 PMCS 的服务器。

## 3. 月七通行证与账号资产同步

使用「用月七通行证登录」时，启动器会向 `https://yueqi.bond` 的账号服务注册或登录，并把登录令牌加密保存在本机。登录、注册、切换月七通行证账号时，启动器会自动同步以下内容：

- **账号资料**：月七通行证 ID、用户名、玩家名、昵称、UUID、创建时间。
- **外观资产**：本机皮肤库中的 PNG 皮肤文件（含文件名、尺寸与 SHA-256 校验值），以及当前选中的皮肤。

账号资料与皮肤库保存在官网的独立资产数据库中（接口 `/api/yueqi-assets`，数据库文件与账号密码库分开）。同步时会携带月七通行证登录令牌；换一台电脑登录同一账号后，启动器会下载并合并云端皮肤库，并恢复云端选中的皮肤。

月七通行证与账号资产同步不会上传游戏存档、模组、资源包、游戏目录或启动器日志。披风字段目前只在云端保留，尚未与本地外观功能打通。

账号资料也可以在启动器内修改并保存到月七通行证账号库（显示用户名、头像、个性签名；普通通行证还可以修改游戏内玩家名）。头像会压缩为 192×192 后保存为 Base64 图片。

### 好友、聊天与联机邀请

登录月七通行证或微软联动通行证后，可以使用好友功能：

- **好友与申请**：通过注册时生成的用户ID添加好友；好友关系、待处理的好友申请保存在官网的独立社交数据库中（接口 `/api/yueqi-social`，与账号密码库、资产库分开）。
- **私聊与群聊**：与好友私聊，或勾选好友组建群聊；群聊名称和成员列表保存在社交数据库。
- **消息保留**：聊天消息只保留最近 3 天（72 小时），过期消息会自动删除；消息以明文保存在服务器数据库中，传输走 HTTPS，不提供端到端加密，请不要在聊天中发送密码、令牌等敏感信息。
- **联机邀请**：主机发送的联机邀请包含房间地址、端口、版本、加载器和实例名称，只保存在社交数据库中并在 10 分钟后过期；接收方同意后会用本机匹配实例连接主机。

好友和聊天数据不会上传游戏存档；从本机移除账号不会自动删除云端好友关系、资料或消息，如需删除请通过下方联系方式联系我们。

## 4. 微软账号登录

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

首次登录（或联动通行证失效）时，启动器会把短期 Minecraft 访问令牌发送到 `https://yueqi.bond`，用于向 Mojang 验证并创建/恢复一个特殊的联动月七通行证（`ms_` 开头的用户ID）。该访问令牌只用于本次校验，不会在服务器保存；联动账号的资料、好友和邀请与普通月七通行证一样保存在官网数据库中。

微软、Xbox Live 和 Minecraft 服务会按照它们各自的隐私政策处理认证数据：

- https://privacy.microsoft.com/
- https://www.minecraft.net/privacy

## 5. 网络请求

启动器会根据你的操作访问以下第三方服务：

| 服务 | 用途 |
|---|---|
| yueqi.bond | 月七通行证注册 / 登录、账号资料与资产同步、微软联动验证、好友聊天与联机邀请 |
| Mojang / Microsoft | 版本清单、游戏文件、账号认证 |
| BMCLAPI、腾讯云 Maven、阿里云 Maven、华为云 Maven | 下载镜像 |
| GitHub | 版本检查、更新包、源码 |
| Modrinth、CurseForge / MCIM | 模组、光影、整合包搜索与下载 |
| Adoptium、清华 TUNA | Java 运行时下载 |
| ipify、icanhazip | 检测公网 IPv6 地址 |
| Tailscale、playit.gg | 仅在你主动启用外网联机时使用 |

这些请求会包含正常的网络信息，例如 IP 地址、User-Agent 和请求的 URL。

启动器不运营这些第三方服务，也不控制它们的隐私做法。

## 6. 局域网发现

局域网联机使用 UDP 发现端口，只广播启动器房间信息，例如：

- 房间名称
- 游戏版本
- 加载器
- 端口
- 主机显示名称

广播只发生在同一局域网内，不会上传到外网。

公网联机使用你主动选择的 IPv6、Tailscale 或 playit.gg 通道。使用这些通道时，对端可能看到你的 IP 地址或隧道地址。

## 7. 日志和诊断

游戏日志可能包含：

- 游戏输出
- 模组名称
- 服务器地址
- 玩家名称
- 错误堆栈

日志默认保存在本机。

如果你主动把日志发送给开发者或发布到 Issue，日志内容会离开你的电脑。分享前请自行删除敏感信息。

## 8. 更新检查

启动器会访问 GitHub Releases 和更新清单，检查新版本。

检查请求不包含账号令牌、游戏存档或聊天内容。

更新包下载后会做 SHA-256 校验；校验失败不会安装。

## 9. 数据删除

你可以自行删除：

- 启动器配置和账号数据
- 游戏目录
- 日志目录
- 缓存目录

在启动器中移除账号，会删除对应的本地账号记录并尝试注销月七通行证会话；云端保存的账号资料、皮肤库、好友关系与聊天记录不会自动删除，重新登录同一月七通行证账号后仍可恢复。聊天消息超过 3 天会自动从服务器删除，联机邀请 10 分钟后过期。如需删除其他云端数据，请通过下方联系方式联系我们。

卸载启动器时，安装程序可能保留游戏目录和配置目录，以避免误删存档。你可以在卸载后手动删除这些目录。

## 10. 儿童隐私

月七通行证受月七启动器账号服务条款约束；Minecraft 账号和微软账号受 Microsoft 账户条款约束。

PMCS launcher 不面向 13 岁以下儿童单独收集数据，也不建立儿童档案。

## 11. 安全

- 启动器启用 Electron sandbox 和 contextIsolation
- 渲染进程不能直接访问 Node.js
- 外部链接只允许 http/https
- 文件操作限制在游戏目录和启动器数据目录内
- 微软令牌与月七通行证令牌加密保存在本机
- 账号资产、资料、好友与聊天请求需要有效的月七通行证登录令牌
- 微软 Minecraft 访问令牌只在联动验证时临时发送到官网服务器，不落库保存
- 聊天消息仅保留最近 3 天，联机邀请 10 分钟后过期

没有任何软件能保证绝对安全。请从官方 Release 页面下载安装包，并核对 SHA-256。

## 12. 变更

本说明可能随功能更新而调整。重大变更会在项目 Release 说明中注明。

## 13. 联系方式

问题、数据删除请求或安全报告：

https://github.com/Wuliuqi0126/PMCS-launcher/issues

---

## English Summary

PMCS launcher is an open-source Minecraft Java Edition launcher. It has no analytics or telemetry and does not sell user data. Launcher configuration, accounts, encrypted login tokens, game instances and logs are stored locally on the user's computer. YueQi Pass login uses yueqi.bond and syncs account profile data and the local skin library to a separate asset database on yueqi.bond; editable profiles, friends, private/group chat (messages retained for 3 days) and 10-minute LAN invitations are stored in a separate social database on yueqi.bond. Microsoft accounts are automatically linked to a special YueQi Pass identity by sending the short-lived Minecraft access token to yueqi.bond for Mojang verification; the token is not stored. Cloud data deletion can be requested via the contact below. Microsoft authentication uses OAuth 2.0 device code flow; the launcher never receives the user's Microsoft password. Network requests are made to Mojang/Microsoft, download mirrors, GitHub, Modrinth/CurseForge, Adoptium and optional LAN/tunnel services as described above. Users can delete local data at any time. Contact: the GitHub Issues page.
