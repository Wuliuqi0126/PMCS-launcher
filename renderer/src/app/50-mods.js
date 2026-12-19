function modsPresentation(module) {
  const isShader = module === 'shaders';
  const isSkin = module === 'skins';
  const isModpack = module === 'modpacks';
  const isResourcepack = module === 'resourcepacks';
  const page = isSkin
    ? { eyebrow: 'Skin Library', title: '皮肤库', subtitle: '导入本地皮肤、预览并管理皮肤文件；在线皮肤资源站可从这里直达。' }
    : isShader
      ? { eyebrow: 'Shader Library', title: '光影库', subtitle: '搜索兼容当前游戏版本的光影包，安装后放入实例 shaderpacks 目录。' }
      : isModpack
        ? { eyebrow: 'Modpack Library', title: '玩法整合包', subtitle: '搜索 Modrinth / CurseForge 整合包，安装时自动创建匹配版本和加载器的实例。' }
        : isResourcepack
          ? { eyebrow: 'Resource Pack Library', title: '材质包市场', subtitle: '搜索 Modrinth / CurseForge 材质包，安装到当前实例的 resourcepacks 目录。' }
          : { eyebrow: 'Mod Library', title: '模组市场', subtitle: '搜索与当前实例版本、加载器兼容的模组，自动安装所需前置依赖。' };
  return {
    ...page,
    isShader,
    isSkin,
    isModpack,
    isResourcepack,
    folderAction: isSkin ? 'open-skins-folder' : isShader ? 'open-shaderpacks-folder' : isModpack ? 'open-modpacks-folder' : isResourcepack ? 'open-resourcepacks-folder' : 'open-mods-folder',
    folderLabel: isSkin ? '皮肤文件夹' : isShader ? '光影文件夹' : isModpack ? '整合包文件夹' : isResourcepack ? '材质包文件夹' : '模组文件夹',
    contentLabel: isShader ? '光影' : isModpack ? '整合包' : isResourcepack ? '材质包' : '模组',
    sourceIcon: isShader ? 'sun' : isModpack ? 'layers' : isResourcepack ? 'folder' : 'box',
    sourceTitle: isShader ? '聚合光影库' : isModpack ? '聚合整合包库' : isResourcepack ? '聚合材质包库' : '聚合模组库',
    searchPlaceholder: isShader
      ? '搜索光影，支持中文：光影 / 低配 / 卡通…'
      : isModpack
        ? '搜索整合包：生存 / 科技 / 冒险 / 空岛…'
        : isResourcepack
          ? '搜索材质包：原版风格 / 卡通 / 写实…'
          : '搜索模组，支持中文：钠 / 优化 / 机械动力…',
  };
}

function modsQueryHint() {
  const data = state.mods.data;
  const original = String(state.mods.query || '').trim();
  const chinese = /[\u3400-\u9fff]/.test(original);
  if (!data || !chinese || !original) return null;
  if (data.translated && data.searchQuery && data.searchQuery !== original) {
    return { type: 'translated', original, searchQuery: data.searchQuery };
  }
  return { type: 'unknown', original };
}

function buildModsReactModel() {
  const target = currentTargetInstance();
  const instances = state.boot.library.instances;
  const module = ['mods', 'shaders', 'skins', 'modpacks', 'resourcepacks'].includes(state.mods.module) ? state.mods.module : 'mods';
  const presentation = modsPresentation(module);
  const vanilla = target?.loader === 'vanilla';
  const loader = target ? loaderInfo(target.loader) : null;
  return {
    page: presentation,
    emptyMode: !instances.length ? 'no-instances' : !target ? 'no-target' : '',
    instances: instances.map((item) => ({
      id: item.id,
      name: item.name,
      versionId: item.versionId,
      loaderLabel: loaderInfo(item.loader).label,
    })),
    target: target ? {
      id: target.id,
      versionId: target.versionId,
      loader: target.loader,
      loaderLabel: loader.label,
      loaderTone: target.loader === 'vanilla' ? 'green' : target.loader === 'fabric' || target.loader === 'quilt' ? 'amber' : 'blue',
    } : null,
    module,
    contentLabel: presentation.contentLabel,
    tab: state.mods.tab,
    query: state.mods.query,
    sort: state.mods.sort,
    mirror: state.mods.mirror,
    refreshing: state.mods.refreshing,
    installedCount: state.mods.installed.length,
    vanillaModWarning: Boolean(vanilla && module === 'mods'),
    searchVisible: (module !== 'mods' || !vanilla) && state.mods.tab === 'discover',
    searchPlaceholder: presentation.searchPlaceholder,
    sourceIcon: presentation.sourceIcon,
    sourceTitle: presentation.sourceTitle,
    content: {
      module,
      contentLabel: presentation.contentLabel,
      target: target ? {
        id: target.id,
        name: target.name,
        loader: target.loader,
        loaderLabel: loader.label,
        versionId: target.versionId,
      } : null,
      tab: state.mods.tab,
      loading: state.mods.loading,
      error: state.mods.error,
      installedLoading: state.mods.installedLoading,
      installed: state.mods.installed,
      installing: [...state.modInstalling],
      hits: state.mods.data?.hits || [],
      total: state.mods.data?.total || 0,
      query: state.mods.query,
      queryHint: modsQueryHint(),
      skins: state.skins,
      hasData: Boolean(state.mods.data),
    },
  };
}

function renderModsRoute() {
  const target = currentTargetInstance();
  if (target && state.mods.instanceId !== target.id) resetModsState();
  const instances = state.boot.library.instances;
  const module = ['mods', 'shaders', 'skins', 'modpacks', 'resourcepacks'].includes(state.mods.module) ? state.mods.module : 'mods';
  const isShader = module === 'shaders';
  const isSkin = module === 'skins';
  const isModpack = module === 'modpacks';
  const isResourcepack = module === 'resourcepacks';
  const pageCopy = isSkin
    ? { eyebrow: 'Skin Library', title: '皮肤库', subtitle: '导入本地皮肤、预览并管理皮肤文件；在线皮肤资源站可从这里直达。' }
    : isShader
      ? { eyebrow: 'Shader Library', title: '光影库', subtitle: '搜索兼容当前游戏版本的光影包，安装后放入实例 shaderpacks 目录。' }
      : isModpack
        ? { eyebrow: 'Modpack Library', title: '玩法整合包', subtitle: '搜索 Modrinth / CurseForge 整合包，安装时自动创建匹配版本和加载器的实例。' }
        : isResourcepack
          ? { eyebrow: 'Resource Pack Library', title: '材质包市场', subtitle: '搜索 Modrinth / CurseForge 材质包，安装到当前实例的 resourcepacks 目录。' }
          : { eyebrow: 'Mod Library', title: '模组市场', subtitle: '搜索与当前实例版本、加载器兼容的模组，自动安装所需前置依赖。' };
  const folderAction = isSkin ? 'open-skins-folder' : isShader ? 'open-shaderpacks-folder' : isModpack ? 'open-modpacks-folder' : isResourcepack ? 'open-resourcepacks-folder' : 'open-mods-folder';
  const folderLabel = isSkin ? '皮肤文件夹' : isShader ? '光影文件夹' : isModpack ? '整合包文件夹' : isResourcepack ? '材质包文件夹' : '模组文件夹';
  const vanilla = target?.loader === 'vanilla';
  const loader = target ? loaderInfo(target.loader) : null;
  if (window.pmcsReact?.mountMods) {
    const emptyMode = !instances.length ? 'no-instances' : !target ? 'no-target' : '';
    window.pmcsReact.mountMods($('#view'), buildModsReactModel());
    if (!emptyMode) {
      requestAnimationFrame(() => {
        paintModsContent();
        if (isSkin) {
          loadSkins();
          return;
        }
        if (vanilla && module === 'mods') return;
        if (!state.mods.data && !state.mods.loading) loadModsData();
      });
    }
    return;
  }
  const pageHead = `<div class="page-head">
    <div class="page-head-copy">
      <div class="eyebrow">${pageCopy.eyebrow}</div>
      <h1 class="page-title">${pageCopy.title}</h1>
      <p class="page-subtitle">${pageCopy.subtitle}</p>
    </div>
    <div class="page-actions">
      <button class="btn btn-secondary" data-action="${folderAction}" ${target ? '' : 'disabled'}>${icon('folder', 15)} ${folderLabel}</button>
      <button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 新建实例</button>
    </div>
  </div>`;

  if (!instances.length) {
    $('#view').innerHTML = `<div class="page-enter">${pageHead}
      <div class="panel empty-state">
        <div class="empty-icon">${icon('box', 30)}</div>
        <h3>先创建一个实例</h3>
        <p>模组和光影需要绑定具体的游戏版本；创建实例后即可在这里分类浏览。</p>
        <div class="empty-actions"><button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 创建实例</button></div>
      </div>
    </div>`;
    hydrateIcons($('#view'));
    return;
  }

  if (!target) {
    $('#view').innerHTML = `<div class="page-enter">${pageHead}<div class="panel empty-state"><h3>没有可用实例</h3></div></div>`;
    hydrateIcons($('#view'));
    return;
  }

  const moduleTabs = `<div class="mods-module-tabs">
    <button class="mods-module ${module === 'mods' ? 'active' : ''}" data-action="mods-module" data-module="mods">${icon('box', 15)} 模组</button>
    <button class="mods-module ${module === 'modpacks' ? 'active' : ''}" data-action="mods-module" data-module="modpacks">${icon('layers', 15)} 整合包</button>
    <button class="mods-module ${module === 'resourcepacks' ? 'active' : ''}" data-action="mods-module" data-module="resourcepacks">${icon('folder', 15)} 材质包</button>
    <button class="mods-module ${module === 'shaders' ? 'active' : ''}" data-action="mods-module" data-module="shaders">${icon('sun', 15)} 光影</button>
    <button class="mods-module ${module === 'skins' ? 'active' : ''}" data-action="mods-module" data-module="skins">${icon('user', 15)} 皮肤</button>
  </div>`;

  const discovery = !isSkin ? `
    <div class="mods-source-bar">
      <div class="mods-source-copy">
        <span class="mods-source-mark">${icon(isShader ? 'sun' : isModpack ? 'layers' : isResourcepack ? 'folder' : 'box', 15)}</span>
        <div><strong>${isShader ? '聚合光影库' : isModpack ? '聚合整合包库' : isResourcepack ? '聚合材质包库' : '聚合模组库'}</strong></div>
      </div>
      <div class="mods-source-actions">
        ${isModpack ? `<button class="btn btn-secondary btn-sm" data-action="import-modpack">${icon('upload', 13)} 导入整合包</button>` : ''}
        <label class="mods-mirror-toggle" title="CurseForge 始终通过 MCIM；Modrinth 可切换直连"><input type="checkbox" id="mods-mirror" ${state.mods.mirror === 'mcim' ? 'checked' : ''}> MCIM 国内镜像</label>
      </div>
    </div>
    ${vanilla && module === 'mods' ? `<div class="notice">${icon('info', 16)}<span>原版实例无法加载 Mod。请切换到 Fabric / Forge 实例，或新建一个支持模组的实例。</span></div>` : ''}
    <div class="mods-tabs">
      <button class="mods-tab ${state.mods.tab === 'discover' ? 'active' : ''}" data-action="mods-tab" data-tab="discover">${icon('sparkles', 14)} 发现${isShader ? '光影' : isModpack ? '整合包' : isResourcepack ? '材质包' : '模组'}</button>
      <button class="mods-tab ${state.mods.tab === 'installed' ? 'active' : ''}" data-action="mods-tab" data-tab="installed">${icon('box', 14)} 我的${isShader ? '光影' : isModpack ? '整合包' : isResourcepack ? '材质包' : '模组'} <span class="count" id="mods-installed-count">${state.mods.installed.length || ''}</span></button>
      <span class="top-note" style="margin-left:auto"><span class="dot"></span> 数据来自 Modrinth + CurseForge · 聚合搜索</span>
    </div>
    ${(module !== 'mods' || !vanilla) && state.mods.tab === 'discover' ? `<div class="toolbar panel" style="padding:10px">
      <div class="search-field">
        ${icon('search', 16)}
        <input id="mods-query" type="search" placeholder="${isShader ? '搜索光影，支持中文：光影 / 低配 / 卡通…' : isModpack ? '搜索整合包：生存 / 科技 / 冒险 / 空岛…' : isResourcepack ? '搜索材质包：原版风格 / 卡通 / 写实…' : '搜索模组，支持中文：钠 / 优化 / 机械动力…'}" value="${h(state.mods.query)}" autocomplete="off">
      </div>
      <div class="toolbar-right">
        <div class="select-wrap">
          <select id="mods-sort">
            <option value="relevance" ${state.mods.sort === 'relevance' ? 'selected' : ''}>相关度</option>
            <option value="downloads" ${state.mods.sort === 'downloads' ? 'selected' : ''}>下载量</option>
            <option value="follows" ${state.mods.sort === 'follows' ? 'selected' : ''}>关注数</option>
            <option value="newest" ${state.mods.sort === 'newest' ? 'selected' : ''}>最新发布</option>
            <option value="updated" ${state.mods.sort === 'updated' ? 'selected' : ''}>最近更新</option>
          </select>
          <span class="select-arrow">${icon('chevronDown', 14)}</span>
        </div>
        <button class="btn btn-secondary btn-sm" data-action="search-mods">${icon('search', 13)} 搜索</button>
      </div>
    </div>
    <div id="mods-query-hint" class="mods-query-hint"></div>` : ''}` : '';

  $('#view').innerHTML = `<div class="page-enter">
    ${pageHead}
    ${moduleTabs}
    <div class="toolbar panel mods-toolbar">
      <div class="target-instance">
        <span class="target-label">目标实例</span>
        <select id="mods-instance-select">
          ${instances.map((item) => `<option value="${h(item.id)}" ${item.id === target.id ? 'selected' : ''}>${h(item.name)} · ${h(loaderInfo(item.loader).label)} ${h(item.versionId)}</option>`).join('')}
        </select>
        <div class="target-chips">
          <span class="chip ${target.loader === 'vanilla' ? 'green' : target.loader === 'fabric' ? 'amber' : 'blue'}">${h(loader.label)}</span>
          <span class="chip">${h(target.versionId)}</span>
        </div>
      </div>
      <div class="toolbar-right">
        <button class="icon-btn" title="刷新" data-action="refresh-mods" ${state.mods.refreshing ? 'disabled' : ''}>${state.mods.refreshing ? '<span class="spinner light"></span>' : icon('refresh', 16)}</button>
      </div>
    </div>
    ${discovery}
    <div id="mods-content"></div>
    ${!isSkin ? `<div class="mod-resource-panel">
      <div class="mod-resource-head">${icon('compass', 16)}<strong>国内社区与参考</strong><span>资料、汉化、光影与避坑入口</span></div>
      <div class="mod-resource-links">
        <button data-action="external" data-url="https://www.mcmod.cn/">MC百科<span>资料 / 前置依赖</span></button>
        <button data-action="external" data-url="https://bbsmc.net/">BBSMC<span>中文资源社区</span></button>
        <button data-action="external" data-url="https://www.minebbs.com/">MineBBS<span>中文资源社区</span></button>
        <button data-action="external" data-url="https://mod.mcimirror.top/">MCIM<span>CurseForge / Modrinth 镜像</span></button>
        <button data-action="external" data-url="https://blog.lss233.com/lss233minecraft-mod/">Lss233's Mirror<span>Maven 依赖镜像</span></button>
        <button data-action="external" data-url="https://www.minegraph.cn/">MGC 中文图形站<span>光影 / 材质</span></button>
        <button data-action="external" data-url="https://www.minecraftshaders.com/">MinecraftShaders<span>光影参考</span></button>
      </div>
    </div>` : ''}
  </div>`;
  hydrateIcons($('#view'));
  paintModsContent();
  if (isSkin) {
    loadSkins();
    return;
  }
  if (vanilla && module === 'mods') return;
  if (!state.mods.data && !state.mods.loading) loadModsData();
}

async function loadModsData(force = false) {
  if (state.mods.loading) return;
  if (!force && state.mods.data && Date.now() - state.mods.loadedAt < 120000) {
    paintModsContent();
    return;
  }
  await Promise.all([loadModsSearch(false), loadInstalledMods()]);
}

async function loadModsSearch(append = false) {
  const target = currentTargetInstance();
  if (!target || (target.loader === 'vanilla' && state.mods.module === 'mods')) return;
  const requestId = ++state.mods.requestId;
  state.mods.loading = true;
  state.mods.error = '';
  if (!append) state.mods.data = null;
  paintModsContent();
  try {
    const data = await api.invoke('mods:search', {
      instanceId: target.id,
      query: state.mods.query,
      sort: state.mods.sort,
      offset: append && state.mods.data ? state.mods.data.hits.length : 0,
      limit: 12,
      mirror: state.mods.mirror,
      module: state.mods.module,
    });
    if (requestId !== state.mods.requestId) return;
    if (append && state.mods.data) {
      state.mods.data = {
        ...state.mods.data,
        hits: [...state.mods.data.hits, ...data.hits],
        total: data.total,
      };
    } else {
      state.mods.data = { hits: data.hits, total: data.total };
    }
    state.mods.loadedAt = Date.now();
  } catch (err) {
    if (requestId !== state.mods.requestId) return;
    state.mods.error = err.message || String(err);
    if (!append) state.mods.data = null;
  } finally {
    if (requestId === state.mods.requestId) {
      state.mods.loading = false;
      paintModsContent();
    }
  }
}

async function loadInstalledMods() {
  const target = currentTargetInstance();
  if (!target) return;
  if (state.mods.installedLoading) return;
  state.mods.installedLoading = true;
  paintModsContent();
  try {
    const channel = state.mods.module === 'shaders' ? 'shaders:installed' : 'mods:installed';
    const list = state.mods.module === 'shaders'
      ? await api.invoke(channel, target.id)
      : await api.invoke(channel, target.id, state.mods.module);
    if (currentTargetInstance()?.id !== target.id) return;
    state.mods.installed = Array.isArray(list) ? list : [];
    const count = $('#mods-installed-count');
    if (count) count.textContent = state.mods.installed.length ? String(state.mods.installed.length) : '';
  } catch (err) {
    toast(state.mods.module === 'shaders' ? '读取已安装光影失败' : '读取已安装内容失败', err.message || String(err), 'error');
  } finally {
    state.mods.installedLoading = false;
    paintModsContent();
  }
}

function modInstalled(projectId) {
  return state.mods.installed.some((item) => item.projectId === projectId);
}

function modIcon(item, cls = '') {
  const name = item.title || item.filename || 'Mod';
  return `<span class="mod-icon ${cls}">${item.iconUrl ? `<img src="${h(item.iconUrl)}" alt="" loading="lazy" draggable="false">` : h(name.slice(0, 1).toUpperCase())}</span>`;
}

function categoryLabel(value) {
  return FALLBACK_CATEGORIES[value] || value;
}

function modCard(mod) {
  const installed = modInstalled(mod.projectId);
  const installing = state.modInstalling.has(mod.projectId);
  const isShader = state.mods.module === 'shaders';
  const isModpack = state.mods.module === 'modpacks';
  const isResourcepack = state.mods.module === 'resourcepacks';
  const tags = [...new Set((mod.categories || []).filter((c) => !['fabric', 'forge', 'neoforge', 'quilt', 'client', 'server'].includes(c)))].slice(0, 3);
  const action = isModpack ? 'install-modpack' : isShader ? 'install-shader' : 'install-mod';
  const moduleName = isModpack ? 'modpacks' : isShader ? 'shaders' : isResourcepack ? 'resourcepacks' : 'mods';
  return `<article class="mod-card">
    <div class="mod-head">
      ${modIcon(mod)}
      <div class="mod-title"><h3 title="${h(mod.title)}">${h(mod.title)}</h3><p>by ${h(mod.author || '未知作者')}</p></div>
    </div>
    <p class="mod-desc" title="${h(mod.description)}">${h(mod.description)}</p>
    <div class="mod-tags">
      <span class="chip mod-source-chip">来源：${mod.source === 'curseforge' ? 'CurseForge' : 'Modrinth'}</span>
      ${isShader ? '<span class="chip">光影</span>' : isModpack ? '<span class="chip">整合包</span>' : isResourcepack ? '<span class="chip">材质包</span>' : `<span class="chip ${targetLoaderClass()}">${h(loaderInfo(currentTargetInstance()?.loader).label)}</span>`}
      ${tags.map((tag) => `<span class="chip">${h(categoryLabel(tag))}</span>`).join('')}
    </div>
    <div class="mod-foot">
      <div class="mod-stats">
        <span class="mod-stat">${icon('download', 12)} ${h(formatNumber(mod.downloads))}</span>
        <span class="mod-stat">${icon('star', 12)} ${h(formatNumber(mod.follows))}</span>
      </div>
      <button class="btn btn-sm ${installed ? 'btn-ghost' : 'btn-secondary'}" data-action="${action}" data-id="${h(mod.projectId)}" data-source="${h(mod.source || 'modrinth')}" data-module="${moduleName}" ${installed || installing ? 'disabled' : ''}>
        ${installing ? '<span class="spinner light"></span> 安装中' : installed ? `${icon('check', 12)} 已安装` : `${icon('download', 12)} ${isModpack ? '安装整合包' : isShader ? '安装光影' : isResourcepack ? '安装材质包' : '安装'}`}
      </button>
    </div>
  </article>`;
}

function targetLoaderClass() {
  const target = currentTargetInstance();
  return target?.loader === 'fabric' ? 'amber' : target?.loader === 'quilt' ? 'amber' : target?.loader === 'forge' || target?.loader === 'neoforge' ? 'blue' : 'green';
}

function updateModsQueryHint() {
  const el = $('#mods-query-hint');
  if (!el) return;
  const data = state.mods.data;
  const original = String(state.mods.query || '').trim();
  const chinese = /[\u3400-\u9fff]/.test(original);
  if (!data || !chinese || !original) {
    el.innerHTML = '';
    return;
  }
  if (data.translated && data.searchQuery && data.searchQuery !== original) {
    el.innerHTML = `${icon('globe', 13)} 中文检索：<strong>${h(original)}</strong> → 英文关键词 <strong>${h(data.searchQuery)}</strong> · 结果标题保持英文原名`;
  } else {
    el.innerHTML = `${icon('info', 13)} 未识别这个中文关键词，已按原文搜索；可尝试“钠 / 优化 / 机械动力 / 连锁采集”。<button class="link-text" data-action="external" data-url="https://search.mcmod.cn/s?key=${encodeURIComponent(original)}">在 MC百科搜索</button>`;
  }
  hydrateIcons(el);
}

function paintModsContent() {
  if (window.pmcsReact?.mountMods) {
    window.pmcsReact.mountMods($('#view'), buildModsReactModel());
    return;
  }
  const box = $('#mods-content');
  if (!box) return;
  if (state.mods.module === 'skins') { paintSkinsContent(); return; }
  updateModsQueryHint();
  const target = currentTargetInstance();
  if (!target) return;
  if (state.mods.module === 'mods' && target.loader === 'vanilla') {
    box.innerHTML = `<div class="panel empty-state"><div class="empty-icon">${icon('layers', 30)}</div><h3>需要模组加载器</h3><p>原版实例不能加载 Mod。创建一个 Fabric 或 Forge 实例，或在上方切换到已有模组实例。</p><div class="empty-actions"><button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 创建模组实例</button></div></div>`;
    hydrateIcons(box);
    return;
  }
  const isShader = state.mods.module === 'shaders';
  const isModpack = state.mods.module === 'modpacks';
  const isResourcepack = state.mods.module === 'resourcepacks';
  const contentLabel = isShader ? '光影' : isModpack ? '整合包' : isResourcepack ? '材质包' : '模组';
  const installedCount = state.mods.installed.length;
  const countEl = $('#mods-installed-count');
  if (countEl) countEl.textContent = installedCount ? String(installedCount) : '';

  if (state.mods.tab === 'installed') {
    if (state.mods.installedLoading && !installedCount) {
      box.innerHTML = `<div class="installed-panel panel">${Array.from({ length: 4 }).map(() => `<div class="installed-row"><div class="skeleton" style="height:12px;width:60%"></div><div class="skeleton" style="height:12px;width:40%"></div><div></div><div></div></div>`).join('')}</div>`;
      return;
    }
    box.innerHTML = `<div class="installed-panel panel">
      <div class="installed-head"><span>${contentLabel}文件</span><span>版本</span><span>状态</span><span style="text-align:right">操作</span></div>
      ${state.mods.installed.length ? state.mods.installed.map((mod) => `<div class="installed-row ${mod.enabled ? '' : 'disabled'}">
        <div class="installed-file">${modIcon(mod)}<div><strong>${h(mod.title)}</strong><span>${h(mod.filename)}</span></div></div>
        <div class="version-date">${h(mod.versionNumber || '—')}</div>
        <div>${isShader || isModpack || isResourcepack ? '<span class="chip">已安装</span>' : `<button class="toggle ${mod.enabled ? 'on' : ''}" type="button" title="${mod.enabled ? '停用模组' : '启用模组'}" data-action="toggle-mod" data-file="${h(mod.filename)}" data-enabled="${mod.enabled ? '1' : '0'}"></button>`}</div>
        <div class="installed-actions">
          <button class="icon-btn danger" title="删除${contentLabel}" data-action="${isShader ? 'delete-shader' : isModpack || isResourcepack ? 'delete-content' : 'delete-mod'}" data-module="${h(state.mods.module)}" data-file="${h(mod.filename)}">${icon('trash', 15)}</button>
        </div>
      </div>`).join('') : `<div class="table-empty">还没有安装${contentLabel}。<br><span class="faint">去「发现${contentLabel}」看看适合当前实例的内容。</span></div>`}
    </div>`;
    hydrateIcons(box);
    return;
  }

  if (state.mods.error) {
    box.innerHTML = `<div class="panel empty-state"><div class="empty-icon">${icon('alert', 30)}</div><h3>${contentLabel}加载失败</h3><p>${h(state.mods.error)}</p><div class="empty-actions"><button class="btn btn-secondary" data-action="refresh-mods">${icon('refresh', 15)} 重新加载</button></div></div>`;
    hydrateIcons(box);
    return;
  }

  if (state.mods.loading && !state.mods.data) {
    box.innerHTML = `<div class="mod-grid">${Array.from({ length: 6 }).map(() => `<div class="mod-card"><div class="mod-head"><div class="skeleton" style="width:48px;height:48px;border-radius:12px"></div><div style="flex:1"><div class="skeleton" style="height:12px;width:55%;margin-bottom:8px"></div><div class="skeleton" style="height:9px;width:35%"></div></div></div><div class="skeleton" style="height:10px;width:92%;margin-top:15px"></div><div class="skeleton" style="height:10px;width:75%;margin-top:7px"></div><div class="skeleton" style="height:28px;width:100%;margin-top:18px"></div></div>`).join('')}</div>`;
    return;
  }

  if (!state.mods.data || !state.mods.data.hits.length) {
    box.innerHTML = `<div class="panel empty-state"><div class="empty-icon">${icon('search', 30)}</div><h3>没有找到兼容${contentLabel}</h3><p>试试更换关键词，或确认当前参考实例的游戏版本。</p><div class="empty-actions"><button class="btn btn-secondary" data-action="clear-mods-search">清除搜索</button><button class="btn btn-ghost" data-action="external" data-url="https://search.mcmod.cn/s?key=${encodeURIComponent(state.mods.query || '')}">${icon('external', 14)} 在 MC百科搜索</button></div></div>`;
    hydrateIcons(box);
    return;
  }

  box.innerHTML = `<div class="mod-grid">${state.mods.data.hits.map(modCard).join('')}</div>
    ${state.mods.loading ? '<div class="load-more-wrap"><span class="spinner light"></span></div>' : ''}
    ${state.mods.data.hits.length < state.mods.data.total ? `<div class="load-more-wrap"><button class="btn btn-secondary" data-action="load-more-mods">加载更多 <span class="faint">(${state.mods.data.hits.length} / ${state.mods.data.total})</span></button></div>` : `<div class="load-more-wrap"><span class="faint" style="font-size:10px">已经到底了 · 共 ${state.mods.data.total} 个结果</span></div>`}`;
  hydrateIcons(box);
}

async function loadSkins(force = false) {
  if (state.skins.loading) return;
  if (!force && state.skins.loaded) return;
  state.skins.loading = true;
  try {
    const data = await api.invoke('skins:list');
    state.skins.items = Array.isArray(data.items) ? data.items : [];
    state.skins.loaded = true;
  } catch (err) {
    toast('读取皮肤库失败', err.message || String(err), 'error');
  } finally {
    state.skins.loading = false;
    paintSkinsContent();
  }
}

function paintSkinsContent() {
  if (window.pmcsReact?.mountMods) {
    window.pmcsReact.mountMods($('#view'), buildModsReactModel());
    return;
  }
  const box = $('#mods-content');
  if (!box) return;
  const items = state.skins.items || [];
  const target = currentTargetInstance();
  const cards = items.map((item) => `<article class="skin-card ${item.applied ? 'applied' : ''}">
    <div class="skin-preview-wrap"><img class="skin-preview" src="${h(item.dataUrl)}" alt="${h(item.filename)}" draggable="false">${item.applied ? '<span class="skin-applied-badge">已应用</span>' : ''}</div>
    <div class="skin-card-foot">
      <div class="skin-card-copy"><strong title="${h(item.filename)}">${h(item.filename)}</strong><span>${item.width}×${item.height} · ${(item.size / 1024).toFixed(1)} KB</span></div>
      <button class="icon-btn danger" title="删除皮肤" data-action="delete-skin" data-file="${h(item.filename)}">${icon('trash', 14)}</button>
    </div>
    <button class="btn btn-sm ${item.applied ? 'btn-secondary' : 'btn-primary'} skin-apply-btn" data-action="apply-skin" data-file="${h(item.filename)}" ${state.skins.applying ? 'disabled' : ''} ${item.applied ? 'title="重新应用到此实例"' : ''}>${state.skins.applying === item.filename ? '<span class="spinner"></span> 应用中' : `${icon('play', 11)} ${item.applied ? '重新应用' : '应用到游戏'}`}</button>
  </article>`).join('');
  box.innerHTML = `<div class="skin-toolbar panel">
    <div><strong>我的皮肤库</strong><span>选择皮肤后点「应用到游戏」；启动器会自动安装 CustomSkinLoader，并写入当前实例的本地皮肤目录。${target ? `当前实例：${h(target.name)}` : ''}</span></div>
    <div class="skin-toolbar-actions">
      <button class="btn btn-secondary btn-sm" data-action="open-skins-folder">${icon('folder', 13)} 打开文件夹</button>
      <button class="btn btn-primary btn-sm" data-action="import-skin" ${state.skins.importing ? 'disabled' : ''}>${state.skins.importing ? '<span class="spinner"></span> 导入中' : `${icon('plus', 14)} 导入皮肤`}</button>
    </div>
  </div>
  ${state.skins.loading && !items.length ? `<div class="skin-grid">${Array.from({ length: 4 }).map(() => '<div class="skin-card"><div class="skeleton" style="height:180px;border-radius:9px"></div></div>').join('')}</div>` : ''}
  ${!state.skins.loading && !items.length ? `<div class="panel empty-state skin-empty"><div class="empty-icon">${icon('user', 30)}</div><h3>还没有导入皮肤</h3><p>支持 64×64 或 64×32 的 PNG 皮肤文件。导入后点「应用到游戏」，启动器会自动安装 CustomSkinLoader。</p><div class="empty-actions"><button class="btn btn-primary" data-action="import-skin">${icon('plus', 15)} 导入第一张皮肤</button></div></div>` : ''}
  ${items.length ? `<div class="skin-grid">${cards}</div>` : ''}
  <div class="skin-sites panel">
    <div class="mod-resource-head">${icon('compass', 16)}<strong>在线皮肤资源站</strong><span>在浏览器中挑选后下载 PNG，再导入这里</span></div>
    <div class="mod-resource-links">
      <button data-action="external" data-url="https://namemc.com/">NameMC<span>正版皮肤 / 披风查询</span></button>
      <button data-action="external" data-url="https://skinmc.net/">SkinMC<span>皮肤库 / 玩家皮肤</span></button>
      <button data-action="external" data-url="https://www.minecraftskins.com/">MinecraftSkins<span>大量 Java 皮肤</span></button>
      <button data-action="external" data-url="https://www.planetminecraft.com/skins/">Planet Minecraft<span>社区皮肤</span></button>
    </div>
  </div>`;
  hydrateIcons(box);
}

async function importSkin() {
  if (state.skins.importing) return;
  state.skins.importing = true;
  paintSkinsContent();
  try {
    const result = await api.invoke('skins:import');
    if (result?.canceled) return;
    state.skins.items = Array.isArray(result.items) ? result.items : state.skins.items;
    state.skins.loaded = true;
    toast('皮肤已导入', result.filename || '', 'success');
  } catch (err) {
    toast('导入皮肤失败', err.message || String(err), 'error', 9000);
  } finally {
    state.skins.importing = false;
    paintSkinsContent();
  }
}

async function deleteSkin(filename) {
  const answer = await confirmDialog({ title: '删除皮肤', message: `确定要删除 <strong>${h(filename)}</strong> 吗？`, confirmText: '删除', danger: true });
  if (!answer.confirmed) return;
  try {
    const result = await api.invoke('skins:remove', filename);
    state.skins.items = Array.isArray(result.items) ? result.items : [];
    paintSkinsContent();
    toast('皮肤已删除', filename, 'info');
  } catch (err) {
    toast('删除皮肤失败', err.message || String(err), 'error');
  }
}

async function applySkin(filename) {
  if (state.skins.applying) return;
  const target = currentTargetInstance();
  if (!target) {
    toast('请选择实例', '先在实例管理中选择一个实例，再应用皮肤', 'info');
    return;
  }
  state.skins.applying = filename;
  paintSkinsContent();
  try {
    const result = await api.invoke('skins:apply', filename, target.id);
    state.skins.items = Array.isArray(result.items) ? result.items : state.skins.items;
    state.skins.loaded = true;
    toast('皮肤已应用到游戏', `${result.player} · ${result.instanceName}${result.installedLoader ? ' · 已安装 CustomSkinLoader' : ''} · 重启游戏后生效`, 'success', 9000);
  } catch (err) {
    toast('应用皮肤失败', cleanError(err), 'error', 9000);
  } finally {
    state.skins.applying = '';
    paintSkinsContent();
  }
}

async function installMod(projectId, source = 'modrinth', module = state.mods.module) {
  const target = currentTargetInstance();
  if (!target) return;
  if (state.modInstalling.has(projectId)) return;
  state.modInstalling.add(projectId);
  paintModsContent();
  try {
    const result = await api.invoke('mods:install', { instanceId: target.id, projectId, source, module });
    state.mods.installed = result.installed || state.mods.installed;
    const label = module === 'shaders' ? '光影' : module === 'resourcepacks' ? '材质包' : '模组';
    toast(`${label}安装完成`, `已安装 ${result.installed?.length || 1} 个文件`, 'success');
    paintModsContent();
  } catch (err) {
    toast('安装失败', cleanError(err), 'error', 9000);
  } finally {
    state.modInstalling.delete(projectId);
    paintModsContent();
  }
}

async function importModpack() {
  try {
    const result = await api.invoke('modpacks:import');
    if (!result) return;
    await reloadBoot(false);
    if (result?.instance?.id) {
      state.selectedInstanceId = result.instance.id;
      state.mods.instanceId = result.instance.id;
    }
    toast('整合包导入完成', `${result?.instance?.name || '新实例'} · ${result?.count || 0} 个文件`, 'success', 9000);
    state.mods.tab = 'installed';
    paintModsContent();
  } catch (err) {
    toast('整合包导入失败', cleanError(err), 'error', 12000);
  }
}

async function installModpack(projectId, source = 'modrinth') {
  if (state.modInstalling.has(projectId)) return;
  state.modInstalling.add(projectId);
  paintModsContent();
  try {
    const result = await api.invoke('modpacks:install', { projectId, source, mirror: state.mods.mirror });
    await reloadBoot(false);
    if (result?.instance?.id) {
      state.selectedInstanceId = result.instance.id;
      state.mods.instanceId = result.instance.id;
    }
    if (result?.missing?.length) {
      toast('整合包部分完成', `${result.instance?.name || '新实例'}：${result.missing.length} 个文件不允许第三方下载，请按 mods/.oasis-missing-downloads.json 手动补充`, 'error', 15000);
    } else {
      toast('整合包安装完成', `${result?.instance?.name || '新实例'} · ${result?.count || 0} 个文件`, 'success', 9000);
    }
  } catch (err) {
    toast('整合包安装失败', source === 'curseforge' ? 'CurseForge 整合包暂不支持自动安装，请打开项目页面下载后手动安装，或选择 Modrinth 版本。' : cleanError(err), 'error', 12000);
  } finally {
    state.modInstalling.delete(projectId);
    paintModsContent();
  }
}

async function toggleMod(filename, enabled) {
  const target = currentTargetInstance();
  if (!target) return;
  try {
    const list = await api.invoke('mods:toggle', { instanceId: target.id, filename, enabled });
    state.mods.installed = list || [];
    paintModsContent();
    toast(enabled ? '模组已启用' : '模组已停用', filename, 'success', 2600);
  } catch (err) {
    toast('操作失败', err.message || String(err), 'error');
  }
}

async function deleteMod(filename, module = state.mods.module) {
  const target = currentTargetInstance();
  if (!target) return;
  const label = module === 'shaders' ? '光影' : module === 'resourcepacks' ? '材质包' : module === 'modpacks' ? '整合包' : '模组';
  const answer = await confirmDialog({
    title: `删除${label}文件`,
    message: `确定要删除 <strong>${h(filename)}</strong> 吗？此操作不可撤销。`,
    confirmText: '删除',
    danger: true,
  });
  if (!answer.confirmed) return;
  try {
    const list = module === 'shaders'
      ? await api.invoke('shaders:remove', { instanceId: target.id, filename })
      : await api.invoke('mods:remove', { instanceId: target.id, filename, module });
    state.mods.installed = list || [];
    paintModsContent();
    toast(`${label}已删除`, filename, 'info');
  } catch (err) {
    toast('删除失败', err.message || String(err), 'error');
  }
}

// ==== INSTANCE COMPONENTS ====

function componentKindLabel(kind) {
  return { mods: '模组', shaderpacks: '光影包', resourcepacks: '资源包' }[kind] || '组件';
}

function componentKindIcon(kind) {
  return kind === 'mods' ? 'box' : kind === 'shaderpacks' ? 'sparkles' : 'layers';
}

function formatComponentSize(bytes) {
  const value = Number(bytes) || 0;
  if (!value) return '—';
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  if (value >= 1024) return `${(value / 1024).toFixed(0)} KB`;
  return `${value} B`;
}

function componentRow(item, data) {
  const busy = Boolean(state.components.busy);
  const disabled = data.running || busy;
  const subtitle = [item.filename, item.versionNumber ? `v${item.versionNumber}` : '', item.author || ''].filter(Boolean).join(' · ');
  return `<div class="component-row ${item.enabled ? 'enabled' : 'disabled'}">
    <span class="component-icon">${icon(componentKindIcon(item.kind), 16)}</span>
    <div class="component-copy">
      <strong title="${h(item.title || item.filename)}">${h(item.title || item.filename)}</strong>
      <span title="${h(subtitle)}">${h(subtitle)}</span>
    </div>
    <span class="component-size">${formatComponentSize(item.size)}</span>
    <span class="chip ${item.enabled ? 'green' : ''}">${item.enabled ? '已启用' : '已停用'}</span>
    <button class="component-switch ${item.enabled ? 'on' : ''}" role="switch" aria-checked="${item.enabled ? 'true' : 'false'}"
      title="${item.enabled ? '停用' : '启用'}${componentKindLabel(item.kind)}"
      data-action="component-toggle" data-kind="${h(item.kind)}" data-file="${h(item.filename)}"
      data-enabled="${item.enabled ? '0' : '1'}" ${disabled ? 'disabled' : ''}>
      <span></span>
    </button>
  </div>`;
}

function paintComponentSettings() {
  const box = $('#component-settings-body');
  if (!box) return;
  const s = state.components;
  const active = document.activeElement;
  const restoreSearch = active?.id === 'component-search';
  const cursor = restoreSearch ? active.selectionStart : 0;

  if (s.loading && !s.data) {
    box.innerHTML = `<div class="component-loading"><span class="spinner light"></span> 正在读取实例组件…</div>`;
    return;
  }
  if (s.error) {
    box.innerHTML = `<div class="component-error">${icon('alert', 20)}<div><strong>读取失败</strong><p>${h(s.error)}</p></div></div>`;
    hydrateIcons(box);
    return;
  }

  const data = s.data;
  if (!data) return;
  const categories = data.categories || {};
  const labels = data.labels || {};
  const tabs = ['mods', 'shaderpacks', 'resourcepacks'];
  const current = categories[s.tab] || [];
  const query = s.query.trim().toLowerCase();
  const items = current.filter((item) => !query || `${item.title || ''} ${item.filename || ''}`.toLowerCase().includes(query));
  const enabledCount = current.filter((item) => item.enabled).length;
  const hasShaderLoader = (categories.mods || []).some((item) => /iris|sodium|oculus|rubidium/i.test(item.filename || ''));
  const shaderLoaderHint = hasShaderLoader
    ? '已检测到光影加载器，可以直接在游戏内选择光影包。'
    : '安装 Iris + Sodium（Forge 使用 Oculus + Rubidium），之后才能在游戏内加载光影。';

  box.innerHTML = `
    ${data.running ? `<div class="notice warn">${icon('info', 16)}<span>实例正在运行。为避免文件被占用，组件切换暂时禁用；退出游戏后再修改，模组会在下次启动时生效。</span></div>` : ''}
    <div class="component-summary">
      <div><strong>${h(data.instance?.name || '实例')}</strong><span>${h(data.instance?.versionId || '')} · ${h(loaderInfo(data.instance?.loader).label)}</span></div>
      <span class="top-note"><span class="dot"></span> 已启用 ${enabledCount} / ${current.length}</span>
    </div>
    <div class="component-tabs">
      ${tabs.map((kind) => `<button class="component-tab ${s.tab === kind ? 'active' : ''}" data-action="component-tab" data-kind="${kind}">
        ${icon(componentKindIcon(kind), 14)} ${h(labels[kind] || componentKindLabel(kind))}
        <span class="count">${(categories[kind] || []).filter((item) => item.enabled).length} / ${(categories[kind] || []).length}</span>
      </button>`).join('')}
    </div>
    ${s.tab === 'mods' ? `<div class="shader-loader-callout mod-cleanup-callout">
      <span class="shader-loader-icon">${icon('trash', 18)}</span>
      <div><strong>重复 / 跨版本模组清理</strong><p>扫描同名 modId、重复 Fabric API 和明显不属于当前版本的 jar；确认后移到实例内的备份目录，不会直接删除。</p></div>
      <button class="btn btn-secondary btn-sm" data-action="mods-cleanup-preview" ${s.busy ? 'disabled' : ''}>${s.busy === 'cleanup' ? '<span class="spinner"></span> 扫描中' : `${icon('search', 12)} 扫描并清理`}</button>
    </div>` : ''}
    ${s.tab === 'shaderpacks' ? `<div class="shader-loader-callout">
      <span class="shader-loader-icon">${icon('sparkles', 18)}</span>
      <div><strong>光影加载器</strong><p>${h(shaderLoaderHint)}</p></div>
      <button class="btn ${hasShaderLoader ? 'btn-secondary' : 'btn-primary'} btn-sm" data-action="enable-shader-loader" ${s.busy ? 'disabled' : ''}>${s.busy === 'shader' ? '<span class="spinner"></span> 正在安装' : hasShaderLoader ? `${icon('refresh', 12)} 重新检测/安装` : `${icon('download', 12)} 启用光影加载器`}</button>
    </div>` : ''}
    <div class="component-toolbar">
      <div class="component-search-wrap">${icon('search', 14)}<input id="component-search" autocomplete="off" placeholder="搜索已下载的${h(labels[s.tab] || componentKindLabel(s.tab))}" value="${h(s.query)}"></div>
      <button class="icon-btn" title="刷新" data-action="component-refresh">${icon('refresh', 15)}</button>
    </div>
    <div class="component-list">
      ${items.length ? items.map((item) => componentRow(item, data)).join('') : `<div class="component-empty">
        <span class="component-empty-icon">${icon(componentKindIcon(s.tab), 26)}</span>
        <strong>${query ? '没有匹配的组件' : `还没有${h(labels[s.tab] || componentKindLabel(s.tab))}`}</strong>
        <p>${query ? '试试其他关键词。' : `把已下载的${s.tab === 'mods' ? '.jar 模组' : '.zip 文件'}放进实例的 ${h(s.tab === 'mods' ? 'mods' : s.tab)} 文件夹，或从模组市场安装。`}</p>
      </div>`}
    </div>
    <div class="notice info">${icon('info', 15)}<span>${s.tab === 'mods' ? '启用的模组会在下次启动游戏时加载；停用不会删除文件。' : '启用后文件会出现在对应菜单中，光影/资源包还需要在游戏内选择才会生效。'}</span></div>
  `;
  hydrateIcons(box);
  if (restoreSearch) {
    const input = $('#component-search');
    if (input) {
      input.focus();
      input.setSelectionRange(cursor, cursor);
    }
  }
}

async function loadComponentSettings() {
  const s = state.components;
  if (!s.instanceId) return;
  s.loading = true;
  s.error = '';
  paintComponentSettings();
  try {
    s.data = await api.invoke('components:list', s.instanceId);
  } catch (err) {
    s.error = err.message || String(err);
  } finally {
    s.loading = false;
    paintComponentSettings();
  }
}

async function previewModsCleanup() {
  const id = state.components.instanceId;
  if (!id || state.components.busy) return;
  state.components.busy = 'cleanup';
  paintComponentSettings();
  try {
    const plan = await api.invoke('mods:cleanup-preview', id);
    state.components.cleanupPlan = plan;
    if (!plan.remove?.length) {
      toast('没有需要清理的模组', '未发现重复或跨版本 jar', 'success', 5000);
      return;
    }
    openModal({
      title: '清理重复 / 跨版本模组',
      subtitle: `将移动 ${plan.remove.length} 个文件到实例内的备份目录，不会直接删除`,
      wide: true,
      body: `<div class="mod-cleanup-modal">
        <div class="notice warn">${icon('alert', 15)}<span>只处理当前实例的 mods 目录。移动后可在 <code>mods/.oasis-cleanup/</code> 中找回。</span></div>
        <div class="mod-cleanup-list">${plan.remove.map((item) => `<div class="mod-cleanup-row">
          <span class="mod-cleanup-icon">${icon('trash', 14)}</span>
          <div><strong>${h(item.title || item.filename)}</strong><p>${h(item.filename)}</p></div>
          <span class="chip amber">${h(item.reason)}</span>
        </div>`).join('')}</div>
        <p class="field-hint">保留：${plan.keep.length} 个模组。清理后建议重启游戏。</p>
      </div>`,
      footer: `<button class="btn btn-ghost" data-action="scan-close-modal">取消</button><button class="btn btn-danger" data-action="mods-cleanup-apply">${icon('trash', 13)} 确认清理</button>`,
    });
  } catch (err) {
    toast('扫描模组失败', cleanError(err), 'error', 9000);
  } finally {
    state.components.busy = '';
    paintComponentSettings();
  }
}

async function applyModsCleanup() {
  const id = state.components.instanceId;
  const plan = state.components.cleanupPlan;
  if (!id || !plan?.remove?.length || state.components.busy) return;
  state.components.busy = 'cleanup';
  try {
    const result = await api.invoke('mods:cleanup-apply', id);
    closeModal();
    state.components.cleanupPlan = null;
    toast('模组清理完成', `已移动 ${result.moved?.length || 0} 个文件到备份目录`, 'success', 8000);
    await loadComponentSettings();
  } catch (err) {
    toast('清理失败', cleanError(err), 'error', 9000);
  } finally {
    state.components.busy = '';
  }
}

async function enableShaderLoader() {
  const id = state.components.instanceId;
  if (!id || state.components.busy) return;
  state.components.busy = 'shader';
  paintComponentSettings();
  try {
    const result = await api.invoke('shaders:provision', id);
    if (result?.skipped) {
      toast('无需重复安装', result.reason || result.loader || '光影加载器已就绪', 'info', 6000);
    } else if (result?.ok) {
      toast('光影加载器安装完成', `${result.loader || 'Iris'} · 需要重启游戏生效`, 'success', 9000);
    } else {
      toast('部分光影加载器安装失败', (result?.errors || []).join('；') || '请查看任务详情', 'error', 10000);
    }
    await loadComponentSettings();
  } catch (err) {
    toast('启用光影加载器失败', cleanError(err), 'error', 9000);
  } finally {
    state.components.busy = '';
    paintComponentSettings();
  }
}

async function openComponentSettings(instanceId) {
  const instance = getInstance(instanceId);
  if (!instance) {
    toast('实例不存在', '', 'error');
    return;
  }
  state.components = {
    instanceId: instance.id,
    tab: 'mods',
    query: '',
    data: null,
    loading: true,
    error: '',
    busy: '',
  };
  openModal({
    title: `模组设置 · ${instance.name}`,
    subtitle: '选择该实例启用的模组、光影包和资源包',
    wide: true,
    body: `<div id="component-settings-body" class="component-body"><div class="component-loading"><span class="spinner light"></span> 正在读取实例组件…</div></div>`,
    footer: `<button class="btn btn-secondary" data-action="component-open-folder">${icon('folder', 14)} 打开组件目录</button><button class="btn btn-primary" data-modal-close>完成</button>`,
  });
  await loadComponentSettings();
}

async function toggleComponent(kind, filename, enabled) {
  const s = state.components;
  if (!s.instanceId || s.busy || s.data?.running) return;
  s.busy = `${kind}:${filename}`;
  paintComponentSettings();
  try {
    s.data = await api.invoke('components:toggle', {
      instanceId: s.instanceId,
      kind,
      filename,
      enabled,
    });
    const label = componentKindLabel(kind);
    toast(enabled ? `${label}已启用` : `${label}已停用`, filename, 'success', 3000);
  } catch (err) {
    toast('操作失败', err.message || String(err), 'error', 6000);
  } finally {
    s.busy = '';
    paintComponentSettings();
  }
}

// ==== LAN ====

function lanInstances() {
  return (state.boot?.library.instances || []).filter((item) => item.status === 'ready');
}

function getLanHostInstance() {
  return getInstance(state.lan.hostInstanceId) || getActiveInstance() || lanInstances()[0] || null;
}

function getLanGuestInstance() {
  return getInstance(state.lan.guestInstanceId) || getActiveInstance() || lanInstances()[0] || null;
}

function lanHostStatusHtml() {
  const host = state.lan.host;
  if (!host) {
    return `<div class="lan-status idle">
      <span class="lan-status-icon">${icon('radio', 18)}</span>
      <div><strong>等待创建房间...</strong><p>选择实例和存档后启动游戏，再在游戏内按 Esc → 对局域网开放。</p></div>
    </div>`;
  }
  if (host.status === 'starting') {
    return `<div class="lan-status waiting">
      <span class="lan-status-icon"><span class="spinner light"></span></span>
      <div><strong>正在启动游戏</strong><p>${h(host.instanceName)} · ${h(host.worldName || host.worldId || '手动选择存档')}</p></div>
    </div>`;
  }
  if (host.status === 'waiting') {
    return `<div class="lan-status waiting">
      <span class="lan-status-icon">${icon('radio', 18)}</span>
      <div><strong>等待你在游戏内开放局域网</strong><p>进入世界后按 <b>Esc</b> → <b>对局域网开放</b> → 选择模式并确认。启动器会自动读取端口并广播房间。</p>
        <div class="lan-port-fallback">
          <span>如果等待超过 10 秒：</span>
          <input class="input lan-port-input" id="lan-fallback-port" type="number" min="1" max="65535" placeholder="手动输入端口" value="${h(state.lan.fallbackPort)}">
          <button class="btn btn-secondary btn-sm" data-action="lan-use-port">使用端口</button>
        </div>
      </div>
    </div>`;
  }
  if (host.status === 'open') {
    const addresses = host.addresses?.length ? host.addresses : [];
    return `<div class="lan-status open">
      <span class="lan-status-icon">${icon('wifi', 18)}</span>
      <div>
        <strong>房间已开放 · 端口 ${host.port}</strong>
        <p>${h(host.instanceName)} · ${h(host.worldName || host.worldId || '当前世界')}</p>
        ${(() => {
          const preferred = addresses.find((item) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(item.address)) || addresses[0];
          return `<div class="lan-host-address">
            <input class="input" id="lan-host-address" readonly value="${h(preferred?.endpoint || '')}" placeholder="正在获取本机地址…" aria-label="主机地址">
            <button class="btn btn-primary btn-sm" data-action="lan-copy" data-text="${h(preferred?.endpoint || '')}" ${preferred ? '' : 'disabled'}>${icon('copy', 13)} 复制主机地址</button>
          </div>
          <div class="lan-address-list">
            ${addresses.length ? addresses.map((item) => `<button class="lan-address" data-action="lan-copy" data-text="${h(item.endpoint)}" title="复制地址">${icon('copy', 12)} <code>${h(item.endpoint)}</code></button>`).join('') : '<span class="form-note">正在获取本机地址…</span>'}
          </div>`;
        })()}
        <div class="lan-open-actions">
          <span class="form-note">客机可在「加入房间」中发现，或在 Minecraft 多人游戏中从局域网列表进入。</span>
          <button class="btn btn-primary btn-sm" type="button" data-social="invite-friends">${icon('userPlus', 13)} 邀请好友</button>
          <button class="btn btn-ghost btn-sm" data-action="lan-stop-host">${icon('x', 13)} 停止广播</button>
        </div>
        ${lanHostFriendsHtml()}
      </div>
    </div>`;
  }
  return `<div class="lan-status error">
    <span class="lan-status-icon">${icon('alert', 18)}</span>
    <div><strong>联机启动失败</strong><p>${h(host.error || '请查看游戏日志后重试')}</p>
      <button class="btn btn-secondary btn-sm" data-action="lan-stop-host">清除状态</button>
    </div>
  </div>`;
}

function offlineLanHostInstance() {
  return getLanHostInstance() || currentTargetInstance();
}

function offlineLanStatusChip(status) {
  if (!status) return '<span class="chip">读取中</span>';
  if (status.installed) return '<span class="chip green">已安装</span>';
  if (!status.supported) return '<span class="chip amber">原版不支持</span>';
  return `<span class="chip">未安装 · ${h(status.methodLabel || '模组')}</span>`;
}

function offlineLanModalBody() {
  const instance = offlineLanHostInstance();
  const data = state.offlineLan;
  const status = data.status;
  if (!instance) {
    return `<div class="notice warn">${icon('alert', 16)}<span>还没有可用的主机实例。请先创建或选择一个实例，再回来修复联机验证。</span></div>`;
  }
  if (data.loading && !status) {
    return `<div class="offline-lan-loading"><span class="spinner light"></span> 正在读取主机实例的模组状态…</div>`;
  }
  const installed = Boolean(status?.installed);
  const supported = Boolean(status?.supported);
  const method = status?.method || 'none';
  const methodLabel = status?.methodLabel || (method === 'lan-properties' ? 'LAN Server Properties' : method === 'offlinelan' ? 'OfflineLAN' : '');
  const server = data.serverResult;
  return `<div class="offline-lan-modal">
    <div class="offline-lan-head">
      <span class="offline-lan-head-icon">${icon('shield', 18)}</span>
      <div><strong>主机：${h(instance.name)}</strong><p>${h(instance.versionId)} · ${h(loaderInfo(instance.loader).label)} · 客机提示“无效会话”时使用</p></div>
      ${offlineLanStatusChip(status)}
    </div>
    <div class="notice info">${icon('info', 16)}<span>这个提示说明网络已经连通，但主机服务器在验证正版会话。客机使用离线账号时，需要主机侧关闭正版验证。</span></div>
    ${data.error ? `<div class="notice error">${icon('alert', 16)}<span>${h(data.error)}</span></div>` : ''}

    <section class="offline-lan-option">
      <div class="offline-lan-option-head">
        <span class="offline-lan-number">01</span>
        <div><strong>主机在游戏内「对局域网开放」</strong><p>${method === 'lan-properties' ? '给主机实例安装 LAN Server Properties，在开放局域网时关闭在线验证。客机不需要安装。' : '给主机实例安装 OfflineLAN，在开放局域网时关闭在线验证。客机不需要安装。'}</p></div>
      </div>
      ${!supported ? `<div class="notice warn">${icon('alert', 15)}<span>当前实例是 ${h(loaderInfo(instance.loader).label)}。原版没有关闭集成服务器正版验证的入口；请使用下面的「独立服务端」方式，或把世界迁移到 Fabric/Quilt/Forge/NeoForge 实例。</span></div>` : installed ? `
        <div class="offline-lan-installed">${icon('check', 15)} <strong>${h(methodLabel)} 已安装</strong>${status?.fabricApi ? ' · Fabric API 已就绪' : ''}${status?.versionNumber ? ` · v${h(status.versionNumber)}` : ''}</div>
        <ol class="offline-lan-steps">
          <li>完全退出主机游戏，重新启动实例。</li>
          <li>进入世界后按 <b>Esc</b> → <b>对局域网开放</b>。</li>
          ${method === 'lan-properties'
            ? '<li>打开 <b>LAN Server Properties</b> 的设置，把 <b>online-mode</b> 改为关闭。</li>'
            : '<li>在 OfflineLAN 的选项里确认关闭正版验证，再点“创建局域网世界”。</li>'}
          <li>客机重新加入；客机可以继续使用离线账号。</li>
        </ol>` : `
        <div class="offline-lan-actions">
          <button class="btn btn-primary btn-sm" data-action="offline-lan-install" ${data.busy ? 'disabled' : ''}>${data.busy === 'install' ? '<span class="spinner"></span> 正在安装' : `${icon('download', 13)} 安装离线局域网模组`}</button>
          <button class="btn btn-ghost btn-sm" data-action="offline-lan-refresh">${icon('refresh', 12)} 刷新状态</button>
        </div>
        <p class="offline-lan-hint">${method === 'lan-properties'
          ? '会安装 LAN Server Properties；安装完成后需要重启游戏。该模组目前只覆盖支持它的游戏版本，26.3 等新版本可能还没有兼容构建。'
          : '会安装 OfflineLAN 和它需要的 Fabric API；安装完成后需要重启游戏。Quilt 会以 Fabric 兼容模式加载。模组只对主机生效。'}</p>`}
    </section>

    <section class="offline-lan-option">
      <div class="offline-lan-option-head">
        <span class="offline-lan-number">02</span>
        <div><strong>主机使用独立服务端</strong><p>直接修改服务端的 <code>server.properties</code>，关闭正版验证和强制安全档案。</p></div>
      </div>
      <div class="offline-lan-actions">
        <button class="btn btn-secondary btn-sm" data-action="offline-lan-patch-server" ${data.busy ? 'disabled' : ''}>${data.busy === 'patch' ? '<span class="spinner"></span> 正在修改' : `${icon('file', 13)} 选择服务端目录并关闭验证`}</button>
      </div>
      ${server ? `<div class="offline-lan-result">
        <strong>${server.changed ? '已修改 server.properties' : 'server.properties 已经是离线配置'}</strong>
        <p><code>online-mode=false</code> · <code>enforce-secure-profile=false</code></p>
        <p class="offline-lan-path" title="${h(server.file)}">${h(server.file)}</p>
        <p class="offline-lan-path" title="${h(server.backup)}">原文件备份：${h(server.backup)}</p>
        <p>请完全停止服务端再重新启动；修改 <code>server.properties</code> 后不能用 <code>/reload</code> 生效。</p>
      </div>` : `<p class="offline-lan-hint">选择包含 <code>server.properties</code> 和 <code>server.jar</code> 的服务端根目录。启动器会先备份原文件，再写入离线配置。</p>`}
    </section>

    <div class="notice warn">${icon('alert', 16)}<span>关闭正版验证后，知道地址的人可以用任意用户名进入。请只和熟人联机，不要长期把服务端暴露到公网。</span></div>
  </div>`;
}

async function refreshOfflineLanStatus(instanceId = '') {
  const instance = instanceId ? getInstance(instanceId) : offlineLanHostInstance();
  if (!instance) {
    state.offlineLan.error = '还没有可用的主机实例';
    setModalBody(offlineLanModalBody());
    return;
  }
  state.offlineLan.loading = true;
  state.offlineLan.error = '';
  setModalBody(offlineLanModalBody());
  try {
    state.offlineLan.status = await api.invoke('offlineLan:status', instance.id);
  } catch (err) {
    state.offlineLan.error = cleanError(err);
  } finally {
    state.offlineLan.loading = false;
    setModalBody(offlineLanModalBody());
  }
}

async function openOfflineLanFix() {
  const instance = offlineLanHostInstance();
  if (!instance) {
    toast('还没有可用实例', '先创建或选择一个实例，再修复联机验证', 'info');
    return;
  }
  state.offlineLan = { status: null, loading: true, busy: '', error: '', serverResult: null };
  openModal({
    title: '关闭主机正版验证',
    subtitle: '修复客机加入时提示“登录失败：无效会话”',
    wide: true,
    body: offlineLanModalBody(),
    footer: `<button class="btn btn-ghost foot-left" data-action="offline-lan-refresh">${icon('refresh', 13)} 刷新状态</button><button class="btn btn-primary" data-action="scan-close-modal">关闭</button>`,
  });
  await refreshOfflineLanStatus(instance.id);
}

async function installOfflineLan() {
  const instance = offlineLanHostInstance();
  if (!instance || state.offlineLan.busy) return;
  state.offlineLan.busy = 'install';
  state.offlineLan.error = '';
  setModalBody(offlineLanModalBody());
  try {
    state.offlineLan.status = await api.invoke('offlineLan:install', instance.id);
    toast('离线局域网模组已安装', '重启主机游戏，在“对局域网开放”界面关闭正版验证后再创建房间', 'success', 12000);
  } catch (err) {
    state.offlineLan.error = cleanError(err);
    toast('安装离线局域网模组失败', cleanError(err), 'error', 9000);
  } finally {
    state.offlineLan.busy = '';
    setModalBody(offlineLanModalBody());
  }
}

async function patchOfflineLanServer() {
  if (state.offlineLan.busy) return;
  const folder = await api.invoke('app:pickDirectory', {
    title: '选择服务端根目录（包含 server.properties）',
    defaultPath: state.boot?.config?.gameDir || '',
  });
  if (!folder) return;
  state.offlineLan.busy = 'patch';
  state.offlineLan.error = '';
  setModalBody(offlineLanModalBody());
  try {
    state.offlineLan.serverResult = await api.invoke('offlineLan:patchServer', folder);
    toast('服务端正版验证已关闭', '请停止并重新启动服务端，修改才会生效', 'success', 12000);
  } catch (err) {
    state.offlineLan.error = cleanError(err);
    toast('修改服务端配置失败', cleanError(err), 'error', 9000);
  } finally {
    state.offlineLan.busy = '';
    setModalBody(offlineLanModalBody());
  }
}

async function oneClickPatchServer() {
  const folder = await api.invoke('app:pickDirectory', {
    title: '选择独立服务端根目录（包含 server.properties）',
    defaultPath: state.boot?.config?.gameDir || '',
  });
  if (!folder) return;
  try {
    const result = await api.invoke('offlineLan:patchServer', folder);
    toast('独立服务端正版验证已关闭', '请完全停止服务端后重新启动', 'success', 12000);
    openModal({
      title: '独立服务端已切换为离线验证',
      subtitle: '修改已写入 server.properties，并保留了原文件备份',
      body: `<div class="offline-lan-result">
        <strong>${result.changed ? '已修改 server.properties' : 'server.properties 已经是离线配置'}</strong>
        <p><code>online-mode=false</code> · <code>enforce-secure-profile=false</code></p>
        <p class="offline-lan-path" title="${h(result.file)}">${h(result.file)}</p>
        <p class="offline-lan-path" title="${h(result.backup)}">原文件备份：${h(result.backup)}</p>
        <p>修改 <code>server.properties</code> 后不能用 <code>/reload</code> 生效，请完全停止服务端再重新启动。</p>
      </div>`,
      footer: `<button class="btn btn-primary" data-action="scan-close-modal">知道了</button>`,
    });
  } catch (err) {
    toast('修改独立服务端失败', cleanError(err), 'error', 9000);
  }
}

function shareHostInstance() {
  const list = state.boot?.library?.instances || [];
  return list.find((item) => item.id === state.share.instanceId && item.status === 'ready')
    || list.find((item) => item.id === state.boot?.library?.activeInstanceId && item.status === 'ready')
    || list.find((item) => item.status === 'ready')
    || null;
}

function shareTargetInstance() {
  const list = state.boot?.library?.instances || [];
  return list.find((item) => item.id === state.share.targetInstanceId && item.status === 'ready')
    || list.find((item) => item.id === state.boot?.library?.activeInstanceId && item.status === 'ready')
    || list.find((item) => item.status === 'ready')
    || null;
}

function shareKindCount(files, kind) {
  return (files || []).filter((file) => file.kind === kind).length;
}

function shareKindsHtml() {
  const kinds = [
    ['mods', '模组', 'layers'],
    ['resourcepacks', '资源包', 'folder'],
    ['shaderpacks', '光影', 'sparkles'],
    ['skins', '皮肤', 'user'],
  ];
  return `<div class="share-kind-grid">${kinds.map(([kind, label, iconName]) => `<label class="share-kind ${state.share.kinds.includes(kind) ? 'checked' : ''}">
    <input type="checkbox" data-share-kind="${kind}" ${state.share.kinds.includes(kind) ? 'checked' : ''}>
    <span class="share-kind-icon">${icon(iconName, 15)}</span>
    <span><strong>${label}</strong><small>${kind === 'skins' ? '全局皮肤库' : '当前实例'}</small></span>
  </label>`).join('')}</div>`;
}

function sharePanelHtml() {
  const data = state.share;
  const current = data.state || {};
  const active = current.share;
  const shares = current.shares || [];
  const hostInstance = shareHostInstance();
  const target = shareTargetInstance();
  const instances = (state.boot?.library?.instances || []).filter((item) => item.status === 'ready');
  const instanceOptions = (selected) => instances.map((item) => `<option value="${h(item.id)}" ${item.id === selected ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)}</option>`).join('');
  return `<div class="page-enter share-page">
    <div class="page-head">
      <div class="page-head-copy"><div class="eyebrow">LAN Resources</div><h1 class="page-title">共享资源</h1><p class="page-subtitle">通过局域网把存档、模组、资源包、光影和皮肤直接发给朋友，不经过外网。</p></div>
      <div class="page-actions"><button class="btn btn-secondary" data-action="share-refresh">${icon('refresh', 14)} 刷新</button></div>
    </div>
    <div class="share-layout">
      <section class="panel share-panel">
        <div class="settings-head"><span class="head-icon">${icon('arrowUpRight', 16)}</span><div><h3>共享我的资源</h3><p>主机选择实例和资源分类，局域网内其他启动器会自动发现</p></div><span class="chip ${active ? 'green' : ''}" style="margin-left:auto">${active ? '共享中' : '未共享'}</span></div>
        <div class="share-panel-body">
          ${active ? `<div class="share-active">
            <span class="share-active-icon">${icon('folder', 20)}</span>
            <div><strong>${h(active.instanceName)}</strong><p>${active.kinds.map((kind) => KINDS_LABEL[kind] || kind).join(' · ')} · ${active.files.length} 个文件</p></div>
            <span class="chip green">${active.addresses?.[0] || ''}</span>
          </div>
          <div class="share-file-list">${active.files.slice(0, 8).map((file) => `<div><span class="chip">${h(KINDS_LABEL[file.kind] || file.kind)}</span><span>${h(file.name)}</span><em>${formatCacheSize(file.size)}</em></div>`).join('')}${active.files.length > 8 ? `<p>还有 ${active.files.length - 8} 个文件</p>` : ''}</div>
          <button class="btn btn-danger btn-sm" data-action="share-stop">${icon('stop', 12)} 停止共享</button>` : `<div class="field"><label for="share-host-instance">共享哪个实例</label><select class="select" id="share-host-instance">${instanceOptions(hostInstance?.id)}</select></div>
          ${shareKindsHtml()}
          <button class="btn btn-primary" data-action="share-start" ${data.busy || !hostInstance ? 'disabled' : ''}>${data.busy === 'start' ? '<span class="spinner"></span> 正在准备' : `${icon('wifi', 14)} 开始共享资源`}</button>
          `}
        </div>
      </section>
      <section class="panel share-panel">
        <div class="settings-head"><span class="head-icon">${icon('download', 16)}</span><div><h3>局域网资源</h3><p>选择资源类型，从房主处下载到你的实例</p></div><span class="chip" style="margin-left:auto">${shares.length} 个来源</span></div>
        <div class="share-panel-body">
          <div class="field"><label for="share-target-instance">下载到</label><select class="select" id="share-target-instance">${instanceOptions(target?.id)}</select></div>
          ${shares.length ? `<div class="share-remote-list">${shares.map((share) => `<div class="share-remote">
            <div class="share-remote-head"><strong>${h(share.owner || share.hostName)}</strong><span>${h(share.instanceName || '实例')}</span></div>
            <div class="share-remote-actions">${['mods', 'resourcepacks', 'shaderpacks', 'skins'].map((kind) => {
              const count = shareKindCount(share.files, kind);
              return count ? `<button class="btn btn-secondary btn-xs" data-action="share-download" data-key="${h(share.key)}" data-kind="${kind}" ${data.busy ? 'disabled' : ''}>${icon('download', 11)} ${KINDS_LABEL[kind]} ${count}</button>` : '';
            }).join('')}</div>
          </div>`).join('')}</div>` : `<div class="share-empty">${icon('wifi', 24)}<strong>正在搜索局域网资源…</strong><p>请确认房主已经点击「开始共享资源」，并连接同一 Wi-Fi 或热点。</p></div>`}
          <p class="share-hint">已存在且 SHA1 相同的文件会直接跳过，避免重复传输。</p>
        </div>
      </section>
    </div>
    <div class="share-save-section">${saveSharePanelHtml()}</div>
  </div>`;
}

const KINDS_LABEL = { mods: '模组', resourcepacks: '资源包', shaderpacks: '光影', skins: '皮肤' };

function paintSharePanel() {
  if (state.route !== 'share') return;
  $('#view').innerHTML = sharePanelHtml();
  hydrateIcons($('#view'));
  const panel = $('#save-share-panel');
  if (panel) panel.dataset.signature = saveShareSignature();
}

async function refreshResourceShare(force = false) {
  if (state.share.loading && !force) return;
  state.share.loading = true;
  try {
    state.share.state = await api.invoke('resourcesShare:state');
  } catch (err) {
    toast('读取资源共享失败', err.message || String(err), 'error');
  } finally {
    state.share.loading = false;
    paintSharePanel();
  }
}
