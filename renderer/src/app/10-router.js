function renderRoute() {
  if (!state.boot) return;
  if (state.route !== 'lan') { stopLanScan(); stopIntegrationWatch(); }
  if (state.route !== 'friends') stopSocialChatPolling();
  if (!['home', 'instances', 'settings', 'versions', 'mods'].includes(state.route)) window.pmcsReact?.unmountView?.();
  closeModal();
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.route === state.route));
  if (state.route === 'home') renderHomeRoute();
  else if (state.route === 'versions') renderVersionsRoute();
  else if (state.route === 'mods') renderModsRoute();
  else if (state.route === 'lan') renderLanRoute();
  else if (state.route === 'friends') renderFriendsRoute();
  else if (state.route === 'share') renderShareRoute();
  else if (state.route === 'instances') renderInstancesRoute();
  else if (state.route === 'settings') renderSettingsRoute();
}

const splashStartedAt = performance.now();

function setSplashStatus(text) {
  const status = document.getElementById('splash-status');
  if (status) status.textContent = text;
}

function hideSplash() {
  const splash = document.getElementById('splash');
  if (!splash || splash.dataset.done) return;
  splash.dataset.done = '1';
  const wait = Math.max(0, 550 - (performance.now() - splashStartedAt));
  setTimeout(() => {
    splash.classList.add('out');
    document.body.classList.add('app-ready');
    setTimeout(() => splash.remove(), 650);
  }, wait);
}

async function init() {
  setSplashStatus('正在读取本地配置…');
  if (!api) {
    setSplashStatus('启动器接口未加载');
    hideSplash();
    $('#view').innerHTML = `<div class="empty-state"><div class="empty-icon">${icon('alert', 30)}</div><h3>启动器接口未加载</h3><p>请通过 Electron 启动本应用，而不是直接在浏览器中打开页面。</p></div>`;
    return;
  }
  $('#brand-logo').innerHTML = logo(38);
  $('#titlebar-mark').innerHTML = logo(18);
  hydrateIcons();
  bindGlobalEvents();
  try {
    state.boot = await api.invoke('app:bootstrap');
    setSplashStatus('正在准备方块世界…');
    state.running = new Map(state.boot.running.map((item) => [item.instanceId, item]));
    syncSelection();
    renderShell();
    routeFromHash();
    hideSplash();
    maybeOpenAnnouncements();
    initializeSocialAfterBoot();
    if (!state.boot.accounts.accounts.length) {
      setTimeout(() => openAccountModal({ firstRun: true }), 650);
    }
    maybeAutoScanResources();
    ensureVersions().catch(() => {});
    setTimeout(async () => {
      const update = await checkForUpdates(false);
      if (update?.available && !document.querySelector('.modal')) openUpdateModal();
    }, 1400);
  } catch (err) {
    state.bootError = err.message || String(err);
    setSplashStatus('初始化失败');
    hideSplash();
    $('#view').innerHTML = `<div class="empty-state">
      <div class="empty-icon">${icon('alert', 30)}</div>
      <h3>启动器初始化失败</h3>
      <p>${h(state.bootError)}</p>
      <div class="empty-actions"><button class="btn btn-primary" data-action="reload-app">重新加载</button></div>
    </div>`;
  }
}

// ==== VIEWS ====

function heroArt() {
  return `<div class="hero-visual" aria-hidden="true">
    <div class="hero-orbit orbit-a"></div>
    <div class="hero-orbit orbit-b"></div>
    <div class="hero-orbit orbit-c"></div>
    <div class="hero-block-wrap">
      <svg viewBox="0 0 340 340" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="hgTop" x1="86" y1="96" x2="240" y2="182" gradientUnits="userSpaceOnUse">
            <stop stop-color="#A9F6B3"/><stop offset=".52" stop-color="#66DB8B"/><stop offset="1" stop-color="#3EBB6C"/>
          </linearGradient>
          <linearGradient id="hgLeft" x1="68" y1="170" x2="170" y2="288" gradientUnits="userSpaceOnUse">
            <stop stop-color="#8E5B37"/><stop offset=".55" stop-color="#704528"/><stop offset="1" stop-color="#4E2D19"/>
          </linearGradient>
          <linearGradient id="hgRight" x1="190" y1="180" x2="268" y2="282" gradientUnits="userSpaceOnUse">
            <stop stop-color="#6A4025"/><stop offset="1" stop-color="#3C2413"/>
          </linearGradient>
          <linearGradient id="hgGrassLeft" x1="70" y1="146" x2="170" y2="202" gradientUnits="userSpaceOnUse">
            <stop stop-color="#7FE797"/><stop offset="1" stop-color="#309E5A"/>
          </linearGradient>
          <linearGradient id="hgGrassRight" x1="176" y1="158" x2="268" y2="148" gradientUnits="userSpaceOnUse">
            <stop stop-color="#57CB78"/><stop offset="1" stop-color="#277E49"/>
          </linearGradient>
          <linearGradient id="hgSmall" x1="232" y1="47" x2="292" y2="100" gradientUnits="userSpaceOnUse">
            <stop stop-color="#B8FBC0"/><stop offset="1" stop-color="#48C473"/>
          </linearGradient>
          <linearGradient id="hgChunk" x1="52" y1="248" x2="118" y2="300" gradientUnits="userSpaceOnUse">
            <stop stop-color="#8B5734"/><stop offset="1" stop-color="#4D2D18"/>
          </linearGradient>
          <pattern id="hgPixels" width="16" height="16" patternUnits="userSpaceOnUse">
            <rect x="0" y="0" width="5" height="4" rx="1" fill="#D6FFD7" opacity=".34"/>
            <rect x="9" y="7" width="4" height="4" rx="1" fill="#2A9D55" opacity=".25"/>
            <rect x="3" y="11" width="3" height="3" rx="1" fill="#C5FFCE" opacity=".22"/>
          </pattern>
          <clipPath id="hgTopClip"><path d="M170 84 272 139 170 194 68 139 170 84Z"/></clipPath>
          <filter id="hgBlur" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="13"/>
          </filter>
        </defs>
        <ellipse cx="170" cy="300" rx="103" ry="17" fill="#020704" opacity=".55" filter="url(#hgBlur)"/>
        <ellipse cx="170" cy="168" rx="148" ry="108" stroke="#9AF4B2" stroke-opacity=".12" stroke-dasharray="3 9"/>
        <g opacity=".55">
          <path d="m63 101 4 4-4 4-4-4 4-4Z" fill="#ADF8BB"/>
          <path d="m280 206 3 3-3 3-3-3 3-3Z" fill="#9AF4B2" opacity=".7"/>
          <circle cx="300" cy="126" r="2" fill="#C7FFD2" opacity=".65"/>
          <circle cx="52" cy="188" r="1.5" fill="#C7FFD2" opacity=".5"/>
        </g>

        <!-- central block -->
        <path d="M170 84 272 139 170 194 68 139 170 84Z" fill="url(#hgTop)"/>
        <path d="M170 84 272 139 170 194 68 139 170 84Z" fill="url(#hgPixels)" clip-path="url(#hgTopClip)"/>
        <path d="M68 139 170 194v108L68 247V139Z" fill="url(#hgLeft)"/>
        <path d="M272 139 170 194v108l102-55V139Z" fill="url(#hgRight)"/>
        <path d="M68 139 170 194l102-55-8-4-94 50-94-50-8 4Z" fill="#DFFFE2" opacity=".18"/>
        <path d="M68 139 170 194v20L68 159v-20Z" fill="url(#hgGrassLeft)"/>
        <path d="M272 139 170 194v20l102-55v-20Z" fill="url(#hgGrassRight)"/>
        <path d="M68 159 170 214l11-6-9-5v-8l-10-5-9-5-9 4-9-5-9 5-9-5-10 5-9-5-9 5-9-5-9 5-10-5-9 5-9-5-9 5Z" fill="url(#hgGrassLeft)"/>
        <path d="M272 159 170 214l-11-6 9-5v-8l10-5 9-5 9 4 9-5 9 5 9-5 10 5 9-5 9 5 9-5 9 5 10-5 9 5 9-5 9 5Z" fill="url(#hgGrassRight)" opacity=".92"/>
        <path d="M86 173 101 181v13l-15-8v-13Zm93 50 16-9v14l-16 9v-14Z" fill="#3A2110" opacity=".32"/>
        <path d="m117 199 12 6v9l-12-6v-9Zm15 8 8 4v6l-8-4v-6Zm52-25 15-8v9l-15 8v-9Zm24-13 11-6v7l-11 6v-7Z" fill="#2C170A" opacity=".25"/>
        <path d="m96 224 9 5v7l-9-5v-7Zm9 36 13 7v10l-13-7v-10Zm91-22 14-8v12l-14 8v-12Z" fill="#2C170A" opacity=".22"/>
        <path d="M68 139 170 194l102-55" stroke="#E3FFE7" stroke-opacity=".18" stroke-width="1.2"/>
        <path d="M170 194v108" stroke="#160A04" stroke-opacity=".35" stroke-width="1.2"/>
        <path d="M72 141 170 194v104" stroke="#D8A47D" stroke-opacity=".09"/>

        <!-- floating grass block -->
        <g opacity=".96">
          <path d="M247 48 294 73 247 98 200 73 247 48Z" fill="url(#hgSmall)"/>
          <path d="M200 73 247 98v35l-47-25V73Z" fill="#6B4327"/>
          <path d="M294 73 247 98v35l47-25V73Z" fill="#4B2D18"/>
          <path d="M200 73 247 98v11l-47-25V73Z" fill="#54C97B"/>
          <path d="M294 73 247 98v11l47-25V73Z" fill="#3FAF68"/>
          <path d="M247 48 294 73l-5 2-42-22-42 22-5-2 47-25Z" fill="#E1FFE4" opacity=".34"/>
        </g>

        <!-- dirt chunk -->
        <g opacity=".92">
          <path d="M73 258 104 274 73 290 42 274 73 258Z" fill="#7B4B2C"/>
          <path d="M42 274 73 290v22l-31-16v-22Z" fill="#58351D"/>
          <path d="M104 274 73 290v22l31-16v-22Z" fill="#3D2413"/>
          <path d="m52 276 22 11v5l-22-11v-5Z" fill="#2B180C" opacity=".45"/>
        </g>
        <g opacity=".75">
          <path d="m289 235 3 3-3 3-3-3 3-3Z" fill="#A6F6B6"/>
          <path d="m124 63 2 2-2 2-2-2 2-2Z" fill="#C8FFD1"/>
        </g>
      </svg>
    </div>
    <span class="hero-spark spark-1"></span>
    <span class="hero-spark spark-2"></span>
    <span class="hero-spark spark-3"></span>
  </div>`;
}

function heroPrimary(active) {
  if (!active) {
    return `<a class="btn btn-primary btn-lg" href="#/versions">${icon('download', 17)} 浏览版本库</a>`;
  }
  if (isRunning(active.id)) {
    return `<button class="btn btn-danger btn-lg" data-action="stop-instance" data-id="${h(active.id)}">${icon('stop', 17)} 退出游戏</button>`;
  }
  if (state.launchBusy.has(active.id)) {
    return `<button class="btn btn-primary btn-lg" disabled><span class="spinner"></span> 正在启动</button>`;
  }
  if (active.status === 'ready') {
    return `<button class="btn btn-primary btn-lg" data-action="launch-instance" data-id="${h(active.id)}">${icon('play', 17)} 启动游戏</button>`;
  }
  if (state.repairBusy.has(active.id) || active.status === 'installing' || active.status === 'pending') {
    return `<button class="btn btn-primary btn-lg" disabled><span class="spinner"></span> 正在安装</button>`;
  }
  return `<button class="btn btn-primary btn-lg" data-action="repair-instance" data-id="${h(active.id)}">${icon('refresh', 17)} 安装 / 修复实例</button>`;
}

function recommendFabricInstances() {
  return (state.boot?.library?.instances || []).filter((item) => item.status === 'ready' && item.loader === 'fabric');
}

function recommendationsBody() {
  const data = state.recommend;
  const fabric = recommendFabricInstances();
  const selected = fabric.find((item) => item.id === data.instanceId) || fabric[0] || null;
  if (selected && data.instanceId !== selected.id) data.instanceId = selected.id;
  return `<div class="recommend-modal">
    <div class="recommend-hero">
      <span class="recommend-hero-icon">${icon('star', 20)}</span>
      <div><strong>让 PMCS launcher 更好用</strong><p>这些是实际能改善联机、帧率和稳定性的建议，不需要一次全部开启。</p></div>
    </div>

    <div class="recommend-grid">
      <section class="recommend-card">
        <div class="recommend-card-head"><span class="recommend-card-icon">${icon('shield', 16)}</span><div><strong>关闭主机正版验证</strong><p>客机提示“无效会话”时使用。Fabric/Quilt 安装 OfflineLAN，Forge/NeoForge 安装 LAN Server Properties；原版请用独立服务端。</p></div></div>
        <div class="recommend-card-actions"><button class="btn btn-primary btn-sm" data-action="recommend-offline-lan">${icon('shield', 13)} 打开修复工具</button></div>
      </section>

      <section class="recommend-card">
        <div class="recommend-card-head"><span class="recommend-card-icon">${icon('activity', 16)}</span><div><strong>安装性能优化模组</strong><p>一键安装 Sodium、Lithium、FerriteCore，通常能明显提升帧率并降低内存占用。仅支持 Fabric 实例。</p></div></div>
        ${fabric.length ? `<div class="recommend-instance-row">
          <div class="select-wrap"><select class="select" id="recommend-instance">${fabric.map((item) => `<option value="${h(item.id)}" ${item.id === selected.id ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)}</option>`).join('')}</select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>
          <button class="btn btn-primary btn-sm" data-action="recommend-install-perf" ${data.busy ? 'disabled' : ''}>${data.busy === 'perf' ? '<span class="spinner"></span> 正在下载' : `${icon('download', 13)} 一键安装`}</button>
        </div>
        <div class="recommend-tags"><span>Sodium</span><span>Lithium</span><span>FerriteCore</span></div>` : `<div class="recommend-empty">还没有已就绪的 Fabric 实例。可以新建一个 Fabric 实例，或跳过这项。</div>`}
      </section>

      <section class="recommend-card">
        <div class="recommend-card-head"><span class="recommend-card-icon">${icon('cpu', 16)}</span><div><strong>准备 Java 运行时</strong><p>启动器会自动检测 Java；缺失或版本不符时，可以在这里一键下载 Temurin Java 21。</p></div></div>
        <div class="recommend-card-actions"><button class="btn btn-secondary btn-sm" data-action="recommend-download-java" ${data.busy ? 'disabled' : ''}>${data.busy === 'java' ? '<span class="spinner"></span> 正在下载' : `${icon('download', 13)} 下载 Java 21`}</button><button class="btn btn-ghost btn-sm" data-action="recommend-open-settings">${icon('settings', 13)} 打开设置</button></div>
      </section>

      <section class="recommend-card">
        <div class="recommend-card-head"><span class="recommend-card-icon">${icon('save', 16)}</span><div><strong>局域网共享存档</strong><p>把存档直接发给同一 Wi-Fi 下的朋友，或从朋友那里接收存档；不需要 U 盘或网盘。</p></div></div>
        <div class="recommend-card-actions"><button class="btn btn-secondary btn-sm" data-action="recommend-open-lan">${icon('wifi', 13)} 打开存档共享</button></div>
      </section>
    </div>

    <div class="recommend-tips">
      <strong>${icon('sparkles', 14)} 额外建议</strong>
      <ul>
        <li>大型整合包建议在设置里分配 <b>6–8 GB</b> 内存，不要超过电脑物理内存的一半。</li>
        <li>联机双方使用<b>相同的 Minecraft 版本、加载器和模组</b>；只装客户端模组时也要保持一致。</li>
        <li>主机联机时保持游戏和启动器运行；Windows 防火墙选择“专用网络”。</li>
        <li>关闭占用显卡/网络的录屏、加速器和悬浮窗，能减少卡顿和联机超时。</li>
      </ul>
    </div>
    ${data.error ? `<div class="notice error">${icon('alert', 15)}<span>${h(data.error)}</span></div>` : ''}
  </div>`;
}

function openRecommendations() {
  const fabric = recommendFabricInstances();
  state.recommend.instanceId = fabric.find((item) => item.id === state.recommend.instanceId)?.id || fabric[0]?.id || '';
  state.recommend.busy = '';
  state.recommend.error = '';
  openModal({
    title: '推荐设置',
    subtitle: '按需选择，不会自动修改你的游戏或账号',
    wide: true,
    body: recommendationsBody(),
    footer: `<button class="btn btn-ghost foot-left" data-action="recommend-open-settings">${icon('settings', 13)} 全部设置</button><button class="btn btn-primary" data-action="scan-close-modal">关闭</button>`,
  });
}

async function installPerformanceRecommendations() {
  const data = state.recommend;
  if (data.busy) return;
  const instance = getInstance(data.instanceId) || recommendFabricInstances()[0];
  if (!instance || instance.loader !== 'fabric' || instance.status !== 'ready') {
    toast('需要 Fabric 实例', '性能优化模组目前只支持已就绪的 Fabric 实例', 'info');
    return;
  }
  const projects = [
    ['AANobbMI', 'Sodium'],
    ['gvQqBUqZ', 'Lithium'],
    ['uXXizFIs', 'FerriteCore'],
  ];
  data.busy = 'perf';
  data.error = '';
  setModalBody(recommendationsBody());
  const errors = [];
  for (const [projectId, name] of projects) {
    try {
      await api.invoke('mods:install', { instanceId: instance.id, projectId, source: 'modrinth', mirror: 'mcim', module: 'mods' });
    } catch (err) {
      errors.push(`${name}: ${cleanError(err)}`);
    }
  }
  data.busy = '';
  if (errors.length) {
    data.error = errors.join('；');
    toast('部分优化模组安装失败', data.error, 'error', 10000);
  } else {
    toast('性能优化模组已安装', `${instance.name} · Sodium / Lithium / FerriteCore；重启游戏后生效`, 'success', 10000);
  }
  setModalBody(recommendationsBody());
}

async function downloadJavaRecommendation() {
  const data = state.recommend;
  if (data.busy) return;
  data.busy = 'java';
  data.error = '';
  setModalBody(recommendationsBody());
  try {
    const result = await api.invoke('java:ensure', 21);
    toast('Java 21 已就绪', result?.path || '启动器会自动使用它', 'success', 8000);
    state.javaDetect = null;
  } catch (err) {
    data.error = cleanError(err);
    toast('Java 下载失败', data.error, 'error', 9000);
  } finally {
    data.busy = '';
    setModalBody(recommendationsBody());
  }
}

function closeRecommendAndGo(hash) {
  closeModal();
  if (location.hash !== hash) location.hash = hash;
}

async function refreshNetworkInfo() {
  try {
    state.network = await api.invoke('network:info');
    paintNetworkInfo();
  } catch (_) { /* network info is optional */ }
}

function paintNetworkInfo() {
  const name = $('#home-network-name');
  const count = $('#home-network-count');
  if (name) name.textContent = state.network?.name || '未连接网络';
  if (count) count.textContent = state.network?.count ? `${state.network.count} 人` : '检测中';
}

function networkInfoModalBody() {
  const data = state.network || { name: '未连接网络', count: 1, peers: [], self: null };
  const peers = [data.self, ...(data.peers || [])].filter(Boolean);
  const roles = lanNetworkRoles();
  const roleBadges = roles.labels.map((label) => `<span class="network-role ${label === '主机' ? 'host' : 'guest'}">${label}</span>`).join('');
  const roleSummary = roles.active
    ? `<div class="network-role-summary"><span>当前联机身份</span><strong>${roleBadges}</strong><span>${data.count || 1} 人在线</span></div>`
    : `<div class="network-role-summary idle"><span>当前未进入联机房间</span><span>${data.count || 1} 人</span></div>`;
  const host = roles.host;
  const guest = roles.guest;
  const connectionCards = host || guest ? `<div class="network-connections">
    ${host ? `<div class="network-connection host"><span class="network-connection-icon">${icon('radio', 16)}</span><div><strong>主机 · ${h(host.owner || data.self?.account || '本机')}</strong><p>${h(host.instanceName || '')} · ${h(host.worldName || '未指定存档')}${host.port ? ` · 端口 ${h(host.port)}` : ''}</p></div></div>` : ''}
    ${guest ? `<div class="network-connection guest"><span class="network-connection-icon">${icon('users', 16)}</span><div><strong>客机 · 本机</strong><p>${h(guest.address || '')}:${h(guest.port || '')}</p></div></div>` : ''}
  </div>` : '';
  return `<div class="network-modal">
    <div class="network-modal-hero">
      <span class="network-modal-icon">${icon('wifi', 20)}</span>
      <div><strong>${h(data.name || '未连接网络')}</strong><p>同一网络中发现 ${data.count || 1} 个启动器；包含当前设备。</p></div>
    </div>
    ${roleSummary}
    ${connectionCards}
    <div class="network-peer-list">
      ${peers.map((peer) => {
        const selfRoles = peer.self ? roles.labels.map((label) => `<span class="chip ${label === '主机' ? 'green' : 'blue'}">${label}</span>`).join('') : '';
        return `<div class="network-peer ${peer.self ? 'self' : ''}">
          <span class="network-peer-avatar">${icon('user', 14)}</span>
          <div><strong>${h(peer.account || '未登录账户')}${peer.self ? '<span class="chip green">本机</span>' : ''}${selfRoles}</strong><p>${h(peer.host || '未知设备')}${peer.ip ? ` · ${h(peer.ip)}` : ''}${peer.self ? '' : ` · ${timeAgo(peer.seenAt)}`}</p></div>
        </div>`;
      }).join('')}
    </div>
    <p class="network-modal-hint">局域网发现使用 UDP 24457，仅在同一 Wi-Fi/热点或同一网段内生效；不会上传账户信息到外网。</p>
    <div class="network-modal-actions"><button class="btn btn-secondary btn-sm" data-action="network-refresh">${icon('refresh', 12)} 刷新</button></div>
  </div>`;
}

function openNetworkInfo() {
  openModal({
    title: '当前网络',
    subtitle: '同一网络中的启动器和账户',
    body: networkInfoModalBody(),
    footer: `<button class="btn btn-primary" data-action="scan-close-modal">关闭</button>`,
  });
  refreshNetworkInfo();
}

