'use strict';

const REQUIRED_SERVICES = Object.freeze([
  'app',
  'store',
  'accounts',
  'social',
  'tasks',
  'mojang',
  'installer',
  'launcher',
  'mods',
  'modCheck',
  'shaderLoader',
  'modCleanup',
  'modpacks',
  'paths',
  'updater',
  'skins',
  'assetSync',
  'cacheManager',
  'components',
  'tailscale',
  'playit',
  'backups',
  'resources',
  'offlineLan',
  'saveShare',
  'lan',
  'networkInfo',
  'ipv6',
  'resourceShare',
  'invite',
  'speedTest',
  'java',
  'loaders',
  'buildBootstrap',
  'sendInstancesChanged',
  'broadcast',
  'sourceStatus',
  'getActiveSource',
  'sourceLabel',
  'getMainWindow',
  'closePrompt',
]);

function createIpcContext(values) {
  const missing = REQUIRED_SERVICES.filter((key) => values[key] == null);
  if (missing.length) throw new Error(`IPC 上下文缺少依赖：${missing.join(', ')}`);
  return Object.freeze({ ...values });
}

module.exports = {
  REQUIRED_SERVICES,
  createIpcContext,
};
