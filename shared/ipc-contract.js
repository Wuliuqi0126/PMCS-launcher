'use strict';

const INVOKE_CHANNELS = Object.freeze([
  'app:bootstrap',
  'system:memory',
  'paths:migrate',
  'app:openExternal',
  'clipboard:write',
  'speedtest:run',
  'updater:check',
  'updater:download',
  'updater:install',
  'updater:reveal',
  'updater:open',
  'app:openPath',
  'app:pickDirectory',
  'app:pickFile',
  'window:minimize',
  'window:maximize',
  'window:close',
  'app:closePromptReady',
  'app:closeAction',
  'window:isMaximized',
  'config:update',
  'sources:status',
  'sources:test',
  'versions:list',
  'versions:detail',
  'versions:install',
  'versions:delete',
  'cache:info',
  'cache:clear',
  'instances:create',
  'instances:repair',
  'instances:delete',
  'instances:rename',
  'instances:setActive',
  'instances:openFolder',
  'loader:versions',
  'launch:preflight',
  'launch:start',
  'launch:kill',
  'launch:log',
  'launch:running',
  'lan:state',
  'lan:worlds',
  'lan:hostStart',
  'network:info',
  'ipv6:state',
  'ipv6:open',
  'ipv6:close',
  'invite:state',
  'invite:create',
  'invite:rearm',
  'invite:rename',
  'invite:resolve',
  'resourcesShare:state',
  'resourcesShare:start',
  'resourcesShare:stop',
  'resourcesShare:download',
  'lan:stopHost',
  'lan:setPort',
  'lan:join',
  'lan:preflight',
  'lan:inspectRemote',
  'accounts:list',
  'accounts:passRegister',
  'accounts:passLogin',
  'accounts:setActive',
  'accounts:remove',
  'accounts:msStart',
  'accounts:msPoll',
  'accounts:updateProfile',
  'java:detect',
  'java:ensure',
  'mods:search',
  'mods:install',
  'mods:installed',
  'modpacks:install',
  'modpacks:import',
  'mods:toggle',
  'mods:remove',
  'mods:openFolder',
  'shaders:installed',
  'shaders:openFolder',
  'shaders:remove',
  'task:pause',
  'task:resume',
  'task:cancel',
  'skins:list',
  'skins:import',
  'skins:apply',
  'skins:remove',
  'skins:openFolder',
  'components:list',
  'shaders:provision',
  'mods:cleanup-preview',
  'mods:cleanup-apply',
  'components:toggle',
  'tailscale:status',
  'tailscale:install',
  'tailscale:login',
  'playit:status',
  'playit:install',
  'playit:claim',
  'playit:start',
  'playit:stop',
  'playit:openDashboard',
  'backups:latest',
  'backups:create',
  'resources:latest',
  'resources:scan',
  'resources:openPath',
  'offlineLan:status',
  'offlineLan:install',
  'offlineLan:ensure',
  'offlineLan:patchServer',
  'saves:list',
  'saves:state',
  'saves:shareStart',
  'saves:shareStop',
  'saves:download',
  'social:state',
  'social:refresh',
  'social:search',
  'social:request',
  'social:respondRequest',
  'social:dm',
  'social:groupCreate',
  'social:messages',
  'social:messageSend',
  'social:inviteFriends',
  'social:respondInvite',
]);

const EVENT_CHANNELS = Object.freeze([
  'task:update',
  'instances:changed',
  'bootstrap:reload',
  'lan:update',
  'network:update',
  'resources-share:update',
  'tailscale:changed',
  'playit:changed',
  'game:log',
  'game:exit',
  'window:maximized',
  'app:closeRequest',
  'resources:scan-progress',
  'resources:scan-done',
  'saves:changed',
  'assets:changed',
  'social:update',
  'social:invite',
]);

const invokeChannelSet = new Set(INVOKE_CHANNELS);
const eventChannelSet = new Set(EVENT_CHANNELS);

const validateArguments = Object.freeze({
  'app:openExternal': (args) => {
    if (args.length !== 1 || typeof args[0] !== 'string' || !/^https?:\/\//i.test(args[0])) {
      throw new Error('app:openExternal 只接受一个 HTTP(S) 地址');
    }
  },
  'paths:migrate': (args) => {
    const payload = args[0];
    if (!payload || typeof payload !== 'object' || typeof payload.path !== 'string' || !payload.path.trim()) {
      throw new Error('paths:migrate 需要包含 path 的对象');
    }
    if (!['game', 'resources'].includes(payload.type)) {
      throw new Error('paths:migrate 的 type 必须是 game 或 resources');
    }
  },
  'app:openPath': (args) => {
    if (typeof args[0] !== 'string' || !args[0].trim()) throw new Error('app:openPath 需要一个路径');
    if (args[1] != null && !['open', 'reveal'].includes(args[1])) {
      throw new Error('app:openPath 的 mode 必须是 open 或 reveal');
    }
  },
  'updater:install': (args) => {
    if (typeof args[0] !== 'string' || !args[0].trim()) throw new Error('updater:install 需要一个安装包路径');
  },
  'updater:reveal': (args) => {
    if (typeof args[0] !== 'string' || !args[0].trim()) throw new Error('updater:reveal 需要一个安装包路径');
  },
  'resources:openPath': (args) => {
    const payload = args[0];
    if (!payload || typeof payload !== 'object' || typeof payload.path !== 'string' || !payload.path.trim()) {
      throw new Error('resources:openPath 需要包含 path 的对象');
    }
  },
});

function assertInvokeChannel(channel) {
  if (!invokeChannelSet.has(channel)) throw new Error(`未授权的调用: ${channel}`);
}

function assertEventChannel(channel) {
  if (!eventChannelSet.has(channel)) throw new Error(`未授权的事件: ${channel}`);
}

function validateInvokeArguments(channel, args) {
  assertInvokeChannel(channel);
  const validator = validateArguments[channel];
  if (validator) validator(args);
}

module.exports = {
  INVOKE_CHANNELS,
  EVENT_CHANNELS,
  assertInvokeChannel,
  assertEventChannel,
  validateInvokeArguments,
};
