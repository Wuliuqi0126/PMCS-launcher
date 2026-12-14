'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { clipboard, dialog, shell } = require('electron');
const { ensureFastestSource, probeSources } = require('../http');
const { isPathInside } = require('../util');

function registerSystemIpc(handle, context) {
  const {
    app,
    store,
    paths,
    updater,
    speedTest,
    buildBootstrap,
    sendInstancesChanged,
    broadcast,
    getMainWindow,
    closePrompt,
    getActiveSource,
    sourceLabel,
    sourceStatus,
  } = context;

  handle('app:bootstrap', () => buildBootstrap());
  handle('paths:migrate', async (_event, payload) => {
    const target = String(payload?.path || '');
    if (!target) throw new Error('请选择新目录');
    if (payload?.type === 'game') return paths.migrateGameDir(target);
    if (payload?.type === 'resources') return paths.migrateResourceDir(target);
    throw new Error('未知迁移类型');
  });
  handle('system:memory', () => ({
    totalMb: Math.round(os.totalmem() / 1048576),
    freeMb: Math.round(os.freemem() / 1048576),
  }));

  handle('app:openExternal', async (_event, url) => {
    const value = String(url || '');
    if (!/^https?:\/\//i.test(value)) throw new Error('只允许打开 HTTP(S) 链接');
    await shell.openExternal(value);
    return true;
  });

  handle('speedtest:run', (_event, category) => speedTest.run(category));
  handle('updater:check', (_event, options) => updater.check(options || {}));
  handle('updater:download', () => updater.download());
  handle('updater:install', (_event, file) => updater.install(file));
  handle('updater:reveal', (_event, file) => updater.reveal(file));
  handle('updater:open', () => updater.openRelease());

  handle('clipboard:write', (_event, text) => {
    clipboard.writeText(String(text == null ? '' : text));
    return true;
  });

  handle('app:openPath', async (_event, target, mode = 'open') => {
    const resolved = path.resolve(String(target || ''));
    const allowedRoots = [store.gameDir, store.resourceRoot, app.getPath('userData')];
    if (!allowedRoots.some((root) => isPathInside(root, resolved))) throw new Error('路径不在启动器目录内');
    if (!fs.existsSync(resolved)) throw new Error('路径不存在');
    if (mode === 'reveal') {
      shell.showItemInFolder(resolved);
      return true;
    }
    const error = await shell.openPath(resolved);
    if (error) throw new Error(error);
    return true;
  });

  handle('app:pickDirectory', async (_event, options = {}) => {
    const result = await dialog.showOpenDialog(getMainWindow(), {
      title: options.title || '选择文件夹',
      defaultPath: options.defaultPath || store.gameDir,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths[0];
  });

  handle('app:pickFile', async (_event, options = {}) => {
    const result = await dialog.showOpenDialog(getMainWindow(), {
      title: options.title || '选择文件',
      defaultPath: options.defaultPath || store.gameDir,
      properties: ['openFile'],
      filters: options.filters || [{ name: '可执行文件', extensions: ['exe'] }],
    });
    if (result.canceled || !result.filePaths.length) return null;
    return result.filePaths[0];
  });

  handle('window:minimize', () => {
    getMainWindow()?.minimize();
  });
  handle('window:maximize', () => {
    const window = getMainWindow();
    if (!window) return false;
    if (window.isMaximized()) window.unmaximize();
    else window.maximize();
    return window.isMaximized();
  });
  handle('window:close', () => {
    getMainWindow()?.close();
  });
  handle('app:closePromptReady', () => {
    closePrompt.clearTimer();
    return true;
  });
  handle('app:closeAction', async (_event, payload = {}) => {
    closePrompt.clearTimer();
    closePrompt.setOpen(false);
    const action = String(payload?.action || 'cancel');
    const remember = Boolean(payload?.remember);
    if (action === 'tray') {
      if (remember) store.updateConfig({ closeAction: 'tray' });
      getMainWindow()?.hide();
      return true;
    }
    if (action === 'quit') {
      if (remember) store.updateConfig({ closeAction: 'quit' });
      closePrompt.setQuitting(true);
      app.quit();
      return true;
    }
    return true;
  });
  handle('window:isMaximized', () => Boolean(getMainWindow()?.isMaximized()));

  handle('config:update', async (_event, patch) => {
    const result = store.updateConfig(patch || {});
    if (patch?.downloadSource === 'auto') ensureFastestSource().catch(() => {});
    if (result.gameDirChanged) {
      sendInstancesChanged();
      broadcast('bootstrap:reload', true);
    }
    return { ...result, bootstrap: buildBootstrap() };
  });

  handle('sources:status', () => sourceStatus());
  handle('sources:test', async () => {
    const result = await probeSources({ maxBytes: 2 * 1024 * 1024, timeout: 12000 });
    return {
      ...result,
      current: store.config.downloadSource,
      active: getActiveSource(),
      activeLabel: sourceLabel(getActiveSource()),
    };
  });
}

module.exports = { registerSystemIpc };
