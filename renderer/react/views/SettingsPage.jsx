import React from 'react';
import { SvgIcon } from '../components/SvgIcon.jsx';

function SelectWrap({ id, value, children }) {
  return (
    <div className="select-wrap">
      <select id={id} defaultValue={value}>
        {children}
      </select>
      <span className="select-arrow"><SvgIcon name="chevronDown" size={13} /></span>
    </div>
  );
}

function SettingsSection({ icon, title, subtitle, wide = false, action, children }) {
  return (
    <section className={`panel settings-panel ${wide ? 'wide' : ''}`}>
      <div className="settings-head">
        <span className="head-icon"><SvgIcon name={icon} size={16} /></span>
        <div><h3>{title}</h3><p>{subtitle}</p></div>
        {action}
      </div>
      {children}
    </section>
  );
}

function SettingRow({ title, description, children }) {
  return (
    <div className="setting-row">
      <div className="setting-info">
        <strong>{title}</strong>
        {description ? (React.isValidElement(description) ? description : <p>{description}</p>) : null}
      </div>
      <div className="setting-control">{children}</div>
    </div>
  );
}

function speedLabel(id) {
  return { official: '官方', bmclapi: 'BMCLAPI', fmm: 'FMM' }[id] || id || '—';
}

function formatSpeed(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB/s`;
  if (value >= 1024) return `${(value / 1024).toFixed(1)} KB/s`;
  return `${value} B/s`;
}

function SpeedTestCard({ category, title, description, tests, testing }) {
  const data = tests?.[category];
  const busy = testing === category || testing === 'all';
  let body = <div className="speed-test-empty">尚未测速</div>;
  if (busy) body = <div className="speed-test-empty"><span className="spinner" /> 测速中…</div>;
  else if (data?.error) body = <div className="speed-test-empty error">{data.error}</div>;
  else if (category === 'game' && data?.game?.rankings) {
    const labels = { meta: '游戏元数据', assets: '游戏资源', libraries: '依赖库' };
    body = (
      <div className="speed-test-rows">
        {Object.entries(labels).map(([key, label]) => {
          const top = data.game.rankings[key]?.[0];
          return (
            <div className="speed-test-row" key={key}>
              <span>{label}</span>
              <strong>{top ? `${speedLabel(top.source)} · ${formatSpeed(top.bytesPerSecond)}` : '无可用结果'}</strong>
            </div>
          );
        })}
      </div>
    );
  } else if (Array.isArray(data?.results)) {
    body = (
      <div className="speed-test-rows">
        {data.results.map((item) => (
          <div className="speed-test-row" key={item.id || item.label}>
            <span>{item.label}</span>
            <strong className={item.ok ? 'ok' : 'bad'}>
              {item.ok ? `${item.firstByteMs}ms · ${formatSpeed(item.bytesPerSecond)}` : item.error || '失败'}
            </strong>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="speed-test-card">
      <div className="speed-test-card-head"><strong>{title}</strong><span>{description}</span></div>
      {body}
      <button className="btn btn-secondary btn-sm" type="button" data-action="speedtest-run" data-category={category} disabled={busy}>
        {busy ? <><span className="spinner" /> 测速中</> : <><SvgIcon name="activity" size={12} /> 测试{title}</>}
      </button>
    </div>
  );
}

function SourceOption({ source, current, icon, title, description, auto = false }) {
  return (
    <button className={`source-option ${auto ? 'auto' : ''} ${current === source ? 'active' : ''}`} type="button" data-action="settings-source" data-source={source}>
      <strong><SvgIcon name={icon} size={12} /> {title}</strong><span>{description}</span>
    </button>
  );
}

export function SettingsPage({ data }) {
  const { config, account } = data;
  return (
    <div className="page-enter" data-react-view="settings">
      <div className="page-head">
        <div className="page-head-copy"><div className="eyebrow">Settings</div><h1 className="page-title">设置</h1></div>
        <div className="page-actions"><span className="top-note"><span className="dot" /> 自动保存</span></div>
      </div>

      <section className="settings-version-notice">
        <span className="settings-version-icon"><SvgIcon name="sparkles" size={20} /></span>
        <div className="settings-version-copy">
          <div className="eyebrow">CURRENT BUILD</div>
          <strong>PMCS launcher <span>v{data.version}</span></strong>
          <p>当前版本 · Electron {data.electron} · {data.platform}/{data.arch}</p>
        </div>
        <button className="btn btn-secondary btn-sm" type="button" data-action="open-announcements"><SvgIcon name="bell" size={13} /> 查看版本公告</button>
      </section>

      <div className="settings-grid">
        <SettingsSection icon="gamepad" title="游戏设置" subtitle="语言、关闭行为与日志诊断">
          <SettingRow title="游戏语言">
            <SelectWrap id="game-language" value={config.gameLanguage || 'zh_cn'}>
              <option value="zh_cn">简体中文（推荐）</option>
              <option value="en_us">English (US)</option>
              <option value="auto">跟随游戏内设置</option>
            </SelectWrap>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-open-resourcepacks" title="安装模组汉化资源包"><SvgIcon name="folder" size={13} /> 资源包目录</button>
          </SettingRow>
          <SettingRow title="关闭窗口时">
            <SelectWrap id="close-action" value={config.closeAction || 'ask'}>
              <option value="ask">每次询问</option>
              <option value="tray">最小化到托盘</option>
              <option value="quit">退出 PMCS launcher</option>
            </SelectWrap>
          </SettingRow>
          <SettingRow title="日志与诊断" description="查看最近的游戏输出，排查启动失败或模组崩溃。">
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-logs-dir"><SvgIcon name="terminal2" size={13} /> 打开日志目录</button>
          </SettingRow>
        </SettingsSection>

        <SettingsSection icon="cpu" title="性能设置" subtitle="内存分配与缓存">
          <SettingRow title="游戏内存" description="为 Java 分配的最大堆内存。大型整合包建议 6–8 GB。">
            <input
              className="range"
              id="memory-range"
              type="range"
              min="1024"
              max={data.memory.hardMax}
              step="512"
              defaultValue={data.memory.sliderValue}
              key={data.memory.sliderValue}
              style={{ '--range-pct': `${data.memory.rangePct}%` }}
            />
            <span className="memory-value" id="memory-value">{data.memory.label}</span>
          </SettingRow>
          <div className={`memory-hint ${data.memory.warning ? 'warn' : ''}`}>
            <span>系统内存 {data.memory.totalLabel} · 50% 警戒线 {data.memory.warnLabel} · 滑块上限 {data.memory.hardMaxLabel}</span>
            {data.memory.warning ? <strong>{data.memory.warningText}</strong> : null}
          </div>
          <SettingRow title="缓存" description={(
            <>
              <p id="cache-summary" style={{ marginTop: 4 }}>正在计算缓存大小…</p>
              <p id="cache-detail" className="faint" style={{ fontSize: 12, marginTop: 3 }} />
            </>
          )}>
            <button className="btn btn-secondary btn-sm" type="button" data-action="clear-cache"><SvgIcon name="trash" size={13} /> 清除当前缓存</button>
          </SettingRow>
        </SettingsSection>

        <SettingsSection icon="folder" title="资源设置" subtitle="游戏目录、资源目录与本机游戏资源" wide>
          <SettingRow title="游戏目录" description="实例、存档、版本、运行库和日志。更改时会先迁移并校验，再删除旧目录。">
            <span className="path-box" title={config.gameDir}>{config.gameDir}</span>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-migrate-game">迁移</button>
            <button className="icon-btn" type="button" title="打开目录" aria-label="打开目录" data-action="open-game-dir"><SvgIcon name="folder" /></button>
          </SettingRow>
          <SettingRow title="资源目录" description="模组、光影、材质包、整合包和皮肤。更改时会迁移到新目录并建立实例链接。">
            <span className="path-box" title={config.resourceDir || config.gameDir}>{config.resourceDir || config.gameDir}</span>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-migrate-resources">迁移</button>
            <button className="icon-btn" type="button" title="打开资源目录" aria-label="打开资源目录" data-action="open-resource-dir"><SvgIcon name="folder" /></button>
          </SettingRow>
          <SettingRow title="本机游戏资源" description={<span id="resource-scan-summary">{data.resourceScanSummary}</span>}>
            <button className="btn btn-secondary btn-sm" type="button" data-action="scan-resources" disabled={data.resourceScanRunning}>
              {data.resourceScanRunning ? <><span className="spinner light" /> 检索中</> : <><SvgIcon name="search" size={13} /> 检索游戏包体资源</>}
            </button>
            {data.hasScanResult ? <button className="btn btn-ghost btn-sm" type="button" data-action="view-resource-scan"><SvgIcon name="layers" size={13} /> 查看结果</button> : null}
          </SettingRow>
        </SettingsSection>

        <SettingsSection icon="cpu" title="Java 运行时" subtitle="不同 Minecraft 版本需要不同 Java">
          <SettingRow title="当前 Java" description="留空时启动器会自动检测系统 Java；缺失时自动下载 Temurin JRE。">
            <span className={`java-status ${data.java.path ? 'ok' : ''}`}><span className="dot" />{data.java.status}</span>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-detect-java"><SvgIcon name="refresh" size={13} /> 检测</button>
          </SettingRow>
          <SettingRow title="Java 路径" description={<span className="mono" style={{ wordBreak: 'break-all' }}>{data.java.path || '尚未选择，启动时自动处理'}</span>}>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-pick-java"><SvgIcon name="file" size={13} /> 选择</button>
            {data.java.path ? <button className="icon-btn" type="button" title="清除并自动检测" aria-label="清除并自动检测" data-action="settings-clear-java"><SvgIcon name="x" /></button> : null}
          </SettingRow>
          <SettingRow title="自动下载 Java">
            <SelectWrap id="java-major" value="21">
              <option value="8">Java 8（旧版本）</option>
              <option value="17">Java 17（1.18–1.20.4）</option>
              <option value="21">Java 21（1.20.5+）</option>
            </SelectWrap>
            <button className="btn btn-secondary btn-sm" type="button" data-action="settings-download-java"><SvgIcon name="download" size={13} /> 下载</button>
          </SettingRow>
        </SettingsSection>

        <SettingsSection
          icon="globe"
          title="下载与测速"
          wide
          action={(
            <button className="btn btn-primary btn-sm" type="button" data-action="speedtest-all" disabled={Boolean(data.speedTesting)}>
              {data.speedTesting === 'all' ? <><span className="spinner" /> 测速中</> : <><SvgIcon name="activity" size={13} /> 一键测速</>}
            </button>
          )}
        >
          <SettingRow title="文件下载源" description="自动模式会在启动/下载前测速；第三方镜像只缓存 Mojang 文件，仍会做 SHA-512/SHA-256/SHA-1 校验。">
            <div className="source-control">
              <div className="source-options">
                <SourceOption source="auto" current={config.downloadSource} icon="activity" title="自动测速（推荐）" description="启动/下载前测速，优先使用最快源" auto />
                <SourceOption source="official" current={config.downloadSource} icon="shield" title="Mojang 官方" description="piston-meta.mojang.com" />
                <SourceOption source="bmclapi" current={config.downloadSource} icon="globe" title="BMCLAPI 镜像" description="国内社区镜像" />
                <SourceOption source="fmm" current={config.downloadSource} icon="globe" title="FastMinecraftMirror" description="Mojang / Forge / Fabric" />
              </div>
              <div className="source-actual" id="source-actual">正在读取实际下载源…</div>
            </div>
          </SettingRow>
          <SettingRow title="模组来源" description="通过 Modrinth 官方 API 搜索，自动解析必要前置。">
            <button className="btn btn-secondary btn-sm" type="button" data-action="external" data-url="https://modrinth.com"><SvgIcon name="external" size={13} /> 访问 Modrinth</button>
          </SettingRow>
          <SettingRow title="启动时检测更新">
            <SelectWrap id="auto-check-updates" value={config.autoCheckUpdates === false ? 'off' : 'on'}>
              <option value="on">开启</option>
              <option value="off">关闭</option>
            </SelectWrap>
          </SettingRow>
          <SettingRow title="检测版本更新">
            <button className="btn btn-secondary btn-sm" type="button" data-action="check-updates" disabled={data.updateChecking}>
              {data.updateChecking ? <><span className="spinner" /> 检测中</> : <><SvgIcon name="refresh" size={13} /> 立即检测</>}
            </button>
          </SettingRow>
          <div className="speed-test-grid">
            <SpeedTestCard category="game" title="游戏源" description="Mojang / BMCLAPI · meta / assets / libraries" tests={data.speedTests} testing={data.speedTesting} />
            <SpeedTestCard category="mods" title="模组" description="Modrinth 直连 / MCIM" tests={data.speedTests} testing={data.speedTesting} />
            <SpeedTestCard category="shaders" title="光影" description="Modrinth / MCIM" tests={data.speedTests} testing={data.speedTesting} />
            <SpeedTestCard category="java" title="Java" description="清华 TUNA / Adoptium" tests={data.speedTests} testing={data.speedTesting} />
          </div>
        </SettingsSection>

        <SettingsSection icon="user" title="账号" subtitle="月七通行证与微软联动通行证">
          <SettingRow title="当前账号" description={account?.type === 'microsoft' ? '微软账号，可进入正版服务器。' : account?.type === 'yueqi-pass' ? '月七通行证，可在启动器内注册 / 登录，账号资料与皮肤库自动同步。' : '尚未登录账号。'}>
            <div className="account-row">
              {account ? <span className="avatar"><img src={data.accountAvatar} alt={account.name} draggable="false" /></span> : null}
              <div><strong>{account?.name || '—'}</strong><span>{account?.type === 'microsoft' ? 'Microsoft' : account?.type === 'yueqi-pass' ? 'YueQi Pass' : '—'}</span></div>
            </div>
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-account"><SvgIcon name="users" size={13} /> 管理</button>
          </SettingRow>
          <SettingRow title="微软登录" description="已内置客户端配置，点击管理即可登录正版账号。">
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-account"><SvgIcon name="external" size={13} /> 配置</button>
          </SettingRow>
        </SettingsSection>

        <SettingsSection icon="info" title="关于PMCS launcher" subtitle="一个独立、开源的 Minecraft Java 版启动器" wide>
          <SettingRow title="版权说明" description="游戏内容版权归 Mojang Studios 与 Microsoft 所有。本启动器不附带游戏本体，所有原版文件均从官方源或其镜像下载。" />
          <SettingRow title="版本信息" description={<span className="about-version">PMCS launcher {data.version} · Electron {data.electron} · {data.platform}/{data.arch}</span>}>
            <div className="about-links">
              <button className="about-link" type="button" data-action="external" data-url="https://www.minecraft.net/zh-hans"><SvgIcon name="globe" size={13} /> Minecraft 官网</button>
              <button className="about-link" type="button" data-action="external" data-url="https://www.minecraft.net/zh-hans/download"><SvgIcon name="download" size={13} /> 官方下载</button>
              <button className="about-link" type="button" data-action="external" data-url="https://modrinth.com"><SvgIcon name="layers" size={13} /> Modrinth</button>
              <button className="about-link" type="button" data-action="open-logs-dir"><SvgIcon name="terminal2" size={13} /> 启动器日志</button>
            </div>
          </SettingRow>
          <SettingRow title="数据位置" description={<span className="mono" style={{ wordBreak: 'break-all' }}>{config.gameDir}</span>}>
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-game-dir"><SvgIcon name="folder" size={13} /> 打开</button>
          </SettingRow>
          <SettingRow title="关于作者" description="作者介绍、联系方式与项目说明（内容待补充）。">
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-about-author"><SvgIcon name="user" size={13} /> 查看</button>
          </SettingRow>
          <SettingRow title="赞赏作者" description="如果这个项目帮到了你，欢迎自愿请作者喝杯咖啡；不绑定任何特权。">
            <button className="btn btn-secondary btn-sm" type="button" data-action="open-sponsor"><SvgIcon name="coffee" size={13} /> 前往</button>
          </SettingRow>
        </SettingsSection>
      </div>
    </div>
  );
}
