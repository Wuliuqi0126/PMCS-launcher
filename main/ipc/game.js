'use strict';

const fs = require('fs');
const path = require('path');
const { shell } = require('electron');

function registerGameIpc(handle, context) {
  const {
    store,
    mojang,
    installer,
    launcher,
    modCheck,
    shaderLoader,
    accounts,
    assetSync,
    social,
    java,
    tasks,
    backups,
    resources,
    loaders,
    broadcast,
    sendInstancesChanged,
  } = context;

  handle('versions:list', async (_event, force = false) => {
    return mojang.listVersions(Boolean(force));
  });
  handle('versions:detail', async (_event, versionId) => {
    return mojang.getVersionDetail(String(versionId));
  });
  handle('versions:install', async (_event, versionId) => {
    return installer.installVersion(String(versionId));
  });
  handle('versions:delete', async (_event, versionId) => {
    return mojang.deleteVersion(String(versionId));
  });
  handle('cache:info', async () => context.cacheManager.info());
  handle('cache:clear', async () => context.cacheManager.clear());

  handle('instances:create', async (_event, payload) => {
    const instance = await installer.createInstance({
      name: payload?.name,
      versionId: payload?.versionId,
      loader: payload?.loader || 'vanilla',
      loaderVersion: payload?.loaderVersion || '',
      memoryMb: payload?.memoryMb,
    });
    if (payload?.shaderLoader !== false) {
      shaderLoader?.provision(instance.id).catch(() => { /* shader loader is best-effort */ });
    }
    return instance;
  });

  handle('instances:repair', async (_event, id) => {
    return installer.repairInstance(String(id));
  });

  handle('instances:delete', async (_event, payload) => {
    const id = String(payload?.id || '');
    if (launcher.status().some((item) => item.instanceId === id)) throw new Error('请先关闭正在运行的游戏');
    return store.deleteInstance(id, Boolean(payload?.deleteFiles));
  });

  handle('instances:rename', async (_event, payload) => {
    const name = String(payload?.name || '').trim();
    if (!name) throw new Error('名称不能为空');
    if (name.length > 40) throw new Error('名称不能超过 40 个字符');
    const instance = store.updateInstance(String(payload?.id), { name });
    sendInstancesChanged();
    return instance;
  });

  handle('instances:setActive', async (_event, id) => {
    const instance = store.setActiveInstance(String(id));
    sendInstancesChanged();
    return instance;
  });

  handle('instances:openFolder', async (_event, payload) => {
    const instance = store.getInstance(String(payload?.id || ''));
    if (!instance) throw new Error('实例不存在');
    let target = store.instanceDir(instance);
    if (payload?.sub === 'mods') target = path.join(target, 'mods');
    if (payload?.sub === 'saves') target = path.join(target, 'saves');
    if (payload?.sub === 'resourcepacks') target = path.join(target, 'resourcepacks');
    if (payload?.sub === 'shaderpacks') target = path.join(target, 'shaderpacks');
    if (payload?.sub === 'modpacks') target = path.join(target, 'modpacks');
    if (!fs.existsSync(target)) fs.mkdirSync(target, { recursive: true });
    const error = await shell.openPath(target);
    if (error) throw new Error(error);
    return true;
  });

  handle('loader:versions', async (_event, payload) => {
    const loader = payload?.loader;
    const gameVersion = String(payload?.gameVersion || '');
    if (!gameVersion) throw new Error('请先选择游戏版本');
    if (loader === 'fabric') return loaders.listFabricVersions(gameVersion);
    if (loader === 'quilt') return loaders.listQuiltVersions(gameVersion);
    if (loader === 'forge') return loaders.listForgeVersions(gameVersion);
    if (loader === 'neoforge') return loaders.listNeoForgeVersions(gameVersion);
    return [];
  });

  handle('launch:preflight', async (_event, id) => modCheck.checkInstance(String(id || '')));
  handle('launch:start', async (_event, id, options = {}) => launcher.launch(String(id), options || {}));
  handle('launch:kill', async (_event, id) => launcher.kill(String(id)));
  handle('launch:log', async (_event, id) => launcher.latestLog(String(id)));
  handle('launch:running', async () => launcher.status());

  handle('accounts:list', async () => accounts.list());
  handle('accounts:passRegister', async (_event, payload) => {
    const account = await accounts.registerYueQiPass(payload || {});
    assetSync?.afterLogin(account.id, 'login').catch(() => {});
    social?.refresh().catch(() => {});
    return account;
  });
  handle('accounts:passLogin', async (_event, payload) => {
    const account = await accounts.loginYueQiPass(payload || {});
    assetSync?.afterLogin(account.id, 'login').catch(() => {});
    social?.refresh().catch(() => {});
    return account;
  });
  handle('accounts:setActive', async (_event, id) => {
    const account = accounts.setActive(String(id));
    if (account?.type === 'yueqi-pass') assetSync?.afterLogin(account.id, 'account').catch(() => {});
    social?.refresh().catch(() => {});
    return account;
  });
  handle('accounts:remove', async (_event, id) => {
    const result = accounts.remove(String(id));
    social?.refresh().catch(() => {});
    return result;
  });
  handle('accounts:msStart', async (_event, clientId) => accounts.startMicrosoftLogin(clientId));
  handle('accounts:msPoll', async (_event, payload) => {
    const result = await accounts.pollMicrosoftLogin(payload?.deviceCode, payload?.clientId);
    if (result?.status === 'success' && result.account?.id) {
      assetSync?.afterLogin(result.account.id, 'login').catch(() => {});
      social?.refresh().catch(() => {});
    }
    return result;
  });

  handle('java:detect', async (_event, requiredMajor = null) => {
    const result = await java.detectJava(store, requiredMajor == null ? null : Number(requiredMajor));
    return {
      java: result.java ? { path: result.java.path, major: result.java.major, output: result.java.output } : null,
      all: result.all.map((item) => ({ path: item.path, major: item.major, output: item.output })),
      exact: result.exact,
    };
  });

  handle('java:ensure', async (_event, major) => {
    const task = tasks.start({ title: `准备 Java ${major || ''} 运行时`, kind: 'java' });
    try {
      const info = await java.ensureJava(store, Number(major) || 17, task);
      task.done({ stage: 'Java 已就绪', detail: info.path });
      return { path: info.path, major: info.major };
    } catch (err) {
      task.fail(err);
      throw err;
    }
  });

  handle('backups:latest', async () => backups.latest());
  handle('backups:create', async (_event, instanceId) => backups.create(String(instanceId || '')));

  handle('resources:latest', async () => resources.latest());
  handle('resources:scan', async (_event, payload) => {
    const reason = payload?.reason === 'auto' ? 'auto' : 'manual';
    const result = await resources.scan(reason);
    broadcast('resources:scan-done', result);
    return result;
  });
  handle('resources:openPath', async (_event, payload) => {
    const target = path.resolve(String(payload?.path || ''));
    if (!resources.allowsPath(target)) throw new Error('该路径不在本次检索结果中');
    if (!fs.existsSync(target)) throw new Error('路径已不存在，请重新检索');
    if (payload?.reveal) {
      shell.showItemInFolder(target);
      return true;
    }
    const stat = fs.statSync(target);
    if (stat.isDirectory()) {
      const error = await shell.openPath(target);
      if (error) throw new Error(error);
    } else {
      shell.showItemInFolder(target);
    }
    return true;
  });
}

module.exports = { registerGameIpc };
