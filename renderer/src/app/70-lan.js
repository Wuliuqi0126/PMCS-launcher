function lanNetworkRoles() {
  const host = state.lan.host?.active ? state.lan.host : null;
  const guest = state.lan.guestActive || null;
  return {
    host,
    guest,
    labels: [host ? '主机' : '', guest ? '客机' : ''].filter(Boolean),
    active: Boolean(host || guest),
  };
}

function lanNetworkCardHtml() {
  const roles = lanNetworkRoles();
  const name = state.network?.name || '正在检测网络…';
  const count = state.network?.count || 1;
  const badges = roles.labels.map((label) => `<span class="lan-network-role ${label === '主机' ? 'host' : 'guest'}">当前为${label}</span>`).join('');
  return `<button class="lan-network-card ${roles.active ? 'active' : ''}" type="button" data-action="open-network-info" title="查看当前网络和联机状态">
    <span class="lan-network-icon">${icon('wifi', 15)}</span>
    <span class="lan-network-copy"><small>当前网络</small><strong>${h(name)}</strong></span>
    ${badges || '<span class="lan-network-role idle">未联机</span>'}
    <span class="lan-network-count">${count} 人</span>
    ${icon('chevronRight', 14)}
  </button>`;
}

function renderLanRoute() {
  const instances = lanInstances();
  if (!state.lan.hostInstanceId || !instances.some((item) => item.id === state.lan.hostInstanceId)) {
    state.lan.hostInstanceId = getActiveInstance()?.id && instances.some((item) => item.id === getActiveInstance().id)
      ? getActiveInstance().id
      : instances[0]?.id || '';
  }
  if (!state.lan.guestInstanceId || !instances.some((item) => item.id === state.lan.guestInstanceId)) {
    state.lan.guestInstanceId = state.lan.hostInstanceId || instances[0]?.id || '';
  }
  const host = getLanHostInstance();
  const guest = getLanGuestInstance();
  const hostBusy = state.lan.hostBusy;
  const hostActive = Boolean(state.lan.host?.active);

  $('#view').innerHTML = `<div class="page-enter">
    <div class="page-head">
      <div class="page-head-copy">
        <div class="eyebrow">Play Together</div>
        <h1 class="page-title">联机游玩</h1>
        <p class="page-subtitle">局域网、IPv6、Tailscale 和 playit 都可以让朋友加入同一个世界。</p>
      </div>
      <div class="page-actions">
        <span class="top-note"><span class="dot"></span> 自动发现端口 ${h(state.lan.discoveryError ? '不可用' : '24454')}</span>
        <button class="btn btn-ghost" data-action="lan-guide">${icon('info', 15)} 完整联机指引</button>
        <button class="btn btn-secondary" data-action="lan-refresh">${icon('refresh', 15)} 刷新</button>
      </div>
    </div>
    ${lanNetworkCardHtml()}
    <section class="lan-mode-section lan-mode-lan">
    <div class="lan-mode-head"><span class="head-icon">${icon('wifi', 16)}</span><div><h2>局域网联机</h2><p>同一 Wi-Fi、路由器或热点下的设备，无需公网 IP</p></div></div>
    ${!instances.length ? `<div class="lan-grid">
      <section class="panel lan-panel">
        <div class="settings-head"><span class="head-icon">${icon('plus', 16)}</span><div><h3>先创建实例</h3><p>没有实例也可以搜索局域网房间，但需要实例才能加入</p></div></div>
        <div class="lan-body">
          <div class="empty-state compact"><div class="empty-icon">${icon('wifi', 26)}</div><h3>还没有可联机的实例</h3><p>先创建一个已安装完成的原版、Fabric、Quilt、Forge 或 NeoForge 实例。</p><div class="empty-actions"><button class="btn btn-primary" data-action="open-create">${icon('plus', 15)} 创建实例</button></div></div>
        </div>
      </section>
      <section class="panel lan-panel">
        <div class="settings-head"><span class="head-icon">${icon('users', 16)}</span><div><h3>加入房间</h3><p>仍会扫描当前网络内的所有房间；创建实例后即可检查并加入</p></div><span class="chip" style="margin-left:auto">${(state.lan.rooms || []).length} 个房间</span></div>
        <div class="lan-body">
          <div class="lan-scan-head"><span class="top-note"><span class="dot"></span> ${state.lan.discoveryError ? '自动发现不可用' : '自动扫描中'}</span><button class="btn btn-ghost btn-sm" data-action="lan-refresh-rooms" ${state.lan.scanning ? 'disabled' : ''}>${state.lan.scanning ? '<span class="spinner"></span>' : `${icon('refresh', 12)} 刷新`}</button></div>
          <div id="lan-rooms">${lanRoomsHtml()}</div>
          <p class="field-hint">创建实例后，选择它作为加入实例即可检查版本和模组并加入。</p>
        </div>
      </section>
    </div>` : `<div class="lan-grid">
      <section class="panel lan-panel">
        <div class="settings-head"><span class="head-icon">${icon('radio', 16)}</span><div><h3>创建房间</h3><p>由一台设备作为主机，进入存档后开放局域网</p></div></div>
        <div class="lan-body">
          <div class="form-grid">
            <div class="field">
              <label for="lan-host-instance">主机实例</label>
              <select class="select" id="lan-host-instance" ${hostActive ? 'disabled' : ''}>
                ${instances.map((item) => `<option value="${h(item.id)}" ${item.id === host?.id ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)} · ${h(loaderInfo(item.loader).label)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="lan-world">要联机的存档</label>
              <select class="select" id="lan-world" ${hostActive ? 'disabled' : ''}>
                ${state.lan.worldsLoading ? '<option value="">正在读取存档…</option>' : state.lan.worlds.length ? state.lan.worlds.map((world) => `<option value="${h(world.id)}" ${world.id === state.lan.worldId ? 'selected' : ''}>${h(world.name)}</option>`).join('') : '<option value="">启动后手动进入世界</option>'}
              </select>
            </div>
          </div>
          <div class="lan-actions">
            ${hostActive
              ? `<button class="btn btn-danger" data-action="lan-exit-host" ${hostBusy ? 'disabled' : ''}>${hostBusy ? '<span class="spinner"></span> 正在退出' : `${icon('stop', 15)} 退出当前存档并退出连接`}</button>`
              : `<button class="btn btn-primary" data-action="lan-start" ${hostBusy ? 'disabled' : ''}>${hostBusy ? '<span class="spinner"></span> 正在启动' : `${icon('play', 15)} 进入存档并准备联机`}</button>`}
            <button class="btn btn-secondary" data-action="lan-refresh-worlds" ${hostActive ? 'disabled' : ''}>${icon('refresh', 13)} 刷新存档</button>
            <button class="btn btn-ghost" data-action="lan-open-saves">${icon('folder', 13)} 打开存档目录</button>
          </div>
          <ol class="lan-steps">
            <li><span>1</span>点击上方按钮，启动器会直接进入所选存档（旧版本可能需要手动选择世界）。</li>
            <li><span>2</span>进入世界后按 <b>Esc</b>，点击 <b>对局域网开放</b>。</li>
            <li><span>3</span>选择游戏模式，点击 <b>创建局域网世界</b>。</li>
            <li><span>4</span>启动器会自动读取端口并广播房间，等待客机加入。</li>
          </ol>
          <div class="lan-offline-fix lan-tip-box">
            <div class="lan-tip-label">${icon('info', 14)} 提示</div>
            <div class="lan-tip-actions">
              <button class="btn btn-ghost btn-sm" type="button" data-action="offline-lan-fix">${icon('shield', 13)} 客机提示“无效会话”？关闭主机正版验证</button>
              <button class="btn btn-ghost btn-sm" type="button" data-action="lan-patch-server">${icon('file', 13)} 一键改独立服务端</button>
            </div>
          </div>
          <button class="lan-guide-link" data-action="lan-guide">${icon('info', 13)} 第一次联机？查看完整步骤和防火墙排查</button>
          <div id="lan-host-status">${lanHostStatusHtml()}</div>
          <div class="notice info">${icon('info', 16)}<span>主机和客机必须使用相同的 Minecraft 版本与加载器（模组也需一致）。如果客机无法连接，请在 Windows 防火墙中允许 Java / Minecraft 的专用网络访问。</span></div>
        </div>
      </section>

      <section class="panel lan-panel">
        <div class="settings-head"><span class="head-icon">${icon('users', 16)}</span><div><h3>加入房间</h3><p>自动扫描同一局域网内由 PMCS launcher 广播的房间</p></div></div>
        <div class="lan-body">
          <div class="field">
            <label for="lan-guest-instance">用于加入的实例</label>
            <select class="select" id="lan-guest-instance">
              ${instances.map((item) => `<option value="${h(item.id)}" ${item.id === guest?.id ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)} · ${h(loaderInfo(item.loader).label)}</option>`).join('')}
            </select>
            <div class="field-hint" id="lan-guest-hint">${guest ? `当前：${h(guest.versionId)} · ${h(loaderInfo(guest.loader).label)}` : ''}</div>
          </div>
          <div class="lan-scan-head"><span class="top-note"><span class="dot"></span> ${state.lan.discoveryError ? '自动发现不可用' : '自动扫描中'}</span><span class="faint">${(state.lan.rooms || []).length} 个房间</span><button class="btn btn-ghost btn-sm" data-action="lan-refresh-rooms" ${state.lan.scanning ? 'disabled' : ''}>${state.lan.scanning ? '<span class="spinner"></span>' : `${icon('refresh', 12)} 刷新`}</button></div>
          <div id="lan-rooms">${lanRoomsHtml()}</div>
          <div class="lan-manual">
            <label for="lan-manual-address">手动输入主机地址</label>
            <div class="input-row">
              <input class="input" id="lan-manual-address" placeholder="例如 192.168.1.23:54321" value="${h(state.lan.manualAddress)}" autocomplete="off">
              <button class="btn btn-secondary" data-action="lan-join-manual">${icon('arrowRight', 14)} 加入</button>
            </div>
            <div class="field-hint">地址来自主机「房间已开放」卡片；端口是 Minecraft 对局域网开放时显示的端口，不是 25565。</div>
          </div>
        </div>
      </section>
    </div>`}
    </section>
    <a class="panel share-entry-link" href="#/share">
      <span class="head-icon">${icon('folder', 16)}</span>
      <div><strong>共享资源</strong><p>共享存档、模组、资源包、光影和皮肤，或从局域网其他启动器下载。</p></div>
      ${icon('chevronRight', 16)}
    </a>
    <section class="lan-mode-section lan-mode-public">
      <div class="lan-mode-head"><span class="head-icon">${icon('globe', 16)}</span><div><h2>公网联机</h2><p>安全密钥或 IPv6 直连，适合不在同一网络的玩家</p></div></div>
      ${ipv6PanelHtml()}
      <button class="panel share-entry-link tunnel-entry" data-action="open-tunnel-methods">
        <span class="head-icon">${icon('globe', 16)}</span>
        <div><strong>无法联机？尝试隧道方式吧！</strong><p>Tailscale 私有网络 / playit.gg 公网隧道，适合没有公网 IPv6 或端口无法映射的情况</p></div>
        ${icon('chevronRight', 16)}
      </button>
    </section>
  </div>`;
  state.lan.roomSignature = '';
  state.lan.hostSignature = JSON.stringify(state.lan.host || null);
  hydrateIcons($('#view'));
  paintLanRooms(true);
  if (!state.invite.status) refreshInvite();
  if (!state.ipv6.status || state.ipv6.status.port !== ipv6Port()) refreshIpv6();
  if (!state.tailscale.initialized && !state.tailscale.loading) refreshTailscale();
  if (!state.playit.initialized && !state.playit.loading) refreshPlayit();
  if (!state.lan.loading && (!state.lan.initialized || Date.now() - (state.lan.lastScanAt || 0) > 1500)) refreshLanState();
  loadSaveShareSaves().then(() => refreshSaveShareState()).catch(() => {});
  startLanScan();
  startIntegrationWatch();
  if (host && state.lan.worldsInstanceId !== host.id && !state.lan.worldsLoading) {
    loadLanWorlds();
  }
}

async function ensureOfflineLanForHost(instance) {
  try {
    const result = await api.invoke('offlineLan:ensure', instance.id);
    if (result?.installedNow) {
      toast('已自动准备离线局域网支持', `${result.methodLabel || '模组'} 已安装，启动游戏后生效`, 'success', 7000);
    } else if (result?.configUpdated) {
      toast('已自动关闭 LAN Server Properties 的正版验证', '打开局域网时会默认使用离线模式', 'success', 7000);
    }
    return result;
  } catch (err) {
    toast('自动准备离线局域网失败', `${cleanError(err)}；将按当前配置启动`, 'error', 9000);
    return null;
  }
}

async function startLanHost() {
  if (state.lan.hostBusy) return;
  const instance = getLanHostInstance();
  if (!instance) return toast('请选择主机实例', '', 'error');
  if (state.lan.host?.active) return toast('房间已经在运行', '请先停止当前广播', 'info');
  state.lan.hostBusy = true;
  renderLanRoute();
  try {
    await ensureOfflineLanForHost(instance);
    const result = await api.invoke('lan:hostStart', {
      instanceId: instance.id,
      worldId: state.lan.worldId || '',
    });
    state.lan.host = result.host || state.lan.host;
    state.lan.addresses = result.addresses || state.lan.addresses;
    try {
      const running = await api.invoke('launch:running');
      state.running = new Map((running || []).map((item) => [item.instanceId, item]));
    } catch (_) { /* state will update on game events */ }
    state.lan.hostBusy = false;
    if (state.route === 'lan') renderLanRoute();
    toast('游戏启动中', state.lan.worldId ? '进入世界后按 Esc → 对局域网开放' : '请在游戏中选择世界，然后按 Esc → 对局域网开放', 'info', 7000);
  } catch (err) {
    state.lan.hostBusy = false;
    if (state.route === 'lan') renderLanRoute();
    toast('启动联机失败', err.message || String(err), 'error', 8000);
  }
}

async function exitLanHost() {
  const host = state.lan.host;
  const instanceId = host?.instanceId || getLanHostInstance()?.id;
  const answer = await confirmDialog({
    title: '退出当前存档并退出连接',
    message: '确定要退出当前存档并关闭局域网联机吗？未保存的游戏进度可能会丢失。',
    confirmText: '退出并结束游戏',
    danger: true,
  });
  if (!answer.confirmed) return;
  state.lan.hostBusy = true;
  try {
    await api.invoke('lan:stopHost');
    if (instanceId && isRunning(instanceId)) await api.invoke('launch:kill', instanceId);
    state.lan.host = null;
    state.lan.addresses = [];
    state.lan.fallbackPort = '';
    toast('已退出联机', '当前存档和游戏进程已结束', 'success', 6000);
  } catch (err) {
    toast('退出联机失败', err.message || String(err), 'error', 8000);
  } finally {
    state.lan.hostBusy = false;
    if (state.route === 'lan') renderLanRoute();
    else renderRoute();
  }
}

async function stopLanHost() {
  try {
    await api.invoke('lan:stopHost');
    state.lan.host = null;
    state.lan.fallbackPort = '';
    if (state.route === 'lan') renderLanRoute();
    toast('已停止局域网广播', '游戏进程不会被关闭', 'info');
  } catch (err) {
    toast('停止广播失败', err.message || String(err), 'error');
  }
}

async function useLanPort() {
  const value = Number(state.lan.fallbackPort || $('#lan-fallback-port')?.value);
  if (!Number.isInteger(value) || value < 1 || value > 65535) return toast('端口无效', '请输入游戏中对局域网开放时显示的端口', 'error');
  try {
    const result = await api.invoke('lan:setPort', value);
    state.lan.host = result.host || state.lan.host;
    state.lan.addresses = result.addresses || state.lan.addresses;
    updateLanHostStatus();
    paintLanRooms(true);
    toast('房间已开放', `端口 ${value}`, 'success');
  } catch (err) {
    toast('设置端口失败', err.message || String(err), 'error');
  }
}

function lanPreflightLoaderLabel(loader) {
  return loaderInfo(loader || 'vanilla').label || loader || '原版';
}

function lanPreflightItemHtml(item, severity) {
  const badge = severity === 'blocking' ? '必须处理' : severity === 'warning' ? '警告' : '提示';
  const iconName = severity === 'blocking' ? 'alert' : 'info';
  return `<div class="lan-preflight-item ${severity}">
    <span class="lan-preflight-dot">${icon(iconName, 13)}</span>
    <div class="lan-preflight-copy">
      <strong>${h(item.title || '配置差异')}<span class="chip ${severity === 'blocking' ? 'red' : severity === 'warning' ? 'amber' : 'blue'}">${badge}</span></strong>
      <p>${h(item.message || '')}</p>
    </div>
  </div>`;
}

function lanPreflightHtml(check) {
  const busy = check.busy || '';
  const modMissing = (check.blocking || []).filter((item) => item.action === 'download-mod');
  const manualMissing = (check.blocking || []).filter((item) => item.action === 'manual-mod');
  const needsInstance = (check.blocking || []).some((item) => item.action === 'create-instance');
  const ready = check.canJoin && !busy;
  return `<div class="lan-preflight">
    <div class="lan-preflight-hero ${check.canJoin ? 'ok' : 'blocked'}">
      <span class="lan-preflight-hero-icon">${icon(check.canJoin ? 'check' : 'alert', 19)}</span>
      <div>
        <strong>${check.canJoin ? '可以进入房间' : '需要先补齐配置'}</strong>
        <p>${check.canJoin ? '发现一些不影响进入的差异，确认后仍可加入。' : '下面标记为“必须处理”的内容需要先下载或调整。'}</p>
      </div>
    </div>
    <div class="lan-preflight-compare">
      <div><small>主机</small><strong>${h(check.host?.instanceName || check.host?.name || '房间')}</strong><span>${h(check.host?.version || '未知版本')} · ${h(lanPreflightLoaderLabel(check.host?.loader))}${check.host?.modCount ? ` · ${check.host.modCount} 个模组` : ''}</span></div>
      <span class="lan-preflight-vs">VS</span>
      <div><small>本机实例</small><strong>${h(check.local?.name || '')}</strong><span>${h(check.local?.version || '')} · ${h(lanPreflightLoaderLabel(check.local?.loader))}${check.local?.modCount ? ` · ${check.local.modCount} 个模组` : ''}</span></div>
    </div>
    ${(check.blocking || []).length ? `<div class="lan-preflight-section">
      <div class="lan-preflight-title">必须处理 <span>${check.blocking.length}</span></div>
      ${check.blocking.map((item) => lanPreflightItemHtml(item, 'blocking')).join('')}
    </div>` : ''}
    ${(check.warnings || []).length ? `<div class="lan-preflight-section">
      <div class="lan-preflight-title warning">警告 <span>${check.warnings.length}</span></div>
      ${check.warnings.slice(0, 8).map((item) => lanPreflightItemHtml(item, 'warning')).join('')}
      ${check.warnings.length > 8 ? `<div class="lan-preflight-more">还有 ${check.warnings.length - 8} 条警告未展开</div>` : ''}
    </div>` : ''}
    ${(check.info || []).length ? `<div class="lan-preflight-section">
      <div class="lan-preflight-title info">提示 <span>${check.info.length}</span></div>
      ${check.info.slice(0, 6).map((item) => lanPreflightItemHtml(item, 'info')).join('')}
      ${check.info.length > 6 ? `<div class="lan-preflight-more">还有 ${check.info.length - 6} 条提示未展开</div>` : ''}
    </div>` : ''}
    ${check.error ? `<div class="notice error">${icon('alert', 14)}<span>${h(check.error)}</span></div>` : ''}
    ${busy ? `<div class="lan-preflight-busy"><span class="spinner"></span><div><strong>${busy === 'create' ? '正在创建匹配实例…' : '正在下载缺失内容…'}</strong><p>下载进度可以在右下角任务卡片查看，完成后会自动重新检测。</p></div></div>` : ''}
    ${check.hostResource?.names?.length ? `<div class="lan-download-options">
      <div class="lan-download-title">从主机下载资源</div>
      <label><input type="checkbox" id="lan-dl-shader-loader" ${check.hostResource.shaderMods?.length ? 'checked' : 'disabled'}> 光影加载器${check.hostResource.shaderMods?.length ? `（${check.hostResource.shaderMods.length}）` : '（主机未共享）'}</label>
      <label><input type="checkbox" id="lan-dl-shaderpacks" ${check.hostResource.shaderpacks?.length ? 'checked' : 'disabled'}> 光影包${check.hostResource.shaderpacks?.length ? `（${check.hostResource.shaderpacks.length}）` : ''}</label>
      <label><input type="checkbox" id="lan-dl-resourcepacks" ${check.hostResource.resourcepacks?.length ? '' : 'disabled'}> 资源包${check.hostResource.resourcepacks?.length ? `（${check.hostResource.resourcepacks.length}）` : ''}</label>
      <span class="lan-download-note">必装模组会一并补齐；光影加载器和光影包只影响画面，可不下载。</span>
    </div>` : ''}
    <div class="lan-entry-choices">
      <div class="lan-entry-choice ${ready ? 'recommended' : ''}">
        <div class="lan-entry-choice-head">${icon('box', 15)}<strong>从已有实例中选择</strong>${ready ? '<span class="chip green">最接近</span>' : `<span class="chip amber">${check.blocking?.length || 0} 项差异</span>`}</div>
        <select class="select" id="lan-preflight-instance">
          ${(check.candidates?.length ? check.candidates : [{ instanceId: check.local.id, name: check.local.name, check }]).map((item) => `<option value="${h(item.instanceId)}" ${item.instanceId === check.local.id ? 'selected' : ''}>${h(item.name)} · ${h(item.check.local?.version || '')} · ${h(lanPreflightLoaderLabel(item.check.local?.loader))}${item.check.canJoin ? ' · 可进入' : ` · ${item.check.blocking?.length || 0} 项差异`}</option>`).join('')}
        </select>
        <p>${ready ? '该实例与主机配置最接近，可直接进入。' : `仍需处理：${(check.blocking || []).slice(0, 3).map((item) => item.title || item.kind).join('、')}${(check.blocking || []).length > 3 ? ' 等' : ''}`}</p>
      </div>
      <div class="lan-entry-choice">
        <div class="lan-entry-choice-head">${icon('plus', 15)}<strong>创建全新实例并加入</strong></div>
        <p>自动使用主机版本、加载器和必需模组，可自定义实例名称。</p>
        <button class="btn btn-primary btn-sm" data-action="lan-preflight-create-new">${icon('plus', 13)} 创建并配置</button>
      </div>
    </div>
    <div class="lan-preflight-actions">
      ${ready ? `<button class="btn btn-primary" data-action="lan-preflight-join">${icon('play', 13)} 仍然加入房间</button>` : ''}
      ${check.hostResource?.names?.length && !busy ? `<button class="btn btn-primary" data-action="lan-preflight-download-host">${icon('wifi', 13)} 从房主局域网补齐资源（${check.hostResource.names.length}）</button>` : ''}
      ${modMissing.length && !busy ? `<button class="btn btn-primary" data-action="lan-preflight-download">${icon('download', 13)} 下载缺失内容${modMissing.length ? `（${modMissing.length}）` : ''}</button>` : ''}
      ${needsInstance && !busy ? `<button class="btn btn-primary" data-action="lan-preflight-create">${icon('download', 13)} 创建匹配实例并下载</button>` : ''}
      ${manualMissing.length && !busy ? `<button class="btn btn-secondary" data-action="lan-preflight-open-mods">${icon('folder', 13)} 打开本机 mods 目录</button>` : ''}
      <button class="btn btn-ghost" data-action="scan-close-modal" ${busy ? 'disabled' : ''}>取消</button>
    </div>
    <p class="lan-preflight-footnote">资源包、光影包、额外的客户端模组等差异只作为提示，不会阻止进入。</p>
  </div>`;
}

async function inspectLanRoom(roomKey, host, port) {
  if (state.lan.preflightBusy) return;
  const instance = getLanGuestInstance();
  if (!instance) return toast('请选择加入实例', '', 'error');
  state.lan.preflightBusy = true;
  paintLanRooms(true);
  try {
    let check;
    let candidates = [];
    if (roomKey) {
      const ready = (state.boot.library.instances || []).filter((item) => item.status === 'ready').slice(0, 8);
      for (const item of ready) {
        try {
          const result = await api.invoke('lan:preflight', { roomKey, instanceId: item.id });
          candidates.push({ instanceId: item.id, name: item.name, check: result });
        } catch (_) { /* skip broken instance */ }
      }
      candidates.sort((a, b) => {
        const score = (value) => (value.canJoin ? 0 : 1000) + (value.blocking?.length || 0) * 10 + (value.warnings?.length || 0);
        return score(a.check) - score(b.check);
      });
      check = candidates[0]?.check || await api.invoke('lan:preflight', { roomKey, instanceId: instance.id });
    } else {
      check = {
        canJoin: true,
        blocking: [],
        warnings: [{ kind: 'manual-address', title: '手动地址', message: '手动输入的地址无法读取房主模组清单，进入后如果掉线请核对版本和模组' }],
        info: [],
        host: { name: '手动地址', instanceName: `${host}:${port}`, version: '未知', loader: 'vanilla', modCount: 0, mods: [] },
        local: { id: instance.id, name: instance.name, version: instance.versionId, loader: instance.loader, loaderVersion: instance.loaderVersion || '', modCount: 0 },
      };
    }
    state.lan.preflightCandidates = candidates;
    state.lan.preflight = { ...check, candidates, roomKey, address: host, port: Number(port), busy: '', error: '' };
    openModal({
      title: '加入房间前检查',
      subtitle: '选择已有实例，或创建全新实例并加入',
      wide: true,
      body: lanPreflightHtml(state.lan.preflight),
      footer: `<button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
    });
  } catch (err) {
    toast('配置检查失败', err.message || String(err), 'error', 9000);
  } finally {
    state.lan.preflightBusy = false;
    paintLanRooms(true);
  }
}

async function switchLanPreflightInstance(instanceId) {
  const check = state.lan.preflight;
  if (!check || check.busy) return;
  const candidate = (state.lan.preflightCandidates || []).find((item) => item.instanceId === instanceId);
  if (!candidate) return;
  state.lan.preflight = {
    ...candidate.check,
    candidates: state.lan.preflightCandidates,
    roomKey: check.roomKey,
    address: check.address,
    port: check.port,
    busy: '',
    error: '',
  };
  state.lan.guestInstanceId = instanceId;
  setModalBody(lanPreflightHtml(state.lan.preflight));
}

async function performLanJoin(check) {
  if (!check || state.lan.joinBusy) return;
  state.lan.joinBusy = true;
  paintLanRooms(true);
  try {
    await api.invoke('lan:join', {
      instanceId: check.local.id,
      host: check.address,
      port: Number(check.port),
      roomKey: check.roomKey,
      force: true,
    });
    state.lan.guestActive = { address: check.address, port: Number(check.port), instanceId: check.local.id, at: Date.now() };
    closeModal();
    toast('正在加入房间', `${check.address}:${check.port}`, 'success', 5000);
  } catch (err) {
    check.error = err.message || String(err);
    setModalBody(lanPreflightHtml(check));
    toast('加入失败', check.error, 'error', 9000);
  } finally {
    state.lan.joinBusy = false;
    paintLanRooms(true);
  }
}

async function refreshLanPreflightCheck(check, instanceId = check.local.id) {
  if (check.remote) {
    const fresh = await api.invoke('lan:inspectRemote', {
      host: check.address,
      port: check.port,
      instanceId,
      secret: check.secret || '',
    });
    return { ...fresh, roomKey: '', address: check.address, port: check.port, remote: true, secret: check.secret || '', busy: '', error: check.error || '' };
  }
  const fresh = await api.invoke('lan:preflight', { roomKey: check.roomKey, instanceId });
  return { ...fresh, roomKey: check.roomKey, address: check.address, port: check.port, busy: '', error: check.error || '' };
}

async function downloadLanPreflight() {
  const check = state.lan.preflight;
  if (!check || check.busy) return;
  const items = check.blocking.filter((item) => item.action === 'download-mod' && item.mod?.projectId);
  if (!items.length) return;
  check.busy = 'download';
  check.error = '';
  setModalBody(lanPreflightHtml(check));
  const errors = [];
  for (const item of items) {
    try {
      await api.invoke('mods:install', {
        instanceId: check.local.id,
        projectId: item.mod.projectId,
        source: item.mod.source || 'modrinth',
        module: 'mods',
      });
      if (item.kind === 'mod-disabled') {
        try {
          await api.invoke('components:toggle', { instanceId: check.local.id, kind: 'mods', filename: item.mod.filename, enabled: true });
        } catch (_) { /* preflight will report it again */ }
      }
    } catch (err) {
      errors.push(`${item.title}: ${cleanError(err)}`);
    }
  }
  check.busy = '';
  if (errors.length) check.error = errors.join('；');
  try {
    state.lan.preflight = await refreshLanPreflightCheck(check);
    setModalBody(lanPreflightHtml(state.lan.preflight));
  } catch (err) {
    check.error = cleanError(err);
    setModalBody(lanPreflightHtml(check));
  }
}

async function downloadLanPreflightFromHost() {
  const check = state.lan.preflight;
  if (!check?.hostResource?.names?.length || check.busy) return;
  check.busy = 'download';
  check.error = '';
  setModalBody(lanPreflightHtml(check));
  try {
    const hostResource = check.hostResource;
    const allGroups = hostResource.groups || { mods: hostResource.names };
    const groups = {};
    const requiredMods = hostResource.requiredMods
      || (allGroups.mods || []).filter((name) => !/(^|[-_.])(iris|sodium|oculus|rubidium)([-_.]|$)/i.test(String(name || '')));
    const shaderMods = hostResource.shaderMods || (allGroups.mods || []).filter((name) => /(^|[-_.])(iris|sodium|oculus|rubidium)([-_.]|$)/i.test(String(name || '')));
    const mods = [...new Set([...requiredMods, ...(($('#lan-dl-shader-loader')?.checked ?? true) ? shaderMods : [])])];
    if (mods.length) groups.mods = mods;
    if (($('#lan-dl-shaderpacks')?.checked ?? true) && hostResource.shaderpacks?.length) groups.shaderpacks = hostResource.shaderpacks;
    if ($('#lan-dl-resourcepacks')?.checked && hostResource.resourcepacks?.length) groups.resourcepacks = hostResource.resourcepacks;
    if (!Object.keys(groups).length) {
      for (const [kind, names] of Object.entries(allGroups)) groups[kind] = names;
    }
    let downloaded = 0;
    let skipped = 0;
    const failed = [];
    for (const [kind, names] of Object.entries(groups)) {
      if (!names?.length) continue;
      const result = await api.invoke('resourcesShare:download', {
        shareKey: check.hostResource.key,
        instanceId: check.local.id,
        kind,
        names,
      });
      downloaded += Number(result.downloaded) || 0;
      skipped += Number(result.skipped) || 0;
      for (const item of result.failed || []) failed.push({ kind, ...item });
    }
    const failedText = failed.length ? `，${failed.length} 个失败` : '';
    toast('已从房主补齐资源', `新增 ${downloaded} 个，跳过 ${skipped} 个${failedText}`, failed.length ? 'error' : 'success', 8000);
    state.lan.preflight = await refreshLanPreflightCheck(check);
    setModalBody(lanPreflightHtml(state.lan.preflight));
  } catch (err) {
    check.busy = '';
    check.error = cleanError(err);
    setModalBody(lanPreflightHtml(check));
    toast('从房主下载失败', check.error, 'error', 9000);
  }
}

async function waitForLanInstance(instanceId, timeoutMs = 8 * 60 * 1000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const boot = await api.invoke('app:bootstrap');
    const instance = (boot.library?.instances || []).find((item) => item.id === instanceId);
    if (instance?.status === 'ready') return instance;
    if (instance?.status === 'error') throw new Error(instance.lastError || '匹配实例安装失败，请到实例管理修复');
    await new Promise((resolve) => setTimeout(resolve, 1200));
  }
  throw new Error('匹配实例安装超时，请到实例管理查看进度');
}

function openCreateLanJoinInstance() {
  const check = state.lan.preflight;
  if (!check?.host?.version) return toast('主机版本未知', '请刷新房间后重试', 'error');
  const host = check.host;
  const mods = (host.mods || []).filter((item) => item.enabled !== false);
  const defaultName = `${host.instanceName || host.name || '联机'} · ${host.version} ${lanPreflightLoaderLabel(host.loader)}`;
  openModal({
    title: '创建全新实例并加入',
    subtitle: '自动使用主机的版本、加载器和必需模组',
    wide: true,
    body: `<div class="lan-create-join">
      <div class="field"><label for="lan-new-name">实例名称</label><input class="input" id="lan-new-name" maxlength="40" value="${h(defaultName)}"></div>
      <div class="lan-create-meta"><span class="chip">${h(host.version)}</span><span class="chip">${h(lanPreflightLoaderLabel(host.loader))}</span><span class="chip">${mods.length} 个模组</span></div>
      <label class="checkbox-row"><input type="checkbox" id="lan-new-install-mods" checked> 安装主机要求的全部必需模组</label>
      ${mods.length ? `<div class="lan-create-mod-list">${mods.slice(0, 12).map((mod) => `<label><input type="checkbox" data-lan-host-mod="${h(mod.filename)}" checked> ${h(mod.title || mod.filename)}</label>`).join('')}${mods.length > 12 ? `<span class="field-hint">还有 ${mods.length - 12} 个模组会按主机配置一起安装</span>` : ''}</div>` : '<p class="field-hint">主机没有提供可读取的模组清单。</p>'}
      <div class="notice info">${icon('info', 14)}<span>创建完成后会自动下载缺失资源；下载完成后自动重新检测，进入可联机页面。</span></div>
    </div>`,
    footer: `<button class="btn btn-ghost" data-action="lan-create-join-cancel">取消</button><button class="btn btn-primary" data-action="lan-create-join-submit">${icon('plus', 13)} 创建并配置</button>`,
  });
}

async function createLanJoinInstance() {
  const check = state.lan.preflight;
  if (!check || state.lan.createBusy) return;
  state.lan.createBusy = true;
  try {
    const name = String($('#lan-new-name')?.value || '').trim() || `PMCS · ${check.host.version}`;
    const installMods = Boolean($('#lan-new-install-mods')?.checked);
    const selected = installMods ? [...document.querySelectorAll('[data-lan-host-mod]:checked')].map((el) => el.dataset.lanHostMod) : [];
    const instance = await api.invoke('instances:create', {
      name,
      versionId: check.host.version,
      loader: check.host.loader || 'vanilla',
      loaderVersion: check.host.loaderVersion || '',
    });
    state.lan.guestInstanceId = instance.id;
    closeModal();
    toast('正在创建实例', '游戏文件安装完成后会自动补齐模组', 'info', 6000);
    await waitForLanInstance(instance.id);
    if (installMods && selected.length) {
      let downloaded = 0;
      if (check.hostResource?.key) {
        const result = await api.invoke('resourcesShare:download', {
          shareKey: check.hostResource.key,
          instanceId: instance.id,
          kind: 'mods',
          names: selected,
        });
        downloaded = result.downloaded || 0;
      } else {
        for (const filename of selected) {
          const mod = (check.host.mods || []).find((item) => item.filename === filename);
          if (!mod?.projectId) continue;
          try {
            await api.invoke('mods:install', { instanceId: instance.id, projectId: mod.projectId, source: mod.source || 'modrinth', module: 'mods' });
            downloaded += 1;
          } catch (_) { /* preflight will show remaining */ }
        }
      }
      if (downloaded) toast('已补齐主机模组', `${downloaded} 个文件`, 'success', 5000);
    }
    state.lan.preflight = await refreshLanPreflightCheck(check, instance.id);
    state.lan.preflight.candidates = [];
    openModal({
      title: '加入房间前检查',
      subtitle: '新实例已创建，差异会自动刷新',
      wide: true,
      body: lanPreflightHtml(state.lan.preflight),
      footer: `<button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
    });
    if (state.lan.preflight.canJoin) toast('新实例已可进入', '点击「仍然加入房间」开始联机', 'success', 7000);
  } catch (err) {
    toast('创建联机实例失败', cleanError(err), 'error', 9000);
  } finally {
    state.lan.createBusy = false;
  }
}

async function createLanMatchingInstance() {
  const check = state.lan.preflight;
  if (!check || check.busy) return;
  const host = check.host || {};
  check.busy = 'create';
  check.error = '';
  setModalBody(lanPreflightHtml(check));
  try {
    const name = `PMCS · ${host.version || 'Minecraft'} ${lanPreflightLoaderLabel(host.loader)}`;
    const instance = await api.invoke('instances:create', {
      name,
      versionId: host.version,
      loader: host.loader || 'vanilla',
      loaderVersion: host.loaderVersion || '',
    });
    state.lan.guestInstanceId = instance.id;
    await waitForLanInstance(instance.id);
    state.lan.preflight = await refreshLanPreflightCheck(check, instance.id);
    setModalBody(lanPreflightHtml(state.lan.preflight));
    toast('匹配实例已就绪', `${instance.name}`, 'success', 6000);
  } catch (err) {
    check.error = cleanError(err);
    check.busy = '';
    setModalBody(lanPreflightHtml(check));
  }
}

async function joinLanRoom(roomKey, host, port) {
  await inspectLanRoom(roomKey, host, port);
}

async function joinLanManual() {
  const raw = String(state.lan.manualAddress || $('#lan-manual-address')?.value || '').trim();
  const match = raw.match(/^\[?([0-9a-fA-F:]+)\]?:(\d{1,5})$/) || raw.match(/^([A-Za-z0-9.-]+):(\d{1,5})$/);
  if (!match) return toast('地址格式不正确', '请使用 IPv4:端口 或 [IPv6]:端口，例如 192.168.1.23:54321', 'error');
  try {
    await openRemotePreflight(match[1], Number(match[2]), '远程房间');
  } catch (err) {
    toast('无法读取主机配置，将直接加入', cleanError(err), 'error', 8000);
    await joinLanRoom('', match[1], Number(match[2]));
  }
}

async function copyLanText(text) {
  const value = String(text || '').trim();
  if (!value) {
    toast('还没有可复制的主机地址', '等待启动器读取到局域网端口后重试', 'info', 5000);
    return;
  }
  try {
    await Promise.resolve(api.writeClipboard(value));
    toast('主机地址已复制', value, 'success', 2800);
  } catch (err) {
    try {
      await navigator.clipboard.writeText(value);
      toast('主机地址已复制', value, 'success', 2800);
    } catch (_) {
      const input = $('#lan-host-address');
      if (input) { input.focus(); input.select(); }
      toast('自动复制失败', '地址已选中，请按 Ctrl+C 复制', 'error', 6000);
    }
  }
}

// ==== SETTINGS / ACCOUNT ====

function sourceTestSummary() {
  const test = state.sourceTest;
  if (!test) return '自动模式会并行测试官方、BMCLAPI、FastMinecraftMirror 三个下载源，选择最快的源，约需 6–12 秒。';
  if (test.loading) return '正在测试下载速度，请稍候…';
  if (test.error) return `测速失败：${test.error}`;
  const sources = test.sources || test;
  const labels = { official: '官方', bmclapi: 'BMCLAPI', fmm: 'FastMinecraftMirror' };
  const recommended = labels[test.recommended] || '官方';
  const parts = Object.keys(labels).map((key) => `${labels[key]} ${sourceSpeedText(sources[key])}`);
  return `${parts.join(' · ')} · 建议：${recommended}${test.current === 'auto' ? ` · 当前自动使用：${test.activeLabel || recommended}` : ''}`;
}

