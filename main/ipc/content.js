'use strict';

const path = require('path');
const { dialog, shell } = require('electron');
const { ensureDir } = require('../util');

function registerContentIpc(handle, context) {
  const {
    store,
    mods,
    modpacks,
    tasks,
    skins,
    assetSync,
    components,
    shaderLoader,
    modCleanup,
    getMainWindow,
  } = context;

  handle('mods:search', async (_event, payload) => {
    return mods.search(String(payload?.instanceId || ''), payload || {});
  });
  handle('mods:install', async (_event, payload) => {
    return mods.install(String(payload?.instanceId || ''), String(payload?.projectId || ''), {
      source: payload?.source,
      mirror: payload?.mirror,
      module: payload?.module,
    });
  });
  handle('mods:installed', async (_event, instanceId, module) => mods.listInstalled(String(instanceId), module || 'mods'));
  handle('modpacks:install', async (_event, payload) => modpacks.install(String(payload?.projectId || ''), {
    source: payload?.source,
    mirror: payload?.mirror,
  }));
  handle('modpacks:import', async () => {
    const result = await dialog.showOpenDialog(getMainWindow(), {
      title: '导入整合包',
      properties: ['openFile'],
      filters: [{ name: 'Minecraft 整合包', extensions: ['mrpack', 'zip'] }],
    });
    if (result.canceled || !result.filePaths?.[0]) return null;
    return modpacks.importLocal(result.filePaths[0]);
  });

  handle('task:pause', async (_event, taskId) => tasks.pause(String(taskId)));
  handle('task:resume', async (_event, taskId) => tasks.resume(String(taskId)));
  handle('task:cancel', async (_event, taskId) => tasks.cancel(String(taskId)));

  handle('shaders:installed', async (_event, instanceId) => mods.listInstalled(String(instanceId), 'shaders'));
  handle('shaders:openFolder', async (_event, instanceId) => {
    const instance = store.getInstance(String(instanceId));
    if (!instance) throw new Error('实例不存在');
    const dir = path.join(store.instanceDir(instance), 'shaderpacks');
    ensureDir(dir);
    const error = await shell.openPath(dir);
    if (error) throw new Error(error);
    return dir;
  });
  handle('shaders:remove', async (_event, payload) => {
    return mods.remove(String(payload?.instanceId), String(payload?.filename), 'shaders');
  });

  handle('skins:list', async () => skins.list());
  handle('skins:import', async () => {
    const result = await skins.importSkin();
    if (!result?.canceled) assetSync?.queueUpload('skin');
    return result;
  });
  handle('skins:remove', async (_event, filename) => {
    const result = skins.remove(String(filename));
    assetSync?.queueUpload('skin');
    return result;
  });
  handle('skins:apply', async (_event, filename, instanceId) => {
    const result = await skins.apply(String(filename), String(instanceId || ''));
    assetSync?.queueUpload('skin');
    return result;
  });
  handle('skins:openFolder', async () => skins.openFolder());

  handle('mods:toggle', async (_event, payload) => {
    return mods.setEnabled(String(payload?.instanceId), String(payload?.filename), Boolean(payload?.enabled));
  });
  handle('mods:remove', async (_event, payload) => {
    return mods.remove(String(payload?.instanceId), String(payload?.filename), payload?.module || 'mods');
  });
  handle('mods:openFolder', async (_event, instanceId) => {
    const instance = store.getInstance(String(instanceId));
    if (!instance) throw new Error('实例不存在');
    const dir = path.join(store.instanceDir(instance), 'mods');
    ensureDir(dir);
    const error = await shell.openPath(dir);
    if (error) throw new Error(error);
    return true;
  });

  handle('components:list', async (_event, instanceId) => components.list(String(instanceId)));
  handle('shaders:provision', async (_event, id) => shaderLoader.provision(String(id)));
  handle('mods:cleanup-preview', async (_event, id) => modCleanup.scan(String(id)));
  handle('mods:cleanup-apply', async (_event, id) => modCleanup.apply(String(id)));
  handle('components:toggle', async (_event, payload) => {
    return components.toggle(
      String(payload?.instanceId || ''),
      String(payload?.kind || ''),
      String(payload?.filename || ''),
      Boolean(payload?.enabled),
    );
  });
}

module.exports = { registerContentIpc };
