const MS_DEFAULT_CLIENT_ID = '19141abb-3b54-415c-a648-5ce6ac5ca68f';

function accountTypeLabel(type) {
  if (type === 'microsoft') return '微软账号';
  if (type === 'yueqi-pass') return '月七通行证';
  return '账号';
}
function speedSourceLabel(id) {
  return { official: '官方', bmclapi: 'BMCLAPI', fmm: 'FMM' }[id] || id || '—';
}

function speedTestCard(kind, title, description) {
  const data = state.speedTests?.[kind];
  const busy = state.speedTesting === kind || state.speedTesting === 'all';
  let body = '<div class="speed-test-empty">尚未测速</div>';
  if (busy) body = '<div class="speed-test-empty"><span class="spinner"></span> 测速中…</div>';
  else if (data?.error) body = `<div class="speed-test-empty error">${h(data.error)}</div>`;
  else if (kind === 'game' && data?.game?.rankings) {
    const labels = { meta: '游戏元数据', assets: '游戏资源', libraries: '依赖库' };
    body = `<div class="speed-test-rows">${Object.entries(labels).map(([key, label]) => {
      const top = data.game.rankings[key]?.[0];
      return `<div class="speed-test-row"><span>${label}</span><strong>${top ? `${speedSourceLabel(top.source)} · ${formatSpeed(top.bytesPerSecond)}` : '无可用结果'}</strong></div>`;
    }).join('')}</div>`;
  } else if (Array.isArray(data?.results)) {
    body = `<div class="speed-test-rows">${data.results.map((item) => `<div class="speed-test-row"><span>${h(item.label)}</span><strong class="${item.ok ? 'ok' : 'bad'}">${item.ok ? `${item.firstByteMs}ms · ${formatSpeed(item.bytesPerSecond)}` : h(item.error || '失败')}</strong></div>`).join('')}</div>`;
  }
  return `<div class="speed-test-card">
    <div class="speed-test-card-head"><strong>${h(title)}</strong><span>${h(description)}</span></div>
    ${body}
    <button class="btn btn-secondary btn-sm" type="button" data-action="speedtest-run" data-category="${h(kind)}" ${busy ? 'disabled' : ''}>${busy ? '<span class="spinner"></span> 测速中' : `${icon('activity', 12)} 测试${h(title)}`}</button>
  </div>`;
}

function speedTestsBody() {
  return `<div class="speed-test-grid">
    ${speedTestCard('game', '游戏源', 'Mojang / BMCLAPI · meta / assets / libraries')}
    ${speedTestCard('mods', '模组', 'Modrinth 直连 / MCIM')}
    ${speedTestCard('shaders', '光影', 'Modrinth / MCIM')}
    ${speedTestCard('java', 'Java', '清华 TUNA / Adoptium')}
  </div>`;
}

async function runSpeedTest(category) {
  if (!['game', 'mods', 'shaders', 'java'].includes(category) || state.speedTesting) return;
  state.speedTesting = category;
  if (state.route === 'settings') renderSettingsRoute();
  try {
    state.speedTests[category] = await api.invoke('speedtest:run', category);
    if (category === 'game') await refreshSourceActual();
    toast('测速完成', { game: '游戏源', mods: '模组源', shaders: '光影源', java: 'Java 源' }[category], 'success', 2600);
  } catch (err) {
    state.speedTests[category] = { error: cleanError(err) };
    toast('测速失败', cleanError(err), 'error', 6000);
  } finally {
    state.speedTesting = '';
    if (state.route === 'settings') renderSettingsRoute();
  }
}

async function runAllSpeedTests() {
  if (state.speedTesting) return;
  state.speedTesting = 'all';
  if (state.route === 'settings') renderSettingsRoute();
  const categories = ['game', 'mods', 'shaders', 'java'];
  const results = await Promise.all(categories.map(async (category) => {
    try { return [category, await api.invoke('speedtest:run', category)]; } catch (err) { return [category, { error: cleanError(err) }]; }
  }));
  for (const [category, result] of results) state.speedTests[category] = result;
  await refreshSourceActual();
  state.speedTesting = '';
  if (state.route === 'settings') renderSettingsRoute();
  toast('一键测速完成', '测速结果已更新', 'success', 4000);
}

function paintSourceActual() {
  const el = $('#source-actual');
  if (!el) return;
  const status = state.sourceStatus;
  if (!status) { el.textContent = '正在读取实际下载源…'; return; }
  const label = (id) => ({ official: '官方', bmclapi: 'BMCLAPI', fmm: 'FMM' }[id] || id || '—');
  if (status.mode !== 'auto') {
    el.textContent = `实际下载源：${status.label || label(status.active)}（手动选择）`;
    return;
  }
  const kinds = status.kinds || {};
  const parts = [
    ['元数据', kinds.meta?.source],
    ['资源', kinds.assets?.source],
    ['依赖库', kinds.libraries?.source],
  ].filter((item) => item[1]).map(([name, source]) => `${name} ${label(source)}`);
  el.textContent = parts.length ? `实际下载源：${parts.join(' · ')}${kinds.libraries ? '（标准件优先腾讯云）' : ''}` : '实际下载源：等待首次测速后确定';
}

async function refreshSourceActual() {
  try {
    state.sourceStatus = await api.invoke('sources:status');
    if (state.route === 'settings') paintSourceActual();
  } catch (_) { /* optional */ }
}

function renderSettingsRoute() {
  const config = state.boot.config;
  const account = getAccount();
  const memory = Number(config.memoryMb) || 4096;
  const totalMb = Number(state.systemMemory.totalMb) || 16384;
  const hardMax = Math.max(2048, Math.min(16384, Math.floor((totalMb * 0.75) / 512) * 512));
  const warnAt = Math.max(1024, Math.min(hardMax, Math.floor((totalMb * 0.5) / 512) * 512));
  const sliderValue = Math.min(memory, hardMax);
  const memoryWarning = memory > warnAt;
  const rangePct = ((sliderValue - 1024) / (hardMax - 1024)) * 100;
  const javaPath = config.javaPath || state.javaDetect?.java?.path || '';
  const detected = state.javaDetect;
  if (window.pmcsReact?.mountSettings) {
    window.pmcsReact.mountSettings($('#view'), {
      version: state.boot.app.version,
      electron: state.boot.app.electron,
      platform: state.boot.app.platform,
      arch: state.boot.app.arch,
      config,
      account: account ? { name: accountDisplayName(account), type: account.type } : null,
      accountAvatar: account ? avatarData(accountDisplayName(account), account.avatar || '') : '',
      memory: {
        hardMax,
        sliderValue,
        rangePct,
        label: formatMemoryMb(sliderValue),
        totalLabel: formatMemoryMb(totalMb),
        warnLabel: formatMemoryMb(warnAt),
        hardMaxLabel: formatMemoryMb(hardMax),
        warning: memoryWarning,
        warningText: memory > hardMax
          ? '当前分配已超过系统安全上限，已临时限制滑块；请立即下调。'
          : '当前分配超过系统内存 50%，可能导致系统卡顿或游戏掉帧。',
      },
      java: {
        path: javaPath,
        status: javaPath ? (detected?.java ? `Java ${detected.java.major}` : '已指定路径') : '自动检测',
      },
      resourceScanSummary: resourceScanSummaryText(),
      resourceScanRunning: state.resourceScan.running,
      hasScanResult: Boolean(state.boot.resources?.lastScan),
      speedTests: state.speedTests,
      speedTesting: state.speedTesting,
      updateChecking: Boolean(state.update?.checking),
    });
    requestAnimationFrame(() => {
      paintSourceActual();
      refreshSourceActual();
      loadCacheInfo();
    });
    return;
  }
  $('#view').innerHTML = `<div class="page-enter">
    <div class="page-head">
      <div class="page-head-copy">
        <div class="eyebrow">Settings</div>
        <h1 class="page-title">设置</h1>
      </div>
      <div class="page-actions">
        <span class="top-note"><span class="dot"></span> 自动保存</span>
      </div>
    </div>
    <section class="settings-version-notice">
      <span class="settings-version-icon">${icon('sparkles', 20)}</span>
      <div class="settings-version-copy">
        <div class="eyebrow">CURRENT BUILD</div>
        <strong>PMCS launcher <span>v${h(state.boot.app.version)}</span></strong>
        <p>当前版本 · Electron ${h(state.boot.app.electron)} · ${h(state.boot.app.platform)}/${h(state.boot.app.arch)}</p>
      </div>
      <button class="btn btn-secondary btn-sm" data-action="open-announcements">${icon('bell', 13)} 查看版本公告</button>
    </section>
    <div class="settings-grid">
      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('gamepad', 16)}</span><div><h3>游戏设置</h3><p>语言、关闭行为与日志诊断</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>游戏语言</strong></div>
          <div class="setting-control">
            <div class="select-wrap"><select id="game-language">
              <option value="zh_cn" ${(config.gameLanguage || 'zh_cn') === 'zh_cn' ? 'selected' : ''}>简体中文（推荐）</option>
              <option value="en_us" ${config.gameLanguage === 'en_us' ? 'selected' : ''}>English (US)</option>
              <option value="auto" ${config.gameLanguage === 'auto' ? 'selected' : ''}>跟随游戏内设置</option>
            </select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>
            <button class="btn btn-secondary btn-sm" data-action="settings-open-resourcepacks" title="安装模组汉化资源包">${icon('folder', 13)} 资源包目录</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>关闭窗口时</strong></div>
          <div class="setting-control">
            <div class="select-wrap"><select id="close-action">
              <option value="ask" ${(config.closeAction || 'ask') === 'ask' ? 'selected' : ''}>每次询问</option>
              <option value="tray" ${config.closeAction === 'tray' ? 'selected' : ''}>最小化到托盘</option>
              <option value="quit" ${config.closeAction === 'quit' ? 'selected' : ''}>退出 PMCS launcher</option>
            </select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>日志与诊断</strong><p>查看最近的游戏输出，排查启动失败或模组崩溃。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-logs-dir">${icon('terminal2', 13)} 打开日志目录</button></div>
        </div>
      </section>

      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('cpu', 16)}</span><div><h3>性能设置</h3><p>内存分配与缓存</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>游戏内存</strong><p>为 Java 分配的最大堆内存。大型整合包建议 6–8 GB。</p></div>
          <div class="setting-control">
            <input class="range" id="memory-range" type="range" min="1024" max="${hardMax}" step="512" value="${sliderValue}" style="--range-pct:${rangePct}%">
            <span class="memory-value" id="memory-value">${formatMemoryMb(sliderValue)}</span>
          </div>
        </div>
        <div class="memory-hint ${memoryWarning ? 'warn' : ''}">
          <span>系统内存 ${formatMemoryMb(totalMb)} · 50% 警戒线 ${formatMemoryMb(warnAt)} · 滑块上限 ${formatMemoryMb(hardMax)}</span>
          ${memoryWarning ? `<strong>${memory > hardMax ? '当前分配已超过系统安全上限，已临时限制滑块；请立即下调。' : '当前分配超过系统内存 50%，可能导致系统卡顿或游戏掉帧。'}</strong>` : ''}
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>缓存</strong><p id="cache-summary">正在计算缓存大小…</p><p id="cache-detail" class="faint" style="font-size:12px;margin-top:3px"></p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="clear-cache">${icon('trash', 13)} 清除当前缓存</button></div>
        </div>
      </section>

      <section class="panel settings-panel wide">
        <div class="settings-head"><span class="head-icon">${icon('folder', 16)}</span><div><h3>资源设置</h3><p>游戏目录、资源目录与本机游戏资源</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>游戏目录</strong><p>实例、存档、版本、运行库和日志。更改时会先迁移并校验，再删除旧目录。</p></div>
          <div class="setting-control">
            <span class="path-box" title="${h(config.gameDir)}">${h(config.gameDir)}</span>
            <button class="btn btn-secondary btn-sm" data-action="settings-migrate-game">迁移</button>
            <button class="icon-btn" title="打开目录" data-action="open-game-dir">${icon('folder', 15)}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>资源目录</strong><p>模组、光影、材质包、整合包和皮肤。更改时会迁移到新目录并建立实例链接。</p></div>
          <div class="setting-control">
            <span class="path-box" title="${h(config.resourceDir || config.gameDir)}">${h(config.resourceDir || config.gameDir)}</span>
            <button class="btn btn-secondary btn-sm" data-action="settings-migrate-resources">迁移</button>
            <button class="icon-btn" title="打开资源目录" data-action="open-resource-dir">${icon('folder', 15)}</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>本机游戏资源</strong><p id="resource-scan-summary">${h(resourceScanSummaryText())}</p></div>
          <div class="setting-control">
            <button class="btn btn-secondary btn-sm" data-action="scan-resources" ${state.resourceScan.running ? 'disabled' : ''}>${state.resourceScan.running ? '<span class="spinner light"></span> 检索中' : icon('search', 13) + ' 检索游戏包体资源'}</button>
            ${state.boot.resources?.lastScan ? `<button class="btn btn-ghost btn-sm" data-action="view-resource-scan">${icon('layers', 13)} 查看结果</button>` : ''}
          </div>
        </div>
      </section>

      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('cpu', 16)}</span><div><h3>Java 运行时</h3><p>不同 Minecraft 版本需要不同 Java</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>当前 Java</strong><p>留空时启动器会自动检测系统 Java；缺失时自动下载 Temurin JRE。</p></div>
          <div class="setting-control">
            <span class="java-status ${javaPath ? 'ok' : ''}"><span class="dot"></span>${javaPath ? (detected?.java ? `Java ${detected.java.major}` : '已指定路径') : '自动检测'}</span>
            <button class="btn btn-secondary btn-sm" data-action="settings-detect-java">${icon('refresh', 13)} 检测</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>Java 路径</strong><p class="mono" style="word-break:break-all">${h(javaPath || '尚未选择，启动时自动处理')}</p></div>
          <div class="setting-control">
            <button class="btn btn-secondary btn-sm" data-action="settings-pick-java">${icon('file', 13)} 选择</button>
            ${javaPath ? `<button class="icon-btn" title="清除并自动检测" data-action="settings-clear-java">${icon('x', 15)}</button>` : ''}
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>自动下载 Java</strong></div>
          <div class="setting-control">
            <div class="select-wrap"><select id="java-major">
              <option value="8">Java 8（旧版本）</option>
              <option value="17">Java 17（1.18–1.20.4）</option>
              <option value="21" selected>Java 21（1.20.5+）</option>
            </select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>
            <button class="btn btn-secondary btn-sm" data-action="settings-download-java">${icon('download', 13)} 下载</button>
          </div>
        </div>
      </section>

      <section class="panel settings-panel wide">
        <div class="settings-head"><span class="head-icon">${icon('globe', 16)}</span><div><h3>下载与测速</h3></div><button class="btn btn-primary btn-sm" data-action="speedtest-all" ${state.speedTesting ? 'disabled' : ''}>${state.speedTesting === 'all' ? '<span class="spinner"></span> 测速中' : `${icon('activity', 13)} 一键测速`}</button></div>
        <div class="setting-row">
          <div class="setting-info"><strong>文件下载源</strong><p>自动模式会在启动/下载前测速；第三方镜像只缓存 Mojang 文件，仍会做 SHA-512/SHA-256/SHA-1 校验。</p></div>
          <div class="setting-control">
            <div class="source-control">
              <div class="source-options">
                <button class="source-option auto ${config.downloadSource === 'auto' ? 'active' : ''}" data-action="settings-source" data-source="auto">
                  <strong>${icon('activity', 12)} 自动测速（推荐）</strong><span>启动/下载前测速，优先使用最快源</span>
                </button>
                <button class="source-option ${config.downloadSource === 'official' ? 'active' : ''}" data-action="settings-source" data-source="official">
                  <strong>${icon('shield', 12)} Mojang 官方</strong><span>piston-meta.mojang.com</span>
                </button>
                <button class="source-option ${config.downloadSource === 'bmclapi' ? 'active' : ''}" data-action="settings-source" data-source="bmclapi">
                  <strong>${icon('globe', 12)} BMCLAPI 镜像</strong><span>国内社区镜像</span>
                </button>
                <button class="source-option ${config.downloadSource === 'fmm' ? 'active' : ''}" data-action="settings-source" data-source="fmm">
                  <strong>${icon('globe', 12)} FastMinecraftMirror</strong><span>Mojang / Forge / Fabric</span>
                </button>
              </div>
              <div class="source-actual" id="source-actual">正在读取实际下载源…</div>
            </div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>模组来源</strong><p>通过 Modrinth 官方 API 搜索，自动解析必要前置。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="external" data-url="https://modrinth.com">${icon('external', 13)} 访问 Modrinth</button></div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>启动时检测更新</strong></div>
          <div class="setting-control">
            <div class="select-wrap"><select id="auto-check-updates">
              <option value="on" ${config.autoCheckUpdates !== false ? 'selected' : ''}>开启</option>
              <option value="off" ${config.autoCheckUpdates === false ? 'selected' : ''}>关闭</option>
            </select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>检测版本更新</strong></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="check-updates" ${state.update?.checking ? 'disabled' : ''}>${state.update?.checking ? '<span class="spinner"></span> 检测中' : `${icon('refresh', 13)} 立即检测`}</button></div>
        </div>
        ${speedTestsBody()}
      </section>

      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('user', 16)}</span><div><h3>账号</h3><p>月七通行证或微软账号</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>当前账号</strong><p>${account?.type === 'microsoft' ? '微软账号，可进入正版服务器。' : account?.type === 'yueqi-pass' ? '月七通行证，可在启动器内注册 / 登录，账号资料与皮肤库自动同步。' : '尚未登录账号。'}</p></div>
          <div class="setting-control">
            <div class="account-row">${account ? avatar(accountDisplayName(account), '', account.avatar || '') : ''}<div><strong>${h(account ? accountDisplayName(account) : '—')}</strong><span>${account?.type === 'microsoft' ? 'Microsoft' : account?.type === 'yueqi-pass' ? 'YueQi Pass' : '—'}</span></div></div>
            <button class="btn btn-secondary btn-sm" data-action="open-account">${icon('users', 13)} 管理</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>微软登录</strong><p>已内置客户端配置，点击管理即可登录正版账号。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-account">${icon('external', 13)} 配置</button></div>
        </div>
      </section>

      <section class="panel settings-panel wide">
        <div class="settings-head"><span class="head-icon">${icon('info', 16)}</span><div><h3>关于PMCS launcher</h3><p>一个独立、开源的 Minecraft Java 版启动器</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>版权说明</strong><p>游戏内容版权归 Mojang Studios 与 Microsoft 所有。本启动器不附带游戏本体，所有原版文件均从官方源或其镜像下载。</p></div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>版本信息</strong><p class="about-version">PMCS launcher ${h(state.boot.app.version)} · Electron ${h(state.boot.app.electron)} · ${h(state.boot.app.platform)}/${h(state.boot.app.arch)}</p></div>
          <div class="setting-control about-links">
            <button class="about-link" data-action="external" data-url="https://www.minecraft.net/zh-hans">${icon('globe', 13)} Minecraft 官网</button>
            <button class="about-link" data-action="external" data-url="https://www.minecraft.net/zh-hans/download">${icon('download', 13)} 官方下载</button>
            <button class="about-link" data-action="external" data-url="https://modrinth.com">${icon('layers', 13)} Modrinth</button>
            <button class="about-link" data-action="open-logs-dir">${icon('terminal2', 13)} 启动器日志</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>数据位置</strong><p class="mono" style="word-break:break-all">${h(state.boot.config.gameDir)}</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-game-dir">${icon('folder', 13)} 打开</button></div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>关于作者</strong><p>作者介绍、联系方式与项目说明（内容待补充）。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-about-author">${icon('user', 13)} 查看</button></div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>赞赏作者</strong><p>如果这个项目帮到了你，欢迎自愿请作者喝杯咖啡；不绑定任何特权。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-sponsor">${icon('coffee', 13)} 前往</button></div>
        </div>
      </section>
    </div>
  </div>`;
  hydrateIcons($('#view'));
  paintSourceActual();
  refreshSourceActual();
  loadCacheInfo();
}

function formatCacheSize(bytes) {
  const value = Number(bytes) || 0;
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(0)} KB`;
  return `${value} B`;
}

async function loadCacheInfo() {
  const summary = $('#cache-summary');
  const detail = $('#cache-detail');
  if (!summary) return;
  try {
    const info = await api.invoke('cache:info');
    summary.textContent = `${formatCacheSize(info.bytes)} · ${info.files} 个文件`;
    const parts = (info.items || []).filter((item) => item.bytes > 0).map((item) => `${item.label} ${formatCacheSize(item.bytes)}`);
    if (detail) detail.textContent = parts.length ? parts.join(' · ') : '当前没有可清理的缓存';
  } catch (err) {
    summary.textContent = '缓存信息读取失败';
    if (detail) detail.textContent = err.message || String(err);
  }
}

async function clearCurrentCache() {
  const answer = await confirmDialog({
    title: '清除当前缓存',
    message: '将删除 Java 运行时压缩包、版本清单缓存和 Tailscale 安装包缓存。<br><br>不会删除已安装版本、实例、存档、模组、光影或资源文件。',
    confirmText: '清除缓存',
    danger: true,
  });
  if (!answer.confirmed) return;
  try {
    const info = await api.invoke('cache:clear');
    const summary = $('#cache-summary');
    const detail = $('#cache-detail');
    if (summary) summary.textContent = `${formatCacheSize(info.bytes)} · ${info.files} 个文件`;
    if (detail) detail.textContent = '缓存已清空';
    toast('缓存已清除', '已释放缓存文件，版本与实例不受影响', 'success', 3200);
  } catch (err) {
    toast('清除缓存失败', err.message || String(err), 'error', 8000);
  }
}

async function testDownloadSources() {
  if (state.sourceTest?.loading) return;
  state.sourceTest = { loading: true };
  renderSettingsRoute();
  try {
    const result = await api.invoke('sources:test');
    state.sourceTest = result;
    if (state.route === 'settings') renderSettingsRoute();
    const sources = result.sources || result;
    const usable = Object.values(sources).some((item) => item?.ok && item.bytes > 64 * 1024);
    if (!usable) {
      toast('测速失败', '三个下载源都无法正常连接，请检查网络或代理设置', 'error', 8000);
    } else {
      const names = { official: 'Mojang 官方', bmclapi: 'BMCLAPI 镜像', fmm: 'FastMinecraftMirror' };
      const label = names[result.recommended] || 'Mojang 官方';
      toast('下载源测速完成', `建议使用 ${label} · 官方 ${sourceSpeedText(sources.official)} / BMCLAPI ${sourceSpeedText(sources.bmclapi)}`, 'info', 9000);
    }
  } catch (err) {
    state.sourceTest = { error: err.message || String(err) };
    if (state.route === 'settings') renderSettingsRoute();
    toast('测速失败', err.message || String(err), 'error', 7000);
  }
}

async function applyDownloadSource(source) {
  const allowed = ['auto', 'official', 'bmclapi', 'fmm'];
  const next = allowed.includes(source) ? source : 'auto';
  await saveConfig({ downloadSource: next });
  if (state.sourceTest && !state.sourceTest.loading) state.sourceTest.current = next;
  state.sourceStatus = null;
  if (state.route === 'settings') renderSettingsRoute();
  const messages = {
    auto: '下载前会自动测速，优先使用最快的源',
    official: '后续下载将使用 Mojang 官方源',
    bmclapi: '后续下载将使用 BMCLAPI 镜像',
    fmm: '后续下载将使用 FastMinecraftMirror',
  };
  toast('下载源已切换', messages[next], 'info');
}

async function migrateStorageDir(type) {
  const config = state.boot.config;
  const isGame = type === 'game';
  const current = isGame ? config.gameDir : (config.resourceDir || config.gameDir);
  try {
    const dir = await api.invoke('app:pickDirectory', {
      title: isGame ? '选择新的游戏目录' : '选择新的资源目录',
      defaultPath: current,
    });
    if (!dir || pathNormalize(dir) === pathNormalize(current)) return;
    const answer = await confirmDialog({
      title: isGame ? '迁移游戏目录' : '迁移资源目录',
      message: `将把当前内容迁移到 <strong>${h(dir)}</strong>。<br><br>启动器会先复制并校验，校验通过后才删除原目录。<br>如果目标目录里已有其他文件，会自动创建新的子文件夹。<br><br><b>迁移期间请不要启动游戏。</b>`,
      confirmText: '开始迁移',
      danger: true,
    });
    if (!answer.confirmed) return;
    toast('正在迁移目录', '文件较多时可能需要几分钟，请勿关闭启动器', 'info', 60000);
    const result = await api.invoke('paths:migrate', { type, path: dir });
    await reloadBoot(false);
    state.versions = null;
    resetModsState();
    state.boot = await api.invoke('app:bootstrap');
    state.selectedInstanceId = state.boot.library.activeInstanceId || state.boot.library.instances[0]?.id || null;
    syncSelection();
    renderShell();
    renderRoute();
    toast(isGame ? '游戏目录迁移完成' : '资源目录迁移完成', `${result.path} · 已校验 ${result.files || 0} 个文件`, 'success', 9000);
  } catch (err) {
    toast('目录迁移失败', cleanError(err), 'error', 12000);
  }
}

function pathNormalize(value) {
  return String(value || '').replace(/[\\/]+/g, '\\').replace(/\\$/, '').toLowerCase();
}

async function chooseGameDir() {
  try {
    const dir = await api.invoke('app:pickDirectory', { title: '选择 Minecraft 游戏目录', defaultPath: state.boot.config.gameDir });
    if (!dir || dir === state.boot.config.gameDir) return;
    const answer = await confirmDialog({
      title: '切换游戏目录',
      message: `将切换到 <strong>${h(dir)}</strong>。<br>启动器会加载这个目录里已有的实例；原目录的文件不会被移动或删除。`,
      confirmText: '切换目录',
    });
    if (!answer.confirmed) return;
    const result = await api.invoke('config:update', { gameDir: dir });
    state.versions = null;
    resetModsState();
    state.boot.config = result.config;
    state.boot.library = result.bootstrap.library;
    state.boot.accounts = result.bootstrap.accounts;
    state.selectedInstanceId = result.bootstrap.library.activeInstanceId || result.bootstrap.library.instances[0]?.id || null;
    syncSelection();
    renderShell();
    renderRoute();
    toast('游戏目录已切换', dir, 'success');
  } catch (err) {
    toast('切换目录失败', err.message || String(err), 'error');
  }
}

async function detectJavaForSettings() {
  const btn = $('[data-action="settings-detect-java"]');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner light"></span> 检测中';
  }
  try {
    const result = await api.invoke('java:detect');
    state.javaDetect = result;
    if (result.java) {
      await saveConfig({ javaPath: result.java.path });
      toast('已找到 Java', `Java ${result.java.major} · ${result.java.path}`, 'success', 6000);
    } else {
      toast('没有找到 Java', '可以手动选择 java.exe，或使用自动下载', 'info', 6000);
    }
    renderSettingsRoute();
  } catch (err) {
    toast('Java 检测失败', err.message || String(err), 'error');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${icon('refresh', 13)} 检测`;
    }
  }
}

async function pickJavaForSettings() {
  try {
    const file = await api.invoke('app:pickFile', { title: '选择 java.exe', filters: [{ name: 'Java 可执行文件', extensions: ['exe'] }] });
    if (!file) return;
    await saveConfig({ javaPath: file });
    state.javaDetect = await api.invoke('java:detect');
    renderSettingsRoute();
    toast('Java 路径已保存', file, 'success');
  } catch (err) {
    toast('设置 Java 失败', err.message || String(err), 'error');
  }
}

async function downloadJavaForSettings() {
  const major = Number($('#java-major')?.value || 21);
  const btn = $('[data-action="settings-download-java"]');
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner light"></span> 准备中';
  }
  try {
    const result = await api.invoke('java:ensure', major);
    await reloadBoot(false);
    state.javaDetect = { java: { path: result.path, major: result.major } };
    renderSettingsRoute();
    toast('Java 已就绪', `Java ${result.major} · ${result.path}`, 'success', 6000);
  } catch (err) {
    toast('Java 下载失败', err.message || String(err), 'error', 9000);
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `${icon('download', 13)} 下载`;
    }
  }
}

function sponsorChannels() {
  const channels = Array.isArray(SPONSOR_CONFIG.channels) ? [...SPONSOR_CONFIG.channels] : [];
  return channels
    .filter((item) => item && item.id && (item.type === 'qr' || item.type === 'link'))
    .sort((a, b) => (Number(a.order) || 9999) - (Number(b.order) || 9999));
}

function sponsorThanksHtml() {
  const list = Array.isArray(SPONSOR_CONFIG.thanks) ? SPONSOR_CONFIG.thanks.filter(Boolean) : [];
  if (!list.length) return `<div class="sponsor-thanks-empty">${h(SPONSOR_CONFIG.thanksEmptyText || '期待成为第一位支持者')}</div>`;
  return `<div class="sponsor-thanks-list">${list.map((item) => {
    const name = typeof item === 'string' ? item : item.name || '';
    const avatarUrl = typeof item === 'object' && item ? item.avatar : '';
    const note = typeof item === 'object' && item ? item.note || '' : '';
    return `<span class="sponsor-thanks-item" title="${h(note || name)}">${avatarUrl ? `<img src="${h(avatarUrl)}" alt="">` : `<span class="sponsor-thanks-initial">${h(String(name).slice(0, 1) || '♥')}</span>`}<span>${h(name)}</span></span>`;
  }).join('')}</div>`;
}

function sponsorBodyHtml() {
  const channels = sponsorChannels();
  const qrChannels = channels.filter((item) => item.type === 'qr' && item.image);
  const links = [
    ...channels.filter((item) => item.type === 'link' && item.url),
    ...(Array.isArray(SPONSOR_CONFIG.links) ? SPONSOR_CONFIG.links : []).filter((item) => item && item.url),
  ];
  return `<div class="sponsor-modal">
    <div class="sponsor-hero">
      <span class="sponsor-hero-icon">${icon('coffee', 24)}</span>
      <div>
        <div class="sponsor-eyebrow">${h(SPONSOR_CONFIG.eyebrow || 'THANK YOU')}</div>
        <h3>${h(SPONSOR_CONFIG.intro || '如果这个项目帮到了你，欢迎请我喝杯咖啡。')}</h3>
        <p>${h(SPONSOR_CONFIG.message || '你的支持是我持续更新的最大动力。')}</p>
      </div>
    </div>

    ${qrChannels.length ? `<div class="sponsor-qr-grid">${qrChannels.map((item) => `
      <div class="sponsor-channel" data-sponsor-card>
        <button class="sponsor-qr" type="button" data-sponsor-preview title="点击放大">
          <img src="${h(item.image)}" alt="${h(item.alt || item.name || '赞赏码')}" loading="lazy" data-sponsor-qr>
        </button>
        <div class="sponsor-channel-copy">
          <strong>${h(item.name || '赞赏渠道')}</strong>
          <span>${h(item.description || '扫码自愿赞赏')}</span>
        </div>
      </div>`).join('')}</div>` : ''}

    <div class="sponsor-empty" id="sponsor-empty" ${qrChannels.length ? 'hidden' : ''}>
      当前未配置可用的赞赏码，请稍后再试。
    </div>

    ${links.length ? `<div class="sponsor-links">
      <div class="sponsor-section-label">其他支持方式</div>
      <div class="sponsor-link-list">${links.map((item) => `
        <button class="sponsor-link" type="button" data-action="external" data-url="${h(item.url)}">
          <span>${h(item.name || '外部链接')}</span>
          <small>${h(item.description || '')}</small>
          ${icon('external', 13)}
        </button>`).join('')}</div>
    </div>` : ''}

    <div class="sponsor-thanks">
      <div class="sponsor-section-label">感谢名单</div>
      ${sponsorThanksHtml()}
    </div>

    <div class="sponsor-disclaimer">
      ${icon('info', 14)}
      <span>${h(SPONSOR_CONFIG.disclaimer || '赞赏/赞助属于自愿无偿行为，不绑定任何特权。')}</span>
    </div>
  </div>`;
}

let sponsorPreview = null;

function closeSponsorPreview() {
  if (!sponsorPreview) return;
  const current = sponsorPreview;
  sponsorPreview = null;
  current.classList.remove('open');
  document.removeEventListener('keydown', current._onKey);
  setTimeout(() => current.remove(), 180);
}

function openSponsorPreview(src, alt) {
  closeSponsorPreview();
  const overlay = document.createElement('div');
  overlay.className = 'sponsor-preview';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.innerHTML = `<div class="sponsor-preview-inner"><img src="${h(src)}" alt="${h(alt || '赞赏码')}"><span>点击任意位置关闭</span></div>`;
  const onKey = (event) => { if (event.key === 'Escape') closeSponsorPreview(); };
  overlay._onKey = onKey;
  overlay.addEventListener('click', closeSponsorPreview);
  document.addEventListener('keydown', onKey);
  document.body.appendChild(overlay);
  sponsorPreview = overlay;
  requestAnimationFrame(() => overlay.classList.add('open'));
}

function updateSponsorFallback(root) {
  const empty = $('#sponsor-empty', root);
  if (!empty) return;
  const cards = $$('[data-sponsor-card]', root);
  const visible = cards.filter((card) => !card.hidden);
  empty.hidden = visible.length > 0;
}

function openSponsorModal() {
  const dialog = openModal({
    title: SPONSOR_CONFIG.title || '支持作者',
    subtitle: '自愿赞赏，不绑定任何特权。',
    wide: true,
    body: sponsorBodyHtml(),
    onClose() { closeSponsorPreview(); },
    onMount(root) {
      $$('[data-sponsor-card]', root).forEach((card) => {
        const img = $('[data-sponsor-qr]', card);
        if (!img) return;
        const hide = () => {
          card.hidden = true;
          updateSponsorFallback(root);
        };
        img.addEventListener('error', hide);
        if (img.complete && img.naturalWidth === 0) hide();
        $('[data-sponsor-preview]', card)?.addEventListener('click', () => {
          openSponsorPreview(img.src, img.alt);
        });
      });
      updateSponsorFallback(root);
    },
  });
  return dialog;
}

async function confirmCloseDialog() {
  const action = document.querySelector('input[name="close-action"]:checked')?.value || 'tray';
  const remember = Boolean(document.querySelector('#close-remember')?.checked);
  closeModal();
  try {
    await api.invoke('app:closeAction', { action, remember });
  } catch (err) {
    toast('关闭操作失败', err.message || String(err), 'error', 6000);
  }
}

async function cancelCloseDialog() {
  closeModal();
  try { await api.invoke('app:closeAction', { action: 'cancel' }); } catch (_) { /* ignore */ }
}

function openCloseDialog() {
  const preference = String(state.boot?.config?.closeAction || 'ask');
  const defaultAction = preference === 'quit' ? 'quit' : 'tray';
  openModal({
    title: '关闭 PMCS launcher',
    subtitle: '请选择关闭方式',
    closable: false,
    body: `<div class="close-dialog">
      <p class="close-question">您关闭了应用，您是想：</p>
      <label class="close-choice">
        <input type="radio" name="close-action" value="tray" ${defaultAction === 'tray' ? 'checked' : ''}>
        <span class="close-choice-body"><strong>最小化到托盘</strong><small>窗口隐藏到系统托盘，游戏和下载任务继续在后台运行。</small></span>
      </label>
      <label class="close-choice">
        <input type="radio" name="close-action" value="quit" ${defaultAction === 'quit' ? 'checked' : ''}>
        <span class="close-choice-body"><strong>退出 PMCS launcher</strong><small>结束启动器及其关联进程，未保存的游戏进度可能会丢失。</small></span>
      </label>
      <p class="close-hint">之后可以在设置栏里更改这个选项。</p>
      <label class="close-remember"><input type="checkbox" id="close-remember"> 记住该选项</label>
    </div>`,
    footer: '<button class="btn btn-secondary" type="button" data-action="close-dialog-cancel">暂不退出</button><button class="btn btn-primary" type="button" data-action="close-dialog-confirm">退出启动器</button>',
    onMount() {
      api.invoke('app:closePromptReady').catch(() => {});
    },
  });
}

const ANNOUNCEMENT_SEEN_KEY = 'ol.announcementVersion';

function readAnnouncementSeen() {
  const configured = String(state.boot?.config?.announcementSeenVersion || '');
  if (configured) return configured;
  try { return localStorage.getItem(ANNOUNCEMENT_SEEN_KEY) || ''; } catch (_) { return ''; }
}

function markAnnouncementSeen(version) {
  const value = String(version || '');
  state.boot.config.announcementSeenVersion = value;
  try { localStorage.setItem(ANNOUNCEMENT_SEEN_KEY, value); } catch (_) { /* ignore */ }
  if (api) api.invoke('config:update', { announcementSeenVersion: value }).catch(() => {});
  document.querySelectorAll('.home-announcement-dot').forEach((dot) => dot.remove());
}

function maybeOpenAnnouncements() {
  const version = String(state.boot?.app?.version || '');
  if (!version || readAnnouncementSeen() === version) return;
  let attempts = 0;
  const tryOpen = () => {
    if (readAnnouncementSeen() === version) return;
    // 首次启动可能先弹创建账户；不要叠两个弹窗，关闭后再展示公告。
    if (document.querySelector('.modal')) {
      attempts += 1;
      if (attempts < 30) setTimeout(tryOpen, 1200);
      return;
    }
    markAnnouncementSeen(version);
    openAnnouncements();
  };
  setTimeout(tryOpen, 1100);
}

function announcementKind(item) {
  if (item && typeof item === 'object') {
    const kind = String(item.kind || item.type || '').toLowerCase();
    if (kind === 'content' || kind === 'feature') return kind;
    return announcementKind(item.text || item.title || '');
  }
  const text = String(item || '');
  if (/启动器|界面|样式|视觉|字号|排版|可读性|任务中心|更新检查|公告|构建|打包|安装器|Git|CI|测试|重构|拆分|安全|沙箱|sandbox|DevTools|依赖|配置|目录|窗口|托盘|快捷键|下载源|日志|性能|缓存/.test(text)) return 'feature';
  if (/联机|局域网|公网|IPv6|隧道|Tailscale|playit|存档|模组|光影|材质|资源包|整合包|皮肤|实例|Fabric|Forge|Quilt|NeoForge|游戏|Minecraft|服务器|房间|密钥|兼容|世界|玩法|Java/.test(text)) return 'content';
  return 'feature';
}

function announcementItems(entry, category) {
  return (entry.items || []).filter((item) => announcementKind(item) === category);
}

function announcementBody() {
  const current = String(state.boot?.app?.version || '');
  const entries = (Array.isArray(CHANGELOG) ? CHANGELOG : []).slice().sort((a, b) => {
    const av = String(a.version || '').split('.').map(Number);
    const bv = String(b.version || '').split('.').map(Number);
    for (let i = 0; i < 3; i += 1) if ((av[i] || 0) !== (bv[i] || 0)) return (bv[i] || 0) - (av[i] || 0);
    return 0;
  });
  const tab = state.announcements.tab === 'other' ? 'other' : 'updates';
  const category = state.announcements.category === 'feature' ? 'feature' : 'content';
  const contentTotal = entries.reduce((sum, entry) => sum + announcementItems(entry, 'content').length, 0);
  const featureTotal = entries.reduce((sum, entry) => sum + announcementItems(entry, 'feature').length, 0);
  const visible = entries.map((entry) => ({ entry, items: announcementItems(entry, category) })).filter((row) => row.items.length);
  const tabs = `<div class="announcement-main-tabs" role="tablist">
    <button class="announcement-main-tab ${tab === 'updates' ? 'active' : ''}" type="button" role="tab" aria-selected="${tab === 'updates'}" data-action="announcement-tab" data-tab="updates">${icon('bell', 14)} 更新公告</button>
    <button class="announcement-main-tab ${tab === 'other' ? 'active' : ''}" type="button" role="tab" aria-selected="${tab === 'other'}" data-action="announcement-tab" data-tab="other">${icon('info', 14)} 其他</button>
  </div>`;
  if (tab === 'other') {
    return `<div class="announcement-board">${tabs}
      <div class="announcement-lead">${icon('info', 18)}<div><strong>使用提示与已知限制</strong><p>联机、目录迁移和安装包相关的补充说明。</p></div></div>
      <div class="announcement-other-grid">
        <section class="announcement-other-card"><h3>${icon('wifi', 14)} 联机提示</h3><ul><li>联机双方需要相同游戏版本、加载器和必需模组。</li><li>公网联机依赖主机 IPv6 或隧道，资源共享端口为 24460。</li><li>密钥 10 分钟有效，已加入的玩家不会因过期被移出。</li></ul></section>
        <section class="announcement-other-card"><h3>${icon('folder', 14)} 目录迁移</h3><ul><li>迁移游戏或资源目录前请退出游戏。</li><li>启动器会先复制并校验，通过后才删除旧目录。</li><li>目标目录已有文件时会自动创建 PMCS 子文件夹。</li></ul></section>
        <section class="announcement-other-card"><h3>${icon('alert', 14)} 已知限制</h3><ul><li>安装包暂未代码签名，Windows SmartScreen 可能提示。</li><li>当前更新检查只负责发现新版本并打开下载页，不自动安装。</li><li>仅提供 Windows x64 安装包。</li></ul></section>
        <section class="announcement-other-card"><h3>${icon('external', 14)} 获取帮助</h3><ul><li>更新记录和下载页统一放在 GitHub Releases。</li><li>遇到启动或联机问题，请先查看游戏日志和联机指引。</li></ul><button class="btn btn-secondary btn-sm" type="button" data-action="external" data-url="https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases">${icon('external', 13)} 打开 Releases</button></section>
      </div>
    </div>`;
  }
  return `<div class="announcement-board">${tabs}
    <div class="announcement-lead">${icon('bell', 18)}<div><strong>版本更新记录</strong><p>按项目实际保留的版本节点整理，分为内容更新与功能更新。</p></div></div>
    <div class="announcement-subtabs" role="tablist">
      <button class="announcement-subtab ${category === 'content' ? 'active' : ''}" type="button" role="tab" aria-selected="${category === 'content'}" data-action="announcement-category" data-category="content">${icon('gamepad', 13)} 内容更新 <span>${contentTotal}</span></button>
      <button class="announcement-subtab ${category === 'feature' ? 'active' : ''}" type="button" role="tab" aria-selected="${category === 'feature'}" data-action="announcement-category" data-category="feature">${icon('layers', 13)} 功能更新 <span>${featureTotal}</span></button>
    </div>
    <div class="announcement-list">${visible.length ? visible.map(({ entry, items }) => {
      const isCurrent = String(entry.version) === current || entry.current;
      return `<details class="announcement-version ${isCurrent ? 'current' : ''}" ${isCurrent ? 'open' : ''}>
        <summary>
          <span class="announcement-version-tag">v${h(entry.version)}</span>
          <span class="announcement-summary"><strong>${h(entry.title)}</strong><small>${items.length} 项${category === 'content' ? '内容' : '功能'}更新</small></span>
          ${isCurrent ? '<span class="announcement-current">当前版本</span>' : ''}
        </summary>
        <ul>${items.map((item) => `<li>${h(typeof item === 'object' ? item.text || item.title || '' : item)}</li>`).join('')}</ul>
      </details>`;
    }).join('') : '<div class="announcement-empty">这个分类暂时没有记录。</div>'}</div>
  </div>`;
}

function refreshAnnouncements() {
  const body = $('[data-modal-body]');
  if (!body || !body.querySelector('.announcement-board')) {
    openAnnouncements();
    return;
  }
  body.classList.remove('announcement-fade-in');
  body.classList.add('announcement-fade-out');
  setTimeout(() => {
    setModalBody(announcementBody());
    body.classList.remove('announcement-fade-out');
    body.classList.add('announcement-fade-in');
    const active = body.querySelector('.announcement-main-tab.active, .announcement-subtab.active');
    if (active) active.focus({ preventScroll: true });
    setTimeout(() => body.classList.remove('announcement-fade-in'), 220);
  }, 90);
}

function openAnnouncements() {
  markAnnouncementSeen(state.boot?.app?.version);
  const current = String(state.boot?.app?.version || '');
  state.announcements.tab = state.announcements.tab === 'other' ? 'other' : 'updates';
  state.announcements.category = state.announcements.category === 'feature' ? 'feature' : 'content';
  openModal({
    title: '公告栏',
    subtitle: `PMCS launcher ${current || '当前版本'} · 更新公告与其他说明`,
    wide: true,
    body: announcementBody(),
    footer: `<button class="btn btn-primary" data-modal-close>知道了</button>`,
  });
}

function openAboutAuthor() {
  const info = SPONSOR_CONFIG.aboutAuthor || {};
  openModal({
    title: info.title || '关于作者',
    subtitle: '作者介绍与联系方式',
    body: `<div class="about-author-content">
      <p>${h(info.body || '这里暂时空置，后续会补充作者介绍。')}</p>
      <button class="btn btn-secondary btn-sm" type="button" data-action="open-sponsor">${icon('coffee', 14)} 赞赏作者</button>
    </div>`,
  });
}

function openAccountModal(options = {}) {
  if (!state.boot) return;
  const firstRun = Boolean(options.firstRun);
  let pollTimer = null;
  let pollBusy = false;
  const dialog = openModal({
    title: firstRun ? '首次使用 · 登录账户' : '账号管理',
    subtitle: firstRun
      ? '用月七通行证注册 / 登录，或使用微软账号。'
      : '月七通行证（注册 / 登录）与微软账号；切换后左下角会显示当前账号。',
    wide: true,
    closable: !firstRun,
    body: renderAccountModalBody(firstRun),
    onClose() {
      if (pollTimer) clearInterval(pollTimer);
    },
    onMount(root, close) {
      root.querySelectorAll('[data-account-tab]').forEach((tab) => {
        tab.addEventListener('click', () => {
          root.querySelectorAll('[data-account-tab]').forEach((item) => item.classList.toggle('active', item === tab));
          root.querySelectorAll('[data-account-pane]').forEach((pane) => { pane.hidden = pane.dataset.accountPane !== tab.dataset.accountTab; });
        });
      });

      root.querySelectorAll('[data-select-account]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api.invoke('accounts:setActive', btn.dataset.selectAccount);
            await reloadBoot(false);
            renderShell();
            close();
            renderRoute();
            toast('账号已切换', getAccount()?.name || '', 'success');
          } catch (err) {
            toast('切换账号失败', err.message || String(err), 'error');
          }
        });
      });

      root.querySelectorAll('[data-remove-account]').forEach((btn) => {
        let armed = false;
        btn.addEventListener('click', async () => {
          if (!armed) {
            armed = true;
            btn.innerHTML = icon('alert', 14);
            btn.title = '再次点击确认删除';
            setTimeout(() => { armed = false; btn.innerHTML = icon('trash', 14); btn.title = '移除账号'; }, 3000);
            return;
          }
          try {
            const result = await api.invoke('accounts:remove', btn.dataset.removeAccount);
            state.boot.accounts = result;
            await reloadBoot(false);
            close();
            openAccountModal();
            toast('账号已移除', '', 'info');
          } catch (err) {
            toast('移除失败', err.message || String(err), 'error');
          }
        });
      });

      let passMode = 'login';
      const passForm = $('#pass-account-form', root);
      const passError = $('#pass-error', root);
      const passSubmit = $('#pass-submit', root);
      const passPlayerField = $('#pass-player-field', root);
      const setPassMode = (next) => {
        passMode = next === 'register' ? 'register' : 'login';
        root.querySelectorAll('[data-pass-mode]').forEach((btn) => btn.classList.toggle('active', btn.dataset.passMode === passMode));
        if (passPlayerField) passPlayerField.hidden = passMode !== 'register';
        if (passSubmit) passSubmit.textContent = passMode === 'register' ? '注册并登录月七通行证' : '登录月七通行证';
        if (passError) { passError.hidden = true; passError.textContent = ''; }
        const passwordInput = $('#pass-password', root);
        if (passwordInput) {
          passwordInput.placeholder = passMode === 'register' ? '至少 8 位' : '输入密码';
          passwordInput.autocomplete = passMode === 'register' ? 'new-password' : 'current-password';
        }
      };
      root.querySelectorAll('[data-pass-mode]').forEach((btn) => btn.addEventListener('click', () => setPassMode(btn.dataset.passMode)));
      passForm?.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (passForm.dataset.busy === '1') return;
        if (passError) { passError.hidden = true; passError.textContent = ''; }
        const username = ($('#pass-username', root)?.value || '').trim();
        const password = $('#pass-password', root)?.value || '';
        const playerName = ($('#pass-player', root)?.value || '').trim();
        const fail = (message) => { if (passError) { passError.hidden = false; passError.textContent = message; } };
        if (!username) { fail('请填写月七通行证用户名'); return; }
        if (!/^[A-Za-z0-9_]{3,16}$/.test(username)) { fail('用户名需为 3–16 位字母、数字或下划线'); return; }
        if (!password) { fail('请填写密码'); return; }
        if (passMode === 'register') {
          if (password.length < 8) { fail('密码至少需要 8 位'); return; }
          const gameName = playerName || username;
          if (!/^[A-Za-z0-9_]{3,16}$/.test(gameName)) { fail('玩家名需为 3–16 位字母、数字或下划线'); return; }
        }
        passForm.dataset.busy = '1';
        if (passSubmit) { passSubmit.disabled = true; passSubmit.innerHTML = '<span class="spinner"></span> 正在连接月七通行证服务器…'; }
        try {
          const account = passMode === 'register'
            ? await api.invoke('accounts:passRegister', { username, password, playerName })
            : await api.invoke('accounts:passLogin', { username, password });
          await reloadBoot(false);
          renderShell();
          close();
          renderRoute();
          toast(passMode === 'register' ? '注册成功，已登录月七通行证' : '月七通行证登录成功', account?.name || '', 'success', 5000);
        } catch (err) {
          if (passError) { passError.hidden = false; passError.textContent = err.message || String(err); }
          if (passSubmit) { passSubmit.disabled = false; passSubmit.textContent = passMode === 'register' ? '注册并登录月七通行证' : '登录月七通行证'; }
          passForm.dataset.busy = '';
        }
      });

      const msStart = $('#ms-start', root);
      root.querySelector('[data-ms-azure]')?.addEventListener('click', () => {
        openExternal('https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade');
      });
      msStart?.addEventListener('click', async () => {
        const clientId = $('#ms-client-id', root).value.trim();
        const area = $('#ms-area', root);
        const error = $('#ms-error', root);
        error.hidden = true;
        msStart.disabled = true;
        msStart.innerHTML = '<span class="spinner"></span> 正在获取代码';
        try {
          const data = await api.invoke('accounts:msStart', clientId);
          area.innerHTML = `<div class="ms-code"><span class="ms-code-value">${h(data.userCode)}</span><button type="button" class="ms-code-copy" data-ms-copy="${h(data.userCode)}">${icon('copy', 12)} 复制</button></div>
            <p class="form-note" style="text-align:center">请在浏览器中输入上面的代码并登录微软账号。</p>
            <div class="ms-steps">
              <div class="ms-step">打开 <button type="button" class="section-link" data-ms-link="${h(data.verificationUri)}">${h(data.verificationUri)}</button></div>
              <div class="ms-step">输入设备代码，并允许启动器访问 Xbox Live 与 Minecraft。</div>
              <div class="ms-step">完成后保持此窗口打开，启动器会自动继续。</div>
            </div>
            <div class="ms-status"><span class="spinner light"></span><span id="ms-status-text">等待你在浏览器中完成登录…</span></div>`;
          area.querySelector('[data-ms-link]')?.addEventListener('click', (event) => openExternal(event.currentTarget.dataset.msLink));
          area.querySelector('[data-ms-copy]')?.addEventListener('click', async (event) => {
            const code = event.currentTarget.dataset.msCopy || '';
            try {
              await Promise.resolve(api.writeClipboard(code));
              toast('登录代码已复制', code, 'success', 2200);
            } catch (_) {
              try { await navigator.clipboard.writeText(code); toast('登录代码已复制', code, 'success', 2200); } catch (__) { toast('复制失败', '请手动选中代码复制', 'error', 3000); }
            }
          });
          const statusText = $('#ms-status-text', root);
          let interval = Math.max(3, Number(data.interval) || 5) * 1000;
          if (pollTimer) clearInterval(pollTimer);
          pollTimer = setInterval(async () => {
            if (pollBusy) return;
            pollBusy = true;
            try {
              const result = await api.invoke('accounts:msPoll', { deviceCode: data.deviceCode, clientId: data.clientId });
              if (result.status === 'success') {
                clearInterval(pollTimer);
                pollTimer = null;
                await reloadBoot(false);
                renderShell();
                close();
                renderRoute();
                toast('微软登录成功', result.account?.name || '', 'success', 6000);
              } else if (result.status === 'pending') {
                if (statusText) statusText.textContent = '等待你在浏览器中完成登录…';
              } else if (result.status === 'slow_down') {
                interval += 5000;
              } else {
                clearInterval(pollTimer);
                pollTimer = null;
                if (statusText) statusText.textContent = result.error || '登录失败';
                const msStatus = statusText?.closest('.ms-status');
                if (msStatus) { msStatus.classList.add('error'); msStatus.querySelector('.spinner')?.remove(); }
              }
            } catch (err) {
              if (statusText) statusText.textContent = err.message || String(err);
            } finally {
              pollBusy = false;
            }
          }, interval);
        } catch (err) {
          error.hidden = false;
          error.textContent = err.message || String(err);
          msStart.disabled = false;
          msStart.innerHTML = `${icon('external', 14)} 生成登录代码`;
        }
      });
    },
  });
  return dialog;
}

function renderAccountModalBody(firstRun = false) {
  const accounts = state.boot.accounts.accounts;
  const activeId = state.boot.accounts.activeId;
  const activeAccount = accounts.find((account) => account.id === activeId);
  const assetsNotice = activeAccount?.userId
    ? `<div class="notice info" id="account-assets-notice">${icon('shield', 16)}<span id="account-assets-text">${h(assetSyncText(state.boot.assets))}</span></div>`
    : '';
  const socialCard = activeAccount?.userId
    ? `<div class="account-social-card">${avatar(accountDisplayName(activeAccount), '', activeAccount.avatar || '')}<div class="account-social-copy"><strong>${h(accountDisplayName(activeAccount))}</strong><span>${h(socialKindLabel(activeAccount.kind))} · 用户ID ${h(activeAccount.userId)}</span></div><div class="account-social-actions"><button class="btn btn-secondary btn-sm" type="button" data-social="edit-profile">${icon('edit', 13)} 编辑资料</button><a class="btn btn-ghost btn-sm" href="#/friends">${icon('users', 13)} 好友</a></div></div>`
    : '';
  const list = accounts.length ? `<div class="account-list">
    ${accounts.map((account) => `<div class="account-item ${account.id === activeId ? 'active' : ''}">
      ${avatar(accountDisplayName(account), '', account.avatar || '')}
      <div class="account-row"><div><strong>${h(accountDisplayName(account))}</strong><span>${accountTypeLabel(account.type)}${account.expired ? ' · 登录已过期' : ''}${account.id === activeId ? ' · 当前使用' : ''}</span></div></div>
      <div class="account-item-actions">
        ${account.id === activeId ? '<span class="chip green">使用中</span>' : `<button class="btn btn-sm btn-ghost" data-select-account="${h(account.id)}">使用</button>`}
        <button class="icon-btn danger" title="移除账号" data-remove-account="${h(account.id)}">${icon('trash', 14)}</button>
      </div>
    </div>`).join('')}
  </div>` : '';
  return `${list}${socialCard}${assetsNotice}
  ${firstRun ? `<div class="notice info">${icon('user', 16)}<span>首次使用需要登录账户：月七通行证可以在下方直接注册，账号在月七启动器与 PMCS launcher 通用；微软账号用于正版验证服务器。之后可以在左下角随时切换。</span></div>` : ''}
  <div class="tab-row">
    <button type="button" class="active" data-account-tab="yueqi">用月七通行证登录</button>
    <button type="button" data-account-tab="microsoft">微软登录</button>
  </div>
  <div data-account-pane="yueqi">
    <div class="account-pass-switch">
      <button type="button" class="active" data-pass-mode="login">登录</button>
      <button type="button" data-pass-mode="register">注册通行证</button>
    </div>
    <form id="pass-account-form" autocomplete="off">
      <div class="form-error" id="pass-error" hidden></div>
      <div class="field">
        <label for="pass-username">月七通行证用户名</label>
        <input class="input" id="pass-username" maxlength="16" placeholder="3–16 位字母、数字或下划线" autocomplete="username">
      </div>
      <div class="field">
        <label for="pass-password">密码</label>
        <input class="input" id="pass-password" type="password" maxlength="128" placeholder="输入密码" autocomplete="current-password">
      </div>
      <div class="field" id="pass-player-field" hidden>
        <label for="pass-player">游戏内玩家名</label>
        <input class="input" id="pass-player" maxlength="16" placeholder="3–16 位字母、数字或下划线（留空则用用户名）">
      </div>
      <button class="btn btn-primary btn-block" type="submit" id="pass-submit">登录月七通行证</button>
      <p class="form-note">月七通行证保存在月七启动器官网服务器，密码只以加密散列存储；注册成功后会自动登录，并可在月七启动器与 PMCS launcher 通用。登录后会自动同步账号资料与皮肤库到云端。</p>
    </form>
  </div>
  <div data-account-pane="microsoft" hidden>
    <div class="notice info">${icon('info', 16)}<span>微软登录已内置客户端配置，无需填写 Azure 客户端 ID。请使用已购买 Minecraft: Java 版的微软账号登录，启动器不会上传你的令牌。</span></div>
    <input type="hidden" id="ms-client-id" value="${h(MS_DEFAULT_CLIENT_ID)}">
    <div class="form-error" id="ms-error" hidden></div>
    <div id="ms-area">
      <div class="empty-actions" style="justify-content:flex-start;margin:2px 0 12px">
        <button class="btn btn-primary" type="button" id="ms-start">${icon('external', 14)} 生成登录代码</button>
        <button class="btn btn-ghost" type="button" data-ms-azure>如何获取？</button>
      </div>
    </div>
    <p class="form-note">微软账号登录依赖微软服务。若无法连接，请使用月七通行证登录。</p>
  </div>`;
}

