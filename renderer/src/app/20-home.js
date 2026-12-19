function renderHomeRoute() {
  const account = getAccount();
  const active = getActiveInstance();
  const instances = state.boot.library.instances;
  const running = active && isRunning(active.id);
  const statusText = !active
    ? '从官方版本库开始，创建你的第一个世界'
    : isRunning(active.id)
      ? '游戏正在运行，祝你探索愉快'
      : active.status === 'ready'
        ? '所有文件已就绪，随时可以出发'
        : active.status === 'error'
          ? '实例需要修复后才能启动'
          : '正在准备游戏文件，请稍候';
  const title = active
    ? `${greeting()}，${h((accountDisplayName(account) || '玩家').split('_')[0])}。<br><span class="grad">${h(active.name)}</span> ${running ? '正在运行。' : active.status === 'ready' ? '已准备就绪。' : '等你回来。'}`
    : `从第一块草方块，<br><span class="grad">开始你的世界。</span>`;
  const recent = [...instances]
    .sort((a, b) => new Date(b.lastPlayed || b.createdAt || 0) - new Date(a.lastPlayed || a.createdAt || 0))
    .slice(0, 3);
  const totalPlay = instances.reduce((sum, item) => sum + (Number(item.totalPlayMs) || 0), 0);
  const installedVersions = state.versions
    ? state.versions.versions.filter((item) => item.installed).length
    : new Set(instances.map((item) => item.versionId)).size;

  const weekMs = Number(state.boot.library.playStats?.weekMs) || 0;
  const weekText = formatWeekPlay(weekMs);
  const backup = state.boot.backup || null;
  const backupText = backup ? timeAgo(backup.createdAt) : '尚未备份';
  const backupTitle = backup?.name || '还没有备份记录';
  const activeState = running ? '运行中' : active?.status === 'ready' ? '已就绪' : active?.status === 'error' ? '需修复' : '安装中';
  if (window.pmcsReact?.mountHome) {
    window.pmcsReact.mountHome($('#view'), {
      version: state.boot.app.version,
      networkName: state.network?.name || '正在检测网络…',
      networkCount: state.network?.count ? `${state.network.count} 人` : '检测中',
      announcementUnread: readAnnouncementSeen() !== String(state.boot.app.version || ''),
      dateLabel: new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }),
      greeting: greeting(),
      accountName: (accountDisplayName(account) || '玩家').split('_')[0],
      activePhrase: running ? '正在运行。' : active?.status === 'ready' ? '已准备就绪。' : '等你回来。',
      statusText,
      activeState,
      active: active ? {
        id: active.id,
        name: active.name,
        versionId: active.versionId,
        loader: active.loader,
        loaderLabel: loaderInfo(active.loader).label,
        status: active.status,
        isRunning: Boolean(running),
        launchBusy: state.launchBusy.has(active.id),
        repairBusy: state.repairBusy.has(active.id),
        lastPlayedLabel: active.lastPlayed ? `上次游玩 ${timeAgo(active.lastPlayed)}` : '还没有游玩记录',
      } : null,
      instanceCount: instances.length,
      installedVersions,
      totalPlayLabel: totalPlay ? formatPlaytime(totalPlay) : '0 小时',
      heroArtHtml: heroArt(),
      recent: recent.map((item) => ({
        id: item.id,
        name: item.name,
        versionId: item.versionId,
        loader: item.loader,
        loaderMark: loaderInfo(item.loader).mark,
        loaderLabel: loaderInfo(item.loader).label,
        lastPlayedLabel: item.lastPlayed ? timeAgo(item.lastPlayed) : '尚未游玩',
      })),
      account: account ? { name: accountDisplayName(account), type: account.type } : null,
      gameDir: state.boot.config.gameDir,
      weekText,
      backupText,
      backupTitle,
    });
    refreshNetworkInfo();
    return;
  }
  const recentCards = recent.map((item) => `<button class="home-recent-card" data-action="focus-instance" data-id="${h(item.id)}">
    <span class="home-instance-icon ${h(item.loader)}">${h(loaderInfo(item.loader).mark)}</span>
    <span class="home-recent-copy">
      <strong>${h(item.name)}</strong>
      <span class="home-recent-meta"><span class="home-pill">${h(item.versionId)}</span><span class="home-pill ${h(item.loader)}">${h(loaderInfo(item.loader).label)}</span><span class="home-time">${icon('clock', 10)} ${h(item.lastPlayed ? timeAgo(item.lastPlayed) : '尚未游玩')}</span></span>
    </span>
    <span class="home-recent-chev">${icon('chevronRight', 15)}</span>
  </button>`).join('');

  $('#view').innerHTML = `<div class="page-enter home-v2">
    <div class="home-meta-row">
      <div class="home-version-notice">
        <span class="home-version-mark">${icon('sparkles', 14)}</span>
        <span class="home-version-copy"><small>PMCS launcher · 当前版本</small><strong>v${h(state.boot.app.version)}</strong></span>
        <span class="home-version-state"><i></i>本地版本</span>
      </div>
      <button class="home-network-info" type="button" data-action="open-network-info" title="查看当前网络和同一网络中的启动器">
        <span class="home-network-icon">${icon('wifi', 14)}</span>
        <span class="home-network-copy"><small>当前网络</small><strong id="home-network-name">${h(state.network?.name || '正在检测网络…')}</strong></span>
        <span class="home-network-count" id="home-network-count">${state.network?.count ? `${state.network.count} 人` : '检测中'}</span>
      </button>
      <div class="home-meta-actions">
        <button class="home-recommend" type="button" data-action="open-recommendations">${icon('star', 14)} 推荐</button>
        <button class="home-announcement" type="button" data-action="open-announcements">${icon('bell', 14)} 公告 ${readAnnouncementSeen() === String(state.boot?.app?.version || '') ? '' : '<span class="home-announcement-dot"></span>'}</button>
      </div>
    </div>
    <section class="home-hero">
      <div class="home-hero-copy">
        <div class="home-kicker">
          <span class="chip green">${icon('sparkles', 11)} 官方版本 · 模组社区</span>
          <span class="chip">${h(new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' }))}</span>
        </div>
        <h1>${title}</h1>
        <p class="home-desc">${h(statusText)}。<br>从 Mojang 官方获取原版游戏，或用 Fabric / Forge 加载你喜欢的模组。</p>
        <div class="home-actions">
          ${heroPrimary(active)}
          ${active ? `<button class="btn btn-secondary btn-lg" data-action="component-settings" data-id="${h(active.id)}">${icon('layers', 17)} 模组设置</button>` : ''}
          ${active ? `<a class="btn btn-secondary btn-lg" href="#/instances">${icon('box', 17)} 管理实例</a>` : `<button class="btn btn-secondary btn-lg" data-action="open-create">${icon('plus', 17)} 新建实例</button>`}
        </div>
        <div class="home-stats">
          <div class="home-stat"><strong>${instances.length}</strong><span>实例</span></div>
          <div class="home-stat-divider"></div>
          <div class="home-stat"><strong id="home-installed-stat">${installedVersions}</strong><span>已下载版本</span></div>
          <div class="home-stat-divider"></div>
          <div class="home-stat"><strong>${totalPlay ? formatPlaytime(totalPlay) : '0 小时'}</strong><span>累计游玩</span></div>
        </div>
      </div>
      ${heroArt()}
      ${active ? `<div class="home-instance-card">
        <div class="home-ic-head"><span><b></b>当前实例</span><em>${h(activeState)}</em></div>
        <strong class="home-ic-name">${h(active.name)}</strong>
        <div class="home-ic-meta">
          <span class="home-pill">${h(active.versionId)}</span>
          <span class="home-pill ${h(active.loader)}">${h(loaderInfo(active.loader).label)}</span>
        </div>
        <div class="home-ic-foot">
          <span>${icon('clock', 11)} ${h(active.lastPlayed ? `上次游玩 ${timeAgo(active.lastPlayed)}` : '还没有游玩记录')}</span>
          <button class="home-ic-open" data-action="focus-instance" data-id="${h(active.id)}">打开 ${icon('chevronRight', 12)}</button>
        </div>
      </div>` : ''}
    </section>

    ${recent.length ? `<div class="home-section">
      <div class="home-section-head">
        <div class="home-section-title">${icon('clock', 16)} <span>最近实例</span><small>按最近游玩时间排序</small></div>
        <a class="home-section-link" href="#/instances">全部实例 ${icon('arrowRight', 11)}</a>
      </div>
      <div class="home-recent-grid">${recentCards}</div>
    </div>` : ''}

    <div class="home-section">
      <div class="home-section-head">
        <div class="home-section-title">${icon('sparkles', 16)} <span>继续探索</span><small>官方资源与社区入口</small></div>
      </div>
      <div class="home-explore-grid">
        <a class="home-explore-card" href="#/versions">
          <span class="home-explore-icon">${icon('download', 17)}</span>
          <span class="home-explore-external">${icon('arrowUpRight', 14)}</span>
          <strong>下载原版游戏</strong>
          <p>浏览 Mojang 官方版本清单，下载正式版或快照。</p>
          <span class="home-explore-foot">打开版本库 <b>→</b></span>
        </a>
        <a class="home-explore-card" href="#/mods">
          <span class="home-explore-icon amber">${icon('layers', 17)}</span>
          <span class="home-explore-external">${icon('arrowUpRight', 14)}</span>
          <strong>发现模组</strong>
          <p>从 Modrinth 为当前实例寻找兼容的模组与前置依赖。</p>
          <span class="home-explore-foot">打开模组市场 <b>→</b></span>
        </a>
        <button class="home-explore-card" data-action="external" data-url="https://www.minecraft.net/zh-hans">
          <span class="home-explore-icon blue">${icon('globe', 17)}</span>
          <span class="home-explore-external">${icon('arrowUpRight', 14)}</span>
          <strong>Minecraft 官网</strong>
          <p>查看官方新闻、游戏介绍与社区内容。</p>
          <span class="home-explore-foot">访问官网 <b>→</b></span>
        </button>
      </div>
    </div>

    <div class="home-status-strip">
      <div class="home-strip-item">${icon('clock', 15)}<div><small>本周游玩</small><strong>${h(weekText)}</strong></div></div>
      <span class="home-strip-divider"></span>
      <div class="home-strip-item" title="${h(backupTitle)}">${icon('folder', 15)}<div><small>最近备份</small><strong>${h(backupText)}</strong></div></div>
      <button class="home-strip-button" data-action="backup-active" ${active ? '' : 'disabled'}>${icon('download', 13)} 备份存档</button>
      <span class="home-strip-divider"></span>
      <div class="home-strip-item">${icon('shield', 15)}<div><small>启动器状态</small><strong>${h(state.boot.app.version)}</strong></div><em>运行正常</em></div>
    </div>

    <div class="home-section home-data-section">
      <div class="home-section-head">
        <div class="home-section-title">${icon('shield', 16)} <span>数据与账号</span><small>账号走月七通行证，资料、皮肤库与好友自动同步</small></div>
        <button class="home-section-link" data-action="open-account">账号管理 ${icon('arrowRight', 11)}</button>
      </div>
      <div class="home-quick-grid">
        <button class="home-quick-card" data-action="open-account">
          <span class="home-quick-icon">${icon('user', 17)}</span>
          <strong>${account ? h(accountDisplayName(account)) : '登录账户'}</strong>
          <p>${account?.type === 'microsoft' ? '微软账号，可加入正版服务器，并自动准备联动通行证。' : account ? '当前使用月七通行证，账号资料、皮肤库与好友自动同步。' : '首次使用：注册或登录月七通行证，或使用微软账号。'}</p>
          <span class="home-quick-arrow">${icon('chevronRight', 15)}</span>
        </button>
        <button class="home-quick-card" data-action="open-game-dir">
          <span class="home-quick-icon">${icon('folder', 17)}</span>
          <strong>游戏目录</strong>
          <p class="mono home-quick-path">${h(state.boot.config.gameDir)}</p>
          <span class="home-quick-arrow">${icon('arrowUpRight', 15)}</span>
        </button>
        <a class="home-quick-card" href="#/settings">
          <span class="home-quick-icon">${icon('settings', 17)}</span>
          <strong>启动器设置</strong>
          <p>调整内存、Java 运行时、下载源与账号。</p>
          <span class="home-quick-arrow">${icon('arrowUpRight', 15)}</span>
        </a>
      </div>
    </div>
  </div>`;
  hydrateIcons($('#view'));
  refreshNetworkInfo();
}

async function backupActiveInstance() {
  const active = getActiveInstance();
  if (!active) return toast('没有可备份的实例', '请先创建或选择一个实例', 'info');
  const button = document.querySelector('[data-action="backup-active"]');
  if (button) button.disabled = true;
  try {
    const result = await api.invoke('backups:create', active.id);
    toast('存档已备份', result?.name ? `已保存 ${result.name}` : '备份完成', 'success', 7000);
    await reloadBoot();
  } catch (err) {
    toast('备份失败', err.message || String(err), 'error', 9000);
    if (button) button.disabled = false;
  }
}

function statusChip(instance) {
  if (isRunning(instance.id)) return `<span class="chip green"><span class="dot-online"></span> 运行中</span>`;
  if (instance.status === 'ready') return '<span class="chip green">已就绪</span>';
  if (instance.status === 'error') return '<span class="chip red">需要修复</span>';
  return '<span class="chip amber">安装中</span>';
}

function instanceActions(instance) {
  if (isRunning(instance.id)) {
    return `<button class="btn btn-sm btn-danger" data-action="stop-instance" data-id="${h(instance.id)}">${icon('stop', 12)} 结束</button>
      <button class="icon-btn" title="查看存档" data-action="instance-saves" data-id="${h(instance.id)}">${icon('save', 15)}</button>
      <button class="icon-btn" title="运行日志" data-action="open-logs" data-id="${h(instance.id)}">${icon('terminal2', 15)}</button>
      <button class="icon-btn" title="模组设置" data-action="component-settings" data-id="${h(instance.id)}">${icon('layers', 15)}</button>`;
  }
  if (instance.status === 'ready') {
    return `<button class="btn btn-sm btn-primary" data-action="launch-instance" data-id="${h(instance.id)}" ${state.launchBusy.has(instance.id) ? 'disabled' : ''}>${state.launchBusy.has(instance.id) ? '<span class="spinner"></span>' : icon('play', 12)} 启动</button>
      <button class="icon-btn" title="查看存档" data-action="instance-saves" data-id="${h(instance.id)}">${icon('save', 15)}</button>
      <button class="icon-btn" title="模组设置" data-action="component-settings" data-id="${h(instance.id)}">${icon('layers', 15)}</button>
      <button class="icon-btn" title="运行日志" data-action="open-logs" data-id="${h(instance.id)}">${icon('terminal2', 15)}</button>
      <button class="icon-btn" title="打开实例文件夹" data-action="open-instance-folder" data-id="${h(instance.id)}">${icon('folder', 15)}</button>
      <button class="icon-btn" title="重命名" data-action="rename-instance" data-id="${h(instance.id)}">${icon('edit', 15)}</button>`;
  }
  return `<button class="btn btn-sm btn-secondary" data-action="repair-instance" data-id="${h(instance.id)}" ${state.repairBusy.has(instance.id) ? 'disabled' : ''}>${state.repairBusy.has(instance.id) ? '<span class="spinner"></span>' : icon('refresh', 12)} 修复</button>
    <button class="icon-btn" title="模组设置" data-action="component-settings" data-id="${h(instance.id)}">${icon('layers', 15)}</button>
    <button class="icon-btn" title="运行日志" data-action="open-logs" data-id="${h(instance.id)}">${icon('terminal2', 15)}</button>
    <button class="icon-btn" title="打开实例文件夹" data-action="open-instance-folder" data-id="${h(instance.id)}">${icon('folder', 15)}</button>`;
}

async function openInstanceSaves(instanceId) {
  const instance = getInstance(instanceId);
  if (!instance) return;
  let saves = [];
  try {
    const all = await api.invoke('saves:list');
    saves = (all || []).filter((save) => save.instanceId === instance.id).sort((a, b) => b.lastPlayed - a.lastPlayed);
  } catch (err) {
    toast('读取存档失败', err.message || String(err), 'error');
    return;
  }
  const rows = saves.map((save) => {
    const shared = save.source === 'shared';
    return `<div class="instance-save-row">
      ${save.icon ? `<img class="instance-save-icon" src="${h(save.icon)}" alt="">` : `<span class="instance-save-icon placeholder">${icon('save', 18)}</span>`}
      <div class="instance-save-copy">
        <strong>${h(save.name)} <span class="chip ${shared ? 'blue' : 'green'}">${shared ? '共享' : '本地'}</span></strong>
        <p>${formatCacheSize(save.size)} · ${save.lastPlayed ? `最近游玩 ${timeAgo(save.lastPlayed)}` : '尚未游玩'}</p>
        ${shared ? `<p class="instance-save-source">来自 <b>${h(save.sharedFrom || '其他玩家')}</b>${save.sharedFromInstance ? ` · ${h(save.sharedFromInstance)}` : ''}${save.downloadedAt ? ` · 下载于 ${formatDate(save.downloadedAt, true)}` : ''}${save.sharedFromHost ? ` · 主机 ${h(save.sharedFromHost)}` : ''}</p>` : ''}
      </div>
    </div>`;
  }).join('');
  openModal({
    title: `${instance.name} · 存档`,
    subtitle: '本地存档和从局域网接收的共享存档',
    wide: true,
    body: `<div class="instance-saves">
      ${saves.length ? rows : `<div class="instance-saves-empty">${icon('save', 22)}<strong>这个实例还没有存档</strong><p>进入世界保存一次后，存档会显示在这里。</p></div>`}
      <div class="instance-saves-foot"><span>共 ${saves.length} 个存档</span><button class="btn btn-secondary btn-sm" data-action="instance-saves-open" data-id="${h(instance.id)}">${icon('folder', 13)} 打开 saves 目录</button></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
  });
}

