'use strict';

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, ipcMain: electronIpcMain, shell, dialog, Menu, Tray, nativeImage, nativeTheme } = require('electron');
const { Store } = require('./store');
const { Accounts } = require('./accounts');
const { TaskManager } = require('./tasks');
const { createMojang } = require('./mojang');
const { createInstaller } = require('./installer');
const { createLauncher } = require('./launch');
const { createMods } = require('./modrinth');
const { createSkins } = require('./skins');
const { createAssetSync } = require('./asset-sync');
const { createCache } = require('./cache');
const { createGuides } = require('./guide');
const { createLanService } = require('./lan');
const { createSocialService } = require('./social');
const { createNetworkInfo } = require('./network-info');
const ipv6 = require('./ipv6');
const { createInviteService } = require('./invite');
const { createResourceShare } = require('./resource-share');
const { createComponents } = require('./components');
const { createTailscale } = require('./tailscale');
const { createPlayit } = require('./playit');
const { createBackups } = require('./backup');
const { createResourceScanner } = require('./resource-scan');
const { createOfflineLan } = require('./offline-lan');
const { createSaveShare } = require('./save-share');
const { createModCheck } = require('./mod-check');
const { createShaderLoader } = require('./shader-loader');
const { createModCleanup } = require('./mod-cleanup');
const { createModpacks } = require('./modpacks');
const { createPaths } = require('./paths');
const { createUpdater } = require('./updater');
const speedTest = require('./speedtest');
const java = require('./java');
const loaders = require('./loaders');
const { ensureFastestSource, getActiveSource, sourceLabel, sourceStatus } = require('./http');
const { ensureDir } = require('./util');
const {
  assertEventChannel,
} = require('../shared/ipc-contract');
const { createIpcHandlerRegistrar } = require('./ipc-security');
const { registerIpcHandlers } = require('./ipc/register');
const { createIpcContext } = require('./ipc/context');

app.setName('PMCS launcher');
if (process.platform === 'win32') app.setAppUserModelId('com.pmcs.launcher');

if (!app.requestSingleInstanceLock()) {
  app.quit();
  return;
}

app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

function migrateLegacyBrandData() {
  try {
    const current = app.getPath('userData');
    if (fs.existsSync(path.join(current, 'config.json')) || fs.existsSync(path.join(current, 'accounts.json'))) return;
    const appData = app.getPath('appData');
    const legacyNames = ['ol-launcher', 'OL启动器', '绿洲启动器', 'oasis-launcher'];
    for (const legacyName of legacyNames) {
      const legacy = path.join(appData, legacyName);
      if (path.resolve(legacy) === path.resolve(current)) continue;
      if (!fs.existsSync(path.join(legacy, 'config.json')) && !fs.existsSync(path.join(legacy, 'accounts.json'))) continue;
      fs.mkdirSync(current, { recursive: true });
      for (const file of ['config.json', 'accounts.json', 'resource-scan.json']) {
        const source = path.join(legacy, file);
        const dest = path.join(current, file);
        if (fs.existsSync(source) && !fs.existsSync(dest)) fs.copyFileSync(source, dest);
      }
      for (const dir of ['tailscale', 'playit', 'guides', 'save-share']) {
        const source = path.join(legacy, dir);
        const dest = path.join(current, dir);
        if (fs.existsSync(source) && !fs.existsSync(dest)) {
          try { fs.cpSync(source, dest, { recursive: true }); } catch (_) { /* copy what is possible */ }
        }
      }
      logLine(`migrated legacy user data from ${legacy}`);
      break;
    }
  } catch (err) {
    logLine(`legacy user data migration failed: ${err.message}`);
  }
}

let mainWindow = null;
let store = null;
let accounts = null;
let tasks = null;
let updatingApp = false;
let mojang = null;
let installer = null;
let launcher = null;
let mods = null;
let modCheck = null;
let shaderLoader = null;
let modCleanup = null;
let modpacks = null;
let paths = null;
let updater = null;
let skins = null;
let assetSync = null;
let cacheManager = null;
let guides = null;
let components = null;
let tailscale = null;
let playit = null;
let backups = null;
let resources = null;
let offlineLan = null;
let saveShare = null;
let lan = null;
let social = null;
let networkInfo = null;
let resourceShare = null;
let invite = null;
let tray = null;
let quitting = false;
let closePromptOpen = false;
let closePromptTimer = null;

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}

function createTray() {
  if (tray) return;
  try {
    let image = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png'));
    if (image.isEmpty()) image = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.ico'));
    if (!image.isEmpty()) image = image.resize({ width: 20, height: 20 });
    tray = new Tray(image);
    tray.setToolTip('PMCS launcher');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '显示主界面', click: showMainWindow },
      { label: '隐藏到托盘', click: () => mainWindow?.hide() },
      { type: 'separator' },
      {
        label: '退出 PMCS launcher',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]));
    tray.on('click', showMainWindow);
    tray.on('double-click', showMainWindow);
  } catch (err) {
    logLine(`tray init failed: ${err.message}`);
  }
}

function broadcast(channel, payload) {
  assertEventChannel(channel);
  for (const win of BrowserWindow.getAllWindows()) {
    if (!win.isDestroyed()) win.webContents.send(channel, payload);
  }
}

function logLine(text) {
  try {
    const file = path.join(app.getPath('userData'), 'launcher.log');
    fs.appendFileSync(file, `[${new Date().toISOString()}] ${text}\n`);
  } catch (_) { /* ignore */ }
}

process.on('uncaughtException', (err) => {
  logLine(`uncaughtException: ${err.stack || err.message}`);
});
process.on('unhandledRejection', (err) => {
  logLine(`unhandledRejection: ${err?.stack || err}`);
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 720,
    show: false,
    frame: false,
    backgroundColor: '#0a0e0d',
    title: 'PMCS launcher',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: process.argv.includes('--dev'),
    },
  });
  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    if (!process.argv.includes('--screenshot')) mainWindow.focus();
  });
  mainWindow.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    const preference = String(store?.config?.closeAction || 'ask');
    if (preference === 'tray') {
      mainWindow.hide();
      return;
    }
    if (preference === 'quit') {
      quitting = true;
      app.quit();
      return;
    }
    if (closePromptOpen) {
      showMainWindow();
      return;
    }
    closePromptOpen = true;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    mainWindow.webContents.send('app:closeRequest');
    // Renderer 正常时会回 app:closePromptReady 清除此兜底；
    // 只有界面/预加载不可用时才退回原生对话框。
    closePromptTimer = setTimeout(async () => {
      if (!closePromptOpen) return;
      closePromptTimer = null;
      try {
        const { response } = await dialog.showMessageBox(mainWindow, {
          type: 'question',
          title: '关闭 PMCS launcher',
          message: '您关闭了应用，您是想：',
          detail: '最小化到托盘后，游戏和下载任务会继续在后台运行；退出则会结束启动器及其关联进程。',
          buttons: ['最小化到托盘', '退出 PMCS launcher', '暂不退出'],
          defaultId: 0,
          cancelId: 2,
          noLink: true,
        });
        closePromptOpen = false;
        if (response === 0) mainWindow.hide();
        else if (response === 1) { quitting = true; app.quit(); }
      } catch (_) {
        closePromptOpen = false;
      }
    }, 1500);
  });
  mainWindow.on('maximize', () => broadcast('window:maximized', true));
  mainWindow.on('unmaximize', () => broadcast('window:maximized', false));
  mainWindow.on('closed', () => { mainWindow = null; });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  if (process.argv.includes('--screenshot')) {
    scheduleScreenshots(mainWindow).catch((err) => logLine(`screenshot failed: ${err.stack}`));
  }
}

async function scheduleScreenshots(win) {
  const dir = process.env.OASIS_SCREENSHOT_DIR || path.join(process.cwd(), 'screenshots');
  ensureDir(dir);
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  await sleep(4500);
  const pages = [
    ['home', '#/home'],
    ['versions', '#/versions'],
    ['mods', '#/mods'],
    ['instances', '#/instances'],
    ['settings', '#/settings'],
  ];
  for (const [name, hash] of pages) {
    await win.webContents.executeJavaScript(`location.hash = ${JSON.stringify(hash)}; true;`).catch(() => {});
    await sleep(1800);
    const image = await win.webContents.capturePage();
    fs.writeFileSync(path.join(dir, `${name}.png`), image.toPNG());
  }
  await sleep(400);
  app.quit();
}

function sendInstancesChanged() {
  if (!store) return;
  broadcast('instances:changed', store.libraryPublic());
}

function buildBootstrap() {
  return {
    app: {
      version: app.getVersion(),
      name: 'PMCS launcher',
      platform: process.platform,
      arch: process.arch,
      electron: process.versions.electron,
    },
    config: store.publicConfig(),
    sourceActive: getActiveSource(),
    sourceLabel: sourceLabel(getActiveSource()),
    accounts: accounts.list(),
    assets: assetSync ? assetSync.status() : null,
    social: social ? social.status() : null,
    library: store.libraryPublic(),
    backup: backups ? backups.latest() : null,
    resources: resources ? resources.summary() : null,
    running: launcher ? launcher.status() : [],
    lan: lan ? lan.state() : null,
    paths: {
      gameDir: store.gameDir,
      instances: path.join(store.gameDir, 'instances'),
      versions: path.join(store.gameDir, 'versions'),
      mods: path.join(store.gameDir, 'instances'),
      logs: path.join(store.gameDir, 'logs'),
    },
  };
}

function registerIpc() {
  const handle = createIpcHandlerRegistrar({
    ipcMain: electronIpcMain,
    getMainWindow: () => mainWindow,
    expectedRendererFile: path.join(__dirname, '..', 'renderer', 'index.html'),
  });
  registerIpcHandlers(handle, createIpcContext({
    app,
    store,
    accounts,
    tasks,
    mojang,
    installer,
    launcher,
    mods,
    modCheck,
    shaderLoader,
    modCleanup,
    modpacks,
    paths,
    updater,
    skins,
    assetSync,
    cacheManager,
    components,
    tailscale,
    playit,
    backups,
    resources,
    offlineLan,
    saveShare,
    lan,
    social,
    networkInfo,
    ipv6,
    resourceShare,
    invite,
    speedTest,
    java,
    loaders,
    buildBootstrap,
    sendInstancesChanged,
    broadcast,
    ensureFastestSource,
    sourceStatus,
    getActiveSource,
    sourceLabel,
    getMainWindow: () => mainWindow,
    closePrompt: {
      clearTimer() {
        if (closePromptTimer) clearTimeout(closePromptTimer);
        closePromptTimer = null;
      },
      setOpen(value) { closePromptOpen = Boolean(value); },
      setQuitting(value) { quitting = Boolean(value); },
    },
  }));
}

app.whenReady().then(() => {
  nativeTheme.themeSource = 'dark';
  migrateLegacyBrandData();
  store = new Store(app);
  accounts = new Accounts(app, store);
  if (!accounts.get(store.config.activeAccountId)) {
    store.updateConfig({ activeAccountId: accounts.data.activeId });
  }
  tasks = new TaskManager((channel, payload) => broadcast(channel, payload));
  mojang = createMojang(store);
  installer = createInstaller({
    store,
    tasks,
    mojang,
    java,
    onChange: sendInstancesChanged,
  });
  launcher = createLauncher({
    app,
    store,
    tasks,
    mojang,
    java,
    accounts,
    onChange: sendInstancesChanged,
    onHideWindow: () => mainWindow?.hide(),
  });
  launcher.setLogHandler((instanceId, lines) => broadcast('game:log', { instanceId, lines }));
  launcher.setExitHandler((instanceId, code) => broadcast('game:exit', { instanceId, code }));
  invite = createInviteService();
  resourceShare = createResourceShare({
    app,
    store,
    accounts,
    invite,
    onUpdate: (payload) => broadcast('resources-share:update', payload),
  });
  resourceShare.start();
  lan = createLanService({
    store,
    launcher,
    accounts,
    resourceShare,
    invite,
    onUpdate: (payload) => broadcast('lan:update', payload),
    onActiveChange: sendInstancesChanged,
  });
  lan.start();
  social = createSocialService({
    accounts,
    lan,
    onUpdate: (payload) => broadcast('social:update', payload),
    onInvite: (invite) => broadcast('social:invite', invite),
    onLog: (text) => logLine(`social: ${text}`),
  });
  networkInfo = createNetworkInfo({
    accounts,
    onUpdate: (payload) => broadcast('network:update', payload),
  });
  networkInfo.start();
  mods = createMods({ store, tasks });
  modCheck = createModCheck({ store });
  shaderLoader = createShaderLoader({ store, mods });
  modCleanup = createModCleanup({ store });
  modpacks = createModpacks({ store, installer, tasks });
  paths = createPaths({ store, launcher });
  updater = createUpdater({ app, shell, tasks, onInstallStart: () => { updatingApp = true; }, getManifestUrl: () => store.config.updateManifestUrl || process.env.PMCS_UPDATE_MANIFEST_URL || '' });
  offlineLan = createOfflineLan({ store, mods });
  saveShare = createSaveShare({
    app,
    store,
    tasks,
    accounts,
    onUpdate: (payload) => broadcast('saves:changed', payload),
  });
  saveShare.start();
  skins = createSkins({ store, mods, accounts, getWindow: () => mainWindow });
  assetSync = createAssetSync({
    store,
    accounts,
    skins,
    onUpdate: (payload) => broadcast('assets:changed', payload),
    onLog: (text) => logLine(`asset sync: ${text}`),
  });
  cacheManager = createCache({ store, app });
  guides = createGuides({ app, openExternal: (url) => shell.openExternal(url) });
  components = createComponents({ store, mods, launcher });
  tailscale = createTailscale({
    app,
    tasks,
    onChange: () => broadcast('tailscale:changed', true),
    openExternal: (url) => shell.openExternal(url),
    openGuide: (kind, url) => guides.open(kind, url),
  });
  backups = createBackups({ store });
  resources = createResourceScanner({
    app,
    store,
    onProgress: (payload) => broadcast('resources:scan-progress', payload),
  });
  playit = createPlayit({
    onChange: (payload) => broadcast('playit:changed', payload),
    openExternal: (url) => shell.openExternal(url),
    openGuide: (kind, url) => guides.open(kind, url),
  });
  // Recover the tunnel automatically after an app restart when playit has
  // already been claimed. Without this the secret exists but the daemon is
  // not running, so the launcher has no IPC state or tunnel address to show.
  playit.status().then((current) => {
    if (current?.claimed && !current.running) {
      playit.start().catch((err) => logLine(`playit auto-start failed: ${err.message}`));
    }
  }).catch(() => {});
  registerIpc();
  installer.reconcileInstances();
  createWindow();
  createTray();
  social.start();
  setTimeout(() => {
    const active = accounts.getActive();
    if (active?.type === 'yueqi-pass' || active?.type === 'microsoft') {
      assetSync.afterLogin(active.id, 'startup').catch((err) => logLine(`asset startup sync failed: ${err.message}`));
    }
  }, 1500).unref?.();
  if (store.config.downloadSource === 'auto') {
    setTimeout(() => {
      ensureFastestSource().catch((err) => logLine(`auto source probe failed: ${err.message}`));
    }, 2000).unref?.();
  }
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
    else showMainWindow();
  });
});

app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  quitting = true;
  try { tray?.destroy(); tray = null; } catch (_) { /* ignore */ }
  try { if (!updatingApp) launcher?.killAll(); } catch (_) { /* ignore */ }
  try { tailscale?.dispose(); } catch (_) { /* ignore */ }
  try { playit?.dispose(); } catch (_) { /* ignore */ }
  try { saveShare?.dispose(); } catch (_) { /* ignore */ }
  try { networkInfo?.dispose(); } catch (_) { /* ignore */ }
  try { social?.stop(); } catch (_) { /* ignore */ }
  try { resourceShare?.dispose(); } catch (_) { /* ignore */ }
  try { lan?.dispose(); } catch (_) { /* ignore */ }
});
