function renderInstancesRoute() {
  const active = getActiveInstance();
  const instances = [...state.boot.library.instances].sort((a, b) => {
    if (a.id === active?.id) return -1;
    if (b.id === active?.id) return 1;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });
  const view = $('#view');
  if (window.pmcsReact?.mountInstances) {
    window.pmcsReact.mountInstances(view, {
      instances: instances.map((instance) => {
        const running = isRunning(instance.id);
        const statusLabel = running ? '运行中'
          : instance.status === 'ready' ? '已就绪'
            : instance.status === 'error' ? '需要修复' : '安装中';
        const statusTone = running || instance.status === 'ready' ? 'green'
          : instance.status === 'error' ? 'red' : 'amber';
        return {
          ...instance,
          isActive: instance.id === active?.id,
          isRunning: running,
          statusLabel,
          statusTone,
          loaderMark: loaderInfo(instance.loader).mark,
          loaderLabel: loaderInfo(instance.loader).label,
          loaderTone: instance.loader === 'vanilla' ? 'green' : instance.loader === 'fabric' ? 'amber' : 'blue',
          lastPlayedLabel: instance.lastPlayed ? timeAgo(instance.lastPlayed) : '尚未游玩',
          launchBusy: state.launchBusy.has(instance.id),
          repairBusy: state.repairBusy.has(instance.id),
        };
      }),
    });
    return;
  }
  $('#view').innerHTML = `<div class="page-enter">
    <div class="page-head">
      <div class="page-head-copy">
        <div class="eyebrow">Instances</div>
        <h1 class="page-title">实例管理</h1>
        <p class="page-subtitle">每个实例拥有独立的存档、模组与配置，版本文件在实例之间共享。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-secondary" data-action="open-game-dir">${icon('folder', 15)} 打开目录</button>
        <button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 新建实例</button>
      </div>
    </div>
    <div class="instance-grid">
      ${instances.map((instance) => `<article class="instance-tile ${h(instance.loader)} ${instance.id === active?.id ? 'active' : ''}" data-action="activate-instance" data-id="${h(instance.id)}">
        <span class="tile-glow"></span>
        <div class="tile-top">
          <span class="loader-mark">${h(loaderInfo(instance.loader).mark)}</span>
          <span class="tile-status">${statusChip(instance)}</span>
        </div>
        <h3 class="tile-name">${h(instance.name)}</h3>
        <div class="tile-meta">
          <span class="chip">${h(instance.versionId)}</span>
          <span class="chip ${instance.loader === 'vanilla' ? 'green' : instance.loader === 'fabric' ? 'amber' : 'blue'}">${h(loaderInfo(instance.loader).label)}${instance.loaderVersion ? ` ${h(instance.loaderVersion)}` : ''}</span>
          ${instance.id === active?.id ? '<span class="chip green">当前</span>' : ''}
        </div>
        <div class="tile-foot">
          <span class="tile-time">${icon('clock', 12)} ${h(instance.lastPlayed ? timeAgo(instance.lastPlayed) : '尚未游玩')}</span>
          <div class="tile-actions">
            ${instanceActions(instance)}
            <button class="icon-btn danger" title="删除实例" data-action="delete-instance" data-id="${h(instance.id)}">${icon('trash', 15)}</button>
          </div>
        </div>
        ${instance.status === 'error' && instance.lastError ? `<div class="form-note" style="margin-top:10px;color:#d79590;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${h(instance.lastError)}">${h(instance.lastError)}</div>` : ''}
      </article>`).join('')}
      <button class="create-tile" data-action="open-create">
        <span class="plus-circle">${icon('plus', 21)}</span>
        <strong>创建新实例</strong>
        <p>选择原版、Fabric 或 Forge</p>
      </button>
    </div>
  </div>`;
  hydrateIcons($('#view'));
}

// ==== VERSIONS ====

async function ensureVersions(force = false) {
  if (!api || !state.boot) return null;
  if (state.versionsPromise) return state.versionsPromise;
  if (!force && state.versions && Date.now() - (state.versions.loadedAt || 0) < 5 * 60 * 1000) return state.versions;
  state.versionsLoading = true;
  state.versionsError = '';
  if (state.route === 'versions') paintVersions();
  const promise = (async () => {
    try {
      const data = await api.invoke('versions:list', force);
      state.versions = { ...data, loadedAt: Date.now() };
      updateVersionNavBadge();
      const stat = $('#home-installed-stat');
      if (stat) stat.textContent = String(state.versions.versions.filter((item) => item.installed).length);
      if (state.route === 'versions') paintVersions();
      return state.versions;
    } catch (err) {
      state.versionsError = err.message || String(err);
      if (state.route === 'versions') paintVersions();
      throw err;
    } finally {
      state.versionsLoading = false;
      state.versionsPromise = null;
    }
  })();
  state.versionsPromise = promise;
  return promise;
}

function updateVersionNavBadge() {
  const badge = $('#nav-version-badge');
  if (!badge) return;
  if (!state.versions) {
    badge.hidden = true;
    return;
  }
  const count = state.versions.versions.filter((item) => item.installed).length;
  badge.hidden = !count;
  badge.textContent = String(count);
}

