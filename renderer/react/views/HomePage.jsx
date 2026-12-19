import { SvgIcon } from '../components/SvgIcon.jsx';

function SectionTitle({ icon, title, subtitle }) {
  return (
    <div className="home-section-title">
      <SvgIcon name={icon} size={16} />
      <span>{title}</span>
      {subtitle ? <small>{subtitle}</small> : null}
    </div>
  );
}

function PrimaryAction({ active }) {
  if (!active) {
    return (
      <a className="btn btn-primary btn-lg" href="#/versions">
        <SvgIcon name="download" size={17} /> 浏览版本库
      </a>
    );
  }
  if (active.isRunning) {
    return (
      <button className="btn btn-danger btn-lg" type="button" data-action="stop-instance" data-id={active.id}>
        <SvgIcon name="stop" size={17} /> 退出游戏
      </button>
    );
  }
  if (active.launchBusy) {
    return <button className="btn btn-primary btn-lg" type="button" disabled><span className="spinner" /> 正在启动</button>;
  }
  if (active.status === 'ready') {
    return (
      <button className="btn btn-primary btn-lg" type="button" data-action="launch-instance" data-id={active.id}>
        <SvgIcon name="play" size={17} /> 启动游戏
      </button>
    );
  }
  if (active.repairBusy || active.status === 'installing' || active.status === 'pending') {
    return <button className="btn btn-primary btn-lg" type="button" disabled><span className="spinner" /> 正在安装</button>;
  }
  return (
    <button className="btn btn-primary btn-lg" type="button" data-action="repair-instance" data-id={active.id}>
      <SvgIcon name="refresh" size={17} /> 安装 / 修复实例
    </button>
  );
}

export function HomePage({ data }) {
  const { active, account } = data;
  return (
    <div className="page-enter home-v2" data-react-view="home">
      <div className="home-meta-row">
        <div className="home-version-notice">
          <span className="home-version-mark"><SvgIcon name="sparkles" size={14} /></span>
          <span className="home-version-copy"><small>PMCS launcher · 当前版本</small><strong>v{data.version}</strong></span>
          <span className="home-version-state"><i />本地版本</span>
        </div>
        <button className="home-network-info" type="button" data-action="open-network-info" title="查看当前网络和同一网络中的启动器">
          <span className="home-network-icon"><SvgIcon name="wifi" size={14} /></span>
          <span className="home-network-copy"><small>当前网络</small><strong id="home-network-name">{data.networkName}</strong></span>
          <span className="home-network-count" id="home-network-count">{data.networkCount}</span>
        </button>
        <div className="home-meta-actions">
          <button className="home-recommend" type="button" data-action="open-recommendations">
            <SvgIcon name="star" size={14} /> 推荐
          </button>
          <button className="home-announcement" type="button" data-action="open-announcements">
            <SvgIcon name="bell" size={14} /> 公告 {data.announcementUnread ? <span className="home-announcement-dot" /> : null}
          </button>
        </div>
      </div>

      <section className="home-hero">
        <div className="home-hero-copy">
          <div className="home-kicker">
            <span className="chip green"><SvgIcon name="sparkles" size={11} /> 官方版本 · 模组社区</span>
            <span className="chip">{data.dateLabel}</span>
          </div>
          <h1>
            {active ? (
              <>
                {data.greeting}，{data.accountName}。<br />
                <span className="grad">{active.name}</span> {data.activePhrase}
              </>
            ) : (
              <>从第一块草方块，<br /><span className="grad">开始你的世界。</span></>
            )}
          </h1>
          <p className="home-desc">
            {data.statusText}。<br />从 Mojang 官方获取原版游戏，或用 Fabric / Forge 加载你喜欢的模组。
          </p>
          <div className="home-actions">
            <PrimaryAction active={active} />
            {active ? (
              <button className="btn btn-secondary btn-lg" type="button" data-action="component-settings" data-id={active.id}>
                <SvgIcon name="layers" size={17} /> 模组设置
              </button>
            ) : null}
            {active ? (
              <a className="btn btn-secondary btn-lg" href="#/instances">
                <SvgIcon name="box" size={17} /> 管理实例
              </a>
            ) : (
              <button className="btn btn-secondary btn-lg" type="button" data-action="open-create">
                <SvgIcon name="plus" size={17} /> 新建实例
              </button>
            )}
          </div>
          <div className="home-stats">
            <div className="home-stat"><strong>{data.instanceCount}</strong><span>实例</span></div>
            <div className="home-stat-divider" />
            <div className="home-stat"><strong id="home-installed-stat">{data.installedVersions}</strong><span>已下载版本</span></div>
            <div className="home-stat-divider" />
            <div className="home-stat"><strong>{data.totalPlayLabel}</strong><span>累计游玩</span></div>
          </div>
        </div>
        <div dangerouslySetInnerHTML={{ __html: data.heroArtHtml }} />
        {active ? (
          <div className="home-instance-card">
            <div className="home-ic-head"><span><b />当前实例</span><em>{data.activeState}</em></div>
            <strong className="home-ic-name">{active.name}</strong>
            <div className="home-ic-meta">
              <span className="home-pill">{active.versionId}</span>
              <span className={`home-pill ${active.loader}`}>{active.loaderLabel}</span>
            </div>
            <div className="home-ic-foot">
              <span><SvgIcon name="clock" size={11} /> {active.lastPlayedLabel}</span>
              <button className="home-ic-open" type="button" data-action="focus-instance" data-id={active.id}>
                打开 <SvgIcon name="chevronRight" size={12} />
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {data.recent.length ? (
        <div className="home-section">
          <div className="home-section-head">
            <SectionTitle icon="clock" title="最近实例" subtitle="按最近游玩时间排序" />
            <a className="home-section-link" href="#/instances">全部实例 <SvgIcon name="arrowRight" size={11} /></a>
          </div>
          <div className="home-recent-grid">
            {data.recent.map((instance) => (
              <button className="home-recent-card" type="button" data-action="focus-instance" data-id={instance.id} key={instance.id}>
                <span className={`home-instance-icon ${instance.loader}`}>{instance.loaderMark}</span>
                <span className="home-recent-copy">
                  <strong>{instance.name}</strong>
                  <span className="home-recent-meta">
                    <span className="home-pill">{instance.versionId}</span>
                    <span className={`home-pill ${instance.loader}`}>{instance.loaderLabel}</span>
                    <span className="home-time"><SvgIcon name="clock" size={10} /> {instance.lastPlayedLabel}</span>
                  </span>
                </span>
                <span className="home-recent-chev"><SvgIcon name="chevronRight" /></span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="home-section">
        <div className="home-section-head">
          <SectionTitle icon="sparkles" title="继续探索" subtitle="官方资源与社区入口" />
        </div>
        <div className="home-explore-grid">
          <a className="home-explore-card" href="#/versions">
            <span className="home-explore-icon"><SvgIcon name="download" size={17} /></span>
            <span className="home-explore-external"><SvgIcon name="arrowUpRight" size={14} /></span>
            <strong>下载原版游戏</strong>
            <p>浏览 Mojang 官方版本清单，下载正式版或快照。</p>
            <span className="home-explore-foot">打开版本库 <b>→</b></span>
          </a>
          <a className="home-explore-card" href="#/mods">
            <span className="home-explore-icon amber"><SvgIcon name="layers" size={17} /></span>
            <span className="home-explore-external"><SvgIcon name="arrowUpRight" size={14} /></span>
            <strong>发现模组</strong>
            <p>从 Modrinth 为当前实例寻找兼容的模组与前置依赖。</p>
            <span className="home-explore-foot">打开模组市场 <b>→</b></span>
          </a>
          <button className="home-explore-card" type="button" data-action="external" data-url="https://www.minecraft.net/zh-hans">
            <span className="home-explore-icon blue"><SvgIcon name="globe" size={17} /></span>
            <span className="home-explore-external"><SvgIcon name="arrowUpRight" size={14} /></span>
            <strong>Minecraft 官网</strong>
            <p>查看官方新闻、游戏介绍与社区内容。</p>
            <span className="home-explore-foot">访问官网 <b>→</b></span>
          </button>
        </div>
      </div>

      <div className="home-status-strip">
        <div className="home-strip-item"><SvgIcon name="clock" /> <div><small>本周游玩</small><strong>{data.weekText}</strong></div></div>
        <span className="home-strip-divider" />
        <div className="home-strip-item" title={data.backupTitle}><SvgIcon name="folder" /> <div><small>最近备份</small><strong>{data.backupText}</strong></div></div>
        <button className="home-strip-button" type="button" data-action="backup-active" disabled={!active}>
          <SvgIcon name="download" size={13} /> 备份存档
        </button>
        <span className="home-strip-divider" />
        <div className="home-strip-item"><SvgIcon name="shield" /> <div><small>启动器状态</small><strong>{data.version}</strong></div><em>运行正常</em></div>
      </div>

      <div className="home-section home-data-section">
        <div className="home-section-head">
          <SectionTitle icon="shield" title="数据与账号" subtitle="账号走月七通行证，资料、皮肤库与好友自动同步" />
          <button className="home-section-link" type="button" data-action="open-account">账号管理 <SvgIcon name="arrowRight" size={11} /></button>
        </div>
        <div className="home-quick-grid">
          <button className="home-quick-card" type="button" data-action="open-account">
            <span className="home-quick-icon"><SvgIcon name="user" size={17} /></span>
            <strong>{account ? account.name : '登录账户'}</strong>
            <p>{account?.type === 'microsoft' ? '微软账号，可加入正版服务器，并自动准备联动通行证。' : account ? '当前使用月七通行证，账号资料、皮肤库与好友自动同步。' : '首次使用：注册或登录月七通行证，或使用微软账号。'}</p>
            <span className="home-quick-arrow"><SvgIcon name="chevronRight" /></span>
          </button>
          <button className="home-quick-card" type="button" data-action="open-game-dir">
            <span className="home-quick-icon"><SvgIcon name="folder" size={17} /></span>
            <strong>游戏目录</strong>
            <p className="mono home-quick-path">{data.gameDir}</p>
            <span className="home-quick-arrow"><SvgIcon name="arrowUpRight" /></span>
          </button>
          <a className="home-quick-card" href="#/settings">
            <span className="home-quick-icon"><SvgIcon name="settings" size={17} /></span>
            <strong>启动器设置</strong>
            <p>调整内存、Java 运行时、下载源与账号。</p>
            <span className="home-quick-arrow"><SvgIcon name="arrowUpRight" /></span>
          </a>
        </div>
      </div>
    </div>
  );
}
