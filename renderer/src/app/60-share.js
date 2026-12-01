function renderShareRoute() {
  paintSharePanel();
  refreshResourceShare();
  if (!state.saveShare.loaded) loadSaveShareSaves();
  refreshSaveShareState();
}

async function startResourceShare() {
  const instance = shareHostInstance();
  if (!instance || state.share.busy) return;
  if (!state.share.kinds.length) return toast('请选择资源类型', '至少勾选一类资源', 'info');
  state.share.busy = 'start';
  paintSharePanel();
  try {
    state.share.state = await api.invoke('resourcesShare:start', { instanceId: instance.id, kinds: state.share.kinds });
    toast('资源共享已开始', '同一局域网中的启动器会自动发现', 'success', 7000);
  } catch (err) {
    toast('开始共享失败', cleanError(err), 'error', 9000);
  } finally {
    state.share.busy = '';
    paintSharePanel();
  }
}

async function stopResourceShare() {
  if (state.share.busy) return;
  try {
    state.share.state = await api.invoke('resourcesShare:stop');
    toast('已停止资源共享', '', 'info');
  } catch (err) {
    toast('停止共享失败', cleanError(err), 'error');
  }
  paintSharePanel();
}

async function downloadSharedResource(key, kind) {
  const target = shareTargetInstance();
  if (!target) return toast('请选择下载目标实例', '', 'info');
  if (state.share.busy) return;
  state.share.busy = 'download';
  paintSharePanel();
  try {
    const result = await api.invoke('resourcesShare:download', { shareKey: key, instanceId: target.id, kind, names: [] });
    const failed = result.failed?.length ? `，${result.failed.length} 个失败` : '';
    toast('资源下载完成', `新增 ${result.downloaded} 个，跳过 ${result.skipped} 个${failed}`, result.failed?.length ? 'error' : 'success', 8000);
  } catch (err) {
    toast('下载资源失败', cleanError(err), 'error', 9000);
  } finally {
    state.share.busy = '';
    paintSharePanel();
  }
}

function saveShareTargetInstance() {
  const list = state.boot?.library?.instances || [];
  return list.find((item) => item.id === state.saveShare.targetInstanceId && item.status === 'ready')
    || getLanGuestInstance()
    || list.find((item) => item.id === state.boot?.library?.activeInstanceId && item.status === 'ready')
    || list.find((item) => item.status === 'ready')
    || null;
}

function saveShareSaveOptions() {
  const saves = state.saveShare.saves || [];
  return saves.map((save) => {
    const label = [save.source === 'shared' ? `共享 · 来自 ${save.sharedFrom || '其他玩家'}` : save.instanceName, save.name, timeAgo(save.lastPlayed), formatCacheSize(save.size)]
      .filter(Boolean).join(' · ');
    return `<option value="${h(save.path)}" ${save.path === state.saveShare.saveId ? 'selected' : ''}>${h(label)}</option>`;
  }).join('');
}

function saveSharePanelHtml() {
  const data = state.saveShare;
  const status = data.state;
  const sharing = Boolean(status?.active && status.share);
  const shares = Array.isArray(status?.shares) ? status.shares : [];
  const saves = data.saves || [];
  const target = saveShareTargetInstance();
  const targetOptions = (state.boot?.library?.instances || [])
    .filter((item) => item.status === 'ready')
    .map((item) => `<option value="${h(item.id)}" ${item.id === target?.id ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)}</option>`)
    .join('');
  const active = status?.share;
  return `<section class="panel save-share-panel" id="save-share-panel">
    <div class="settings-head">
      <span class="head-icon">${icon('save', 16)}</span>
      <div><h3>局域网共享存档</h3><p>把一段存档直接发给同一局域网里的玩家，或接收别人共享的存档</p></div>
      <span class="chip ${sharing ? 'green' : ''}" style="margin-left:auto">${sharing ? '共享中' : `识别到 ${saves.length} 个存档`}</span>
      <button class="btn btn-ghost btn-sm" data-action="save-share-refresh" ${data.loading ? 'disabled' : ''}>${data.loading ? '<span class="spinner"></span>' : `${icon('refresh', 12)} 刷新`}</button>
    </div>

    <div class="save-share-body">
      <div class="save-share-grid">
        <section class="save-share-column">
          <div class="save-share-column-head">${icon('arrowUpRight', 14)}<strong>共享我的存档</strong><span>主机</span></div>
          ${sharing ? `<div class="save-share-active">
            ${active.save?.icon ? `<img class="save-share-icon" src="${h(active.save.icon)}" alt="">` : `<span class="save-share-icon placeholder">${icon('save', 18)}</span>`}
            <div class="save-share-active-copy">
              <strong>${h(active.save?.name || '存档')}</strong>
              <p>${h(active.save?.instanceName || '游戏目录')} · ${formatCacheSize(active.save?.size || 0)}</p>
            </div>
            <span class="chip green">共享中</span>
          </div>
          <div class="save-share-address">
            ${active.addresses?.length ? `<code>${h(active.addresses[0])}</code><button class="icon-btn" data-action="lan-copy" data-text="${h(active.addresses[0])}" title="复制共享地址">${icon('copy', 14)}</button>` : '<span class="save-share-hint">正在获取本机地址…</span>'}
          </div>
          <p class="save-share-hint">同一 Wi-Fi/热点下的 PMCS launcher 会自动发现这段存档；客机也可以从下方列表选择并下载。共享前建议先退出该世界，避免复制到正在写入的存档文件。</p>
          <div class="save-share-actions"><button class="btn btn-danger btn-sm" data-action="save-share-stop">${icon('stop', 12)} 停止共享</button></div>` : `<div class="save-share-form">
            <label for="save-share-save">选择要共享的存档</label>
            ${saves.length ? `<div class="select-wrap"><select class="select" id="save-share-save">${saveShareSaveOptions()}</select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>` : `<div class="save-share-empty">${data.loading ? '<span class="spinner light"></span> 正在识别本机存档…' : '没有识别到存档。先进入一次世界，或检查实例的 saves 目录。'}</div>`}
            <button class="btn btn-primary btn-sm" data-action="save-share-start" ${!saves.length || data.busy ? 'disabled' : ''}>${data.busy === 'start' ? '<span class="spinner"></span> 正在启动共享' : `${icon('wifi', 13)} 开始共享存档`}</button>
            <p class="save-share-hint">共享期间请保持启动器运行；关闭启动器会自动停止共享。</p>
          </div>`}
        </section>

        <section class="save-share-column">
          <div class="save-share-column-head">${icon('download', 14)}<strong>接收共享存档</strong><span>客机</span></div>
          ${shares.length ? `<div class="save-share-discovered">${shares.map((share) => `<div class="save-share-row">
            <span class="save-share-row-icon">${icon('save', 16)}</span>
            <div class="save-share-row-copy">
              <strong>${h(share.save?.name || '未命名存档')}<span class="chip blue">共享</span></strong>
              <p>来源：<b>${h(share.sender || share.hostName || 'PMCS launcher')}</b> · ${formatCacheSize(share.save?.size || 0)}${share.sharedAt ? ` · 共享于 ${timeAgo(share.sharedAt)}` : ''}${share.senderHost ? ` · 主机 ${h(share.senderHost)}` : ''}</p>
            </div>
            <button class="btn btn-primary btn-sm" data-action="save-share-download" data-key="${h(share.key)}" ${data.busy ? 'disabled' : ''}>${data.busy === 'download' ? '<span class="spinner"></span>' : `${icon('download', 12)} 下载`}</button>
          </div>`).join('')}</div>` : `<div class="save-share-empty">${state.saveShare.loading ? '<span class="spinner light"></span> 正在扫描局域网共享…' : '暂时没有发现共享存档。请确认主机已开始共享，并且两台设备在同一个局域网。'}</div>`}
          <div class="save-share-target">
            <label for="save-share-target">下载后导入到</label>
            ${targetOptions ? `<div class="select-wrap"><select class="select" id="save-share-target">${targetOptions}</select><span class="select-arrow">${icon('chevronDown', 13)}</span></div>` : '<span class="save-share-hint">还没有已就绪的实例</span>'}
          </div>
          <p class="save-share-hint">下载会显示在右下角任务卡片；导入时如果同名存档已存在，会自动添加序号，不会覆盖原存档。</p>
        </section>
      </div>
      ${data.error ? `<div class="notice error">${icon('alert', 15)}<span>${h(data.error)}</span></div>` : ''}
      <div class="save-share-note">${icon('info', 14)}<span>存档共享只在当前局域网内广播和传输，不经过外网。需要允许 Windows 防火墙的 TCP 24455 与 UDP 24456；不要在同名存档上强制覆盖。</span></div>
    </div>
  </section>`;
}

function saveShareSignature() {
  const data = state.saveShare;
  return JSON.stringify({
    active: Boolean(data.state?.active),
    share: data.state?.share?.save?.path || data.state?.share?.save?.id || '',
    shares: (data.state?.shares || []).map((item) => `${item.key}:${item.save?.name}`),
    saves: (data.saves || []).map((item) => `${item.path}:${item.name}:${item.source}:${item.sharedFrom}:${item.downloadedAt}`),
    saveId: data.saveId,
    target: data.targetInstanceId,
    busy: data.busy,
    error: data.error,
  });
}

function paintSaveSharePanel(force = false) {
  const panel = $('#save-share-panel');
  if (!panel) return;
  const signature = saveShareSignature();
  if (!force && panel.dataset.signature === signature) return;
  panel.outerHTML = saveSharePanelHtml();
  const next = $('#save-share-panel');
  if (next) next.dataset.signature = signature;
  hydrateIcons($('#view'));
}

async function loadSaveShareSaves(force = false) {
  const data = state.saveShare;
  if (data.loading) return;
  if (!force && data.loadedAt && Date.now() - data.loadedAt < 12000) return;
  data.loading = true;
  try {
    data.saves = await api.invoke('saves:list') || [];
    data.loadedAt = Date.now();
    if (!data.saves.some((item) => item.path === data.saveId)) data.saveId = data.saves[0]?.path || '';
    const target = saveShareTargetInstance();
    if (target) data.targetInstanceId = target.id;
    data.error = '';
  } catch (err) {
    data.error = cleanError(err);
  } finally {
    data.loading = false;
    paintSaveSharePanel(true);
  }
}

async function refreshSaveShareState() {
  if (state.saveShare.loading) return;
  state.saveShare.loading = true;
  try {
    state.saveShare.state = await api.invoke('saves:state');
    state.saveShare.error = '';
  } catch (err) {
    state.saveShare.error = cleanError(err);
  } finally {
    state.saveShare.loading = false;
    if (state.route === 'lan' || state.route === 'share') paintSaveSharePanel();
  }
}

async function startSaveShare() {
  const data = state.saveShare;
  if (data.busy) return;
  const selected = $('#save-share-save')?.value || data.saveId;
  const save = data.saves.find((item) => item.path === selected);
  if (!save) {
    toast('请选择要共享的存档', '启动器还没有识别到存档', 'info');
    return;
  }
  data.busy = 'start';
  data.error = '';
  paintSaveSharePanel(true);
  try {
    data.state = await api.invoke('saves:shareStart', {
      instanceId: save.instanceId,
      saveId: save.id,
      savePath: save.path,
    });
    data.saveId = save.path;
    toast('存档共享已开始', '同一局域网的客机会自动发现；保持启动器运行', 'success', 8000);
  } catch (err) {
    data.error = cleanError(err);
    toast('开始共享失败', data.error, 'error', 9000);
  } finally {
    data.busy = '';
    paintSaveSharePanel(true);
  }
}

async function stopSaveShare() {
  const data = state.saveShare;
  if (data.busy) return;
  data.busy = 'stop';
  paintSaveSharePanel(true);
  try {
    data.state = await api.invoke('saves:shareStop');
    toast('已停止共享存档', '', 'info');
  } catch (err) {
    data.error = cleanError(err);
    toast('停止共享失败', data.error, 'error');
  } finally {
    data.busy = '';
    paintSaveSharePanel(true);
  }
}

function saveDownloadDefaultName(share) {
  const host = share?.save?.multiplayerHost || share?.sender || share?.hostName || '主机';
  const now = new Date();
  const stamp = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}`;
  return `${host}（${stamp}）共享存档`;
}

async function downloadSharedSave(key) {
  const data = state.saveShare;
  const shares = state.saveShare.state?.shares || data.shares || [];
  const share = shares.find((item) => item.key === key);
  if (!share) return toast('共享存档已失效', '请刷新后重试', 'error');
  const instances = (state.boot.library.instances || []).filter((item) => item.status === 'ready');
  const preferredId = share.save?.multiplayer ? (state.boot.config.lastLanInstanceId || state.lan.guestInstanceId) : '';
  const target = instances.find((item) => item.id === preferredId)
    || instances.find((item) => item.id === data.targetInstanceId)
    || instances[0];
  if (!target) return toast('请先创建实例', '需要一个已经安装完成的实例', 'info');
  const defaultName = share.save?.multiplayer ? saveDownloadDefaultName(share) : (share.save?.name || '共享存档');
  openModal({
    title: '导入共享存档',
    subtitle: share.save?.multiplayer ? '检测到这是联机游玩过的存档，已默认选择最近联机实例' : '选择导入实例和存档名称',
    body: `<div class="lan-create-join">
      <div class="field"><label for="save-download-name">存档名称</label><input class="input" id="save-download-name" maxlength="60" value="${h(defaultName)}"></div>
      <div class="field"><label for="save-download-instance">导入到实例</label><select class="select" id="save-download-instance">${instances.map((item) => `<option value="${h(item.id)}" ${item.id === target.id ? 'selected' : ''}>${h(item.name)} · ${h(item.versionId)} · ${h(loaderInfo(item.loader).label)}</option>`).join('')}</select></div>
      ${share.save?.multiplayer ? `<div class="notice info">${icon('info', 14)}<span>主机 ${h(share.save.multiplayerHost || share.sender || '')} 曾用这个存档联机，默认导入到最近联机实例。</span></div>` : ''}
      <p class="field-hint">如果同名存档已存在，会自动添加序号，不会覆盖。</p>
    </div>`,
    footer: `<button class="btn btn-ghost" data-action="scan-close-modal">取消</button><button class="btn btn-primary" data-action="save-download-confirm" data-key="${h(key)}">${icon('download', 13)} 开始导入</button>`,
  });
}

async function confirmSaveDownload(key) {
  const data = state.saveShare;
  if (data.busy) return;
  const instanceId = $('#save-download-instance')?.value || '';
  const name = String($('#save-download-name')?.value || '').trim();
  if (!instanceId) return toast('请选择导入实例', '', 'info');
  data.targetInstanceId = instanceId;
  data.busy = 'download';
  data.error = '';
  closeModal();
  paintSaveSharePanel(true);
  try {
    const result = await api.invoke('saves:download', { instanceId, key, name });
    toast('共享存档已导入', `${name || result.worldName || result.name}${result.sharedFrom ? ` · 来自 ${result.sharedFrom}` : ''}`, 'success', 9000);
    await loadSaveShareSaves(true);
    await refreshSaveShareState();
  } catch (err) {
    data.error = cleanError(err);
    toast('下载共享存档失败', data.error, 'error', 9000);
  } finally {
    data.busy = '';
    paintSaveSharePanel(true);
  }
}

function lanRoomCompatible(room) {
  const guest = getLanGuestInstance();
  return Boolean(guest && guest.status === 'ready');
}

function lanLatencyInfo(room) {
  if (room.source === 'minecraft' && !room.latencyMs) return { label: 'LAN 广播', color: 'blue' };
  if (!room.latencyMs) return { label: '测速中', color: '' };
  if (room.latencyMs < 30) return { label: `${room.latencyMs} ms · 极佳`, color: 'green' };
  if (room.latencyMs < 80) return { label: `${room.latencyMs} ms · 良好`, color: 'green' };
  if (room.latencyMs < 150) return { label: `${room.latencyMs} ms · 一般`, color: 'amber' };
  return { label: `${room.latencyMs} ms · 较慢`, color: 'red' };
}

function lanRoomsHtml() {
  const rooms = state.lan.rooms || [];
  const guest = getLanGuestInstance();
  if (state.lan.discoveryError) {
    return `<div class="notice error">${icon('alert', 16)}<span>${h(state.lan.discoveryError)}。仍可在下方手动输入主机地址加入。</span></div>`;
  }
  if (!rooms.length) {
    return `<div class="lan-scan-empty">
      <span class="lan-scan-radar">${icon('radio', 28)}</span>
      <strong>正在扫描局域网房间…</strong>
      <p>请确认主机已经启动并在游戏内开放局域网，所有设备连接同一 Wi-Fi 或热点。</p>
      <button class="btn btn-ghost btn-sm" data-action="lan-guide">${icon('info', 13)} 查看联机指引</button>
    </div>`;
  }
  return `<div class="lan-room-list">${rooms.map((room) => {
    const compatible = lanRoomCompatible(room);
    const versionLabel = [room.version, room.loader ? loaderInfo(room.loader).label : ''].filter(Boolean).join(' · ') || '版本未知';
    const lat = lanLatencyInfo(room);
    const title = String(room.name || '未命名世界').replace(/^\[PMCS\]\s*/i, '');
    return `<div class="lan-room ${compatible ? '' : 'incompatible'}">
      <span class="lan-room-icon">${icon(room.source === 'minecraft' ? 'box' : 'wifi', 17)}</span>
      <div class="lan-room-copy">
        <strong>${h(title)}${room.source === 'minecraft' ? '<span class="chip blue">Minecraft</span>' : ''}</strong>
        <span>机主 ${h(room.owner || '未知')} · 版本 ${h(room.version || '未知')} · ${h(loaderInfo(room.loader).label)}</span>
        <span class="lan-room-address">存档 ${h(title)} · <code>${h(room.ip)}:${h(room.port)}</code></span>
      </div>
      <div class="lan-room-action">
        <span class="chip ${lat.color}" title="网络延迟">${icon('activity', 10)} ${h(lat.label)}</span>
        ${room.modCount ? `<span class="chip" title="主机启用的模组数量">${room.modCount} 个模组</span>` : ''}
        ${!room.hasConfig && !room.configOversize ? `<span class="chip red" title="旧版主机没有提供模组清单">仅版本检查</span>` : ''}
        <button class="btn btn-sm ${compatible ? 'btn-primary' : 'btn-secondary'}" data-action="lan-join-room" data-key="${h(room.key)}" data-host="${h(room.ip)}" data-port="${h(room.port)}" ${compatible && !state.lan.joinBusy && !state.lan.preflightBusy ? '' : 'disabled'}>${state.lan.joinBusy || state.lan.preflightBusy ? '<span class="spinner"></span>' : `${icon('play', 12)} 检查并加入`}</button>
      </div>
    </div>`;
  }).join('')}</div>`;
}

function lanRoomsSignature() {
  return JSON.stringify({
    rooms: (state.lan.rooms || []).map((room) => `${room.key}:${room.name}:${room.owner || ''}:${room.version}:${room.loader}:${room.modCount || 0}:${room.hasConfig ? 1 : 0}:${room.latencyMs || 0}:${room.source || ''}`),
    guest: getLanGuestInstance()?.id || '',
    error: state.lan.discoveryError,
    busy: `${state.lan.joinBusy}:${state.lan.preflightBusy}`,
  });
}

function paintLanRooms(force = false) {
  const box = $('#lan-rooms');
  if (!box) return;
  const signature = lanRoomsSignature();
  if (!force && signature === state.lan.roomSignature && box.innerHTML) return;
  state.lan.roomSignature = signature;
  box.innerHTML = lanRoomsHtml();
  hydrateIcons(box);
}

function updateLanHostStatus() {
  const box = $('#lan-host-status');
  if (!box) return;
  const signature = JSON.stringify(state.lan.host || null);
  if (signature === state.lan.hostSignature && box.innerHTML) return;
  state.lan.hostSignature = signature;
  box.innerHTML = lanHostStatusHtml();
  hydrateIcons(box);
}

async function refreshLanState() {
  if (state.lan.loading) return;
  state.lan.loading = true;
  try {
    const data = await api.invoke('lan:state');
    state.lan.rooms = data.rooms || [];
    state.lan.host = data.host || null;
    state.lan.addresses = data.addresses || [];
    state.lan.discoveryError = data.discoveryError || '';
    state.lan.initialized = true;
    state.lan.lastScanAt = Date.now();
    if (state.route === 'lan') {
      updateLanHostStatus();
      paintLanRooms(true);
    }
  } catch (err) {
    toast('读取联机状态失败', err.message || String(err), 'error');
  } finally {
    state.lan.loading = false;
  }
}

async function loadLanWorlds() {
  const instance = getLanHostInstance();
  if (!instance) {
    state.lan.worlds = [];
    state.lan.worldsInstanceId = '';
    return;
  }
  state.lan.worldsLoading = true;
  state.lan.worldsInstanceId = instance.id;
  if (state.route === 'lan') renderLanRoute();
  try {
    const worlds = await api.invoke('lan:worlds', instance.id);
    state.lan.worlds = Array.isArray(worlds) ? worlds : [];
    if (!state.lan.worldId || !state.lan.worlds.some((item) => item.id === state.lan.worldId)) {
      state.lan.worldId = state.lan.worlds[0]?.id || '';
    }
  } catch (err) {
    state.lan.worlds = [];
    toast('读取存档失败', err.message || String(err), 'error');
  } finally {
    state.lan.worldsLoading = false;
    if (state.route === 'lan') renderLanRoute();
  }
}

const LAN_GUIDE_TEXT = [
  'PMCS launcher · 局域网联机完整指引',
  '',
  '一、准备',
  '1. 主机和客机连接同一个 Wi-Fi、路由器或手机热点。',
  '2. 所有设备安装相同 Minecraft 版本、相同加载器（原版/Fabric/Forge）和相同模组。',
  '3. 主机准备一个已经进入过一次的存档，避免首次加载出错。',
  '',
  '二、主机',
  '1. 打开「局域网联机 → 创建房间」，选择实例和存档。',
  '2. 点击「进入存档并准备联机」，等待游戏和世界加载完成。',
  '3. 进入世界后按 Esc，点击「对局域网开放」。',
  '4. 选择游戏模式，按需允许作弊，点击「创建局域网世界」。',
  '5. 等待启动器显示「房间已开放」和端口，点击地址复制 IP:端口。',
  '6. 保持游戏和世界运行，不要退出到主菜单或关闭游戏。',
  '',
  '三、客机',
  '1. 打开「局域网联机 → 加入房间」，选择相同版本/加载器的实例。',
  '2. 等待房间自动出现，点击「加入」。',
  '3. 如果看不到房间，手动输入主机的 IP:端口，或在 Minecraft 原版「多人游戏 → 局域网」列表中加入。',
  '',
  '四、常见问题',
  '- 看不到房间：确认主机已创建局域网世界，防火墙允许 Java 的专用网络访问，路由器未开启 AP 隔离，设备在同一网段且未开 VPN。',
  '- 加入失败：检查版本、加载器和模组是否一致；确认主机世界仍开放；端口可能变化，请重新复制。',
  '- 主机有多张网卡：选择与客机同一网段的地址。',
  '- 客机无法连接：临时关闭防火墙测试，放行 Java/Minecraft 的 TCP 游戏端口和 UDP 24454 发现端口。',
  '',
  '注意：局域网联机只适合同一网络，不需要端口转发，也不要把游戏端口暴露到公网。首次联机前建议备份存档。',
].join('\n');

function openLanGuide() {
  openModal({
    title: '局域网联机完整指引',
    subtitle: '从主机开放世界，到客机加入，以及常见故障排查',
    wide: true,
    body: `<div class="lan-guide">
      <div class="guide-lead">${icon('wifi', 18)}<div><strong>适用场景</strong><p>同一 Wi-Fi、路由器或手机热点下的多台设备一起玩同一个世界。不需要端口转发，也不依赖公网服务器。</p></div></div>

      <section class="guide-block">
        <h4><span>01</span>准备条件</h4>
        <ul class="guide-list">
          <li>主机和客机连接同一个 Wi-Fi / 路由器 / 手机热点，设备处于同一网段。</li>
          <li>所有设备使用<b>相同 Minecraft 版本、相同加载器</b>；安装模组时，模组列表也要一致。</li>
          <li>主机最好使用已经进入过一次的存档，并提前备份 <code>saves</code> 目录。</li>
          <li>Windows 防火墙允许 Java / Minecraft 的<b>专用网络</b>访问；路由器关闭 AP 隔离，设备不要开 VPN。</li>
        </ul>
      </section>

      <div class="guide-two">
        <section class="guide-block">
          <h4><span>02</span>主机：开放世界</h4>
          <ol class="guide-list numbered">
            <li>打开「局域网联机」→「创建房间」，选择实例和存档。</li>
            <li>点击「进入存档并准备联机」，等待游戏启动并进入世界。</li>
            <li>如果旧版本停在标题界面，手动点击「单人游戏」进入对应存档。</li>
            <li>进入世界后按 <kbd>Esc</kbd>，点击「对局域网开放」。</li>
            <li>选择游戏模式，按需允许作弊，点击「创建局域网世界」。</li>
            <li>等待启动器显示「房间已开放」，复制页面上的 <code>IP:端口</code>。</li>
            <li>保持世界运行，直到所有客机断开；退出世界或关闭游戏会断开所有人。</li>
          </ol>
        </section>

        <section class="guide-block">
          <h4><span>03</span>客机：加入世界</h4>
          <ol class="guide-list numbered">
            <li>打开「局域网联机」→「加入房间」，选择相同版本和加载器的实例。</li>
            <li>等待自动扫描到房间，确认房间版本/加载器与本机一致。</li>
            <li>点击「加入」，启动器会直接连接主机世界。</li>
            <li>没有自动发现时，输入主机的 <code>IP:端口</code> 手动加入。</li>
            <li>也可以不用启动器：原版「多人游戏 → 局域网」列表会显示主机开放的世界。</li>
          </ol>
        </section>
      </div>

      <section class="guide-block">
        <h4><span>04</span>看不到房间 / 加入失败</h4>
        <div class="guide-trouble">
          <div><strong>房间列表为空</strong><p>确认主机已经点过「创建局域网世界」；检查防火墙、AP 隔离、VPN 和网段；仍不行就手动输入地址。</p></div>
          <div><strong>提示版本不匹配</strong><p>主机和客机的 Minecraft 版本、加载器必须一致；模组也要一致，否则会连接失败或崩溃。</p></div>
          <div><strong>连接超时</strong><p>放行 Java / Minecraft 的 TCP 游戏端口；主机换网卡后 IP 会变化，重新复制地址。</p></div>
          <div><strong>进入后断开</strong><p>主机退出世界、关闭游戏或切换存档都会断开；主机端口每次开放可能变化，需要重新加入。</p></div>
        </div>
      </section>

      <div class="notice warn">${icon('info', 16)}<span>局域网联机不需要端口转发，也不要把游戏端口暴露到公网。只邀请可信设备加入；首次联机前建议备份存档。</span></div>
    </div>`,
    footer: `<button class="btn btn-secondary" data-action="lan-guide-copy">${icon('copy', 14)} 复制文字版</button><button class="btn btn-primary" data-modal-close>知道了</button>`,
  });
}

async function copyLanGuide() {
  try {
    await api.writeClipboard(LAN_GUIDE_TEXT);
    toast('联机指引已复制', '可以粘贴到聊天工具发给朋友', 'success');
  } catch (err) {
    toast('复制失败', err.message || String(err), 'error');
  }
}

const TAILSCALE_GUIDE_TEXT = [
  'PMCS launcher · Tailscale 外网联机指引',
  '',
  '1. 主机和客机都安装 Tailscale，并登录同一个 tailnet（免费个人账号即可）。',
  '2. 在启动器「局域网联机」页面点击「下载安装 Tailscale」，完成后点击「登录 Tailscale」。',
  '3. 主机启动游戏、进入世界，按 Esc → 对局域网开放 → 创建局域网世界。',
  '4. 启动器的 Tailscale 面板会显示 100.x.x.x:端口，点击复制。',
  '5. 客机在 Tailscale 面板粘贴这个地址，点击「加入」。',
  '6. 也可以在 Minecraft 多人游戏 → 直接连接里输入该地址。',
  '',
  '注意：',
  '- Tailscale 免费、无需端口转发；主机必须保持游戏在线。',
  '- 所有玩家必须在同一个 tailnet；不同账号可以通过 Tailscale 管理台邀请。',
  '- Windows 防火墙需要允许 Java/Tailscale 的专用网络访问。',
  '- 这不是公网服务器，不会把端口暴露到互联网。',
].join('\n');

function tailscaleStatusLabel(status) {
  if (!status) return '检测中';
  if (!status.installed) return '未安装';
  if (status.loggedIn || status.ip) return '已连接';
  if (status.needsLogin) return '待登录';
  if (status.starting || status.state === 'NoState' || status.state === 'Starting') return '正在连接';
  if (status.state === 'Stopped') return '服务未启动';
  return status.state || '未知状态';
}

function tailscaleStateClass(status) {
  if (!status) return '';
  if (status.loggedIn) return 'green';
  if (status.installed) return 'amber';
  return '';
}

function tailscaleHostAddress() {
  const ip = state.tailscale.status?.ip;
  const port = state.lan.host?.port;
  return ip && port ? `${ip}:${port}` : '';
}

function openTunnelMethods() {
  openModal({
    title: '无法联机？尝试隧道方式吧！',
    subtitle: '没有公网 IPv6、或路由器无法端口映射时，用 Tailscale 或 playit 把游戏带到外网',
    wide: true,
    body: `<div class="tunnel-modal">
      ${tailscalePanelHtml()}
      ${playitPanelHtml()}
      <div class="notice info">${icon('info', 15)}<span>Tailscale 适合朋友一起装客户端；playit.gg 适合朋友只想直接连公网地址。两者只需要选一种。</span></div>
    </div>`,
    footer: `<button class="btn btn-primary" data-action="scan-close-modal">关闭</button>`,
  });
  if (!state.tailscale.initialized && !state.tailscale.loading) refreshTailscale();
  if (!state.playit.initialized && !state.playit.loading) refreshPlayit();
}

function tailscalePanelHtml() {
  const t = state.tailscale;
  const s = t.status;
  return `<section class="panel tailscale-panel">
    <div class="settings-head">
      <span class="head-icon">${icon('globe', 16)}</span>
      <div><h3>Tailscale 外网联机</h3><p>不同网络的朋友也能加入同一个世界，无需端口转发</p></div>
      <span class="chip ${tailscaleStateClass(s)}" style="margin-left:auto">${h(tailscaleStatusLabel(s))}</span>
    </div>
    <div id="tailscale-panel-body" class="tailscale-body">${tailscaleBodyHtml()}</div>
  </section>`;
}

function tailscaleBodyHtml() {
  const t = state.tailscale;
  const s = t.status;
  const busy = t.busy;
  const installed = Boolean(s?.installed);
  const running = Boolean(s?.loggedIn || s?.ip);
  const host = state.lan.host;
  const address = tailscaleHostAddress();

  if (t.loading && !s) {
    return `<div class="tailscale-loading"><span class="spinner light"></span> 正在检测 Tailscale…</div>`;
  }

  return `<div class="tailscale-status">
    <span class="tailscale-mark">${icon('globe', 19)}</span>
    <div class="tailscale-copy">
      <strong>Tailscale ${h(tailscaleStatusLabel(s))}</strong>
      <span>${s?.ip ? `本机地址：${h(s.ip)}` : installed ? '安装完成，登录后会自动获取 100.x.x.x 地址' : '免费、无需端口转发，适合 2–8 人'}</span>
    </div>
    <div class="tailscale-actions">
      ${!installed ? `<button class="btn btn-primary btn-sm" data-action="tailscale-install" ${busy ? 'disabled' : ''}>${busy === 'install' ? '<span class="spinner"></span> 正在安装' : `${icon('download', 13)} 下载安装 Tailscale`}</button>` : ''}
      ${installed && !running ? `<button class="btn btn-primary btn-sm" data-action="tailscale-login" ${busy ? 'disabled' : ''}>${busy === 'login' ? '<span class="spinner"></span> 正在登录' : `${icon('user', 13)} 登录 Tailscale`}</button>` : ''}
      <button class="btn btn-secondary btn-sm" data-action="tailscale-refresh" ${busy ? 'disabled' : ''}>${icon('refresh', 13)} 刷新</button>
      <button class="btn btn-ghost btn-sm" data-action="tailscale-guide">${icon('info', 13)} 操作指引</button>
    </div>
  </div>
  ${s?.starting && !running ? `<div class="notice info">${icon('clock', 15)}<span>Tailscale 正在启动并读取登录状态，请稍候；启动器会自动刷新。如果长时间没有变化，请检查系统托盘中的 Tailscale 是否已登录。</span></div>` : ''}
  ${s?.error && !running ? `<div class="notice warn">${icon('alert', 15)}<span>${h(s.error)}</span></div>` : ''}
  ${running ? `<div class="tailscale-grid">
    <div class="tailscale-card">
      <div class="tailscale-card-head">${icon('wifi', 15)}<strong>加入链接（复制给客机）</strong></div>
      ${address ? `<div class="tailscale-address"><code>${h(address)}</code><button class="btn btn-primary btn-sm" data-action="tailscale-copy-join">${icon('copy', 13)} 复制加入链接</button></div>` : `<p class="tailscale-hint">${host?.active ? '端口尚未读取，请先在游戏内「对局域网开放」。' : '先创建房间并在游戏内开放局域网，这里会自动显示 Tailscale 加入地址。'}</p>`}
    </div>
    <div class="tailscale-card">
      <div class="tailscale-card-head">${icon('arrowRight', 15)}<strong>客机：加入主机</strong></div>
      <div class="tailscale-join-row">
        <input class="input" id="tailscale-address" placeholder="100.x.x.x:54321" value="${h(state.lan.tailscaleAddress)}" autocomplete="off">
        <button class="btn btn-primary btn-sm" data-action="tailscale-join" ${state.lan.joinBusy ? 'disabled' : ''}>${state.lan.joinBusy ? '<span class="spinner"></span>' : '加入'}</button>
      </div>
      <p class="tailscale-hint">粘贴主机面板上的地址；加入实例：${h(getLanGuestInstance()?.name || '请先选择实例')}</p>
    </div>
  </div>` : ''}
  <div class="tailscale-note">${icon('info', 14)}<span>所有玩家需要安装 Tailscale 并加入同一个 tailnet。主机保持游戏在线；Windows 防火墙需允许 Java 的专用网络访问。</span></div>`;
}

function paintTailscalePanel() {
  const box = $('#tailscale-panel-body');
  if (!box) return;
  box.innerHTML = tailscaleBodyHtml();
  hydrateIcons(box);
}

let tailscaleWatchTimer = null;
let tailscaleWatchActive = false;

function stopTailscaleWatch() {
  tailscaleWatchActive = false;
  if (tailscaleWatchTimer) clearTimeout(tailscaleWatchTimer);
  tailscaleWatchTimer = null;
}

function startTailscaleWatch() {
  if (tailscaleWatchActive) return;
  tailscaleWatchActive = true;
  let attempts = 0;
  const tick = async () => {
    tailscaleWatchTimer = null;
    if (!tailscaleWatchActive) return;
    if (state.route !== 'lan') { stopTailscaleWatch(); return; }
    await refreshTailscale();
    const current = state.tailscale.status;
    if (current?.loggedIn || current?.ip) {
      stopTailscaleWatch();
      toast('Tailscale 已登录', '已读取到 100.x 地址，可以复制加入链接或直接加入房间', 'success', 7000);
      return;
    }
    attempts += 1;
    if (attempts >= 60) { stopTailscaleWatch(); return; }
    tailscaleWatchTimer = setTimeout(tick, 2000);
  };
  tailscaleWatchTimer = setTimeout(tick, 1200);
}

async function copyTailscaleJoin() {
  const address = tailscaleHostAddress();
  if (!address) {
    toast('还没有加入链接', '先在游戏内「对局域网开放」，启动器读取端口后即可复制', 'info', 6000);
    return;
  }
  await api.writeClipboard(address);
  toast('加入链接已复制', `${address} · 在 Minecraft「多人游戏 → 直接连接」中粘贴`, 'success', 8000);
}

async function refreshTailscale() {
  if (state.tailscale.loading) return;
  state.tailscale.loading = true;
  paintTailscalePanel();
  try {
    state.tailscale.status = await api.invoke('tailscale:status');
    state.tailscale.error = '';
    state.tailscale.initialized = true;
  } catch (err) {
    state.tailscale.error = err.message || String(err);
  } finally {
    state.tailscale.loading = false;
    paintTailscalePanel();
    if (state.tailscale.status?.starting && !tailscaleWatchActive) startTailscaleWatch();
  }
}

async function installTailscale() {
  if (state.tailscale.busy) return;
  state.tailscale.busy = 'install';
  state.tailscale.error = '';
  paintTailscalePanel();
  try {
    const result = await api.invoke('tailscale:install');
    state.tailscale.status = result.status;
    state.tailscale.initialized = true;
    toast('Tailscale 安装完成', result.status?.needsLogin ? '请点击「登录 Tailscale」完成授权' : '已检测到 Tailscale', 'success', 7000);
  } catch (err) {
    state.tailscale.error = err.message || String(err);
    toast('Tailscale 安装失败', `${err.message || String(err)}\n可点击操作指引从官网手动安装`, 'error', 9000);
  } finally {
    state.tailscale.busy = '';
    paintTailscalePanel();
    await refreshTailscale();
  }
}

async function loginTailscale() {
  if (state.tailscale.busy) return;
  state.tailscale.busy = 'login';
  paintTailscalePanel();
  try {
    const result = await api.invoke('tailscale:login');
    if (result?.url && !result.opened) {
      api.writeClipboard(result.url);
      toast('登录链接已复制', `无法自动打开浏览器，请把链接粘贴到浏览器：${result.url}`, 'info', 15000);
    } else if (result?.opened) {
      toast('已打开 Tailscale 分步引导', '在浏览器完成授权后，启动器会自动更新连接状态', 'info', 8000);
    } else {
      toast('未获取到登录链接', result?.message || '请打开 Tailscale 托盘图标，点击 Log in', 'error', 12000);
    }
    startTailscaleWatch();
  } catch (err) {
    toast('打开登录失败', err.message || String(err), 'error', 8000);
  } finally {
    state.tailscale.busy = '';
    paintTailscalePanel();
  }
}

async function joinTailscale() {
  const raw = String(state.lan.tailscaleAddress || $('#tailscale-address')?.value || '').trim();
  const match = raw.match(/^(\d{1,3}(?:\.\d{1,3}){3}):(\d{1,5})$/);
  if (!match) {
    toast('地址格式不正确', '请粘贴主机面板上的 100.x.x.x:端口', 'error');
    return;
  }
  const port = Number(match[2]);
  if (port < 1 || port > 65535) {
    toast('端口无效', '端口必须在 1–65535 之间', 'error');
    return;
  }
  try {
    await openRemotePreflight(match[1], port, 'Tailscale 房间');
  } catch (err) {
    toast('无法读取主机配置，将直接加入', cleanError(err), 'error', 8000);
    await joinLanRoom('', match[1], port);
  }
}

function openTailscaleGuide() {
  openModal({
    title: 'Tailscale 外网联机指引',
    subtitle: '不花公网服务器费用，让不同网络的朋友加入同一个世界',
    wide: true,
    body: `<div class="lan-guide">
      <div class="guide-lead">${icon('globe', 18)}<div><strong>工作原理</strong><p>Tailscale 用 WireGuard 把你的设备组成一个私有虚拟局域网。主机开放局域网后，客机直接连接主机的 100.x.x.x 地址，不需要端口转发，也不需要公网 IP。</p></div></div>
      <section class="guide-block">
        <h4><span>01</span>所有玩家：安装并登录</h4>
        <ul class="guide-list">
          <li>在「局域网联机」页点击「下载安装 Tailscale」，安装时允许 Windows UAC。</li>
          <li>安装完成后点击「登录 Tailscale」，在浏览器完成登录。</li>
          <li>所有玩家必须加入同一个 <b>tailnet</b>。不同账号可在 Tailscale 管理台邀请，或直接使用同一个账号的设备。</li>
          <li>免费个人版足够 2–8 人使用；Tailscale 不是 Minecraft 公网服务器。</li>
        </ul>
      </section>
      <div class="guide-two">
        <section class="guide-block">
          <h4><span>02</span>主机</h4>
          <ol class="guide-list numbered">
            <li>正常创建房间并启动游戏。</li>
            <li>进入世界后按 <kbd>Esc</kbd> → 对局域网开放 → 创建局域网世界。</li>
            <li>回到启动器，Tailscale 面板会显示 <code>100.x.x.x:端口</code>。</li>
            <li>点击复制地址，发给客机。</li>
            <li>保持游戏和世界运行，Tailscale 保持在线。</li>
          </ol>
        </section>
        <section class="guide-block">
          <h4><span>03</span>客机</h4>
          <ol class="guide-list numbered">
            <li>安装并登录同一 tailnet 的 Tailscale。</li>
            <li>在 Tailscale 面板粘贴主机地址，点击「加入」。</li>
            <li>启动器会用 Quick Play 直接连接主机世界。</li>
            <li>也可以在原版「多人游戏 → 直接连接」输入该地址。</li>
          </ol>
        </section>
      </div>
      <section class="guide-block">
        <h4><span>04</span>连接失败排查</h4>
        <div class="guide-trouble">
          <div><strong>Tailscale 显示待登录</strong><p>点击「登录 Tailscale」，先在浏览器完成授权，再刷新状态。</p></div>
          <div><strong>看不到 100.x 地址</strong><p>确认 Tailscale 已连接；Windows 防火墙允许 Tailscale 和 Java 专用网络访问。</p></div>
          <div><strong>客机连接超时</strong><p>确认主机世界已开放、端口正确、双方在同一个 tailnet；主机保持在线。</p></div>
          <div><strong>客机提示“无效会话”</strong><p>网络已经通了，但主机服务器在验证正版。点击“创建房间”下方的“关闭主机正版验证”，或在服务端把 online-mode 改为 false。</p></div>
          <div><strong>版本不匹配</strong><p>Minecraft 版本、加载器和模组仍需一致；Tailscale 只负责网络连通。</p></div>
        </div>
      </section>
      <div class="notice warn">${icon('info', 16)}<span>Tailscale 只建立私有网络，不会把游戏端口暴露到公网。请只邀请可信玩家；免费中继/直连质量受双方网络影响。</span></div>
    </div>`,
    footer: `<button class="btn btn-secondary" data-action="tailscale-guide-copy">${icon('copy', 14)} 复制文字版</button><button class="btn btn-primary" data-modal-close>知道了</button>`,
  });
}

async function copyTailscaleGuide() {
  try {
    await api.writeClipboard(TAILSCALE_GUIDE_TEXT);
    toast('Tailscale 指引已复制', '', 'success');
  } catch (err) {
    toast('复制失败', err.message || String(err), 'error');
  }
}

function playitStatusLabel(s) {
  if (!s) return '正在检测';
  if (!s.installed) return '未准备';
  if (s.claiming) return '等待浏览器授权';
  if (s.tunnelAddress) return '公网已就绪';
  if (!s.claimed && !s.running) return '待登录';
  return s.running ? '运行中' : '已登录·未运行';
}

function playitStatusClass(s) {
  if (!s) return '';
  if (s.installed && s.running) return 'ok';
  if (s.installed && s.claimed) return 'warn';
  return 'muted';
}

function playitTunnelStepsHtml() {
  const port = state.lan.host?.port;
  const address = state.playit.status?.tunnelAddress;
  return `<div class="playit-tunnel-guide">
    <div class="playit-tunnel-head">${icon('compass', 15)}<strong>隧道开启步骤</strong><span>按顺序完成，客机才能加入</span></div>
    <ol class="playit-tunnel-steps">
      <li><span>01</span><div><strong>确认 playit 正在运行</strong><p>当前状态：${state.playit.status?.running ? '运行中' : '未运行'}${address ? ` · 公网地址已分配` : ' · 等待公网地址'}</p></div></li>
      <li><span>02</span><div><strong>打开 playit.gg 控制台</strong><p>点击「隧道管理」，登录与启动器相同的 playit 账号。</p></div></li>
      <li><span>03</span><div><strong>创建 Minecraft Java 隧道</strong><p>类型选择 Minecraft Java，本地地址填 <code>127.0.0.1:${h(port || '游戏端口')}</code>。</p></div></li>
      <li><span>04</span><div><strong>复制公网地址给客机</strong><p>${address ? `当前地址：<code>${h(address)}</code>` : '控制台分配地址后，启动器会自动读取并显示在这里。'}</p></div></li>
    </ol>
  </div>`;
}

function openPlayitTunnelGuide() {
  const port = state.lan.host?.port;
  const address = state.playit.status?.tunnelAddress;
  openModal({
    title: 'playit 隧道开启步骤',
    subtitle: 'playit 已启动；还需要在控制台创建隧道，客机才能连接',
    wide: true,
    body: `<div class="playit-tunnel-modal">
      <div class="notice info">${icon('info', 16)}<span>启动器只负责运行 playit 代理，公网隧道需要在 playit.gg 控制台创建一次。</span></div>
      <ol class="playit-tunnel-steps">
        <li><span>01</span><div><strong>保持 playit 运行</strong><p>不要关闭启动器或停止 playit；当前状态：${state.playit.status?.running ? '运行中' : '未运行'}。</p></div></li>
        <li><span>02</span><div><strong>打开隧道管理</strong><p>在浏览器登录或注册 playit.gg，进入 Account → Tunnels。</p></div></li>
        <li><span>03</span><div><strong>创建 Minecraft Java 隧道</strong><p>Local Address 填 <code>127.0.0.1:${h(port || '游戏端口')}</code>；如果还没有端口，先在游戏内「对局域网开放」。</p></div></li>
        <li><span>04</span><div><strong>把公网地址发给客机</strong><p>${address ? `已检测到：<code>${h(address)}</code>` : '控制台显示 *.playit.gg:端口 后，启动器会自动显示公网地址。'}</p></div></li>
      </ol>
    </div>`,
    footer: `<button class="btn btn-ghost" data-action="playit-guide">查看完整指引</button><button class="btn btn-secondary" data-modal-close>稍后设置</button><button class="btn btn-primary" data-action="playit-dashboard">${icon('external', 14)} 打开隧道管理</button>`,
  });
}

function ipv6Port() {
  return Number(state.lan.host?.port) || 0;
}

function ipv6StatusChip(status) {
  if (!status) return '<span class="chip">检测中</span>';
  if (status.ready) return '<span class="chip green">公网可连</span>';
  if (!status.supported) return '<span class="chip amber">仅 Windows</span>';
  if (!status.primary) return '<span class="chip amber">无公网 IPv6</span>';
  if (!status.external) return '<span class="chip amber">IPv6 出口不可用</span>';
  return '<span class="chip">待开放</span>';
}

function inviteRemainingText(ms) {
  const total = Math.max(0, Math.ceil(Number(ms || 0) / 1000));
  const min = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

async function refreshInvite() {
  if (state.invite.loading) return;
  state.invite.loading = true;
  try {
    state.invite.status = await api.invoke('invite:state');
    if (state.invite.status?.name && !state.invite.name) state.invite.name = state.invite.status.name;
    const remaining = Number(state.invite.status?.expiresAt || 0) - Date.now();
    if (remaining > 0) setTimeout(() => { if (state.route === 'lan') paintIpv6Panel(); }, remaining + 250);
  } catch (_) { /* optional */ }
  state.invite.loading = false;
  paintIpv6Panel();
}

async function ensureInviteKey() {
  const status = state.ipv6.status;
  const port = ipv6Port();
  if (!status?.external || !status?.primary || !port) return;
  const host = status.external || status.primary.address;
  const current = state.invite.status;
  if (current?.key && current.host === host && current.port === port) return;
  try {
    state.invite.status = await api.invoke('invite:create', {
      host,
      port,
      name: state.invite.name || `房间-${String(port).slice(-4)}`,
    });
    state.invite.name = state.invite.status.name || state.invite.name;
    paintIpv6Panel();
  } catch (_) { /* no key until host has a port */ }
}

async function createInviteKey() {
  if (state.invite.busy) return;
  const status = state.ipv6.status;
  const port = ipv6Port();
  if (!status?.external && !status?.primary) return toast('还没有可用的 IPv6 地址', '先完成 IPv6 检测', 'info');
  if (!port) return toast('还没有游戏端口', '先在游戏内开放局域网', 'info');
  state.invite.name = String($('#invite-name')?.value || state.invite.name || '').trim();
  state.invite.busy = 'create';
  paintIpv6Panel();
  try {
    state.invite.status = await api.invoke('invite:create', {
      host: status.external || status.primary.address,
      port,
      name: state.invite.name,
    });
    state.invite.name = state.invite.status.name || state.invite.name;
    toast('已生成联机密钥', '复制密钥名发给客机；10 分钟内有效', 'success', 8000);
  } catch (err) {
    toast('生成密钥失败', cleanError(err), 'error', 8000);
  } finally {
    state.invite.busy = '';
    paintIpv6Panel();
  }
}

async function rearmInviteKey() {
  if (state.invite.busy) return;
  state.invite.busy = 'rearm';
  paintIpv6Panel();
  try {
    state.invite.status = await api.invoke('invite:rearm');
    toast('密钥已重新激活', '从现在起再有效 10 分钟', 'success', 6000);
  } catch (err) {
    toast('重新激活失败', cleanError(err), 'error', 6000);
  } finally {
    state.invite.busy = '';
    paintIpv6Panel();
  }
}

async function copyInviteKey() {
  const key = state.invite.status?.key;
  if (!key) return toast('还没有生成密钥', '', 'info');
  try {
    await Promise.resolve(api.writeClipboard(key));
    toast('密钥已复制', '发给客机后，客机只需粘贴密钥', 'success', 5000);
  } catch (_) {
    const input = $('#invite-key');
    if (input) { input.focus(); input.select(); }
  }
}

async function joinByInvite() {
  const raw = String($('#invite-join-key')?.value || '').trim();
  if (!raw) return toast('请输入主机密钥名', '', 'info');
  const direct = raw.match(/^\[([0-9a-fA-F:]+)\]:(\d{1,5})$/) || raw.match(/^([A-Za-z0-9.-]+):(\d{1,5})$/);
  if (direct) {
    try {
      await openRemotePreflight(direct[1], Number(direct[2]), '直连房间');
    } catch (err) {
      toast('直接连接失败', cleanError(err), 'error', 9000);
    }
    return;
  }
  try {
    const resolved = await api.invoke('invite:resolve', raw);
    state.invite.resolved = resolved;
    state.invite.revealed = false;
    await openRemotePreflight(resolved.host, resolved.port, '密钥房间', resolved.secret);
  } catch (err) {
    toast('密钥无法使用', cleanError(err), 'error', 9000);
  }
}

function revealInviteAddress() {
  if (!state.invite.resolved) {
    const key = String($('#invite-join-key')?.value || '').trim();
    if (!key) return toast('先输入密钥', '', 'info');
    api.invoke('invite:resolve', key).then((resolved) => {
      state.invite.resolved = resolved;
      state.invite.revealed = true;
      paintIpv6Panel();
    }).catch((err) => toast('无法解析密钥', cleanError(err), 'error'));
    return;
  }
  state.invite.revealed = true;
  paintIpv6Panel();
}

function revealHostIpv6() {
  state.invite.hostRevealed = !state.invite.hostRevealed;
  paintIpv6Panel();
}

function directJoinInvite() {
  if (!state.invite.resolved) return;
  openRemotePreflight(state.invite.resolved.host, state.invite.resolved.port, '密钥房间').catch((err) => {
    toast('直接连接失败', cleanError(err), 'error');
  });
}

function ipv6PanelHtml() {
  const data = state.ipv6;
  const s = data.status;
  const port = ipv6Port();
  const inv = state.invite.status;
  const invActive = Boolean(inv?.key && inv.expiresAt && Date.now() < inv.expiresAt);
  const address = s?.address || (s?.primary && port ? `[${s.primary.address}]:${port}` : '');
  const rows = s ? [
    ['本机 IPv6', s.primary?.address || '未检测到', s.primary ? 'green' : 'amber'],
    ['公网出口', s.external || s.externalError || '检测中', s.external ? 'green' : 'amber'],
    ['游戏端口', port ? `${port}${s.listening ? ' · 已监听 IPv6' : ' · 暂未监听 IPv6'}` : '等待开放局域网', s.listening ? 'green' : 'amber'],
    ['防火墙', s.firewall?.exists ? `已放行 TCP ${s.firewall.range || s.firewall.port || port || ''}` : '未放行', s.firewall?.exists ? 'green' : 'amber'],
  ] : [];
  return `<section class="panel ipv6-panel" id="ipv6-panel">
    <div class="settings-head">
      <span class="head-icon">${icon('shield', 16)}</span>
      <div><h3>安全密钥联机</h3><p>密钥代替明文 IP；客机只有拿到密钥才能读取房间并加入</p></div>
      <span class="chip ${s?.ready ? 'green' : ''}" style="margin-left:auto">${ipv6StatusChip(s)}</span>
    </div>
    <div class="ipv6-body">
      ${data.loading && !s ? `<div class="tailscale-loading"><span class="spinner light"></span> 正在检测 IPv6 地址、公网出口和防火墙…</div>` : ''}
      ${s ? `<div class="ipv6-grid">${rows.map(([label, value, color]) => `<div class="ipv6-row"><span>${h(label)}</span><strong class="${color}">${h(value)}</strong></div>`).join('')}</div>` : ''}
      ${s?.firewall?.permanent ? `<div class="notice info">${icon('check', 15)}<span>安装程序已提前放行 Minecraft 端口和资源共享端口，首次开放不再弹 UAC。</span></div>` : ''}
      ${s && !s.ready && s.primary ? `<div class="notice ${s.external ? 'info' : 'warn'}">${icon(s.external ? 'info' : 'alert', 15)}<span>${h(s.reason || (s.external ? '点击下方按钮放行 Windows 防火墙端口。' : '你的网络没有可用的公网 IPv6 出口；安全密钥联机只适用于双方都有公网 IPv6 的网络。'))}</span></div>` : ''}
      <div class="ipv6-actions">
        <button class="btn btn-primary btn-sm" data-action="ipv6-open" ${data.busy || !s?.primary || !port ? 'disabled' : ''}>${data.busy === 'open' ? '<span class="spinner"></span> 正在开放' : `${icon('shield', 13)} 检测并开放端口`}</button>
        <button class="btn btn-secondary btn-sm" data-action="ipv6-refresh" ${data.loading ? 'disabled' : ''}>${icon('refresh', 12)} 重新检测</button>
        ${s?.firewall?.exists && !s.firewall.permanent ? `<button class="btn btn-ghost btn-sm" data-action="ipv6-close" ${data.busy ? 'disabled' : ''}>${icon('x', 12)} 关闭防火墙规则</button>` : ''}
      </div>

      <div class="invite-card">
        <div class="invite-card-head"><strong>主机密钥</strong><span class="chip ${invActive ? 'green' : 'amber'}">${invActive ? '有效' : inv?.key ? '已过期' : '等待生成'}</span></div>
        <div class="invite-name-row">
          <input class="input" id="invite-name" maxlength="32" placeholder="自定义密钥名，例如 今晚八点" value="${h(state.invite.name || inv?.name || '')}">
          <button class="btn btn-secondary btn-sm" data-action="invite-create" ${state.invite.busy ? 'disabled' : ''}>${state.invite.busy === 'create' ? '<span class="spinner"></span>' : `${icon('refresh', 12)} 生成/更新`}</button>
        </div>
        ${inv?.key ? `<div class="input-row invite-key-row"><input class="input" id="invite-key" readonly value="${h(inv.key)}"><button class="btn btn-primary btn-sm" data-action="invite-copy">${icon('copy', 13)} 复制密钥</button></div>
        <div class="invite-meta"><span>有效期剩余 <b>${invActive ? inviteRemainingText(inv.expiresAt - Date.now()) : '00:00'}</b></span><button class="btn btn-ghost btn-sm" data-action="invite-rearm" ${state.invite.busy ? 'disabled' : ''}>${icon('refresh', 11)} 重新激活密钥</button></div>` : `<p class="invite-hint">${port ? '点击“生成/更新”创建密钥；密钥 10 分钟后过期。' : '先在游戏内开放局域网端口，才能生成密钥。'}</p>`}
        <button class="btn btn-ghost btn-sm invite-reveal" data-action="ipv6-reveal-host">${icon('eye', 12)} 无法连接？点击这里直接获取 IP 地址</button>
        ${state.invite.hostRevealed && address ? `<div class="invite-address"><code>${h(address)}</code><button class="icon-btn" data-action="ipv6-copy" data-text="${h(address)}" title="复制地址">${icon('copy', 13)}</button></div>` : ''}
      </div>

      <div class="invite-guest">
        <div class="invite-guest-head"><span>${icon('user', 14)}</span><div><strong>客机加入</strong><small>粘贴主机生成的完整密钥</small></div></div>
        <label for="invite-join-key">输入主机密钥</label>
        <div class="input-row">
          <input class="input" id="invite-join-key" placeholder="粘贴主机复制的完整密钥" autocomplete="off">
          <button class="icon-btn invite-clear-key" data-action="invite-clear-key" title="清空密钥" aria-label="清空密钥">${icon('x', 13)}</button>
          <button class="btn btn-primary btn-sm" data-action="invite-join">${icon('arrowRight', 13)} 使用密钥加入</button>
        </div>
        <button class="btn btn-ghost btn-sm invite-reveal" data-action="invite-reveal">${icon('eye', 12)} 无法连接？点击这里直接获取 IP 地址</button>
        ${state.invite.revealed && state.invite.resolved ? `<div class="invite-address"><span>解析到主机：</span><code>${h(state.invite.resolved.host)}:${h(state.invite.resolved.port)}</code><button class="btn btn-secondary btn-sm" data-action="invite-direct">直接尝试连接</button></div>` : ''}
      </div>
      <p class="ipv6-hint">${icon('info', 13)} 密钥使用 AES-GCM 加密房间地址和主机信息，10 分钟后失效；主机勾选重新激活后，同一密钥可继续使用。不要公开分享密钥。</p>
    </div>
  </section>`;
}

async function refreshIpv6(force = false) {
  const port = ipv6Port();
  if (state.ipv6.loading) return;
  if (!force && state.ipv6.status && state.ipv6.status.port === port && !state.ipv6.busy) return;
  state.ipv6.loading = true;
  if (state.route === 'lan') paintIpv6Panel();
  try {
    state.ipv6.status = await api.invoke('ipv6:state', port);
    const status = state.ipv6.status;
    if (state.ipv6.autoOpen && port && status?.primary && status.external && !status.ready && state.ipv6.autoTried !== String(port)) {
      state.ipv6.autoTried = String(port);
      setTimeout(() => { if (state.route === 'lan') openIpv6(true); }, 300);
    }
    if (status?.primary && status?.external && port) {
      ensureInviteKey().catch(() => {});
    }
  } catch (err) {
    state.ipv6.status = { supported: false, error: err.message || String(err), reason: err.message || String(err), primary: null, external: '', firewall: {}, port: 0, ready: false };
  } finally {
    state.ipv6.loading = false;
    if (state.route === 'lan') paintIpv6Panel();
  }
}

async function openIpv6(auto = false) {
  const port = ipv6Port();
  if (state.ipv6.busy) return;
  if (!port) {
    if (!auto) toast('还没有游戏端口', '先在游戏内「对局域网开放」，启动器读取端口后再开放 IPv6', 'info', 6000);
    return;
  }
  state.ipv6.busy = 'open';
  paintIpv6Panel();
  try {
    state.ipv6.status = await api.invoke('ipv6:open', port);
    toast('IPv6 公网入口已开放', state.ipv6.status.address || `端口 ${port}`, 'success', 9000);
  } catch (err) {
    state.ipv6.status = await api.invoke('ipv6:state', port).catch(() => state.ipv6.status);
    toast('开放 IPv6 端口失败', cleanError(err), 'error', 9000);
  } finally {
    state.ipv6.busy = '';
    paintIpv6Panel();
  }
}

async function closeIpv6() {
  if (state.ipv6.busy) return;
  state.ipv6.busy = 'close';
  paintIpv6Panel();
  try {
    state.ipv6.status = await api.invoke('ipv6:close');
    toast('IPv6 防火墙规则已关闭', '公网端口不再放行', 'info');
  } catch (err) {
    toast('关闭 IPv6 规则失败', cleanError(err), 'error');
  } finally {
    state.ipv6.busy = '';
    paintIpv6Panel();
  }
}

function paintIpv6Panel() {
  if (state.route !== 'lan') return;
  const panel = $('#ipv6-panel');
  if (!panel) return;
  panel.outerHTML = ipv6PanelHtml();
  hydrateIcons($('#ipv6-panel'));
}

async function openRemotePreflight(host, port, title = '远程房间', secret = '') {
  if (state.lan.preflightBusy) return;
  const instance = getLanGuestInstance();
  if (!instance) return toast('请选择加入实例', '', 'error');
  state.lan.preflightBusy = true;
  try {
    const check = await api.invoke('lan:inspectRemote', {
      host,
      port: Number(port),
      instanceId: instance.id,
      secret,
    });
    state.lan.preflight = {
      ...check,
      roomKey: '',
      address: host,
      port: Number(port),
      remote: true,
      busy: '',
      error: '',
    };
    openModal({
      title: `${title} · 加入前检查`,
      subtitle: '已读取主机版本、加载器和模组配置',
      wide: true,
      body: lanPreflightHtml(state.lan.preflight),
      footer: `<button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
    });
  } finally {
    state.lan.preflightBusy = false;
  }
}

async function joinIpv6() {
  const raw = String($('#ipv6-join-address')?.value || '').trim();
  const match = raw.match(/^\[?([0-9a-fA-F:]+)\]?:(\d{1,5})$/);
  if (!match) return toast('IPv6 地址格式不正确', '请使用 [IPv6]:端口，例如 [2408:8207:...:1]:54321', 'error');
  state.ipv6.address = raw;
  try {
    await openRemotePreflight(match[1], Number(match[2]), 'IPv6 房间');
  } catch (err) {
    toast('读取主机配置失败', cleanError(err), 'error', 10000);
  }
}

function playitPanelHtml() {
  const p = state.playit;
  const s = p.status;
  const busy = p.busy;
  const installed = Boolean(s?.installed);
  const claimed = Boolean(s?.claimed);
  const hasTunnel = Boolean(s?.tunnelAddress || (s?.tunnels || []).length);
  const active = claimed || hasTunnel;
  const running = Boolean(s?.running) || hasTunnel;
  const port = state.lan.host?.port;
  const portText = port ? String(port) : '';

  return `<section class="panel playit-panel" id="playit-panel">
    <div class="playit-head">
      <span class="playit-mark">${icon('globe', 20)}</span>
      <div><h3>playit.gg 外网联机</h3><p>不装 Tailscale，也能让外网朋友通过公网地址加入</p></div>
      <span class="chip ${playitStatusClass(s)}" style="margin-left:auto">${h(playitStatusLabel(s))}</span>
    </div>
    <div class="playit-body">
      <div class="playit-status">
        <div class="playit-copy">
          ${!s ? '<strong>正在检测 playit 状态…</strong>' : !installed ? '<strong>playit 尚未准备</strong><span>点击「准备 playit」会从安装包内置组件部署，不需要联网下载。</span>' : !active ? '<strong>playit 已准备，等待登录</strong><span>点击「登录并绑定 playit」，浏览器会打开分步引导；完成后启动器会自动启动隧道。</span>' : running ? `<strong>playit 已在后台运行</strong><span>${s.tunnelAddress ? `公网地址：${h(s.tunnelAddress)}` : '正在读取隧道地址；请到 playit.gg 控制台创建 Minecraft Java 隧道，并把本地端口指向当前的局域端口。'}</span>` : '<strong>playit 已登录，但未运行</strong><span>点击「启动 playit」，然后到控制台创建或检查隧道。</span>'}
        </div>
        <div class="playit-actions">
          ${!installed ? `<button class="btn btn-primary btn-sm" data-action="playit-install" ${busy ? 'disabled' : ''}>${busy === 'install' ? '<span class="spinner"></span> 正在准备' : `${icon('download', 13)} 准备 playit`}</button>` : ''}
          ${installed && !claimed ? `<button class="btn btn-primary btn-sm" data-action="playit-claim" ${busy ? 'disabled' : ''}>${busy === 'claim' ? '<span class="spinner"></span> 等待授权' : `${icon('user', 13)} 登录并绑定 playit`}</button>` : ''}
          ${installed && active && !running ? `<button class="btn btn-primary btn-sm" data-action="playit-start" ${busy ? 'disabled' : ''}>${busy === 'start' ? '<span class="spinner"></span> 启动中' : `${icon('play', 13)} 启动 playit`}</button>` : ''}
          ${running ? `<button class="btn btn-secondary btn-sm" data-action="playit-stop" ${busy ? 'disabled' : ''}>停止 playit</button>` : ''}
          <button class="btn btn-secondary btn-sm" data-action="playit-refresh" ${busy ? 'disabled' : ''}>${icon('refresh', 13)} 刷新</button>
          <button class="btn btn-ghost btn-sm" data-action="playit-tunnel-guide">${icon('compass', 13)} 设置步骤</button>
          <button class="btn btn-ghost btn-sm" data-action="playit-guide">${icon('info', 13)} 操作指引</button>
          ${active ? `<button class="btn btn-ghost btn-sm" data-action="playit-dashboard">${icon('external', 13)} 隧道管理</button>` : ''}
        </div>
      </div>

      ${active ? playitTunnelStepsHtml() : ''}
      ${active ? `<div class="playit-grid">
        <div class="playit-card">
          <div class="playit-card-head">${icon('radio', 15)}<strong>当前局域端口</strong></div>
          ${portText ? `<div class="playit-address"><code>127.0.0.1:${h(portText)}</code><button class="icon-btn" data-action="lan-copy" data-text="127.0.0.1:${h(portText)}" title="复制本地地址">${icon('copy', 15)}</button></div>` : `<p class="playit-hint">先在游戏内「对局域网开放」，这里会自动读取端口；然后把同样的端口填到 playit 隧道的本地端口。</p>`}
        </div>
        <div class="playit-card">
          <div class="playit-card-head">${icon('external', 15)}<strong>公网地址</strong></div>
          ${s.tunnelAddress ? `<div class="playit-address"><code>${h(s.tunnelAddress)}</code><button class="icon-btn" data-action="lan-copy" data-text="${h(s.tunnelAddress)}" title="复制公网地址">${icon('copy', 15)}</button></div><p class="playit-hint">把这个地址发给客机。若隧道尚未创建，请到 playit.gg 控制台创建 Minecraft Java 隧道。</p>` : `<p class="playit-hint">正在等待 playit 分配公网地址。请到 playit.gg 控制台创建 <b>Minecraft Java</b> 隧道，本地地址填 <code>127.0.0.1:${h(portText || '端口')}</code>。</p>`}
        </div>
      </div>` : ''}

      ${s?.lastError || p.error ? `<div class="notice warn">${icon('alert', 15)}<span>${h(p.error || s.lastError)}</span></div>` : ''}

      <div class="playit-note">${icon('info', 14)}<span>playit 是第三方公网隧道，地址可被扫描。建议在 playit 控制台开启访问限制，并只把地址发给可信玩家；版本、加载器和模组仍需一致。</span></div>
    </div>
  </section>`;
}

function paintPlayitPanel() {
  const box = $('#playit-panel');
  if (!box) return;
  box.outerHTML = playitPanelHtml();
  hydrateIcons($('#view'));
}

async function refreshPlayit() {
  if (state.playit.loading) return;
  state.playit.loading = true;
  paintPlayitPanel();
  try {
    state.playit.status = await api.invoke('playit:status', { localPort: state.lan.host?.port || 0 });
    state.playit.error = '';
    state.playit.initialized = true;
    const address = state.playit.status?.tunnelAddress || '';
    if (address && address !== state.playit.lastTunnelAddress) {
      state.playit.lastTunnelAddress = address;
      toast('playit 公网地址已分配', address, 'success', 8000);
    }
  } catch (err) {
    state.playit.error = err.message || String(err);
  } finally {
    state.playit.loading = false;
    paintPlayitPanel();
  }
}

async function installPlayit() {
  if (state.playit.busy) return;
  state.playit.busy = 'install';
  state.playit.error = '';
  paintPlayitPanel();
  try {
    state.playit.status = await api.invoke('playit:install');
    state.playit.initialized = true;
    toast('playit 已准备', '点击「登录并绑定 playit」完成浏览器授权', 'success', 6000);
  } catch (err) {
    state.playit.error = err.message || String(err);
    toast('playit 准备失败', err.message || String(err), 'error', 9000);
  } finally {
    state.playit.busy = '';
    paintPlayitPanel();
    await refreshPlayit();
  }
}

async function claimPlayit() {
  if (state.playit.busy) return;
  state.playit.busy = 'claim';
  state.playit.error = '';
  paintPlayitPanel();
  try {
    const result = await api.invoke('playit:claim');
    if (result?.url) {
      api.writeClipboard(result.url);
      toast('已打开 playit 分步引导', '在浏览器完成授权后，启动器会自动启动隧道', 'info', 12000);
    }
    await refreshPlayit();
  } catch (err) {
    state.playit.error = err.message || String(err);
    toast('playit 登录失败', err.message || String(err), 'error', 9000);
  } finally {
    state.playit.busy = '';
    paintPlayitPanel();
  }
}

async function startPlayit() {
  if (state.playit.busy) return;
  state.playit.busy = 'start';
  state.playit.error = '';
  paintPlayitPanel();
  try {
    state.playit.status = await api.invoke('playit:start');
    toast('playit 已启动', '还需要在控制台创建一次 Minecraft Java 隧道', 'success', 7000);
    openPlayitTunnelGuide();
  } catch (err) {
    state.playit.error = err.message || String(err);
    toast('playit 启动失败', err.message || String(err), 'error', 9000);
  } finally {
    state.playit.busy = '';
    paintPlayitPanel();
    await refreshPlayit();
  }
}

async function stopPlayit() {
  if (state.playit.busy) return;
  state.playit.busy = 'stop';
  paintPlayitPanel();
  try {
    state.playit.status = await api.invoke('playit:stop');
    toast('playit 已停止', '', 'info');
  } catch (err) {
    state.playit.error = err.message || String(err);
  } finally {
    state.playit.busy = '';
    paintPlayitPanel();
  }
}

function openPlayitGuide() {
  const port = state.lan.host?.port;
  openModal({
    title: 'playit.gg 外网联机指引',
    subtitle: '不需要公网 IP，也不需要朋友安装 VPN',
    wide: true,
    body: `<div class="lan-guide">
      <div class="guide-lead">${icon('globe', 18)}<div><strong>工作原理</strong><p>playit 在主机和 playit 云端之间建立一条隧道。客机连接 playit 分配的公网地址，流量转发到你电脑上的 Minecraft 局域网端口，因此不需要路由器端口映射。</p></div></div>
      <section class="guide-block">
        <h4><span>01</span>主机：准备并登录</h4>
        <ol class="guide-list numbered">
          <li>点击「准备 playit」，使用安装包内置组件，不需要单独下载。</li>
          <li>点击「登录并绑定 playit」，浏览器会打开 playit.gg 授权页；没有账号可直接注册。</li>
          <li>完成授权后启动器会自动启动 playit 隧道。</li>
        </ol>
      </section>
      <div class="guide-two">
        <section class="guide-block">
          <h4><span>02</span>主机：创建隧道</h4>
          <ol class="guide-list numbered">
            <li>正常创建房间并进入世界。</li>
            <li>游戏内按 <kbd>Esc</kbd> → 对局域网开放 → 创建局域网世界。</li>
            <li>回到启动器，记下面板上的本地端口，例如 <code>54321</code>。</li>
            <li>打开「隧道管理」，创建 <b>Minecraft Java</b> 隧道，本地地址填 <code>127.0.0.1:54321</code>。</li>
            <li>复制 playit 控制台生成的 <code>*.playit.gg:端口</code> 地址。</li>
          </ol>
        </section>
        <section class="guide-block">
          <h4><span>03</span>客机：加入</h4>
          <ol class="guide-list numbered">
            <li>不需要安装 playit，也不需要公网 IP。</li>
            <li>在 Minecraft「多人游戏 → 直接连接」输入主机发来的 playit 地址。</li>
            <li>版本、加载器和模组必须与主机一致。</li>
            <li>主机保持游戏世界开放，playit 保持运行。</li>
          </ol>
        </section>
      </div>
      <section class="guide-block">
        <h4><span>04</span>注意</h4>
        <ul class="guide-list">
          <li>playit 隧道是公网入口，建议只把地址发给熟人，并在控制台设置访问限制。</li>
          <li>本地端口是 Minecraft 对局域网开放时随机生成的端口，不是 25565；重新开放世界后端口可能变化，需要同步修改隧道。</li>
          <li>免费隧道可能有延迟、带宽限制或临时地址；长期多人建议使用固定服务器。</li>
          <li>Tailscale 和 playit 可以二选一，不要同时把同一个世界暴露到多个公网入口。</li>
        </ul>
      </section>
      ${port ? `<div class="notice info">${icon('info', 16)}<span>当前检测到本地端口 <b>${h(String(port))}</b>，创建隧道时可以直接使用 <code>127.0.0.1:${h(String(port))}</code>。</span></div>` : `<div class="notice warn">${icon('info', 16)}<span>先在游戏内「对局域网开放」，启动器才能读取当前端口。</span></div>`}
    </div>`,
    footer: `<button class="btn btn-secondary" data-modal-close>知道了</button>`,
  });
}


let lanScanTimer = null;
let integrationWatchTimer = null;

function startIntegrationWatch() {
  if (integrationWatchTimer) return;
  integrationWatchTimer = setInterval(() => {
    if (state.route !== 'lan') return;
    if (state.tailscale.status?.installed && !state.tailscale.loading) refreshTailscale();
    if (state.playit.status?.installed && !state.playit.loading) refreshPlayit();
    refreshSaveShareState();
  }, 2500);
}

function stopIntegrationWatch() {
  if (integrationWatchTimer) clearInterval(integrationWatchTimer);
  integrationWatchTimer = null;
}

function startLanScan() {
  if (lanScanTimer) return;
  lanScanTimer = setInterval(() => {
    if (state.route === 'lan' && !state.lan.loading) refreshLanState();
  }, 1500);
}

function stopLanScan() {
  if (lanScanTimer) clearInterval(lanScanTimer);
  lanScanTimer = null;
}

