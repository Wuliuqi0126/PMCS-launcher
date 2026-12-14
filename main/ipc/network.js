'use strict';

function registerNetworkIpc(handle, context) {
  const {
    lan,
    networkInfo,
    ipv6,
    invite,
    resourceShare,
    tailscale,
    playit,
    offlineLan,
    saveShare,
  } = context;

  handle('lan:state', async () => {
    lan.start();
    return lan.state();
  });
  handle('lan:worlds', async (_event, instanceId) => lan.listWorlds(instanceId));
  handle('lan:hostStart', async (_event, payload) => lan.startHost(payload || {}));
  handle('network:info', async () => networkInfo.state());
  handle('ipv6:state', async (_event, port) => ipv6.state(Number(port) || 0));
  handle('ipv6:open', async (_event, port) => ipv6.open(Number(port) || 0));
  handle('ipv6:close', async () => ipv6.close());

  handle('invite:state', async () => invite.state());
  handle('invite:create', async (_event, payload) => invite.create(payload || {}));
  handle('invite:rearm', async () => invite.rearm());
  handle('invite:rename', async (_event, name) => invite.rename(name));
  handle('invite:resolve', async (_event, key) => invite.resolve(key));

  handle('resourcesShare:state', async () => resourceShare.state());
  handle('resourcesShare:start', async (_event, payload) => resourceShare.startHost(payload || {}));
  handle('resourcesShare:stop', async () => resourceShare.stopHost());
  handle('resourcesShare:download', async (_event, payload) => resourceShare.download(payload || {}));

  handle('lan:stopHost', async () => lan.stopHost());
  handle('lan:setPort', async (_event, port) => lan.setPort(port));
  handle('lan:join', async (_event, payload) => lan.join(payload || {}));
  handle('lan:preflight', async (_event, payload) => lan.preflight(payload || {}));
  handle('lan:inspectRemote', async (_event, payload) => lan.inspectRemote(payload || {}));

  handle('tailscale:status', async () => tailscale.status());
  handle('tailscale:install', async () => tailscale.install());
  handle('tailscale:login', async () => tailscale.login());
  handle('playit:status', async (_event, payload) => playit.status(payload?.localPort));
  handle('playit:install', async () => playit.install());
  handle('playit:claim', async () => playit.claim());
  handle('playit:start', async () => playit.start());
  handle('playit:stop', async () => playit.stop());
  handle('playit:openDashboard', async () => playit.openDashboard());

  handle('offlineLan:status', async (_event, instanceId) => offlineLan.status(String(instanceId || '')));
  handle('offlineLan:install', async (_event, instanceId) => offlineLan.install(String(instanceId || '')));
  handle('offlineLan:ensure', async (_event, instanceId) => offlineLan.ensure(String(instanceId || '')));
  handle('offlineLan:patchServer', async (_event, folder) => offlineLan.patchServerProperties(String(folder || '')));

  handle('saves:list', async () => saveShare.listSaves());
  handle('saves:state', async () => saveShare.state());
  handle('saves:shareStart', async (_event, payload) => saveShare.startHost(payload || {}));
  handle('saves:shareStop', async () => saveShare.stopHost());
  handle('saves:download', async (_event, payload) => saveShare.download(payload || {}));
}

module.exports = { registerNetworkIpc };
