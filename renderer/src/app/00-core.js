import { icon, logo } from './icons.js';
import { SPONSOR_CONFIG } from './sponsor-config.js';
import { CHANGELOG } from './changelog.js';

const api = window.oasis;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const state = {
  boot: null,
  route: 'home',
  versions: null,
  versionsLoading: false,
  versionsPromise: null,
  versionsError: '',
  versionType: 'release',
  versionQuery: '',
  versionLimit: 30,
  selectedInstanceId: null,
  running: new Map(),
  tasks: new Map(),
  taskOrder: [],
  taskHistory: [],
  taskStackCollapsed: false,
  update: { checking: false, data: null, error: '' },
  announcements: { tab: 'updates', category: 'content' },
  taskTimers: new Map(),
  launchBusy: new Set(),
  modCheckInstanceId: '',
  repairBusy: new Set(),
  versionInstalling: new Set(),
  modInstalling: new Set(),
  mods: {
    instanceId: '',
    module: 'mods',
    tab: 'discover',
    query: '',
    sort: 'relevance',
    mirror: 'mcim',
    limit: 12,
    data: null,
    loading: false,
    refreshing: false,
    error: '',
    installed: [],
    installedLoading: false,
    loadedAt: 0,
    requestId: 0,
  },
  network: {
    name: '正在检测网络…',
    count: 0,
    peers: [],
    self: null,
  },
  systemMemory: { totalMb: 0, freeMb: 0 },
  ipv6: {
    status: null,
    loading: false,
    busy: '',
    autoTried: '',
    autoOpen: true,
    address: '',
  },
  invite: {
    status: null,
    loading: false,
    busy: '',
    name: '',
    revealed: false,
    hostRevealed: false,
    resolved: null,
  },
  share: {
    state: null,
    loading: false,
    busy: '',
    instanceId: '',
    kinds: ['mods'],
    targetInstanceId: '',
    selected: {},
  },
  skins: {
    items: [],
    loading: false,
    importing: false,
    applying: '',
    loaded: false,
  },
  components: {
    instanceId: '',
    tab: 'mods',
    query: '',
    data: null,
    loading: false,
    error: '',
    busy: '',
  },
  tailscale: {
    status: null,
    loading: false,
    error: '',
    busy: '',
    initialized: false,
  },
  playit: {
    status: null,
    loading: false,
    error: '',
    busy: '',
    initialized: false,
    lastTunnelAddress: '',
  },
  resourceScan: {
    visible: false,
    running: false,
    done: false,
    error: '',
    percent: 0,
    phase: 'discover',
    phaseLabel: '准备检索',
    stage: '正在准备检索本机资源…',
    detail: '',
    counts: { roots: 0, versions: 0, mods: 0 },
    startedAt: 0,
    scanToken: '',
    auto: false,
    hidden: false,
    result: null,
    resultKey: '',
    prompts: [],
    versionsPrompted: false,
    modsPrompted: false,
    modalTab: 'versions',
  },
  javaDetect: null,
  sourceTest: null,
  speedTests: { game: null, mods: null, shaders: null, java: null },
  speedTesting: '',
  sourceStatus: null,
  lan: {
    rooms: [],
    scanning: false,
    host: null,
    addresses: [],
    discoveryError: '',
    initialized: false,
    loading: false,
    worlds: [],
    worldsLoading: false,
    worldsInstanceId: '',
    hostInstanceId: '',
    guestInstanceId: '',
    guestActive: null,
    worldId: '',
    manualAddress: '',
    tailscaleAddress: '',
    fallbackPort: '',
    hostBusy: false,
    joinBusy: false,
    preflight: null,
    preflightBusy: false,
    roomSignature: '',
    hostSignature: '',
  },
  social: {
    data: null,
    loading: false,
    error: '',
    busy: '',
    loadedAt: 0,
    searchId: '',
    searchResult: null,
    searchError: '',
    searchBusy: false,
    activeConversationId: '',
    activeConversation: null,
    messages: [],
    messagesLoading: false,
    messagesError: '',
    draft: '',
    chatBusy: false,
    profileEdit: null,
  },
  offlineLan: {
    status: null,
    loading: false,
    busy: '',
    error: '',
    serverResult: null,
  },
  saveShare: {
    state: null,
    saves: [],
    loading: false,
    busy: '',
    error: '',
    hostInstanceId: '',
    saveId: '',
    targetInstanceId: '',
    loadedAt: 0,
  },
  recommend: {
    instanceId: '',
    busy: '',
    error: '',
    javaMajor: 21,
  },
  logModal: null,
  modal: null,
  bootError: '',
};

const LOADERS = {
  vanilla: { label: '原版', mark: 'V', desc: '纯净官方体验' },
  fabric: { label: 'Fabric', mark: 'Fa', desc: '轻量 · 更新快' },
  quilt: { label: 'Quilt', mark: 'Qu', desc: 'Fabric 兼容 · 新生态' },
  forge: { label: 'Forge', mark: 'Fo', desc: '经典 · 生态广' },
  neoforge: { label: 'NeoForge', mark: 'Ne', desc: 'Forge 新分支' },
};

const VERSION_TYPES = {
  release: { label: '正式版', cls: 'green' },
  snapshot: { label: '快照', cls: 'amber' },
  old_beta: { label: '远古 Beta', cls: 'blue' },
  old_alpha: { label: '远古 Alpha', cls: 'blue' },
};

const FALLBACK_CATEGORIES = {
  optimization: '优化',
  utility: '实用',
  adventure: '冒险',
  decoration: '装饰',
  technology: '科技',
  magic: '魔法',
  worldgen: '世界生成',
  library: '前置库',
  storage: '存储',
  equipment: '装备',
  mobs: '生物',
  management: '管理',
};

function h(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function hydrateIcons(root = document) {
  $$('[data-icon]', root).forEach((el) => {
    el.innerHTML = icon(el.dataset.icon, Number(el.dataset.size) || 18);
  });
}

function formatNumber(value) {
  return new Intl.NumberFormat('zh-CN', { notation: value > 999999 ? 'compact' : 'standard', maximumFractionDigits: 1 }).format(Number(value) || 0);
}

function formatDate(value, withTime = false) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return withTime
    ? date.toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    : date.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' });
}

function timeAgo(value) {
  if (!value) return '尚未游玩';
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff) || diff < 0) return formatDate(value);
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const hour = Math.floor(min / 60);
  if (hour < 24) return `${hour} 小时前`;
  const day = Math.floor(hour / 24);
  if (day < 30) return `${day} 天前`;
  return formatDate(value);
}

function formatPlaytime(ms) {
  const hours = (Number(ms) || 0) / 3600000;
  if (hours < 0.1) return '不到 1 小时';
  if (hours < 10) return `${hours.toFixed(1)} 小时`;
  return `${Math.round(hours)} 小时`;
}

function formatMemoryMb(mb) {
  const value = Number(mb) || 0;
  if (value >= 1024) {
    const gb = value / 1024;
    return `${Number.isInteger(gb) ? gb : gb.toFixed(1)} GB`;
  }
  return `${value} MB`;
}

function formatWeekPlay(ms) {
  const value = Number(ms) || 0;
  if (value < 60000) return '0 分钟';
  const hours = value / 3600000;
  if (hours < 1) return `${Math.max(1, Math.round(value / 60000))} 分钟`;
  if (hours < 10) return `${hours.toFixed(1)} 小时`;
  return `${Math.round(hours)} 小时`;
}

function formatSpeed(bytesPerSecond) {
  const value = Number(bytesPerSecond) || 0;
  if (value <= 0) return '—';
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB/s`;
  return `${Math.max(1, Math.round(value / 1024))} KB/s`;
}

function formatBytesCompact(bytes) {
  const value = Number(bytes) || 0;
  if (value <= 0) return '0 B';
  if (value >= 1024 * 1024 * 1024) return `${(value / 1024 / 1024 / 1024).toFixed(2)} GB`;
  if (value >= 1024 * 1024) return `${(value / 1024 / 1024).toFixed(1)} MB`;
  if (value >= 1024) return `${Math.round(value / 1024)} KB`;
  return `${Math.round(value)} B`;
}

function formatEta(seconds) {
  const value = Math.max(0, Math.round(Number(seconds) || 0));
  if (value < 60) return `${value} 秒`;
  if (value < 3600) return `${Math.floor(value / 60)} 分 ${value % 60} 秒`;
  return `${Math.floor(value / 3600)} 时 ${Math.floor((value % 3600) / 60)} 分`;
}

function sourceSpeedText(result) {
  if (!result) return '未测速';
  if (!result.ok) {
    if (result.timedOut && result.bytes) return `${formatSpeed(result.bytesPerSecond)}（超时）`;
    return '连接失败';
  }
  if (!result.bytes) return '连接失败';
  return formatSpeed(result.bytesPerSecond);
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 12) return '早上好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

function hashCode(text) {
  let hash = 0;
  for (let i = 0; i < String(text).length; i += 1) {
    hash = ((hash << 5) - hash + String(text).charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function avatarData(name, image = '') {
  if (typeof image === 'string' && /^data:image\/(png|jpeg|webp);base64,/i.test(image) && image.length < 700000) return image;
  const hash = hashCode(name || 'Steve');
  const bgs = ['#243d2c', '#2c3345', '#3b2e2a', '#2b3a38', '#373044', '#273b45'];
  const shirts = ['#4f8b67', '#6276a8', '#a87555', '#4f9b9a', '#7e5e9e', '#4b7f94'];
  const skins = ['#d9a27a', '#c88e66', '#e2b38e', '#b87d57', '#d8a07e', '#c68a63'];
  const hairs = ['#3a2a1d', '#1e1a17', '#5c3b22', '#2a2a2a', '#4b2e1b', '#241d1b'];
  const bg = bgs[hash % bgs.length];
  const shirt = shirts[(hash >> 3) % shirts.length];
  const skin = skins[(hash >> 6) % skins.length];
  const hair = hairs[(hash >> 9) % hairs.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="${bg}"/><rect x="7" y="22" width="18" height="10" rx="2" fill="${shirt}"/><rect x="9" y="7" width="14" height="15" fill="${skin}"/><rect x="9" y="6" width="14" height="5" fill="${hair}"/><rect x="8" y="8" width="2" height="7" fill="${hair}"/><rect x="22" y="8" width="2" height="5" fill="${hair}"/><rect x="12" y="13" width="3" height="3" fill="#1c2721"/><rect x="18" y="13" width="3" height="3" fill="#1c2721"/><rect x="12" y="14" width="1" height="1" fill="#e8f8ee"/><rect x="18" y="14" width="1" height="1" fill="#e8f8ee"/><rect x="14" y="18" width="5" height="1" fill="#7d4a3e"/><rect x="10" y="22" width="4" height="2" fill="${shirt}" opacity=".65"/></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function avatar(name, cls = '', image = '') {
  return `<span class="avatar ${cls}"><img src="${avatarData(name, image)}" alt="${h(name)}" draggable="false"></span>`;
}

function accountDisplayName(account) {
  if (!account) return '';
  return account.nickname || account.name || account.username || '';
}

function profileDisplayName(profile) {
  if (!profile) return '';
  return profile.displayName || profile.nickname || profile.playerName || profile.id || '';
}

function getActiveInstance() {
  if (!state.boot) return null;
  const id = state.boot.library.activeInstanceId;
  return state.boot.library.instances.find((item) => item.id === id) || state.boot.library.instances[0] || null;
}

function getInstance(id) {
  return state.boot?.library.instances.find((item) => item.id === id) || null;
}

function getAccount() {
  if (!state.boot) return null;
  const { accounts, activeId } = state.boot.accounts;
  return accounts.find((item) => item.id === activeId) || accounts[0] || null;
}

function loaderInfo(loader) {
  return LOADERS[loader] || LOADERS.vanilla;
}

function currentTargetInstance() {
  const id = state.selectedInstanceId || state.boot?.library.activeInstanceId;
  return getInstance(id) || getActiveInstance();
}

function syncSelection() {
  if (!state.boot) return;
  const instances = state.boot.library.instances;
  if (!state.selectedInstanceId || !instances.some((item) => item.id === state.selectedInstanceId)) {
    state.selectedInstanceId = state.boot.library.activeInstanceId || instances[0]?.id || null;
  }
}

function isRunning(id) {
  return state.running.has(id);
}

function assetSyncText(assets) {
  if (!assets) return '登录后会自动同步账号资料与皮肤库到云端。';
  if (assets.status === 'syncing') return '正在同步账号资料与皮肤库…';
  if (assets.status === 'error') return `云端资产同步失败：${assets.error || '请稍后再试'}`;
  if (assets.status === 'synced') {
    const parts = [`${assets.skins || 0} 个皮肤`];
    if (assets.restoredSkins > 0) parts.push(`恢复 ${assets.restoredSkins} 个`);
    if (assets.appliedRestored) parts.push('已恢复选择的皮肤');
    return `云端资产已同步：${parts.join(' · ')}`;
  }
  return '登录后会自动同步账号资料与皮肤库到云端。';
}

function toast(title, message = '', type = 'success', timeout = 4600) {
  const root = $('#toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'check';
  el.innerHTML = `
    <span class="toast-icon">${icon(iconName, 14)}</span>
    <span class="toast-copy"><strong>${h(title)}</strong>${message ? `<p>${h(message)}</p>` : ''}</span>
    <button class="toast-close" type="button" aria-label="关闭">${icon('x', 13)}</button>`;
  const close = () => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 230);
  };
  el.querySelector('.toast-close').addEventListener('click', close);
  root.appendChild(el);
  while (root.children.length > 4) root.firstElementChild.remove();
  setTimeout(close, timeout);
}

function cleanError(err) {
  return String(err?.message || err || '未知错误').replace(/^Error invoking remote method '[^']+': Error: /, '');
}

// ==== LOCAL RESOURCE SCAN ====

const RESOURCE_SCAN_PHASE_LABELS = {
  discover: '定位游戏目录',
  versions: '游戏包体',
  mods: '模组文件',
  finalize: '保存结果',
  done: '检索完成',
};

function resourceScanResultFrom(value) {
  if (!value || typeof value !== 'object') return null;
  if (value.result && value.result.stats && Array.isArray(value.result.versions)) return value.result;
  if (value.stats && Array.isArray(value.versions)) return value;
  return null;
}

function resourceScanPanelVisible() {
  const scan = state.resourceScan;
  return Boolean(!scan.hidden && (scan.visible || scan.running));
}

function scanPanelHeight() {
  const panel = $('#resource-scan-root .resource-scan-card');
  return panel ? Math.ceil(panel.getBoundingClientRect().height) : 0;
}

function syncScanPanelOffset() {
  const height = resourceScanPanelVisible() ? scanPanelHeight() : 0;
  document.body.style.setProperty('--scan-panel-height', `${height}px`);
}

function renderScanPrompts() {
  const root = $('#scan-toast-root');
  if (!root) return;
  const prompts = state.resourceScan.prompts || [];
  root.innerHTML = prompts.map((prompt) => {
    const iconName = prompt.type === 'error' ? 'alert' : prompt.type === 'info' ? 'info' : 'check';
    const mainTag = prompt.clickable ? 'button' : 'div';
    const mainAttrs = prompt.clickable
      ? `type="button" data-action="scan-prompt-open" data-prompt="${h(prompt.id)}"`
      : '';
    return `<div class="scan-toast ${prompt.type || 'success'}" data-scan-prompt-id="${h(prompt.id)}">
      <${mainTag} class="scan-toast-main" ${mainAttrs}>
        <span class="scan-toast-icon">${icon(iconName, 15)}</span>
        <span class="scan-toast-copy"><strong>${h(prompt.title)}</strong><p>${h(prompt.message || '')}</p></span>
        ${prompt.clickable ? `<span class="scan-toast-arrow">${icon('chevronRight', 14)}</span>` : ''}
      </${mainTag}>
      <button class="scan-toast-close" type="button" data-action="scan-prompt-close" data-prompt="${h(prompt.id)}" aria-label="关闭提示">${icon('x', 12)}</button>
    </div>`;
  }).join('');
  hydrateIcons(root);
  syncScanPanelOffset();
}

function addScanPrompt({ id = '', title, message = '', type = 'success', clickable = false, persistent = false, duration = 0 }) {
  const scan = state.resourceScan;
  const promptId = id || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  scan.prompts = scan.prompts.filter((item) => item.id !== promptId);
  scan.prompts.push({ id: promptId, title, message, type, clickable, persistent, createdAt: Date.now() });
  while (scan.prompts.length > 3) scan.prompts.shift();
  renderScanPrompts();
  const timeout = Number(duration) || (persistent ? 5000 : 3200);
  setTimeout(() => removeScanPrompt(promptId), timeout);
  return promptId;
}

function removeScanPrompt(id) {
  const scan = state.resourceScan;
  const before = scan.prompts.length;
  scan.prompts = scan.prompts.filter((item) => item.id !== id);
  if (scan.prompts.length !== before) renderScanPrompts();
}

function renderResourceScan() {
  const root = $('#resource-scan-root');
  if (!root) return;
  const scan = state.resourceScan;
  const visible = resourceScanPanelVisible();
  document.body.classList.toggle('scan-open', visible);
  if (!visible) {
    root.innerHTML = '';
    syncScanPanelOffset();
    return;
  }

  const percent = Math.max(0, Math.min(100, Math.round(Number(scan.percent) || 0)));
  const counts = scan.counts || { roots: 0, versions: 0, mods: 0 };
  const phaseLabel = scan.phaseLabel || RESOURCE_SCAN_PHASE_LABELS[scan.phase] || '检索中';
  const stateClass = scan.error ? 'error' : scan.done ? 'done' : 'running';
  const iconName = scan.error ? 'alert' : scan.done ? 'check' : 'search';
  const detail = scan.detail ? String(scan.detail) : '';
  const doneActions = scan.done ? `
    <div class="resource-scan-actions">
      <button class="btn btn-primary btn-sm" type="button" data-action="scan-view-result">${icon('layers', 13)} 查看检索结果</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="scan-close-panel">收起</button>
    </div>` : '';
  const errorActions = scan.error ? `
    <div class="resource-scan-actions">
      <button class="btn btn-secondary btn-sm" type="button" data-action="scan-rescan">${icon('refresh', 13)} 重新检索</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="scan-close-panel">收起</button>
    </div>` : '';

  root.innerHTML = `<section class="resource-scan-card ${stateClass}" role="status" aria-live="polite">
    <div class="resource-scan-head">
      <span class="resource-scan-icon">${icon(iconName, 16)}</span>
      <div class="resource-scan-copy">
        <div class="resource-scan-title">
          <strong>${scan.error ? '本机资源检索未完成' : scan.done ? '本机资源检索完成' : '正在检索本机资源'}</strong>
          <span class="resource-scan-phase">${h(phaseLabel)}</span>
        </div>
        <p class="resource-scan-stage">${h(scan.error || scan.stage || '正在准备…')}</p>
      </div>
      <button class="resource-scan-close" type="button" data-action="scan-close-panel" aria-label="收起检索弹窗">${icon('x', 14)}</button>
    </div>
    <div class="resource-scan-bar"><span style="width:${percent}%"></span></div>
    <div class="resource-scan-meta">
      <span class="resource-scan-percent">${percent}%</span>
      <span>${icon('box', 11)} ${Number(counts.versions) || 0} 个包体</span>
      <span>${icon('layers', 11)} ${Number(counts.mods) || 0} 个模组</span>
      <span>${icon('folder', 11)} ${Number(counts.roots) || 0} 个目录</span>
    </div>
    ${detail ? `<div class="resource-scan-detail" title="${h(detail)}">${h(detail)}</div>` : ''}
    ${doneActions}
    ${errorActions}
  </section>`;
  hydrateIcons(root);
  syncScanPanelOffset();
}

function handleResourceScanProgress(payload) {
  if (!payload || typeof payload !== 'object') return;
  const scan = state.resourceScan;
  if (!scan.scanToken) scan.scanToken = `${Date.now()}`;
  if (!scan.hidden) scan.visible = true;
  scan.running = payload.phase !== 'done';
  scan.done = payload.phase === 'done';
  scan.error = '';
  scan.percent = Number(payload.percent) || 0;
  scan.phase = payload.phase || 'discover';
  scan.phaseLabel = payload.phaseLabel || RESOURCE_SCAN_PHASE_LABELS[scan.phase] || '检索中';
  scan.stage = payload.stage || scan.stage;
  scan.detail = payload.detail || '';
  scan.counts = {
    roots: Number(payload.counts?.roots) || 0,
    versions: Number(payload.counts?.versions) || 0,
    mods: Number(payload.counts?.mods) || 0,
  };
  if (payload.durationMs) scan.durationMs = Number(payload.durationMs) || 0;

  if (scan.phase === 'mods' && !scan.versionsPrompted) {
    scan.versionsPrompted = true;
    if (scan.counts.versions > 0) {
      addScanPrompt({
        id: `${scan.scanToken}-versions`,
        title: '游戏包体检索成功',
        message: `已发现 ${scan.counts.versions} 个游戏包体，继续检索模组…`,
        type: 'success',
      });
    }
  }
  if (scan.phase === 'mods' && !scan.modsPrompted && scan.counts.mods > 0) {
    scan.modsPrompted = true;
    addScanPrompt({
      id: `${scan.scanToken}-mods`,
      title: '发现本机模组',
      message: `已读取 ${scan.counts.mods} 个模组，仍在继续检索…`,
      type: 'success',
    });
  }
  renderResourceScan();
}

function finishResourceScan(value) {
  const result = resourceScanResultFrom(value);
  if (!result) return;
  const key = String(result.scannedAt || '');
  if (key && state.resourceScan.resultKey === key) return;
  const scan = state.resourceScan;
  scan.result = result;
  scan.resultKey = key;
  if (!scan.scanToken) scan.scanToken = `${Date.now()}`;
  scan.running = false;
  scan.done = true;
  if (!scan.hidden) scan.visible = true;
  scan.error = '';
  scan.percent = 100;
  scan.phase = 'done';
  scan.phaseLabel = '检索完成';
  scan.counts = {
    roots: Number(result.stats?.roots) || 0,
    versions: Number(result.stats?.versions) || 0,
    mods: Number(result.stats?.mods) || 0,
  };
  scan.stage = `共发现 ${scan.counts.versions} 个游戏包体、${scan.counts.mods} 个模组`;
  scan.detail = result.storagePath || '';
  scan.durationMs = Number(result.durationMs) || 0;

  if (state.boot?.resources) {
    state.boot.resources.lastScan = {
      scannedAt: result.scannedAt,
      durationMs: result.durationMs,
      appVersion: result.appVersion,
      reason: result.reason,
      stats: result.stats,
    };
    state.boot.resources.autoScanDue = false;
    state.boot.resources.storagePath = result.storagePath || state.boot.resources.storagePath;
  }

  addScanPrompt({
    id: `${scan.scanToken}-final`,
    title: '本机资源检索完成',
    message: `发现 ${scan.counts.versions} 个游戏包体、${scan.counts.mods} 个模组。点击查看本次检索详情。`,
    type: 'success',
    clickable: true,
    persistent: true,
    duration: 5500,
  });
  renderResourceScan();
  if (state.route === 'settings' && !state.modal) renderSettingsRoute();
}

function failResourceScan(error) {
  const scan = state.resourceScan;
  scan.running = false;
  scan.done = false;
  scan.visible = true;
  scan.error = cleanError(error);
  scan.stage = '检索中断，请检查目录权限后重试';
  renderResourceScan();
  addScanPrompt({
    id: 'resource-scan-error',
    title: '本机资源检索未完成',
    message: scan.error,
    type: 'error',
    persistent: true,
    duration: 7000,
  });
}

async function startResourceScan({ auto = false } = {}) {
  if (!api) return;
  if (state.resourceScan.running) {
    state.resourceScan.visible = true;
    renderResourceScan();
    return;
  }
  const previous = state.resourceScan.result;
  state.resourceScan = {
    ...state.resourceScan,
    visible: true,
    hidden: false,
    running: true,
    done: false,
    error: '',
    percent: 0,
    phase: 'discover',
    phaseLabel: '定位游戏目录',
    stage: '正在查找本机 Minecraft 目录…',
    detail: '',
    counts: { roots: 0, versions: 0, mods: 0 },
    startedAt: Date.now(),
    scanToken: `${Date.now()}`,
    auto,
    result: previous,
    resultKey: '',
    prompts: [],
    versionsPrompted: false,
    modsPrompted: false,
  };
  renderScanPrompts();
  renderResourceScan();
  try {
    const response = await api.invoke('resources:scan', { reason: auto ? 'auto' : 'manual' });
    if (response?.running) {
      state.resourceScan.stage = '已有一次检索正在进行，请稍候…';
      renderResourceScan();
      return;
    }
    const result = resourceScanResultFrom(response);
    if (result) {
      finishResourceScan(result);
      return;
    }
    failResourceScan(new Error('检索没有返回结果'));
  } catch (err) {
    failResourceScan(err);
  }
}

function maybeAutoScanResources() {
  const info = state.boot?.resources;
  if (!info?.autoScanDue) return;
  let attempts = 0;
  const attempt = () => {
    if (!state.boot || state.resourceScan.running) return;
    // 首次启动的账号弹窗优先，避免检索弹窗被遮住；最多等待约 20 秒。
    if (state.modal && attempts < 10) {
      attempts += 1;
      setTimeout(attempt, 2000);
      return;
    }
    startResourceScan({ auto: true });
  };
  setTimeout(attempt, 1800);
}

function resourceScanSummaryText() {
  const scan = state.resourceScan;
  if (scan.running) {
    return `正在检索：${scan.phaseLabel || '准备中'} ${Math.round(Number(scan.percent) || 0)}%`;
  }
  const last = state.boot?.resources?.lastScan;
  if (!last?.scannedAt) {
    return '首次安装或更新后会自动检索本机已下载的游戏包体和模组，结果只保存在本机。';
  }
  const versions = Number(last.stats?.versions) || 0;
  const mods = Number(last.stats?.mods) || 0;
  return `上次检索：${formatDate(last.scannedAt, true)} · ${versions} 个游戏包体 · ${mods} 个模组`;
}

function resourceScanLoaderLabel(loader) {
  return loaderInfo(loader || 'vanilla').label;
}

function resourceScanGrouped(items, keyName) {
  const groups = new Map();
  for (const item of items) {
    const key = String(item[keyName] || '');
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

function resourceScanRootHeader(root, count, bytes) {
  return `<div class="scan-result-group-head">
    <span class="scan-result-root-icon">${icon('folder', 14)}</span>
    <div class="scan-result-root-copy">
      <strong>${h(root?.label || root?.path || '游戏目录')}</strong>
      <p title="${h(root?.path || '')}">${h(root?.path || '')}</p>
    </div>
    <span class="scan-result-root-count">${count} 个 · ${formatCacheSize(bytes || 0)}</span>
    <button class="icon-btn" type="button" title="打开目录" data-action="scan-open-path" data-path="${h(root?.path || '')}">${icon('folder', 14)}</button>
  </div>`;
}

function resourceScanModalBody(result, tab = 'versions') {
  const versions = Array.isArray(result.versions) ? result.versions : [];
  const mods = Array.isArray(result.mods) ? result.mods : [];
  const roots = Array.isArray(result.roots) ? result.roots : [];
  const stats = result.stats || {};
  const rootMap = new Map(roots.map((root) => [root.path, root]));
  const active = ['versions', 'mods', 'roots'].includes(tab) ? tab : 'versions';
  const tabs = [
    ['versions', `游戏包体 ${versions.length}`],
    ['mods', `模组 ${mods.length}`],
    ['roots', `检索目录 ${roots.length}`],
  ];

  let listHtml = '';
  const limit = 240;
  if (active === 'versions') {
    if (!versions.length) {
      listHtml = `<div class="scan-empty">${icon('box', 26)}<strong>没有发现游戏包体</strong><p>可以回到版本库下载原版或整合包。</p></div>`;
    } else {
      const groups = resourceScanGrouped(versions.slice(0, limit), 'gameRoot');
      listHtml = [...groups.entries()].map(([rootPath, rows]) => {
        const root = rootMap.get(rootPath) || { path: rootPath, label: rows[0]?.rootLabel || '游戏目录' };
        const bytes = rows.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
        const items = rows.map((item) => `<div class="scan-result-row">
          <span class="scan-result-item-icon">${icon('box', 15)}</span>
          <div class="scan-result-item-main">
            <div class="scan-result-item-title">
              <strong>${h(item.versionId)}</strong>
              <span class="scan-badge loader">${h(resourceScanLoaderLabel(item.loader))}</span>
              <span class="scan-badge">${h(item.typeLabel || '版本')}</span>
            </div>
            <p>${h(item.source || '')}${item.inheritsFrom ? ` · 基于 ${h(item.inheritsFrom)}` : ''} · ${Number(item.size) ? formatCacheSize(item.size) : '继承版本'}${item.modsCount ? ` · ${item.modsCount} 个模组` : ''}</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="scan-open-path" data-path="${h(item.path)}">${icon('folder', 12)} 打开</button>
        </div>`).join('');
        return `<section class="scan-result-group">${resourceScanRootHeader(root, rows.length, bytes)}${items}</section>`;
      }).join('');
    }
  } else if (active === 'mods') {
    if (!mods.length) {
      listHtml = `<div class="scan-empty">${icon('layers', 26)}<strong>没有发现模组</strong><p>整合包或 .minecraft/mods 中的 .jar 会显示在这里。</p></div>`;
    } else {
      const groups = resourceScanGrouped(mods.slice(0, limit), 'dir');
      listHtml = [...groups.entries()].map(([dirPath, rows]) => {
        const root = rootMap.get(rows[0]?.gameRoot) || { path: rows[0]?.gameRoot || dirPath, label: rows[0]?.rootLabel || '模组目录' };
        const bytes = rows.reduce((sum, item) => sum + (Number(item.size) || 0), 0);
        const items = rows.map((item) => `<div class="scan-result-row">
          <span class="scan-result-item-icon mod">${icon('layers', 15)}</span>
          <div class="scan-result-item-main">
            <div class="scan-result-item-title">
              <strong>${h(item.title || item.filename)}</strong>
              ${item.version ? `<span class="scan-badge">${h(item.version)}</span>` : ''}
              ${item.enabled ? '' : '<span class="scan-badge off">已禁用</span>'}
            </div>
            <p title="${h(item.path)}">${h(item.filename)} · ${formatCacheSize(item.size)}${item.modId ? ` · ${h(item.modId)}` : ''}</p>
          </div>
          <button class="btn btn-ghost btn-sm" type="button" data-action="scan-open-path" data-path="${h(item.path)}" data-reveal="1">${icon('folder', 12)} 定位</button>
        </div>`).join('');
        return `<section class="scan-result-group">${resourceScanRootHeader(root, rows.length, bytes)}${items}</section>`;
      }).join('');
    }
  } else if (!roots.length) {
    listHtml = `<div class="scan-empty">${icon('folder', 26)}<strong>没有发现游戏目录</strong><p>首次安装后可以在设置中手动重新检索。</p></div>`;
  } else {
    listHtml = roots.map((root) => `<div class="scan-result-row">
      <span class="scan-result-item-icon">${icon('folder', 15)}</span>
      <div class="scan-result-item-main">
        <div class="scan-result-item-title"><strong>${h(root.label || '游戏目录')}</strong><span class="scan-badge">${h(root.source || '本地')}</span></div>
        <p title="${h(root.path)}">${h(root.path)}</p>
        <p>${Number(root.versions) || 0} 个包体 · ${Number(root.mods) || 0} 个模组 · ${formatCacheSize((Number(root.versionBytes) || 0) + (Number(root.modBytes) || 0))}</p>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" data-action="scan-open-path" data-path="${h(root.path)}">${icon('folder', 12)} 打开</button>
    </div>`).join('');
  }

  const truncated = active === 'versions' ? versions.length > limit : active === 'mods' ? mods.length > limit : false;
  return `<div class="scan-result-summary">
    <div class="scan-summary-tile"><span>游戏包体</span><strong>${Number(stats.versions) || versions.length}</strong><small>个版本</small></div>
    <div class="scan-summary-tile"><span>模组</span><strong>${Number(stats.mods) || mods.length}</strong><small>个 .jar</small></div>
    <div class="scan-summary-tile"><span>游戏目录</span><strong>${Number(stats.roots) || roots.length}</strong><small>处位置</small></div>
    <div class="scan-summary-tile"><span>检索用时</span><strong>${((Number(result.durationMs) || 0) / 1000).toFixed(1)}</strong><small>秒</small></div>
  </div>
  <div class="scan-result-note">${icon('info', 14)}<span>结果已保存在启动器数据目录，不会移动、修改或上传本机文件。${result.scannedAt ? ` 检索时间：${h(formatDate(result.scannedAt, true))}。` : ''}${result.stats?.discoveryTimedOut ? ' 磁盘目录过多，本次只检索了部分位置。' : ''}</span></div>
  <div class="scan-result-tabs">${tabs.map(([key, label]) => `<button class="scan-result-tab ${active === key ? 'active' : ''}" type="button" data-action="scan-tab" data-tab="${key}">${h(label)}</button>`).join('')}</div>
  <div class="scan-result-list">${listHtml}</div>
  ${truncated ? `<p class="scan-result-more">列表较长，仅显示前 ${limit} 条；完整结果已保存到本机。</p>` : ''}
  <p class="scan-result-path">${icon('save', 12)} <span>${h(result.storagePath || '')}</span></p>`;
}

function openResourceScanModal(result, tab = 'versions') {
  const data = resourceScanResultFrom(result);
  if (!data) return;
  state.resourceScan.result = data;
  state.resourceScan.modalTab = tab;
  openModal({
    title: '本机资源检索结果',
    subtitle: '本次只读取本地目录与文件信息，不会移动、修改或上传任何资源。',
    wide: true,
    body: resourceScanModalBody(data, tab),
    footer: `<button class="btn btn-ghost foot-left" type="button" data-action="scan-open-storage">${icon('folder', 13)} 存储位置</button>
      <button class="btn btn-secondary" type="button" data-action="scan-rescan">${icon('refresh', 13)} 重新检索</button>
      <button class="btn btn-primary" type="button" data-action="scan-close-modal">关闭</button>`,
  });
}

async function viewResourceScanResult() {
  let result = state.resourceScan.result;
  if (!result && api) {
    try {
      result = await api.invoke('resources:latest');
    } catch (err) {
      toast('读取检索结果失败', cleanError(err), 'error');
      return;
    }
  }
  if (!result?.scannedAt) {
    toast('还没有检索结果', '点击“检索游戏包体资源”先扫描一次本机资源', 'info');
    return;
  }
  openResourceScanModal(result);
}

function setText(el, value) {
  if (!el) return;
  const text = String(value == null ? '' : value);
  if (el.textContent !== text) el.textContent = text;
}

function createTaskCard(task) {
  const el = document.createElement('div');
  el.className = 'task-card';
  el.dataset.taskId = task.id;
  el.innerHTML = `<div class="task-head">
      <span class="task-icon" data-task-icon></span>
      <div class="task-copy">
        <div class="task-title"><span data-task-title></span><span class="task-pct" data-task-pct></span></div>
        <div class="task-stage" data-task-stage></div>
        <div class="task-stats" data-task-stats hidden></div>
        <div class="task-detail" data-task-detail hidden></div>
      </div>
      <button class="task-close" type="button" data-task-close="${h(task.id)}" aria-label="关闭">${icon('x', 14)}</button>
    </div>
    <div class="task-error" data-task-error hidden></div>
    <div class="task-bar"><span data-task-progress></span></div>
    <div class="task-actions" data-task-actions hidden>
      <button class="task-action" type="button" data-task-toggle="${h(task.id)}"></button>
      <button class="task-action stop" type="button" data-task-cancel="${h(task.id)}">${icon('stop', 11)} 停止</button>
    </div>`;
  patchTaskCard(el, task);
  return el;
}

function patchTaskCard(el, task) {
  const status = task.status || 'running';
  const running = status === 'running';
  const paused = status === 'paused';
  const cancelled = status === 'cancelled';
  const error = status === 'error';
  const success = status === 'success';
  const pct = Math.max(0, Math.min(100, Number(task.percent) || 0));

  el.classList.toggle('error', error);
  el.classList.toggle('success', success);
  el.classList.toggle('paused', paused);
  el.classList.toggle('cancelled', cancelled);
  el.dataset.status = status;

  const iconEl = el.querySelector('[data-task-icon]');
  if (iconEl && iconEl.dataset.status !== status) {
    iconEl.dataset.status = status;
    iconEl.innerHTML = running ? '<span class="spinner light"></span>' : paused ? icon('pause', 15) : icon(cancelled ? 'stop' : error ? 'alert' : 'check', 15);
  }

  setText(el.querySelector('[data-task-title]'), task.title || '任务');
  setText(el.querySelector('[data-task-pct]'), cancelled ? '已停止' : paused ? '已暂停' : error ? '失败' : success ? '完成' : `${Math.round(pct)}%`);
  setText(el.querySelector('[data-task-stage]'), cancelled ? '任务已停止' : task.stage || '处理中…');

  const statsEl = el.querySelector('[data-task-stats]');
  if (statsEl) {
    const downloaded = Number(task.downloaded) || 0;
    const total = Number(task.total) || 0;
    const speed = Number(task.bytesPerSecond) || 0;
    const eta = Number(task.etaSeconds) || 0;
    const stats = [];
    if (running && speed > 0) stats.push(formatSpeed(speed));
    if (total > 0 && downloaded > 0) stats.push(`${formatBytesCompact(downloaded)} / ${formatBytesCompact(total)}`);
    if (running && speed > 0 && eta > 0) stats.push(`剩余 ${formatEta(eta)}`);
    statsEl.innerHTML = stats.map((item) => `<span>${h(item)}</span>`).join('');
    statsEl.hidden = !stats.length || !running;
  }

  const detailEl = el.querySelector('[data-task-detail]');
  if (detailEl) {
    const detail = task.detail || '';
    setText(detailEl, detail);
    detailEl.hidden = !detail;
  }

  const errorEl = el.querySelector('[data-task-error]');
  if (errorEl) {
    const message = error ? (task.error || '任务执行失败') : '';
    setText(errorEl, message);
    errorEl.hidden = !message;
  }

  const actions = el.querySelector('[data-task-actions]');
  if (actions) {
    actions.hidden = !(running || paused);
    const toggle = actions.querySelector('[data-task-toggle]');
    if (toggle) toggle.innerHTML = paused ? `${icon('play', 11)} 继续` : `${icon('pause', 11)} 暂停`;
  }

  const bar = el.querySelector('[data-task-progress]');
  if (bar) {
    const width = `${error ? 100 : pct}%`;
    if (bar.style.width !== width) bar.style.width = width;
  }
}

function removeTask(id) {
  const timer = state.taskTimers.get(id);
  if (timer) clearTimeout(timer);
  state.taskTimers.delete(id);
  state.taskTimers.delete(`notify:${id}`);
  state.tasks.delete(id);
  state.taskOrder = state.taskOrder.filter((item) => item !== id);
  const root = $('#task-root');
  const el = root?.querySelector(`[data-task-id="${CSS.escape(id)}"]`);
  if (el) el.remove();
  updateTaskCenter();
}

function renderTasks() {
  const root = $('#task-root');
  if (!root) return;
  root.classList.toggle('collapsed', state.taskStackCollapsed);
  const order = state.taskOrder.filter((id) => state.tasks.has(id));
  const alive = new Set(order);
  for (const el of [...root.children]) {
    if (!alive.has(el.dataset.taskId)) el.remove();
  }
  const wasAtBottom = root.scrollHeight - root.scrollTop - root.clientHeight < 48;
  let appended = false;
  for (const id of order) {
    const task = state.tasks.get(id);
    if (!task) continue;
    let el = root.querySelector(`[data-task-id="${CSS.escape(id)}"]`);
    if (!el) {
      el = createTaskCard(task);
      root.appendChild(el);
      appended = true;
    } else {
      patchTaskCard(el, task);
    }
  }
  if (appended && (wasAtBottom || root.scrollHeight <= root.clientHeight + 8)) {
    root.scrollTop = root.scrollHeight;
  }
  updateTaskCenter();
}

function taskCenterStatus(task) {
  if (task.status === 'paused') return { label: '已暂停', cls: 'amber' };
  if (task.status === 'cancelled') return { label: '已停止', cls: 'muted' };
  if (task.status === 'error') return { label: '失败', cls: 'red' };
  if (task.status === 'success') return { label: '完成', cls: 'green' };
  return { label: `${Math.round(Number(task.percent) || 0)}%`, cls: 'blue' };
}

function updateTaskCenter() {
  const btn = $('#task-center-btn');
  if (!btn) return;
  const active = state.tasks.size;
  const recent = state.taskHistory.filter((item) => !state.tasks.has(item.id)).length;
  const total = active + recent;
  btn.hidden = total === 0;
  const count = $('#task-center-count');
  if (count) count.textContent = active || total;
  btn.classList.toggle('active', active > 0);
}

function openTaskCenter() {
  const active = [...state.tasks.values()];
  const recent = state.taskHistory.filter((item) => !state.tasks.has(item.id)).slice(0, 12);
  if (!active.length && !recent.length) return toast('暂无任务', '下载、安装或资源操作会显示在这里', 'info');
  const row = (task, isRecent) => {
    const status = taskCenterStatus(task);
    return `<div class="task-center-row ${isRecent ? 'recent' : ''}">
      <span class="task-center-state ${status.cls}">${status.label}</span>
      <div class="task-center-copy"><strong>${h(task.title || '任务')}</strong><p>${h(task.stage || task.error || '处理完成')}</p></div>
      <span class="task-center-time">${h(isRecent ? formatDate(task.finishedAt || Date.now(), true) : formatDate(task.startedAt || Date.now(), true))}</span>
    </div>`;
  };
  openModal({
    title: '任务中心',
    subtitle: `${active.length} 个进行中 · ${recent.length} 条最近记录`,
    wide: true,
    body: `<div class="task-center-list">
      ${active.length ? `<div class="task-center-group"><h3>进行中</h3>${active.map((task) => row(task, false)).join('')}</div>` : ''}
      ${recent.length ? `<div class="task-center-group"><h3>最近完成</h3>${recent.map((task) => row(task, true)).join('')}</div>` : ''}
    </div>`,
    footer: `<span class="task-center-footnote">任务会在后台继续运行，关闭此窗口不会中断下载。</span><button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
    onMount() {
      document.documentElement.classList.add('task-center-open');
    },
    onClose() {
      document.documentElement.classList.remove('task-center-open');
    },
  });
}

function upsertTask(task) {
  if (!task?.id) return;
  const previous = state.tasks.get(task.id);
  const isNew = !previous;
  state.tasks.set(task.id, task);
  if (isNew) state.taskOrder.push(task.id);
  const terminal = ['success', 'error', 'cancelled'].includes(task.status);
  if (terminal && previous?.status !== task.status) {
    state.taskHistory = [{ ...task, finishedAt: Date.now() }, ...state.taskHistory.filter((item) => item.id !== task.id)].slice(0, 30);
  }
  if (task.status === 'success' && !state.taskTimers.has(task.id)) {
    const timer = setTimeout(() => {
      const el = document.querySelector(`[data-task-id="${CSS.escape(task.id)}"]`);
      if (el) {
        el.classList.add('task-out');
        setTimeout(() => removeTask(task.id), 180);
      } else {
        removeTask(task.id);
      }
    }, 1700);
    state.taskTimers.set(task.id, timer);
  }
  if (task.status === 'error' && !['mod', 'shader'].includes(task.kind) && !state.taskTimers.has(`notify:${task.id}`)) {
    state.taskTimers.set(`notify:${task.id}`, true);
    toast(task.title || '任务失败', task.error || task.stage || '请查看日志后重试', 'error', 8000);
  }
  renderTasks();
  updateTaskCenter();
}

const MODAL_FOCUSABLE_SELECTOR = [
  'button:not([disabled])',
  '[href]',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

function modalFocusable(root) {
  return $$(MODAL_FOCUSABLE_SELECTOR, root).filter((el) => el.getClientRects().length > 0);
}

function focusInitialModalControl(root) {
  const preferred = root.querySelector('[autofocus]')
    || root.querySelector('.modal-body input:not([disabled]):not([type="hidden"]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])')
    || root.querySelector('.modal-foot .btn-primary, .modal-foot .btn-danger')
    || root.querySelector('[data-modal-close]')
    || root.querySelector('.modal');
  preferred?.focus({ preventScroll: true });
}

function openModal({ title, subtitle = '', body = '', footer = '', wide = false, onMount, onClose, closable = true }) {
  closeModal();
  const root = $('#modal-root');
  const previousFocus = document.activeElement;
  root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-labelledby="app-modal-title"${subtitle ? ' aria-describedby="app-modal-description"' : ''} tabindex="-1">
      <div class="modal-head">
        <div class="modal-head-copy">
          <h2 id="app-modal-title">${h(title)}</h2>
          ${subtitle ? `<p id="app-modal-description">${h(subtitle)}</p>` : ''}
        </div>
        ${closable ? `<button class="icon-btn modal-close" type="button" data-modal-close aria-label="关闭">${icon('x', 18)}</button>` : ''}
      </div>
      <div class="modal-body" data-modal-body>${body}</div>
      ${footer ? `<div class="modal-foot" data-modal-foot>${footer}</div>` : ''}
    </div>
  </div>`;
  const backdrop = $('[data-modal-backdrop]', root);
  const close = () => {
    if (!state.modal) return;
    const current = state.modal;
    state.modal = null;
    root.innerHTML = '';
    document.removeEventListener('keydown', keydown);
    if (onClose) onClose();
    if (state.logModal && current.el === state.logModal.el) state.logModal = null;
    current.onClosed?.();
    if (previousFocus && typeof previousFocus.focus === 'function' && previousFocus.isConnected) {
      previousFocus.focus({ preventScroll: true });
    }
  };
  const keydown = (event) => {
    if (event.key === 'Escape' && closable) {
      event.preventDefault();
      close();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = modalFocusable(root);
    if (!focusable.length) {
      event.preventDefault();
      root.querySelector('.modal')?.focus({ preventScroll: true });
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !root.contains(document.activeElement))) {
      event.preventDefault();
      last.focus({ preventScroll: true });
    } else if (!event.shiftKey && (document.activeElement === last || !root.contains(document.activeElement))) {
      event.preventDefault();
      first.focus({ preventScroll: true });
    }
  };
  document.addEventListener('keydown', keydown);
  root.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', close));
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop && closable) close();
  });
  state.modal = { el: backdrop, close };
  hydrateIcons(root);
  if (onMount) onMount(root, close);
  if (!root.contains(document.activeElement)) focusInitialModalControl(root);
  return { root, el: backdrop, close };
}

function closeModal() {
  if (state.modal) state.modal.close();
}

function setModalBody(html) {
  const body = $('[data-modal-body]');
  if (body) {
    body.innerHTML = html;
    hydrateIcons(body);
  }
}

function confirmDialog({ title, message, confirmText = '确认', danger = false, checkboxLabel = '', checkboxChecked = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const dialog = openModal({
      title,
      body: `<p class="confirm-text">${message}</p>${checkboxLabel ? `<label class="checkbox-row"><input type="checkbox" data-confirm-check ${checkboxChecked ? 'checked' : ''}> <span>${h(checkboxLabel)}</span></label>` : ''}`,
      footer: `<button class="btn btn-ghost" type="button" data-modal-close>取消</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" type="button" data-confirm-ok>${h(confirmText)}</button>`,
      onMount(root, close) {
        root.querySelector('[data-confirm-ok]').addEventListener('click', () => {
          settled = true;
          const checked = Boolean(root.querySelector('[data-confirm-check]')?.checked);
          close();
          resolve({ confirmed: true, checked });
        });
      },
      onClose() {
        if (!settled) resolve({ confirmed: false, checked: false });
      },
    });
    return dialog;
  });
}

autoBindWindowControls();

function autoBindWindowControls() {
  $('#win-min')?.addEventListener('click', () => api?.window.minimize());
  $('#win-max')?.addEventListener('click', () => api?.window.maximize());
  $('#win-close')?.addEventListener('click', () => api?.window.close());
}

function renderShell() {
  if (!state.boot) return;
  const account = getAccount();
  $('#brand-logo').innerHTML = logo(38);
  $('#titlebar-mark').innerHTML = logo(18);
  const sourceMode = state.boot.config.downloadSource;
  $('#footer-source').textContent = sourceMode === 'auto'
    ? '自动选择最快源'
      : sourceMode === 'bmclapi' ? 'BMCLAPI 镜像'
      : sourceMode === 'fmm' ? 'FastMinecraftMirror' : 'Mojang 官方源';
  const navInstanceBadge = $('#nav-instance-badge');
  if (navInstanceBadge) {
    const count = state.boot.library.instances.length;
    navInstanceBadge.hidden = !count;
    navInstanceBadge.textContent = String(count);
  }
  const accountCard = $('#account-card');
  if (accountCard && account) {
    const displayName = accountDisplayName(account);
    accountCard.innerHTML = `
      ${avatar(displayName, '', account.avatar)}
      <span class="account-meta"><strong>${h(displayName)}</strong><small>${accountTypeLabel(account.type)}${account.expired ? ' · 登录已过期' : ''}</small></span>
      <span class="account-chevron">${icon('chevronRight', 16)}</span>`;
  } else if (accountCard) {
    accountCard.innerHTML = `
      ${avatar('?')}
      <span class="account-meta"><strong>登录账户</strong><small>月七通行证 / 微软</small></span>
      <span class="account-chevron">${icon('chevronRight', 16)}</span>`;
  }
  updateVersionNavBadge();
}

function bindGlobalEvents() {
  $('#account-card')?.addEventListener('click', openAccountModal);

  document.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    event.preventDefault();
    await runAction(action, target, event);
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'version-search') {
      state.versionQuery = event.target.value;
      state.versionLimit = 30;
      paintVersionsBody();
    }
    if (event.target.id === 'component-search') {
      state.components.query = event.target.value;
      paintComponentSettings();
    }
    if (event.target.id === 'tailscale-address') {
      state.lan.tailscaleAddress = event.target.value;
    }
    if (event.target.id === 'memory-range') {
      const value = formatMemoryMb(event.target.value);
      const label = $('#memory-value');
      if (label) label.textContent = value;
      event.target.style.setProperty('--range-pct', `${((event.target.value - event.target.min) / (event.target.max - event.target.min)) * 100}%`);
    }
    if (event.target.id === 'mods-query') {
      state.mods.query = event.target.value;
    }
    if (event.target.id === 'lan-manual-address') {
      state.lan.manualAddress = event.target.value;
    }
    if (event.target.id === 'lan-fallback-port') {
      state.lan.fallbackPort = event.target.value;
    }
  });

  document.addEventListener('change', async (event) => {
    if (event.target.id === 'save-share-save') {
      state.saveShare.saveId = event.target.value;
      return;
    }
    if (event.target.id === 'save-share-target') {
      state.saveShare.targetInstanceId = event.target.value;
      return;
    }
    if (event.target.id === 'recommend-instance') {
      state.recommend.instanceId = event.target.value;
      return;
    }
    if (event.target.id === 'share-host-instance') {
      state.share.instanceId = event.target.value;
      return;
    }
    if (event.target.id === 'share-target-instance') {
      state.share.targetInstanceId = event.target.value;
      return;
    }
    if (event.target.dataset.shareKind) {
      const kind = event.target.dataset.shareKind;
      state.share.kinds = event.target.checked
        ? [...new Set([...state.share.kinds, kind])]
        : state.share.kinds.filter((item) => item !== kind);
      paintSharePanel();
      return;
    }
    if (event.target.id === 'memory-range') {
      await saveConfig({ memoryMb: Number(event.target.value) });
    }
    if (event.target.id === 'lan-preflight-instance') {
      await switchLanPreflightInstance(event.target.value);
    }
    if (event.target.id === 'game-language') {
      await saveConfig({ gameLanguage: event.target.value });
      toast('游戏语言已更新', event.target.value === 'auto' ? '启动时不会修改 options.txt' : '将在下次启动游戏前写入实例设置', 'info');
    }
    if (event.target.id === 'auto-check-updates') {
      await saveConfig({ autoCheckUpdates: event.target.value === 'on' });
      toast('更新检测设置已保存', event.target.value === 'on' ? '启动时会自动检测新版本' : '启动时不再自动检测，可手动点击更新按钮', 'info');
    }
    if (event.target.id === 'close-action') {
      await saveConfig({ closeAction: event.target.value });
      toast('关闭行为已更新', event.target.value === 'ask' ? '下次关闭窗口时会再次询问' : event.target.value === 'tray' ? '关闭窗口时将直接最小化到托盘' : '关闭窗口时将直接退出启动器', 'info');
    }
    if (event.target.id === 'mods-mirror') {
      const mirror = event.target.checked ? 'mcim' : 'direct';
      state.mods.mirror = mirror;
      state.mods.data = null;
      state.mods.error = '';
      state.mods.loadedAt = 0;
      state.mods.requestId += 1;
      await saveConfig({ modMirror: mirror });
      if (state.route === 'mods') renderModsRoute();
    }
    if (event.target.id === 'mods-sort') {
      state.mods.sort = event.target.value;
      state.mods.limit = 12;
      await loadModsSearch();
    }
    if (event.target.id === 'mods-instance-select') {
      state.selectedInstanceId = event.target.value;
      resetModsState();
      renderModsRoute();
    }
    if (event.target.id === 'lan-host-instance') {
      state.lan.hostInstanceId = event.target.value;
      state.lan.worldId = '';
      state.lan.worlds = [];
      await loadLanWorlds();
    }
    if (event.target.id === 'lan-world') {
      state.lan.worldId = event.target.value;
    }
    if (event.target.id === 'lan-guest-instance') {
      state.lan.guestInstanceId = event.target.value;
      const hint = $('#lan-guest-hint');
      const guest = getLanGuestInstance();
      if (hint && guest) hint.textContent = `当前：${guest.versionId} · ${loaderInfo(guest.loader).label}`;
      paintLanRooms(true);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && event.target.id === 'version-search') {
      event.preventDefault();
      paintVersionsBody();
    }
    if (event.key === 'Enter' && event.target.id === 'mods-query') {
      event.preventDefault();
      state.mods.query = event.target.value;
      state.mods.limit = 12;
      loadModsSearch();
    }
    if (event.key === 'Enter' && event.target.id === 'lan-manual-address') {
      event.preventDefault();
      state.lan.manualAddress = event.target.value;
      joinLanManual();
    }
  });

  document.addEventListener('click', (event) => {
    if (event.target?.id === 'lan-host-address') event.target.select();
  });

  $('#task-root')?.addEventListener('click', async (event) => {
    const closeBtn = event.target.closest('[data-task-close]');
    if (closeBtn) { removeTask(closeBtn.dataset.taskClose); return; }
    const toggleBtn = event.target.closest('[data-task-toggle]');
    if (toggleBtn) {
      const task = state.tasks.get(toggleBtn.dataset.taskToggle);
      if (!task) return;
      try {
        await api.invoke(task.status === 'paused' ? 'task:resume' : 'task:pause', task.id);
      } catch (err) {
        toast('任务操作失败', err.message || String(err), 'error');
      }
      return;
    }
    const cancelBtn = event.target.closest('[data-task-cancel]');
    if (cancelBtn) {
      try {
        await api.invoke('task:cancel', cancelBtn.dataset.taskCancel);
        toast('任务已停止', '', 'info', 2600);
      } catch (err) {
        toast('停止任务失败', err.message || String(err), 'error');
      }
    }
  });

  window.addEventListener('hashchange', routeFromHash);

  if (api) {
    api.on('task:update', upsertTask);
    api.on('instances:changed', (library) => {
      if (!state.boot) return;
      state.boot.library = library;
      syncSelection();
      renderShell();
      if (!state.modal) {
        if (state.route === 'home' || state.route === 'instances') renderRoute();
        if (state.route === 'mods') {
          const target = currentTargetInstance();
          if (target && target.id !== state.mods.instanceId) {
            resetModsState();
            renderModsRoute();
          }
        }
      }
    });
    api.on('app:closeRequest', () => openCloseDialog());
    api.on('bootstrap:reload', async () => {
      await reloadBoot();
    });
    api.on('tailscale:changed', () => {
      if (state.route === 'lan' && !state.tailscale.loading) refreshTailscale();
    });
    api.on('playit:changed', () => {
      if (state.route === 'lan' && !state.playit.loading) refreshPlayit();
    });
    api.on('resources:scan-progress', handleResourceScanProgress);
    api.on('resources:scan-done', (payload) => finishResourceScan(payload));
    api.on('saves:changed', (payload) => {
      state.saveShare.state = payload;
      if (state.route === 'lan' || state.route === 'share') paintSaveSharePanel();
    });
    api.on('lan:update', (payload) => {
      const previous = state.lan.host?.status;
      const previousActive = Boolean(state.lan.host?.active);
      state.lan.rooms = Array.isArray(payload.rooms) ? payload.rooms : [];
      state.lan.host = payload.host || null;
      state.lan.addresses = payload.addresses || [];
      state.lan.discoveryError = payload.discoveryError || '';
      if (state.route === 'lan') {
        if (previousActive !== Boolean(payload.host?.active)) renderLanRoute();
        else {
          updateLanHostStatus();
          paintLanRooms();
        }
      }
      if (payload.host?.status === 'open' && previous !== 'open') {
        toast('局域网房间已开放', `端口 ${payload.host.port}，同一 Wi-Fi/热点下的设备可以加入`, 'success', 6500);
      }
      if (payload.host?.status === 'error' && previous !== 'error') {
        toast('联机启动失败', payload.host.error || '请查看日志', 'error', 8000);
      }
    });
    api.on('network:update', (payload) => {
      state.network = payload || state.network;
      paintNetworkInfo();
    });
    api.on('social:update', (payload) => handleSocialUpdate(payload));
    api.on('social:invite', (invite) => handleSocialInviteEvent(invite));
    api.on('resources-share:update', (payload) => {
      state.share.state = payload;
      if (state.route === 'share') paintSharePanel();
    });
    api.on('game:exit', async (payload) => {
      state.running.delete(payload.instanceId);
      const instance = getInstance(payload.instanceId);
      toast('游戏已退出', instance ? `实例「${instance.name}」已关闭` : `退出代码 ${payload.code}`, payload.code === 0 ? 'info' : 'error', 5000);
      await reloadBoot(false);
    });
    api.on('assets:changed', (payload) => {
      if (state.boot) state.boot.assets = payload || null;
      const notice = document.getElementById('account-assets-text');
      if (notice) notice.textContent = assetSyncText(payload);
      if (payload?.status === 'synced' && (payload.reason === 'login' || payload.reason === 'account')) {
        const detail = `皮肤 ${payload.skins || 0} 个${payload.restoredSkins ? ` · 已恢复 ${payload.restoredSkins} 个` : ''}${payload.appliedRestored ? ' · 已应用云端皮肤' : ''}`;
        toast('账号资产已同步', detail, 'success', 5200);
      } else if (payload?.status === 'error' && payload.reason === 'login') {
        toast('账号资产同步失败', payload.error || '请稍后重试', 'error', 6500);
      }
    });
    api.on('game:log', (payload) => {
      if (state.logModal && state.logModal.instanceId === payload.instanceId) {
        appendLogLines(payload.lines);
      }
    });
    api.on('window:maximized', (maximized) => {
      const btn = $('#win-max');
      if (btn) btn.title = maximized ? '还原' : '最大化';
    });
  }
}

async function reloadBoot(render = true) {
  if (!api) return;
  try {
    state.boot = await api.invoke('app:bootstrap');
    state.running = new Map(state.boot.running.map((item) => [item.instanceId, item]));
    if (!state.systemMemory.totalMb) {
      api.invoke('system:memory').then((info) => {
        state.systemMemory = info || state.systemMemory;
        if (state.route === 'settings') renderRoute();
      }).catch(() => {});
    }
    syncSelection();
    renderShell();
    applySocialBootSnapshot();
    if (render) renderRoute();
  } catch (err) {
    toast('刷新失败', err.message || String(err), 'error');
  }
}

async function saveConfig(patch) {
  try {
    const result = await api.invoke('config:update', patch);
    state.boot.config = result.config;
    state.boot.library = result.bootstrap.library;
    state.boot.accounts = result.bootstrap.accounts;
    syncSelection();
    renderShell();
    return result;
  } catch (err) {
    toast('设置保存失败', err.message || String(err), 'error');
    throw err;
  }
}

function routeFromHash() {
  const raw = (location.hash || '#/home').replace(/^#\/?/, '').split('?')[0] || 'home';
  const allowed = ['home', 'versions', 'mods', 'friends', 'lan', 'share', 'instances', 'settings'];
  const route = allowed.includes(raw) ? raw : 'home';
  const changed = state.route !== route;
  state.route = route;
  closeModal();
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.route === route));
  if (changed) {
    const scroller = $('#main-scroll');
    if (scroller) scroller.scrollTop = 0;
  }
  if (state.boot) renderRoute();
}

