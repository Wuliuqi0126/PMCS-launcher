function versionsDisplayItem(version) {
  const type = VERSION_TYPES[version.type] || { label: version.type, cls: '' };
  return {
    ...version,
    dateLabel: formatDate(version.releaseTime),
    typeLabel: type.label,
    typeTone: type.cls,
    installing: state.versionInstalling.has(version.id),
  };
}

function versionsViewModel() {
  const all = filteredVersions();
  const visible = state.versionType === 'installed' ? [] : all.slice(0, state.versionLimit);
  const latestRelease = state.versions?.versions.find((item) => item.id === state.versions.latest.release);
  const latestSnapshot = state.versions?.versions.find((item) => item.id === state.versions.latest.snapshot);
  const installed = state.versions?.versions.filter((item) => item.installed) || [];
  return {
    loading: state.versionsLoading,
    loaded: Boolean(state.versions),
    error: state.versionsError,
    query: state.versionQuery,
    filter: state.versionType,
    installedMode: state.versionType === 'installed',
    features: {
      release: latestRelease ? { ...versionsDisplayItem(latestRelease), snapshot: false } : null,
      snapshot: latestSnapshot ? { ...versionsDisplayItem(latestSnapshot), snapshot: true } : null,
    },
    visible: visible.map(versionsDisplayItem),
    installedReleases: installed.filter((item) => item.type !== 'snapshot').map(versionsDisplayItem),
    installedSnapshots: installed.filter((item) => item.type === 'snapshot').map(versionsDisplayItem),
    total: all.length,
    hasMore: all.length > visible.length,
  };
}

function renderVersionsRoute() {
  if (window.pmcsReact?.mountVersions) {
    paintVersions();
    if (!state.versions || Date.now() - (state.versions.loadedAt || 0) > 5 * 60 * 1000) {
      ensureVersions().catch(() => {});
    }
    return;
  }
  $('#view').innerHTML = `<div class="page-enter">
    <div class="page-head">
      <div class="page-head-copy">
        <div class="eyebrow">Official Versions</div>
        <h1 class="page-title">版本库</h1>
        <p class="page-subtitle">版本清单来自 Mojang 官方 Piston 服务，下载后可在任意原版实例中复用。</p>
      </div>
      <div class="page-actions">
        <button class="btn btn-secondary" data-action="refresh-versions" ${state.versionsLoading ? 'disabled' : ''}>${state.versionsLoading ? '<span class="spinner light"></span>' : icon('refresh', 15)} 刷新清单</button>
        <button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 新建实例</button>
      </div>
    </div>
    <div id="version-features"></div>
    <div class="toolbar panel">
      <div class="search-field">
        ${icon('search', 16)}
        <input id="version-search" type="search" placeholder="搜索版本号，例如 1.21.1 或 26.3" value="${h(state.versionQuery)}" autocomplete="off">
      </div>
      <div class="segmented" data-role="version-filter">
        <button type="button" data-action="set-version-filter" data-filter="release" class="${state.versionType === 'release' ? 'active' : ''}">正式版</button>
        <button type="button" data-action="set-version-filter" data-filter="snapshot" class="${state.versionType === 'snapshot' ? 'active' : ''}">快照</button>
        <button type="button" data-action="set-version-filter" data-filter="installed" class="${state.versionType === 'installed' ? 'active' : ''}">已下载</button>
        <button type="button" data-action="set-version-filter" data-filter="all" class="${state.versionType === 'all' ? 'active' : ''}">全部</button>
      </div>
      <div class="toolbar-right">
        <span class="top-note"><span class="dot"></span> 官方源</span>
      </div>
    </div>
    <div id="versions-body"></div>
  </div>`;
  hydrateIcons($('#view'));
  paintVersions();
  if (!state.versions || Date.now() - (state.versions.loadedAt || 0) > 5 * 60 * 1000) {
    ensureVersions().catch(() => {});
  }
}

function paintVersions() {
  if (state.route !== 'versions') return;
  if (window.pmcsReact?.mountVersions) {
    window.pmcsReact.mountVersions($('#view'), versionsViewModel());
    return;
  }
  const features = $('#version-features');
  const body = $('#versions-body');
  if (features) features.innerHTML = renderVersionFeatures();
  if (body) {
    if (!state.versions && state.versionsLoading) {
      body.innerHTML = `<div class="version-table panel">
        ${Array.from({ length: 8 }).map(() => `<div class="version-row"><div class="skeleton" style="height:13px;width:110px"></div><div class="skeleton" style="height:20px;width:58px"></div><div class="skeleton" style="height:12px;width:74px"></div><div class="skeleton" style="height:12px;width:50px"></div><div></div></div>`).join('')}
      </div>`;
    } else if (state.versionsError) {
      body.innerHTML = `<div class="panel empty-state"><div class="empty-icon">${icon('alert', 30)}</div><h3>版本清单加载失败</h3><p>${h(state.versionsError)}</p><div class="empty-actions"><button class="btn btn-primary" data-action="refresh-versions">${icon('refresh', 15)} 重试</button></div></div>`;
    } else if (state.versions) {
      paintVersionsBody();
    }
  }
  hydrateIcons($('#version-features, #versions-body'));
}

function renderVersionFeatures() {
  if (!state.versions) return '';
  const latestRelease = state.versions.versions.find((item) => item.id === state.versions.latest.release);
  const latestSnapshot = state.versions.versions.find((item) => item.id === state.versions.latest.snapshot);
  return `<div class="feature-grid">
    ${latestRelease ? versionFeature(latestRelease, false) : ''}
    ${latestSnapshot ? versionFeature(latestSnapshot, true) : ''}
  </div>`;
}

function versionFeature(version, snapshot) {
  const installed = version.installed;
  const installing = state.versionInstalling.has(version.id);
  return `<div class="version-feature ${snapshot ? 'snapshot' : ''}">
    <div class="feature-top">
      <span class="feature-label">${snapshot ? '最新快照' : '最新正式版'}</span>
      ${installed ? '<span class="chip green">已下载</span>' : '<span class="chip">官方源</span>'}
    </div>
    <div>
      <div class="feature-version">${h(version.id)}</div>
      <div class="feature-meta"><span>${h(formatDate(version.releaseTime))}</span><span>·</span><span>${h(VERSION_TYPES[version.type]?.label || version.type)}</span></div>
    </div>
    <div class="feature-actions">
      ${installed
        ? `<button class="btn btn-sm btn-secondary" data-action="create-with-version" data-id="${h(version.id)}">${icon('plus', 12)} 创建实例</button>`
        : `<button class="btn btn-sm btn-primary" data-action="install-version" data-id="${h(version.id)}" ${installing ? 'disabled' : ''}>${installing ? '<span class="spinner"></span> 下载中' : `${icon('download', 12)} 立即下载`}</button>`}
      <button class="btn btn-sm btn-ghost" data-action="version-detail" data-id="${h(version.id)}">版本详情</button>
    </div>
    <span class="feature-art">${icon(snapshot ? 'sparkles' : 'shield', 96)}</span>
  </div>`;
}

function filteredVersions() {
  if (!state.versions) return [];
  const query = state.versionQuery.trim().toLowerCase();
  return state.versions.versions.filter((version) => {
    if (state.versionType === 'installed') return Boolean(version.installed);
    if (state.versionType !== 'all' && version.type !== state.versionType) return false;
    if (query && !version.id.toLowerCase().includes(query)) return false;
    return true;
  });
}

function versionDownloadedRow(version) {
  const type = VERSION_TYPES[version.type] || { label: version.type, cls: '' };
  return `<div class="downloaded-row">
    <div class="version-name"><span class="v-dot"></span><strong>${h(version.id)}</strong><span class="version-date">${h(formatDate(version.releaseTime))}</span></div>
    <span class="chip ${type.cls}">${h(type.label)}</span>
    <div class="downloaded-actions">
      <button class="btn btn-sm btn-secondary" data-action="create-with-version" data-id="${h(version.id)}">创建实例</button>
      <button class="btn btn-sm btn-ghost danger-text" data-action="uninstall-version" data-id="${h(version.id)}">${icon('trash', 12)} 卸载</button>
    </div>
  </div>`;
}

function paintInstalledVersions(versions) {
  const body = $('#versions-body');
  const releases = versions.filter((version) => version.type !== 'snapshot');
  const snapshots = versions.filter((version) => version.type === 'snapshot');
  body.innerHTML = `<div class="downloaded-sections">
    <section class="downloaded-panel panel">
      <div class="downloaded-head"><div><span class="eyebrow">RELEASES</span><h3>已下载正式版</h3></div><span class="chip green">${releases.length} 个</span></div>
      ${releases.length ? releases.map(versionDownloadedRow).join('') : '<div class="table-empty">还没有下载正式版</div>'}
    </section>
    <section class="downloaded-panel panel">
      <div class="downloaded-head"><div><span class="eyebrow">SNAPSHOTS</span><h3>已下载快照</h3></div><span class="chip amber">${snapshots.length} 个</span></div>
      ${snapshots.length ? snapshots.map(versionDownloadedRow).join('') : '<div class="table-empty">还没有下载快照</div>'}
    </section>
  </div>`;
  hydrateIcons(body);
}

function paintVersionsBody() {
  const body = $('#versions-body');
  if (!body || !state.versions) return;
  const all = filteredVersions();
  if (state.versionType === 'installed') { paintInstalledVersions(all); return; }
  const visible = all.slice(0, state.versionLimit);
  body.innerHTML = `<div class="version-table panel">
    <div class="version-table-head"><span>版本</span><span>类型</span><span>发布日期</span><span>状态</span><span style="text-align:right">操作</span></div>
    ${visible.length ? visible.map((version) => {
      const type = VERSION_TYPES[version.type] || { label: version.type, cls: '' };
      const installing = state.versionInstalling.has(version.id);
      return `<div class="version-row ${version.installed ? 'installed' : ''}">
        <div class="version-name"><span class="v-dot"></span><span>${h(version.id)}</span></div>
        <div><span class="chip ${type.cls}">${h(type.label)}</span></div>
        <div class="version-date">${h(formatDate(version.releaseTime))}</div>
        <div class="version-status ${version.installed ? 'ok' : ''}">${version.installed ? `${icon('check', 12)} 已下载` : '未下载'}</div>
        <div class="version-action">
          <button class="icon-btn" title="详情" data-action="version-detail" data-id="${h(version.id)}">${icon('info', 15)}</button>
          ${version.installed
            ? `<button class="btn btn-sm btn-secondary" data-action="create-with-version" data-id="${h(version.id)}">创建实例</button><button class="icon-btn danger" title="卸载版本" data-action="uninstall-version" data-id="${h(version.id)}">${icon('trash', 14)}</button>`
            : `<button class="btn btn-sm btn-secondary" data-action="install-version" data-id="${h(version.id)}" ${installing ? 'disabled' : ''}>${installing ? '<span class="spinner light"></span>' : '下载'}</button>`}
        </div>
      </div>`;
    }).join('') : `<div class="table-empty">没有找到匹配的版本<br><span class="faint">试试更短的关键词或切换筛选条件</span></div>`}
  </div>
  ${all.length > visible.length ? `<div class="load-more-wrap"><button class="btn btn-secondary" data-action="load-more-versions">加载更多 <span class="faint">(${visible.length} / ${all.length})</span></button></div>` : ''}`;
  hydrateIcons(body);
}

async function installVersionById(versionId) {
  if (!versionId || state.versionInstalling.has(versionId)) return;
  state.versionInstalling.add(versionId);
  paintVersions();
  try {
    await api.invoke('versions:install', versionId);
    if (state.versions) {
      const version = state.versions.versions.find((item) => item.id === versionId);
      if (version) version.installed = true;
    }
    updateVersionNavBadge();
    toast('版本下载完成', `Minecraft ${versionId} 已可创建实例`, 'success');
  } catch (err) {
    toast('版本下载失败', err.message || String(err), 'error', 8000);
  } finally {
    state.versionInstalling.delete(versionId);
    paintVersions();
  }
}

async function uninstallVersion(versionId) {
  const used = (state.boot?.library?.instances || []).filter((item) => item.versionId === versionId);
  const answer = await confirmDialog({
    title: '卸载 Minecraft 版本',
    message: `确定要删除 <strong>${h(versionId)}</strong> 的本地版本文件吗？${used.length ? `<br><br><span style="color:var(--red)">有 ${used.length} 个实例正在使用这个版本：${used.map((item) => h(item.name)).join('、')}。卸载后这些实例将无法启动，除非重新下载。</span>` : ''}`,
    confirmText: '卸载',
    danger: true,
  });
  if (!answer.confirmed) return;
  try {
    await api.invoke('versions:delete', versionId);
    const version = state.versions?.versions.find((item) => item.id === versionId);
    if (version) version.installed = false;
    updateVersionNavBadge();
    paintVersions();
    toast('版本已卸载', `Minecraft ${versionId} 的本地文件已删除`, 'info', 3200);
  } catch (err) {
    toast('卸载版本失败', err.message || String(err), 'error', 8000);
  }
}

function openVersionDetail(versionId) {
  const dialog = openModal({
    title: versionId,
    subtitle: 'Minecraft 官方版本详情',
    body: `<div class="skeleton" style="height:12px;width:60%;margin-bottom:12px"></div><div class="skeleton" style="height:12px;width:85%;margin-bottom:12px"></div><div class="skeleton" style="height:70px;width:100%"></div>`,
  });
  (async () => {
    try {
      const detail = await api.invoke('versions:detail', versionId);
      if (state.modal?.el !== dialog.el) return;
      const type = VERSION_TYPES[detail.type] || { label: detail.type, cls: '' };
      setModalBody(`
        <div class="detail-grid">
          <div class="detail-item"><span>版本类型</span><strong>${h(type.label)}</strong></div>
          <div class="detail-item"><span>发布日期</span><strong>${h(formatDate(detail.releaseTime))}</strong></div>
          <div class="detail-item"><span>Java 要求</span><strong>${detail.javaVersion?.majorVersion ? `Java ${detail.javaVersion.majorVersion}` : '由游戏版本决定'}</strong></div>
          <div class="detail-item"><span>客户端大小</span><strong>${detail.clientSize ? `${(detail.clientSize / 1048576).toFixed(1)} MB` : '—'}</strong></div>
          <div class="detail-item"><span>依赖库</span><strong>${detail.libraries || '—'} 项</strong></div>
          <div class="detail-item"><span>状态</span><strong>${detail.installed ? '已下载' : '未下载'}</strong></div>
        </div>
        ${detail.inheritsFrom ? `<p class="form-note">此版本继承自 ${h(detail.inheritsFrom)}，通常由模组加载器安装生成。</p>` : ''}
        <p class="form-note" style="margin-top:14px">下载会包含游戏核心、依赖库与资源文件，首次安装可能需要较长时间，具体取决于网络状况。</p>
        <div class="empty-actions" style="justify-content:flex-start;margin-top:18px">
          ${detail.installed
            ? `<button class="btn btn-primary" type="button" data-detail-create>${icon('plus', 15)} 用此版本创建实例</button>`
            : `<button class="btn btn-primary" type="button" data-detail-install>${icon('download', 15)} 下载此版本</button>`}
          <button class="btn btn-secondary" type="button" data-detail-json>${icon('external', 15)} 查看官方清单</button>
        </div>`);
      $('[data-detail-create]')?.addEventListener('click', () => {
        closeModal();
        openCreateModal(versionId);
      });
      $('[data-detail-install]')?.addEventListener('click', () => {
        closeModal();
        installVersionById(versionId);
      });
      $('[data-detail-json]')?.addEventListener('click', () => {
        const entry = state.versions?.versions.find((item) => item.id === versionId);
        if (entry?.url) openExternal(entry.url);
      });
    } catch (err) {
      if (state.modal?.el !== dialog.el) return;
      setModalBody(`<div class="notice error">${icon('alert', 16)}<span>${h(err.message || String(err))}</span></div>`);
    }
  })();
}

// ==== CREATE / INSTANCES ACTIONS ====

async function openCreateModal(preselectedVersion = '') {
  try {
    await ensureVersions();
  } catch (_) {
    toast('无法获取版本清单', '请先在版本库页面刷新版本清单', 'error');
  }
  const versions = state.versions?.versions.filter((item) => item.type === 'release') || [];
  const selectedVersion = preselectedVersion || state.versions?.latest?.release || versions[0]?.id || '';
  const defaultName = `${selectedVersion || 'Minecraft'} 新世界`;
  const dialog = openModal({
    title: '创建新实例',
    subtitle: '选择游戏版本与加载器，启动器会自动下载并校验所需的全部文件。',
    wide: true,
    body: `<form id="create-instance-form" autocomplete="off">
      <div class="form-error" id="create-error" hidden></div>
      <div class="field">
        <label for="create-name">实例名称</label>
        <input class="input" id="create-name" maxlength="40" value="${h(defaultName)}" placeholder="例如：生存世界、科技整合包">
      </div>
      <div class="form-grid">
        <div class="field">
          <label for="create-version">游戏版本</label>
          <div class="select-wrap" style="display:block">
            <select class="select" id="create-version">
              ${versions.map((item) => `<option value="${h(item.id)}" ${item.id === selectedVersion ? 'selected' : ''}>${h(item.id)}${item.id === state.versions?.latest?.release ? ' · 最新正式版' : ''}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="field">
          <label for="create-loader-version">加载器版本</label>
          <select class="select" id="create-loader-version" disabled><option value="">原版无需加载器</option></select>
          <div class="field-hint" id="loader-hint">原版实例不加载 Mod。</div>
        </div>
      </div>
      <div class="field">
        <label>模组加载器</label>
        <div class="loader-options" id="create-loader-options">
          ${Object.entries(LOADERS).map(([key, loader]) => `<button type="button" class="loader-option ${key === 'vanilla' ? 'active' : ''}" data-loader-option="${key}">
            <span class="loader-letter">${h(loader.mark)}</span>
            <strong>${h(loader.label)}</strong>
            <span>${h(loader.desc)}</span>
            <span class="loader-check">${icon('check', 14)}</span>
          </button>`).join('')}
        </div>
      </div>
      <div class="field">
        <label class="checkbox-row"><input type="checkbox" id="create-shader-loader" checked> 同时安装光影加载器</label>
        <div class="field-hint" id="create-shader-hint">自动安装符合当前版本和加载器的 Iris + Sodium（Forge 使用 Oculus + Rubidium）；没有兼容版本时跳过，不阻塞实例安装。</div>
      </div>
      <div class="field" style="margin-bottom:0">
        <label>安装说明</label>
        <p class="form-note" style="margin:0">原版、Fabric、Quilt 安装较快；Forge、NeoForge 需要运行官方安装程序，可能需要几分钟。安装过程可在右下角查看，完成后即可启动。内存等设置在「设置」中调整。</p>
      </div>
    </form>`,
    footer: `<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn btn-primary" type="submit" form="create-instance-form" id="create-submit">${icon('plus', 15)} 创建并安装</button>`,
    onMount(root, close) {
      let loader = 'vanilla';
      let loaderRequest = 0;
      const nameInput = $('#create-name', root);
      const versionSelect = $('#create-version', root);
      const loaderSelect = $('#create-loader-version', root);
      const hint = $('#loader-hint', root);
      const errorBox = $('#create-error', root);
      const shaderCheck = $('#create-shader-loader', root);
      const shaderHint = $('#create-shader-hint', root);

      const showError = (message) => {
        errorBox.hidden = false;
        errorBox.textContent = message;
      };

      async function loadLoaderVersions() {
        const gameVersion = versionSelect.value;
        if (!gameVersion) return;
        if (loader === 'vanilla') {
          loaderSelect.disabled = true;
          loaderSelect.innerHTML = '<option value="">原版无需加载器</option>';
          hint.textContent = '原版实例不加载 Mod。';
          return;
        }
        const requestId = ++loaderRequest;
        loaderSelect.disabled = true;
        loaderSelect.innerHTML = '<option value="">正在获取版本列表…</option>';
        hint.textContent = `从 ${loader === 'fabric' ? 'FabricMC' : loader === 'quilt' ? 'QuiltMC' : loader === 'neoforge' ? 'NeoForge' : 'MinecraftForge'} 官方元数据获取…`;
        try {
          const list = await api.invoke('loader:versions', { loader, gameVersion });
          if (requestId !== loaderRequest) return;
          if (!list?.length) throw new Error('该游戏版本没有可用的加载器版本');
          loaderSelect.innerHTML = list.slice(0, 80).map((item) => `<option value="${h(item.version)}">${h(item.version)}${item.stable ? ' · 稳定' : item.recommended ? ' · 推荐' : ''}</option>`).join('');
          loaderSelect.disabled = false;
          hint.textContent = `已找到 ${list.length} 个 ${loaderInfo(loader).label} 版本，默认使用最新稳定版。`;
        } catch (err) {
          if (requestId !== loaderRequest) return;
          loaderSelect.innerHTML = '<option value="">自动选择（稍后由安装器决定）</option>';
          loaderSelect.disabled = false;
          hint.textContent = `版本列表获取失败：${err.message || err}`;
        }
      }

      function syncShaderOption() {
        const supported = loader !== 'vanilla';
        if (shaderCheck) {
          shaderCheck.disabled = !supported;
          if (!supported) shaderCheck.checked = false;
        }
        if (shaderHint) {
          shaderHint.textContent = supported
            ? '自动安装符合当前版本和加载器的 Iris + Sodium（Forge 使用 Oculus + Rubidium）；没有兼容版本时跳过，不阻塞实例安装。'
            : '原版实例无法加载光影模组。';
        }
      }

      root.querySelectorAll('[data-loader-option]').forEach((btn) => {
        btn.addEventListener('click', () => {
          loader = btn.dataset.loaderOption;
          root.querySelectorAll('[data-loader-option]').forEach((item) => item.classList.toggle('active', item.dataset.loaderOption === loader));
          syncShaderOption();
          loadLoaderVersions();
        });
      });
      versionSelect.addEventListener('change', () => {
        if (!nameInput.dataset.touched) nameInput.value = `${versionSelect.value} 新世界`;
        if (loader !== 'vanilla') loadLoaderVersions();
      });
      nameInput.addEventListener('input', () => { nameInput.dataset.touched = '1'; });
      syncShaderOption();
      $('#create-instance-form', root).addEventListener('submit', async (event) => {
        event.preventDefault();
        errorBox.hidden = true;
        const submit = $('#create-submit', root);
        const name = nameInput.value.trim();
        if (!name) return showError('请填写实例名称');
        if (name.length > 40) return showError('实例名称不能超过 40 个字符');
        submit.disabled = true;
        submit.innerHTML = '<span class="spinner"></span> 正在创建…';
        try {
          const instance = await api.invoke('instances:create', {
            name,
            versionId: versionSelect.value,
            loader,
            loaderVersion: loader === 'vanilla' ? '' : loaderSelect.value,
            shaderLoader: Boolean(shaderCheck?.checked),
          });
          close();
          await reloadBoot(false);
          state.selectedInstanceId = instance.id;
          if (state.route !== 'instances') location.hash = '#/instances';
          else renderRoute();
          toast('实例已创建', '正在后台下载游戏文件，可在右下角查看进度', 'success');
        } catch (err) {
          showError(err.message || String(err));
          submit.disabled = false;
          submit.innerHTML = `${icon('plus', 15)} 创建并安装`;
        }
      });
      hydrateIcons(root);
    },
  });
  return dialog;
}

async function activateInstance(id, navigate = false) {
  try {
    await api.invoke('instances:setActive', id);
    if (!state.boot) return;
    state.boot.library.activeInstanceId = id;
    state.selectedInstanceId = id;
    renderShell();
    if (navigate) {
      if (location.hash !== '#/instances') location.hash = '#/instances';
      else renderRoute();
    } else {
      renderRoute();
    }
  } catch (err) {
    toast('切换实例失败', err.message || String(err), 'error');
  }
}

async function launchInstance(id, options = {}) {
  if (state.launchBusy.has(id)) return;
  if (!getAccount()) {
    openAccountModal({ firstRun: true });
    toast('请先登录账户', '首次使用需要注册或登录月七通行证，或使用微软账号', 'info', 5000);
    return;
  }
  state.launchBusy.add(id);
  if (state.route === 'home' || state.route === 'instances') renderRoute();
  try {
    if (!options.skipCheck) {
      const check = await api.invoke('launch:preflight', id);
      if ((check.blocking || []).length || (check.warnings || []).length) {
        openModCheckModal(id, check);
        return;
      }
    }
    const result = await api.invoke('launch:start', id);
    state.running.set(id, { instanceId: id, pid: result.pid, startedAt: Date.now() });
    const instance = getInstance(id);
    toast('游戏已启动', `${instance?.name || 'Minecraft'} · PID ${result.pid}`, 'success');
  } catch (err) {
    toast('启动失败', err.message || String(err), 'error', 9000);
    openLogsModal(id);
  } finally {
    state.launchBusy.delete(id);
    if (!state.modal) renderRoute();
  }
}

function modCheckItemHtml(item, severity) {
  const badge = severity === 'blocking' ? '必须处理' : severity === 'warning' ? '警告' : '提示';
  const color = severity === 'blocking' ? 'red' : severity === 'warning' ? 'amber' : 'blue';
  return `<div class="mod-check-item ${severity}">
    <span class="mod-check-dot">${icon(severity === 'blocking' ? 'alert' : 'info', 13)}</span>
    <div class="mod-check-copy">
      <strong>${h(item.title || '模组检查')}<span class="chip ${color}">${badge}</span></strong>
      <p>${h(item.message || '')}</p>
      ${item.filename && severity === 'blocking' && item.action === 'disable' ? `<button class="btn btn-ghost btn-xs" data-action="mod-check-disable" data-file="${h(item.filename)}">${icon('x', 11)} 禁用这个模组</button>` : ''}
    </div>
  </div>`;
}

function modCheckHtml(check) {
  return `<div class="mod-check">
    <div class="mod-check-hero ${check.canLaunch ? 'ok' : 'blocked'}">
      <span class="mod-check-hero-icon">${icon(check.canLaunch ? 'check' : 'alert', 19)}</span>
      <div><strong>${check.canLaunch ? '没有会阻止启动的问题' : '发现会阻止启动的问题'}</strong><p>${check.canLaunch ? '可以继续启动；下面这些差异建议确认。' : '请先禁用冲突模组或补齐前置，再重新检查。'}</p></div>
    </div>
    <div class="mod-check-meta">
      <span>${h(check.instance?.name || '实例')}</span>
      <span>${h(check.instance?.versionId || '')} · ${h(loaderInfo(check.instance?.loader).label)}</span>
      <span>${check.installed?.length || 0} 个模组</span>
    </div>
    ${(check.blocking || []).length ? `<div class="mod-check-section"><div class="mod-check-title blocking">必须处理 <span>${check.blocking.length}</span></div>${check.blocking.map((item) => modCheckItemHtml(item, 'blocking')).join('')}</div>` : ''}
    ${(check.warnings || []).length ? `<div class="mod-check-section"><div class="mod-check-title warning">警告 <span>${check.warnings.length}</span></div>${check.warnings.slice(0, 10).map((item) => modCheckItemHtml(item, 'warning')).join('')}${check.warnings.length > 10 ? `<div class="mod-check-more">还有 ${check.warnings.length - 10} 条警告</div>` : ''}</div>` : ''}
    ${(check.info || []).length ? `<div class="mod-check-section"><div class="mod-check-title info">提示 <span>${check.info.length}</span></div>${check.info.slice(0, 6).map((item) => modCheckItemHtml(item, 'info')).join('')}</div>` : ''}
    <div class="mod-check-actions">
      ${check.canLaunch ? `<button class="btn btn-primary" data-action="mod-check-launch">${icon('play', 13)} 仍然启动</button>` : ''}
      <button class="btn btn-secondary" data-action="mod-check-refresh">${icon('refresh', 13)} 重新检查</button>
      <button class="btn btn-ghost" data-action="mod-check-open-mods">${icon('folder', 13)} 打开 mods 目录</button>
      <button class="btn btn-ghost" data-action="scan-close-modal">取消</button>
    </div>
    <p class="mod-check-footnote">检查只读取模组元数据，不会修改任何文件。禁用模组后可以重新检查。</p>
  </div>`;
}

async function openModCheckModal(instanceId, check) {
  state.modCheckInstanceId = instanceId;
  openModal({
    title: '启动前模组检查',
    subtitle: '发现依赖或版本冲突时先处理，避免 Forge/Fabric 启动失败',
    wide: true,
    body: modCheckHtml(check),
    footer: `<button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
  });
}

async function refreshModCheck() {
  const id = state.modCheckInstanceId;
  if (!id) return;
  try {
    const check = await api.invoke('launch:preflight', id);
    setModalBody(modCheckHtml(check));
  } catch (err) {
    toast('重新检查失败', err.message || String(err), 'error');
  }
}

async function disableModFromCheck(filename) {
  const id = state.modCheckInstanceId;
  if (!id || !filename) return;
  try {
    await api.invoke('components:toggle', { instanceId: id, kind: 'mods', filename, enabled: false });
    await refreshModCheck();
    toast('已禁用模组', filename, 'success', 5000);
  } catch (err) {
    toast('禁用失败', err.message || String(err), 'error');
  }
}

async function repairInstance(id) {
  if (state.repairBusy.has(id)) return;
  state.repairBusy.add(id);
  renderRoute();
  try {
    const result = await api.invoke('instances:repair', id);
    if (result?.ok === false) toast('修复未完成', result.error || '请查看右下角任务详情', 'error', 9000);
    else toast('修复完成', '实例已就绪，可以启动游戏', 'success');
  } catch (err) {
    toast('修复失败', err.message || String(err), 'error', 9000);
  } finally {
    state.repairBusy.delete(id);
    await reloadBoot(false);
    if (!state.modal) renderRoute();
  }
}

async function stopInstance(id) {
  const instance = getInstance(id);
  const answer = await confirmDialog({
    title: '结束游戏进程',
    message: `确定要结束 <strong>${h(instance?.name || '游戏')}</strong> 吗？未保存的游戏进度可能会丢失。`,
    confirmText: '结束进程',
    danger: true,
  });
  if (!answer.confirmed) return;
  try {
    await api.invoke('launch:kill', id);
    toast('正在结束游戏进程', '请稍候…', 'info');
  } catch (err) {
    toast('操作失败', err.message || String(err), 'error');
  }
}

function openRenameModal(instance) {
  openModal({
    title: '重命名实例',
    body: `<div class="field"><label for="rename-input">实例名称</label><input class="input" id="rename-input" maxlength="40" value="${h(instance.name)}"></div>`,
    footer: `<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn btn-primary" type="button" id="rename-save">保存名称</button>`,
    onMount(root, close) {
      const input = $('#rename-input', root);
      input.focus();
      input.select();
      $('#rename-save', root).addEventListener('click', async () => {
        const name = input.value.trim();
        if (!name) return toast('名称不能为空', '', 'error');
        try {
          await api.invoke('instances:rename', { id: instance.id, name });
          close();
          await reloadBoot(false);
          renderRoute();
          toast('名称已更新', name, 'success');
        } catch (err) {
          toast('重命名失败', err.message || String(err), 'error');
        }
      });
    },
  });
}

async function deleteInstance(instance) {
  const answer = await confirmDialog({
    title: '删除实例',
    message: `将移除实例 <strong>${h(instance.name)}</strong>。这不会删除共享的游戏版本文件。`,
    confirmText: '删除实例',
    danger: true,
    checkboxLabel: '同时删除实例文件夹（存档、模组、配置都会丢失）',
    checkboxChecked: false,
  });
  if (!answer.confirmed) return;
  try {
    await api.invoke('instances:delete', { id: instance.id, deleteFiles: answer.checked });
    await reloadBoot(false);
    renderRoute();
    toast('实例已删除', answer.checked ? '实例文件已一并删除' : '存档与模组文件仍然保留在游戏目录中', 'info');
  } catch (err) {
    toast('删除失败', err.message || String(err), 'error');
  }
}

function offlineAccountMode() {
  const account = getAccount();
  return !account || account.type !== 'microsoft';
}

function offlineAuthNoise(line) {
  return /realms|realmservice|invalidcredentials|status:\s*40[13]|profile key pair|failed to fetch user properties|sessionserver\.mojang\.com\/session/i.test(String(line || ''));
}

async function openLogsModal(instanceId) {
  const instance = getInstance(instanceId);
  const offline = offlineAccountMode();
  const dialog = openModal({
    title: '运行日志',
    subtitle: instance ? `${instance.name} · 实时输出` : '最近一次游戏输出',
    wide: true,
    body: `${offline ? `<div class="notice info">${icon('info', 14)}<span>月七通行证（离线身份）模式：已隐藏 Realms 和 Mojang 正版验证错误。</span></div>` : ''}<div class="log-view" id="log-view"><span class="faint">正在读取日志…</span></div>
      <div class="log-foot">
        <span class="form-note" id="log-path">${h(instance ? `${state.boot.config.gameDir}\\logs` : '')}</span>
        <div style="display:flex;gap:7px">
          <button class="btn btn-sm btn-secondary" type="button" id="log-folder">${icon('folder', 13)} 打开日志目录</button>
          ${isRunning(instanceId) ? `<button class="btn btn-sm btn-danger" type="button" id="log-stop">${icon('stop', 13)} 结束游戏</button>` : ''}
        </div>
      </div>`,
    onClose() {
      if (state.logModal?.el === dialog.el) state.logModal = null;
    },
  });
  state.logModal = { instanceId, el: dialog.el };
  $('#log-folder')?.addEventListener('click', () => openPath(`${state.boot.config.gameDir}\\logs`));
  $('#log-stop')?.addEventListener('click', async () => {
    closeModal();
    await stopInstance(instanceId);
  });
  try {
    const lines = await api.invoke('launch:log', instanceId);
    if (state.logModal?.el !== dialog.el) return;
    const box = $('#log-view');
    if (!box) return;
    box.innerHTML = '';
    if (!lines?.length) {
      box.innerHTML = '<span class="faint">暂无日志。启动游戏后，日志会显示在这里。</span>';
      return;
    }
    for (const line of lines) appendSingleLog(box, line);
    box.scrollTop = box.scrollHeight;
  } catch (err) {
    setModalBody(`<div class="notice error">${icon('alert', 16)}<span>${h(err.message || String(err))}</span></div>`);
  }
}

function appendSingleLog(box, line) {
  if (offlineAccountMode() && offlineAuthNoise(line)) return;
  const div = document.createElement('div');
  div.className = 'log-line';
  if (/error|exception|failed|crash/i.test(line)) div.classList.add('error');
  else if (/warn|警告/i.test(line)) div.classList.add('warn');
  div.textContent = line;
  box.appendChild(div);
  while (box.children.length > 1200) box.firstElementChild.remove();
}

function appendLogLines(lines) {
  const box = $('#log-view');
  if (!box) return;
  const atBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
  for (const line of lines || []) appendSingleLog(box, line);
  if (atBottom) box.scrollTop = box.scrollHeight;
}

async function openPath(target, mode = 'open') {
  try {
    await api.invoke('app:openPath', target, mode);
  } catch (err) {
    toast('无法打开路径', err.message || String(err), 'error');
  }
}

async function openExternal(url) {
  try {
    await api.invoke('app:openExternal', url);
  } catch (err) {
    toast('无法打开链接', err.message || String(err), 'error');
  }
}

// ==== MODS ====

function resetModsState() {
  state.mods = {
    instanceId: currentTargetInstance()?.id || '',
    module: ['mods', 'shaders', 'skins', 'modpacks', 'resourcepacks'].includes(state.mods?.module) ? state.mods.module : 'mods',
    tab: 'discover',
    query: '',
    sort: 'relevance',
    mirror: state.boot?.config?.modMirror || 'mcim',
    limit: 12,
    data: null,
    loading: false,
    refreshing: false,
    error: '',
    installed: [],
    installedLoading: false,
    loadedAt: 0,
    requestId: 0,
  };
}

