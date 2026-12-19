'use strict';

// 好友 / 聊天 / 联机邀请的客户端服务。
// 服务端目前是轮询式 HTTP API：这里统一管理社交令牌、状态轮询、新邀请通知和自动加入。

function createSocialService({ accounts, lan, onUpdate, onInvite, onLog, pollMs = 4000 } = {}) {
  let data = null;
  let error = '';
  let loading = false;
  let accountId = '';
  let updatedAt = 0;
  let timer = null;
  let started = false;
  let inFlight = false;
  let lastSerialized = '';
  const announcedInvites = new Set();

  function log(text) {
    if (typeof onLog !== 'function') return;
    try { onLog(text); } catch (_) { /* ignore */ }
  }

  function snapshot() {
    return { data, error, loading, accountId, updatedAt };
  }

  function emit() {
    if (typeof onUpdate !== 'function') return;
    try { onUpdate(snapshot()); } catch (err) { log(`state listener failed: ${err.message}`); }
  }

  function activeAccount() {
    try { return accounts.getActive(); } catch (_) { return null; }
  }

  function errorText(err) {
    const message = String((err && err.message) || err || '').trim();
    return message || '请稍后再试';
  }

  async function api(endpoint, options = {}) {
    const account = activeAccount();
    if (!account) throw new Error('请先登录账号');
    const token = await accounts.ensureSocialSession(account.id);
    try {
      return await accounts.socialRequest(endpoint, {
        method: options.method || 'GET',
        token,
        body: options.body == null ? null : options.body,
        retries: 0,
        timeout: options.timeout || 12000,
      });
    } catch (err) {
      if (err && err.statusCode === 401) {
        accounts.invalidateSocialSession(account.id);
        const expired = new Error('社交登录已过期，请重新登录');
        expired.code = err.code || 'token_expired';
        expired.statusCode = 401;
        throw expired;
      }
      throw err;
    }
  }

  async function refresh() {
    if (inFlight) return snapshot();
    const active = activeAccount();
    const nextId = active?.id || '';
    if (nextId !== accountId) {
      accountId = nextId;
      data = null;
      error = '';
      updatedAt = 0;
      lastSerialized = '';
      announcedInvites.clear();
      emit();
    }
    if (!active) return snapshot();
    inFlight = true;
    loading = true;
    try {
      const fresh = await api('/state', { method: 'GET', timeout: 15000 });
      const serialized = JSON.stringify(fresh || null);
      const changed = serialized !== lastSerialized || error !== '';
      data = fresh && typeof fresh === 'object' ? fresh : null;
      error = '';
      lastSerialized = serialized;
      updatedAt = Date.now();
      const pendingIds = new Set((data?.incomingInvites || []).map((invite) => invite.id));
      for (const oldId of [...announcedInvites]) {
        if (!pendingIds.has(oldId)) announcedInvites.delete(oldId);
      }
      for (const invite of data?.incomingInvites || []) {
        if (announcedInvites.has(invite.id)) continue;
        announcedInvites.add(invite.id);
        if (typeof onInvite === 'function') {
          try { onInvite(invite); } catch (err) { log(`invite listener failed: ${err.message}`); }
        }
      }
      if (changed) emit();
    } catch (err) {
      const nextError = errorText(err);
      const changed = nextError !== error;
      error = nextError;
      log(`refresh failed: ${error}`);
      if (changed) emit();
    } finally {
      inFlight = false;
      loading = false;
    }
    return snapshot();
  }

  function scheduleRefresh() {
    refresh().catch((err) => log(`refresh failed: ${errorText(err)}`));
  }

  async function searchUser(userId) {
    return api('/search', { method: 'POST', body: { userId: String(userId || '').trim() } });
  }

  async function sendFriendRequest(userId, message = '') {
    const result = await api('/request', { method: 'POST', body: { userId: String(userId || '').trim(), message: String(message || '') } });
    scheduleRefresh();
    return result;
  }

  async function respondRequest(requestId, action) {
    const result = await api('/request/respond', { method: 'POST', body: { requestId: Number(requestId), action: String(action || '') } });
    scheduleRefresh();
    return result;
  }

  async function ensureDm(userId) {
    const result = await api('/dm', { method: 'POST', body: { userId: String(userId || '').trim() } });
    scheduleRefresh();
    return result;
  }

  async function createGroup(name, memberIds) {
    const result = await api('/group', {
      method: 'POST',
      body: { name: String(name || ''), memberIds: Array.isArray(memberIds) ? memberIds.map(String) : [] },
    });
    scheduleRefresh();
    return result;
  }

  async function listMessages(conversationId, after) {
    const body = { conversationId: String(conversationId || '') };
    if (after != null && after !== '') body.after = Number(after);
    return api('/messages/list', { method: 'POST', body });
  }

  async function sendMessage(conversationId, content) {
    const result = await api('/message/send', { method: 'POST', body: { conversationId: String(conversationId || ''), content: String(content || '') } });
    scheduleRefresh();
    return result;
  }

  async function inviteFriends(toUserIds, payload) {
    const ids = [...new Set((Array.isArray(toUserIds) ? toUserIds : []).map((id) => String(id || '')).filter(Boolean))];
    const results = [];
    for (const userId of ids) {
      try {
        const result = await api('/invites/send', { method: 'POST', body: { toUserId: userId, payload: payload && typeof payload === 'object' ? payload : {} } });
        results.push({ userId, ok: true, invite: result.invite });
      } catch (err) {
        results.push({ userId, ok: false, error: errorText(err) });
      }
    }
    scheduleRefresh();
    return results;
  }

  async function respondInvite(inviteId, action, instanceId) {
    const result = await api('/invites/respond', {
      method: 'POST',
      body: { inviteId: String(inviteId || ''), action: String(action || '') },
    });
    let join = null;
    if (action === 'accept') {
      if (!lan || typeof lan.joinInvite !== 'function') throw new Error('当前版本不支持自动加入好友房间');
      join = await lan.joinInvite(result.invite?.payload || {}, instanceId ? String(instanceId) : '');
    }
    scheduleRefresh();
    return { invite: result.invite, join };
  }

  function start() {
    if (started) return;
    started = true;
    scheduleRefresh();
    timer = setInterval(scheduleRefresh, Math.max(1500, pollMs));
    timer.unref?.();
  }

  function stop() {
    if (timer) clearInterval(timer);
    timer = null;
    started = false;
  }

  return {
    start,
    stop,
    refresh,
    status: snapshot,
    searchUser,
    sendFriendRequest,
    respondRequest,
    ensureDm,
    createGroup,
    listMessages,
    sendMessage,
    inviteFriends,
    respondInvite,
  };
}

module.exports = { createSocialService };
