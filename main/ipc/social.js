'use strict';

function registerSocialIpc(handle, context) {
  const { social, accounts } = context;

  handle('accounts:updateProfile', async (_event, payload) => {
    const account = await accounts.updateSocialProfile(String(payload?.accountId || ''), payload?.profile || {});
    social?.refresh().catch(() => {});
    return account;
  });

  handle('social:state', async () => social.status());
  handle('social:refresh', async () => social.refresh());
  handle('social:search', async (_event, payload) => social.searchUser(payload?.userId));
  handle('social:request', async (_event, payload) => social.sendFriendRequest(payload?.userId, payload?.message));
  handle('social:respondRequest', async (_event, payload) => social.respondRequest(payload?.requestId, payload?.action));
  handle('social:dm', async (_event, payload) => social.ensureDm(payload?.userId));
  handle('social:groupCreate', async (_event, payload) => social.createGroup(payload?.name, payload?.memberIds));
  handle('social:messages', async (_event, payload) => social.listMessages(payload?.conversationId, payload?.after));
  handle('social:messageSend', async (_event, payload) => social.sendMessage(payload?.conversationId, payload?.content));
  handle('social:inviteFriends', async (_event, payload) => social.inviteFriends(payload?.toUserIds, payload?.payload));
  handle('social:respondInvite', async (_event, payload) => social.respondInvite(payload?.inviteId, payload?.action, payload?.instanceId));
}

module.exports = { registerSocialIpc };
