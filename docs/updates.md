# 更新源部署

## 自动 GitHub 发布

每次推送到 `main` 或推送 `v<package.json 版本>` tag 都会触发 `.github/workflows/release.yml`，自动构建 WinForms 安装包、便携包、更新清单和 SHA-256 文件。

- 每次构建都会把对应提交的安装文件上传为 GitHub Actions Artifact，默认保留 14 天。
- `package.json` 对应版本尚未发布时，会自动创建公开 Release 并上传正式资产。
- 同一版本已经发布时只上传 Actions Artifact，不会反复覆盖公开 Release。

源码仓库需要配置 `RELEASE_TOKEN` Secret，授权目标发布仓库的 `Contents: Read and write`。工作流先创建草稿 Release，全部资产上传成功后才正式发布。

本地需要重新生成相同的发布文件时，运行：

```powershell
npm run release:build
```

产物写入 `releases/<version>/`。

## 双源

清单默认还会通过 `ghfast.top`、`gh-proxy.com` 和 jsDelivr 读取，安装包 URL 也包含 GitHub 加速代理；全部下载仍做 SHA-256 校验。

启动器默认读取：

```text
https://raw.githubusercontent.com/Wuliuqi0126/PMCS-launcher/main/updates/latest.json
```

可选再配置一个 Cloudflare R2 清单地址，例如：

```text
https://dl.example.com/latest.json
```

两个清单都会读取，按版本号取最高；同版本会合并所有下载 URL，下载前测速并自动回退。

## 配置 R2 清单

在启动器配置文件里增加：

```json
{
  "updateManifestUrl": "https://dl.example.com/latest.json"
}
```

或启动前设置环境变量：

```text
PMCS_UPDATE_MANIFEST_URL=https://dl.example.com/latest.json
```

## 发布流程

1. 构建安装包，放到 `releases/<version>/`。
2. 设置 R2 公开地址后生成清单：

```powershell
$env:R2_PUBLIC_BASE="https://dl.example.com"
npm run update:manifest -- 2.21.1
```

3. 上传安装包：

```powershell
wrangler r2 object put pmcs-launcher/releases/2.21.1/PMCSLauncher-2.21.1-Setup.exe --file releases/2.21.1/PMCSLauncher-2.21.1-Setup.exe
wrangler r2 object put pmcs-launcher/releases/2.21.1/PMCSLauncher-2.21.1-Portable.zip --file releases/2.21.1/PMCSLauncher-2.21.1-Portable.zip
```

4. 上传清单：

```powershell
wrangler r2 object put pmcs-launcher/latest.json --file updates/latest.json
```

5. 确认 R2 地址可公开访问，并且支持 Range 请求。

## 校验

清单里的 `sha256` 由脚本从安装包直接计算。下载完成后启动器会校验 SHA-256，失败不会安装。

GitHub Releases 仍然是回退源；R2 不可用时不会阻塞更新。
