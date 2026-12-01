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

function avatarData(name) {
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

function avatar(name, cls = '') {
  return `<span class="avatar ${cls}"><img src="${avatarData(name)}" alt="${h(name)}" draggable="false"></span>`;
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

function taskIcon(kind) {
  if (kind === 'launch') return 'gamepad';
  if (kind === 'mod') return 'layers';
  if (kind === 'java') return 'cpu';
  if (kind === 'version') return 'download';
  return 'box';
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

function addScanPrompt({ id = '', title, message = '', type = 'success', clickable = false, persistent = false }) {
  const scan = state.resourceScan;
  const promptId = id || `scan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  scan.prompts = scan.prompts.filter((item) => item.id !== promptId);
  scan.prompts.push({ id: promptId, title, message, type, clickable, persistent, createdAt: Date.now() });
  while (scan.prompts.length > 3) scan.prompts.shift();
  renderScanPrompts();
  if (!persistent) {
    setTimeout(() => removeScanPrompt(promptId), 7000);
  }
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
    setText(statsEl, stats.join(' · '));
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
    footer: `<button class="btn btn-ghost foot-left" data-action="toggle-task-stack">${state.taskStackCollapsed ? '展开卡片' : '收起卡片'}</button><button class="btn btn-ghost" data-action="scan-close-modal">关闭</button>`,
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

function openModal({ title, subtitle = '', body = '', footer = '', wide = false, onMount, onClose, closable = true }) {
  closeModal();
  const root = $('#modal-root');
  root.innerHTML = `<div class="modal-backdrop" data-modal-backdrop>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <div class="modal-head-copy">
          <h2>${h(title)}</h2>
          ${subtitle ? `<p>${h(subtitle)}</p>` : ''}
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
    document.removeEventListener('keydown', esc);
    if (onClose) onClose();
    if (state.logModal && current.el === state.logModal.el) state.logModal = null;
    current.onClosed?.();
  };
  const esc = (event) => {
    if (event.key === 'Escape' && closable) close();
  };
  document.addEventListener('keydown', esc);
  root.querySelectorAll('[data-modal-close]').forEach((btn) => btn.addEventListener('click', close));
  backdrop.addEventListener('mousedown', (event) => {
    if (event.target === backdrop && closable) close();
  });
  state.modal = { el: backdrop, close };
  hydrateIcons(root);
  if (onMount) onMount(root, close);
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
  const active = getActiveInstance();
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
    accountCard.innerHTML = `
      ${avatar(account.name)}
      <span class="account-meta"><strong>${h(account.name)}</strong><small>${account.type === 'microsoft' ? '微软账号' : '离线账号'}</small></span>
      <span class="account-chevron">${icon('chevronRight', 16)}</span>`;
  } else if (accountCard) {
    accountCard.innerHTML = `
      ${avatar('?')}
      <span class="account-meta"><strong>创建账户</strong><small>首次使用 · 本地或微软</small></span>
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
  const allowed = ['home', 'versions', 'mods', 'lan', 'share', 'instances', 'settings'];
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

function renderRoute() {
  if (!state.boot) return;
  if (state.route !== 'lan') { stopLanScan(); stopIntegrationWatch(); }
  closeModal();
  $$('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.route === state.route));
  if (state.route === 'home') renderHomeRoute();
  else if (state.route === 'versions') renderVersionsRoute();
  else if (state.route === 'mods') renderModsRoute();
  else if (state.route === 'lan') renderLanRoute();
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
  const wait = Math.max(0, 1200 - (performance.now() - splashStartedAt));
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
    if (!state.boot.accounts.accounts.length) {
      setTimeout(() => openAccountModal({ firstRun: true }), 650);
    }
    maybeAutoScanResources();
    ensureVersions().catch(() => {});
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
  return `<div class="network-modal">
    <div class="network-modal-hero">
      <span class="network-modal-icon">${icon('wifi', 20)}</span>
      <div><strong>${h(data.name || '未连接网络')}</strong><p>同一网络中发现 ${data.count || 1} 个启动器；包含当前设备。</p></div>
    </div>
    <div class="network-peer-list">
      ${peers.map((peer) => `<div class="network-peer">
        <span class="network-peer-avatar">${icon('user', 14)}</span>
        <div><strong>${h(peer.account || '未登录账户')}${peer.self ? '<span class="chip green">本机</span>' : ''}</strong><p>${h(peer.host || '未知设备')}${peer.ip ? ` · ${h(peer.ip)}` : ''}${peer.self ? '' : ` · ${timeAgo(peer.seenAt)}`}</p></div>
      </div>`).join('')}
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
    ? `${greeting()}，${h((account?.name || '玩家').split('_')[0])}。<br><span class="grad">${h(active.name)}</span> ${running ? '正在运行。' : active.status === 'ready' ? '已准备就绪。' : '等你回来。'}`
    : `从第一块草方块，<br><span class="grad">开始你的世界。</span>`;
  const recent = [...instances]
    .sort((a, b) => new Date(b.lastPlayed || b.createdAt || 0) - new Date(a.lastPlayed || a.createdAt || 0))
    .slice(0, 3);
  const totalPlay = instances.reduce((sum, item) => sum + (Number(item.totalPlayMs) || 0), 0);
  const installedVersions = state.versions
    ? state.versions.versions.filter((item) => item.installed).length
    : new Set(instances.map((item) => item.versionId)).size;

  const heroTag = active ? `
    <div class="hero-version-tag">
      <span class="tag-label">当前实例</span>
      <strong>${h(active.versionId)}</strong>
      <span class="tag-row"><span class="chip ${active.loader === 'vanilla' ? 'green' : active.loader === 'fabric' ? 'amber' : 'blue'}">${h(loaderInfo(active.loader).label)}</span><span class="chip">${active.status === 'ready' ? '就绪' : active.status === 'error' ? '需修复' : '安装中'}</span></span>
    </div>` : '';

  const recentSection = recent.length ? `
    <div class="section-head">
      <div><h2 class="section-title">${icon('clock', 17)} 最近实例</h2><div class="section-sub">按最近游玩时间排序</div></div>
      <a class="section-link" href="#/instances">全部实例 ${icon('arrowRight', 13)}</a>
    </div>
    <div class="instance-strip">
      ${recent.map((item) => `<button class="mini-instance" data-action="focus-instance" data-id="${h(item.id)}">
        <span class="mini-icon ${h(item.loader)}">${h(loaderInfo(item.loader).mark)}</span>
        <span class="mini-copy"><strong>${h(item.name)}</strong><span>${h(item.versionId)} · ${h(loaderInfo(item.loader).label)} · ${h(timeAgo(item.lastPlayed))}</span></span>
        <span class="mini-play">${icon('chevronRight', 16)}</span>
      </button>`).join('')}
    </div>` : '';

  const weekMs = Number(state.boot.library.playStats?.weekMs) || 0;
  const weekText = formatWeekPlay(weekMs);
  const backup = state.boot.backup || null;
  const backupText = backup ? timeAgo(backup.createdAt) : '尚未备份';
  const backupTitle = backup?.name || '还没有备份记录';
  const activeState = running ? '运行中' : active?.status === 'ready' ? '已就绪' : active?.status === 'error' ? '需修复' : '安装中';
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
        <button class="home-announcement" type="button" data-action="open-announcements">${icon('bell', 14)} 公告 <span class="home-announcement-dot"></span></button>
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
        <div class="home-section-title">${icon('shield', 16)} <span>数据与账号</span><small>本地优先，凭据只保存在这台电脑</small></div>
        <button class="home-section-link" data-action="open-account">账号管理 ${icon('arrowRight', 11)}</button>
      </div>
      <div class="home-quick-grid">
        <button class="home-quick-card" data-action="open-account">
          <span class="home-quick-icon">${icon('user', 17)}</span>
          <strong>${account ? h(account.name) : '创建账户'}</strong>
          <p>${account?.type === 'microsoft' ? '微软账号，可加入正版服务器。' : account ? '当前为离线模式，支持单人游戏与离线服务器。' : '首次使用：选择本地账户或微软账户。'}</p>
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

function renderInstancesRoute() {
  const active = getActiveInstance();
  const instances = [...state.boot.library.instances].sort((a, b) => {
    if (a.id === active?.id) return -1;
    if (b.id === active?.id) return 1;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });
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

function renderVersionsRoute() {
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
    toast('请先创建账户', '首次使用需要选择本地账户或微软账户', 'info', 5000);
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
    body: `${offline ? `<div class="notice info">${icon('info', 14)}<span>离线账号模式：已隐藏 Realms 和 Mojang 正版验证错误。</span></div>` : ''}<div class="log-view" id="log-view"><span class="faint">正在读取日志…</span></div>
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

  const vanilla = target.loader === 'vanilla';
  const loader = loaderInfo(target.loader);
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
        <div><strong>${isShader ? '聚合光影库' : isModpack ? '聚合整合包库' : isResourcepack ? '聚合材质包库' : '聚合模组库'}</strong><small>同时搜索 Modrinth + CurseForge，每个结果标明来源</small></div>
      </div>
      <div class="mods-source-actions">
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
    toast('整合包安装完成', `${result?.instance?.name || '新实例'} · ${result?.count || 0} 个文件`, 'success', 9000);
  } catch (err) {
    toast('整合包安装失败', cleanError(err), 'error', 12000);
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
      <div><strong>尚未创建房间</strong><p>选择实例和存档后启动游戏，再在游戏内按 Esc → 对局域网开放。</p></div>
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
          <button class="btn btn-ghost btn-sm" data-action="lan-stop-host">${icon('x', 13)} 停止广播</button>
        </div>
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
          <p class="share-hint">启动器会创建一个局域网 HTTP 服务；只有同一网络中的启动器能发现。共享期间请保持启动器运行。</p>`}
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
            <button class="btn btn-secondary" data-action="lan-patch-server">${icon('file', 13)} 一键改独立服务端</button>
          </div>
          <ol class="lan-steps">
            <li><span>1</span>点击上方按钮，启动器会直接进入所选存档（旧版本可能需要手动选择世界）。</li>
            <li><span>2</span>进入世界后按 <b>Esc</b>，点击 <b>对局域网开放</b>。</li>
            <li><span>3</span>选择游戏模式，点击 <b>创建局域网世界</b>。</li>
            <li><span>4</span>启动器会自动读取端口并广播房间，等待客机加入。</li>
          </ol>
          <button class="lan-offline-fix" data-action="offline-lan-fix">${icon('shield', 14)} 客机提示“无效会话”？关闭主机正版验证</button>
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
  $('#view').innerHTML = `<div class="page-enter">
    <div class="page-head">
      <div class="page-head-copy">
        <div class="eyebrow">Settings</div>
        <h1 class="page-title">设置</h1>
        <p class="page-subtitle">配置会立即保存。迁移游戏或资源目录时会先复制并校验，再删除旧目录。</p>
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
        <div class="settings-head"><span class="head-icon">${icon('gamepad', 16)}</span><div><h3>游戏与性能</h3><p>游戏目录、资源目录与 Java 内存</p></div></div>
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
          <div class="setting-info"><strong>游戏语言</strong><p>启动前写入实例的 options.txt，让游戏直接以中文显示。Minecraft 原生自带简体中文，不需要额外翻译文件。</p></div>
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
          <div class="setting-info"><strong>关闭窗口时</strong><p>控制点击关闭按钮或 Alt+F4 的行为；关闭弹窗中勾选“记住该选项”后会保存在这里。</p></div>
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
        <div class="setting-row">
          <div class="setting-info"><strong>缓存</strong><p id="cache-summary">正在计算缓存大小…</p><p id="cache-detail" class="faint" style="font-size:9px;margin-top:3px"></p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="clear-cache">${icon('trash', 13)} 清除当前缓存</button></div>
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
          <div class="setting-info"><strong>自动下载 Java</strong><p>从 Eclipse Adoptium 获取官方 Temurin JRE。</p></div>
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

      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('globe', 16)}</span><div><h3>下载源</h3><p>自动测速，优先使用更快的源</p></div></div>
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
              <div class="source-test">
                <button class="btn btn-ghost btn-sm" data-action="settings-test-source" ${state.sourceTest?.loading ? 'disabled' : ''}>${state.sourceTest?.loading ? '<span class="spinner light"></span> 测速中' : icon('activity', 13) + ' 测速'}</button>
                ${state.sourceTest && !state.sourceTest.loading && !state.sourceTest.error && state.sourceTest.recommended && config.downloadSource !== 'auto' && state.sourceTest.recommended !== config.downloadSource ? `<button class="btn btn-secondary btn-sm" data-action="settings-apply-source" data-source="${h(state.sourceTest.recommended)}">使用推荐源</button>` : ''}
              </div>
              <div class="source-test-summary ${state.sourceTest?.error ? 'error' : ''}">${h(sourceTestSummary())}</div>
            </div>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>模组来源</strong><p>通过 Modrinth 官方 API 搜索，自动解析必要前置。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="external" data-url="https://modrinth.com">${icon('external', 13)} 访问 Modrinth</button></div>
        </div>
      </section>

      <section class="panel settings-panel">
        <div class="settings-head"><span class="head-icon">${icon('user', 16)}</span><div><h3>账号</h3><p>离线账号或微软账号</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>当前账号</strong><p>${account?.type === 'microsoft' ? '微软账号，可进入正版服务器。' : '离线账号，仅用于单人游戏与离线服务器。'}</p></div>
          <div class="setting-control">
            <div class="account-row">${account ? avatar(account.name) : ''}<div><strong>${h(account?.name || '—')}</strong><span>${account?.type === 'microsoft' ? 'Microsoft' : 'Offline'}</span></div></div>
            <button class="btn btn-secondary btn-sm" data-action="open-account">${icon('users', 13)} 管理</button>
          </div>
        </div>
        <div class="setting-row">
          <div class="setting-info"><strong>微软登录</strong><p>需要你自己的 Azure 公共客户端 ID，凭据仅保存在本机。</p></div>
          <div class="setting-control"><button class="btn btn-secondary btn-sm" data-action="open-account">${icon('external', 13)} 配置</button></div>
        </div>
      </section>

      <section class="panel settings-panel wide">
        <div class="settings-head"><span class="head-icon">${icon('info', 16)}</span><div><h3>关于PMCS launcher</h3><p>一个独立、开源的 Minecraft Java 版启动器</p></div></div>
        <div class="setting-row">
          <div class="setting-info"><strong>版本信息</strong><p class="about-version">PMCS launcher ${h(state.boot.app.version)} · Electron ${h(state.boot.app.electron)} · ${h(state.boot.app.platform)}/${h(state.boot.app.arch)}<br>游戏内容版权归 Mojang Studios 与 Microsoft 所有。本启动器不附带游戏本体，所有原版文件均从官方源或其镜像下载。</p></div>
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
      toast('下载源测速完成', `建议使用 ${label} · 官方 ${sourceSpeedText(sources.official)} / BMCLAPI ${sourceSpeedText(sources.bmclapi)} / FMM ${sourceSpeedText(sources.fmm)}`, 'info', 9000);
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

function openAnnouncements() {
  markAnnouncementSeen(state.boot?.app?.version);
  const current = String(state.boot?.app?.version || '');
  const entries = (Array.isArray(CHANGELOG) ? CHANGELOG : []).slice().sort((a, b) => {
    const av = String(a.version || '').split('.').map(Number);
    const bv = String(b.version || '').split('.').map(Number);
    for (let i = 0; i < 3; i += 1) if ((av[i] || 0) !== (bv[i] || 0)) return (bv[i] || 0) - (av[i] || 0);
    return 0;
  });
  openModal({
    title: '更新公告',
    subtitle: `PMCS launcher ${current || '当前版本'} · 从 1.0.0 到 ${current || '现在'}`,
    wide: true,
    body: `<div class="announcement-board">
      <div class="announcement-lead">${icon('bell', 18)}<div><strong>版本更新记录</strong><p>按项目实际保留的版本节点整理。1.0.1–1.0.4 没有单独保留发布记录，因此不虚构内容。</p></div></div>
      <div class="announcement-list">${entries.map((entry) => {
        const isCurrent = String(entry.version) === current || entry.current;
        return `<details class="announcement-version ${isCurrent ? 'current' : ''}" ${isCurrent ? 'open' : ''}>
          <summary>
            <span class="announcement-version-tag">v${h(entry.version)}</span>
            <span class="announcement-summary"><strong>${h(entry.title)}</strong><small>${entry.items?.length || 0} 项更新</small></span>
            ${isCurrent ? '<span class="announcement-current">当前版本</span>' : ''}
          </summary>
          <ul>${(entry.items || []).map((item) => `<li>${h(item)}</li>`).join('')}</ul>
        </details>`;
      }).join('')}</div>
    </div>`,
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
    title: firstRun ? '首次使用 · 创建账户' : '账号管理',
    subtitle: firstRun
      ? '选择一个账户类型开始。本地账户无需联网；微软账户用于正版验证与多人服务器。'
      : '离线账号无需联网；微软账号用于正版验证与多人服务器。',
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

      $('#offline-account-form', root)?.addEventListener('submit', async (event) => {
        event.preventDefault();
        const input = $('#offline-name', root);
        const error = $('#offline-error', root);
        error.hidden = true;
        try {
          await api.invoke('accounts:addOffline', input.value);
          await reloadBoot(false);
          renderShell();
          close();
          renderRoute();
          toast('离线账号已添加', getAccount()?.name || '', 'success');
        } catch (err) {
          error.hidden = false;
          error.textContent = err.message || String(err);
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
          area.innerHTML = `<div class="ms-code">${h(data.userCode)}</div>
            <p class="form-note" style="text-align:center">请在浏览器中输入上面的代码并登录微软账号。</p>
            <div class="ms-steps">
              <div class="ms-step">打开 <button type="button" class="section-link" data-ms-link="${h(data.verificationUri)}">${h(data.verificationUri)}</button></div>
              <div class="ms-step">输入设备代码，并允许启动器访问 Xbox Live 与 Minecraft。</div>
              <div class="ms-step">完成后保持此窗口打开，启动器会自动继续。</div>
            </div>
            <div class="ms-status"><span class="spinner light"></span><span id="ms-status-text">等待你在浏览器中完成登录…</span></div>`;
          area.querySelector('[data-ms-link]')?.addEventListener('click', (event) => openExternal(event.currentTarget.dataset.msLink));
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
  const list = accounts.length ? `<div class="account-list">
    ${accounts.map((account) => `<div class="account-item ${account.id === activeId ? 'active' : ''}">
      ${avatar(account.name)}
      <div class="account-row"><div><strong>${h(account.name)}</strong><span>${account.type === 'microsoft' ? '微软账号' : '离线账号'}${account.id === activeId ? ' · 当前使用' : ''}</span></div></div>
      <div class="account-item-actions">
        ${account.id === activeId ? '<span class="chip green">使用中</span>' : `<button class="btn btn-sm btn-ghost" data-select-account="${h(account.id)}">使用</button>`}
        <button class="icon-btn danger" title="移除账号" data-remove-account="${h(account.id)}">${icon('trash', 14)}</button>
      </div>
    </div>`).join('')}
  </div>` : '';
  return `${list}
  ${firstRun ? `<div class="notice info">${icon('user', 16)}<span>首次使用需要创建一个账户。本地账户适合单人和离线服务器；微软账户可加入正版验证服务器。之后可以在左下角随时切换。</span></div>` : ''}
  <div class="tab-row">
    <button type="button" class="active" data-account-tab="offline">离线账号</button>
    <button type="button" data-account-tab="microsoft">微软登录</button>
  </div>
  <div data-account-pane="offline">
    <form id="offline-account-form" autocomplete="off">
      <div class="form-error" id="offline-error" hidden></div>
      <div class="field">
        <label for="offline-name">玩家名</label>
        <input class="input" id="offline-name" maxlength="16" placeholder="3–16 位字母、数字或下划线" value="${h(getAccount()?.type === 'offline' ? getAccount().name : '')}">
        <div class="field-hint">离线账号的 UUID 根据玩家名生成。请不要用它进入需要正版验证的服务器。</div>
      </div>
      <button class="btn btn-primary btn-block" type="submit">${icon('plus', 15)} 添加并使用离线账号</button>
    </form>
  </div>
  <div data-account-pane="microsoft" hidden>
    <div class="notice info">${icon('info', 16)}<span>微软登录使用 OAuth 2.0 设备代码流。你需要一个已购买 Minecraft: Java 版的微软账号，以及在 Azure 注册的公共客户端应用 ID。启动器不会上传你的令牌。</span></div>
    <div class="field">
      <label for="ms-client-id">Azure 客户端 ID</label>
      <input class="input mono" id="ms-client-id" value="${h(state.boot.config.msClientId || '')}" placeholder="00000000-0000-0000-0000-000000000000">
      <div class="field-hint">在 Azure 门户的「应用注册」中创建应用，启用「允许公共客户端流」，并将重定向 URI 设为任意本地地址（设备代码流不需要回跳）。</div>
    </div>
    <div class="form-error" id="ms-error" hidden></div>
    <div id="ms-area">
      <div class="empty-actions" style="justify-content:flex-start;margin:2px 0 12px">
        <button class="btn btn-primary" type="button" id="ms-start">${icon('external', 14)} 生成登录代码</button>
        <button class="btn btn-ghost" type="button" data-ms-azure>如何获取？</button>
      </div>
    </div>
    <p class="form-note">微软账号登录依赖微软服务。若无法连接，请使用离线账号进行单人游戏。</p>
  </div>`;
}

// ==== ACTIONS / ROUTER GLUE ====

async function runAction(action, el, event) {
  const id = el.dataset.id || '';
  try {
    switch (action) {
      case 'reload-app':
        location.reload();
        break;
      case 'external':
        if (el.dataset.url) await openExternal(el.dataset.url);
        break;
      case 'open-account':
        openAccountModal();
        break;
      case 'backup-active':
        await backupActiveInstance();
        break;
      case 'open-task-center':
        openTaskCenter();
        break;
      case 'toggle-task-stack':
        state.taskStackCollapsed = !state.taskStackCollapsed;
        renderTasks();
        openTaskCenter();
        break;
      case 'open-sponsor':
        openSponsorModal();
        break;
      case 'open-about-author':
        openAboutAuthor();
        break;
      case 'open-announcements':
        openAnnouncements();
        break;
      case 'open-recommendations':
        openRecommendations();
        break;
      case 'open-network-info':
        openNetworkInfo();
        break;
      case 'network-refresh':
        await refreshNetworkInfo();
        if (state.modal) setModalBody(networkInfoModalBody());
        break;
      case 'recommend-install-perf':
        await installPerformanceRecommendations();
        break;
      case 'recommend-download-java':
        await downloadJavaRecommendation();
        break;
      case 'recommend-open-settings':
        closeRecommendAndGo('#/settings');
        break;
      case 'recommend-open-lan':
        closeRecommendAndGo('#/lan');
        setTimeout(() => document.querySelector('#save-share-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 500);
        break;
      case 'recommend-offline-lan':
        closeModal();
        await openOfflineLanFix();
        break;
      case 'close-dialog-confirm':
        await confirmCloseDialog();
        break;
      case 'close-dialog-cancel':
        await cancelCloseDialog();
        break;
      case 'open-create':
        await openCreateModal();
        break;
      case 'open-game-dir':
        await openPath(state.boot.config.gameDir);
        break;
      case 'open-logs-dir':
        await openPath(state.boot.paths.logs);
        break;
      case 'open-instance-folder':
        await api.invoke('instances:openFolder', { id });
        break;
      case 'instance-saves':
        await openInstanceSaves(id);
        break;
      case 'instance-saves-open':
        await api.invoke('instances:openFolder', { id, sub: 'saves' });
        break;
      case 'component-settings':
        await openComponentSettings(id);
        break;
      case 'component-tab':
        state.components.tab = ['mods', 'shaderpacks', 'resourcepacks'].includes(el.dataset.kind) ? el.dataset.kind : 'mods';
        state.components.query = '';
        paintComponentSettings();
        break;
      case 'enable-shader-loader':
        await enableShaderLoader();
        break;
      case 'mods-cleanup-preview':
        await previewModsCleanup();
        break;
      case 'mods-cleanup-apply':
        await applyModsCleanup();
        break;
      case 'component-toggle':
        await toggleComponent(el.dataset.kind, el.dataset.file, el.dataset.enabled === '1');
        break;
      case 'component-refresh':
        await loadComponentSettings();
        break;
      case 'component-open-folder':
        if (state.components.instanceId) {
          await api.invoke('instances:openFolder', {
            id: state.components.instanceId,
            sub: state.components.tab,
          });
        }
        break;
      case 'open-mods-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('mods:openFolder', target.id);
        break;
      }
      case 'open-modpacks-folder':
      case 'open-resourcepacks-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('instances:openFolder', {
          id: target.id,
          sub: el.dataset.action === 'open-modpacks-folder' ? 'modpacks' : 'resourcepacks',
        });
        break;
      }
      case 'lan-guide':
        openLanGuide();
        break;
      case 'lan-guide-copy':
        await copyLanGuide();
        break;
      case 'offline-lan-fix':
        await openOfflineLanFix();
        break;
      case 'offline-lan-install':
        await installOfflineLan();
        break;
      case 'offline-lan-patch-server':
        await patchOfflineLanServer();
        break;
      case 'lan-patch-server':
        await oneClickPatchServer();
        break;
      case 'offline-lan-refresh':
        await refreshOfflineLanStatus();
        break;
      case 'share-refresh':
        await refreshResourceShare(true);
        break;
      case 'share-start':
        await startResourceShare();
        break;
      case 'share-stop':
        await stopResourceShare();
        break;
      case 'share-download':
        await downloadSharedResource(el.dataset.key || '', el.dataset.kind || 'mods');
        break;
      case 'save-share-refresh':
        await loadSaveShareSaves(true);
        await refreshSaveShareState();
        paintSaveSharePanel(true);
        toast('存档列表已刷新', `识别到 ${state.saveShare.saves.length} 个存档`, 'success', 2500);
        break;
      case 'save-share-start':
        await startSaveShare();
        break;
      case 'save-share-stop':
        await stopSaveShare();
        break;
      case 'save-share-download':
        await downloadSharedSave(el.dataset.key || '');
        break;
      case 'save-download-confirm':
        await confirmSaveDownload(el.dataset.key || '');
        break;
      case 'open-tunnel-methods':
        openTunnelMethods();
        break;
      case 'ipv6-open':
        await openIpv6();
        break;
      case 'ipv6-refresh':
        state.ipv6.autoTried = '';
        await refreshIpv6(true);
        break;
      case 'ipv6-close':
        await closeIpv6();
        break;
      case 'ipv6-join':
        await joinIpv6();
        break;
      case 'ipv6-copy':
        await copyLanText(el.dataset.text || '');
        break;
      case 'ipv6-reveal-host':
        revealHostIpv6();
        break;
      case 'invite-create':
        await createInviteKey();
        break;
      case 'invite-copy':
        await copyInviteKey();
        break;
      case 'invite-rearm':
        await rearmInviteKey();
        break;
      case 'invite-join':
        await joinByInvite();
        break;
      case 'invite-clear-key': {
        const input = $('#invite-join-key');
        if (input) {
          input.value = '';
          input.focus();
        }
        break;
      }
      case 'invite-reveal':
        revealInviteAddress();
        break;
      case 'invite-direct':
        directJoinInvite();
        break;
      case 'tailscale-install':
        await installTailscale();
        break;
      case 'tailscale-login':
        await loginTailscale();
        break;
      case 'tailscale-refresh':
        await refreshTailscale();
        break;
      case 'tailscale-join':
        await joinTailscale();
        break;
      case 'tailscale-guide':
        openTailscaleGuide();
        break;
      case 'tailscale-guide-copy':
        await copyTailscaleGuide();
        break;
      case 'tailscale-copy-join':
        await copyTailscaleJoin();
        break;
      case 'playit-install':
        await installPlayit();
        break;
      case 'playit-claim':
        await claimPlayit();
        break;
      case 'playit-start':
        await startPlayit();
        break;
      case 'playit-tunnel-guide':
        openPlayitTunnelGuide();
        break;
      case 'playit-stop':
        await stopPlayit();
        break;
      case 'playit-refresh':
        await refreshPlayit();
        break;
      case 'playit-guide':
        openPlayitGuide();
        break;
      case 'playit-dashboard':
        await api.invoke('playit:openDashboard');
        break;
      case 'lan-refresh':
        await refreshLanState();
        if (state.route === 'lan') await loadLanWorlds();
        break;
      case 'lan-refresh-rooms':
        if (state.lan.scanning) break;
        state.lan.scanning = true;
        paintLanRooms(true);
        try { await refreshLanState(); toast('房间扫描已刷新', '', 'success', 1800); }
        finally { state.lan.scanning = false; paintLanRooms(true); }
        break;
      case 'lan-refresh-worlds':
        await loadLanWorlds();
        break;
      case 'lan-start':
        await startLanHost();
        break;
      case 'lan-stop-host':
        await stopLanHost();
        break;
      case 'lan-exit-host':
        await exitLanHost();
        break;
      case 'lan-use-port':
        await useLanPort();
        break;
      case 'lan-open-saves': {
        const instance = getLanHostInstance();
        if (instance) await api.invoke('instances:openFolder', { id: instance.id, sub: 'saves' });
        break;
      }
      case 'lan-join-room':
        await joinLanRoom(el.dataset.key, el.dataset.host, Number(el.dataset.port));
        break;
      case 'lan-preflight-join':
        await performLanJoin(state.lan.preflight);
        break;
      case 'lan-preflight-download':
        await downloadLanPreflight();
        break;
      case 'lan-preflight-download-host':
        await downloadLanPreflightFromHost();
        break;
      case 'lan-preflight-create':
        await createLanMatchingInstance();
        break;
      case 'lan-preflight-create-new':
        openCreateLanJoinInstance();
        break;
      case 'lan-create-join-submit':
        await createLanJoinInstance();
        break;
      case 'lan-create-join-cancel':
        closeModal();
        break;
      case 'lan-preflight-open-mods': {
        const check = state.lan.preflight;
        if (check?.local?.id) await api.invoke('instances:openFolder', { id: check.local.id, sub: 'mods' });
        break;
      }
      case 'lan-join-manual':
        await joinLanManual();
        break;
      case 'lan-copy':
        await copyLanText(el.dataset.text || '');
        break;
      case 'focus-instance':
        await activateInstance(id, true);
        break;
      case 'activate-instance':
        await activateInstance(id, false);
        break;
      case 'launch-instance':
        await launchInstance(id);
        break;
      case 'mod-check-launch': {
        const checkId = state.modCheckInstanceId;
        closeModal();
        if (checkId) await launchInstance(checkId, { skipCheck: true });
        break;
      }
      case 'mod-check-refresh':
        await refreshModCheck();
        break;
      case 'mod-check-open-mods': {
        const checkId = state.modCheckInstanceId;
        if (checkId) await api.invoke('instances:openFolder', { id: checkId, sub: 'mods' });
        break;
      }
      case 'mod-check-disable':
        await disableModFromCheck(el.dataset.file);
        break;
      case 'stop-instance':
        await stopInstance(id);
        break;
      case 'repair-instance':
        await repairInstance(id);
        break;
      case 'rename-instance': {
        const instance = getInstance(id);
        if (instance) openRenameModal(instance);
        break;
      }
      case 'delete-instance': {
        const instance = getInstance(id);
        if (instance) await deleteInstance(instance);
        break;
      }
      case 'open-logs':
        await openLogsModal(id);
        break;
      case 'clear-cache':
        await clearCurrentCache();
        break;
      case 'refresh-versions':
        try {
          await ensureVersions(true);
          toast('版本清单已刷新', '已获取最新的 Mojang 版本列表', 'success', 2500);
        } catch (err) {
          toast('版本清单刷新失败', err.message || String(err), 'error', 6000);
        }
        break;
      case 'set-version-filter':
        state.versionType = el.dataset.filter || 'release';
        state.versionLimit = 30;
        $$('[data-role="version-filter"] button').forEach((button) => button.classList.toggle('active', button.dataset.filter === state.versionType));
        paintVersionsBody();
        break;
      case 'load-more-versions':
        state.versionLimit += 30;
        paintVersionsBody();
        break;
      case 'install-version':
        await installVersionById(id);
        break;
      case 'version-detail':
        openVersionDetail(id);
        break;
      case 'uninstall-version':
        await uninstallVersion(id);
        break;
      case 'create-with-version':
        await openCreateModal(id);
        break;
      case 'search-mods':
        state.mods.query = $('#mods-query')?.value ?? state.mods.query;
        state.mods.limit = 12;
        await loadModsSearch(false);
        break;
      case 'load-more-mods':
        if (!state.mods.loading) await loadModsSearch(true);
        break;
      case 'refresh-mods': {
        if (state.mods.refreshing) break;
        state.mods.refreshing = true;
        const refreshButton = $('[data-action="refresh-mods"]');
        if (refreshButton) { refreshButton.disabled = true; refreshButton.innerHTML = '<span class="spinner light"></span>'; }
        try {
          if (state.mods.module === 'skins') {
            await loadSkins(true);
            toast('刷新完成', '皮肤库已更新', 'success', 2500);
          } else {
            state.mods.data = null;
            state.mods.loadedAt = 0;
            state.mods.installed = [];
            await Promise.all([loadModsSearch(false), loadInstalledMods()]);
            toast('刷新完成', state.mods.module === 'shaders' ? '光影库已更新' : '模组库已更新', 'success', 2500);
          }
        } catch (err) {
          toast('刷新失败', err.message || String(err), 'error', 6000);
        } finally {
          state.mods.refreshing = false;
          if (state.route === 'mods') renderModsRoute();
        }
        break;
      }
      case 'mods-module': {
        const module = ['mods', 'shaders', 'skins', 'modpacks', 'resourcepacks'].includes(el.dataset.module) ? el.dataset.module : 'mods';
        if (state.mods.module === module) break;
        state.mods.module = module;
        state.mods.tab = 'discover';
        state.mods.data = null;
        state.mods.loadedAt = 0;
        state.mods.installed = [];
        state.mods.error = '';
        state.mods.requestId += 1;
        renderModsRoute();
        break;
      }
      case 'install-shader':
        await installMod(id, el.dataset.source || 'modrinth', 'shaders');
        break;
      case 'mods-tab':
        if (state.mods.tab !== el.dataset.tab) {
          state.mods.tab = el.dataset.tab;
          renderModsRoute();
          if (state.mods.tab === 'installed') loadInstalledMods();
        }
        break;
      case 'install-mod':
        await installMod(id, el.dataset.source || 'modrinth', el.dataset.module || 'mods');
        break;
      case 'install-modpack':
        await installModpack(id, el.dataset.source || 'modrinth');
        break;
      case 'toggle-mod':
        await toggleMod(el.dataset.file, el.dataset.enabled !== '1');
        break;
      case 'delete-mod':
        await deleteMod(el.dataset.file, 'mods');
        break;
      case 'delete-content':
        await deleteMod(el.dataset.file, el.dataset.module || state.mods.module);
        break;
      case 'delete-shader':
        await deleteMod(el.dataset.file, 'shaders');
        break;
      case 'import-skin':
        await importSkin();
        break;
      case 'delete-skin':
        await deleteSkin(el.dataset.file);
        break;
      case 'apply-skin':
        await applySkin(el.dataset.file);
        break;
      case 'open-skins-folder':
        try { await api.invoke('skins:openFolder'); } catch (err) { toast('打开皮肤文件夹失败', err.message || String(err), 'error'); }
        break;
      case 'open-shaderpacks-folder': {
        const target = currentTargetInstance();
        if (target) await api.invoke('shaders:openFolder', target.id);
        break;
      }
      case 'clear-mods-search':
        state.mods.query = '';
        {
          const input = $('#mods-query');
          if (input) input.value = '';
        }
        await loadModsSearch(false);
        break;
      case 'scan-resources':
        await startResourceScan();
        break;
      case 'view-resource-scan':
      case 'scan-view-result':
        await viewResourceScanResult();
        break;
      case 'scan-prompt-open':
        removeScanPrompt(el.dataset.prompt || '');
        await viewResourceScanResult();
        break;
      case 'scan-prompt-close':
        removeScanPrompt(el.dataset.prompt || '');
        break;
      case 'scan-close-panel':
        state.resourceScan.visible = false;
        state.resourceScan.hidden = true;
        renderResourceScan();
        break;
      case 'scan-rescan':
        closeModal();
        await startResourceScan();
        break;
      case 'scan-tab':
        state.resourceScan.modalTab = ['versions', 'mods', 'roots'].includes(el.dataset.tab) ? el.dataset.tab : 'versions';
        if (state.resourceScan.result) {
          setModalBody(resourceScanModalBody(state.resourceScan.result, state.resourceScan.modalTab));
        }
        break;
      case 'scan-open-storage': {
        const storage = state.resourceScan.result?.storagePath || state.boot.resources?.storagePath || '';
        if (!storage) break;
        await api.invoke('app:openPath', storage.replace(/[\\/][^\\/]+$/, ''));
        break;
      }
      case 'scan-open-path':
        if (el.dataset.path) {
          await api.invoke('resources:openPath', {
            path: el.dataset.path,
            reveal: el.dataset.reveal === '1',
          });
        }
        break;
      case 'scan-close-modal':
        closeModal();
        break;
      case 'settings-pick-dir':
        await chooseGameDir();
        break;
      case 'settings-migrate-game':
        await migrateStorageDir('game');
        break;
      case 'settings-migrate-resources':
        await migrateStorageDir('resources');
        break;
      case 'open-resource-dir':
        await openPath(state.boot.config.resourceDir || state.boot.config.gameDir);
        break;
      case 'settings-pick-java':
        await pickJavaForSettings();
        break;
      case 'settings-detect-java':
        await detectJavaForSettings();
        break;
      case 'settings-download-java':
        await downloadJavaForSettings();
        break;
      case 'settings-clear-java':
        await saveConfig({ javaPath: '' });
        state.javaDetect = null;
        renderSettingsRoute();
        toast('已恢复自动检测 Java', '', 'info');
        break;
      case 'settings-source': {
        const source = ['auto', 'official', 'bmclapi', 'fmm'].includes(el.dataset.source) ? el.dataset.source : 'auto';
        await applyDownloadSource(source);
        break;
      }
      case 'settings-test-source':
        await testDownloadSources();
        break;
      case 'settings-apply-source':
        await applyDownloadSource(el.dataset.source || 'official');
        break;
      case 'settings-open-resourcepacks': {
        const target = currentTargetInstance();
        if (!target) {
          toast('还没有可用实例', '先创建一个实例，再安装模组汉化资源包', 'info');
          break;
        }
        await api.invoke('instances:openFolder', { id: target.id, sub: 'resourcepacks' });
        break;
      }
      default:
        console.warn('unknown action', action);
    }
  } catch (err) {
    toast('操作失败', err.message || String(err), 'error', 7000);
  }
}

init();






