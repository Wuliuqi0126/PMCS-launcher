'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createSocialService } = require('../main/social');

function makeState(overrides = {}) {
  return {
    profile: { id: 'yq_me', kind: 'pass', displayName: '我', nickname: '我', playerName: 'Me', avatar: '', bio: '' },
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    conversations: [],
    incomingInvites: [],
    outgoingInvites: [],
    ...overrides,
  };
}

function makeHarness() {
  const calls = [];
  const invalidated = [];
  const updates = [];
  const invites = [];
  const joins = [];
  let active = { id: 'acc_1', type: 'yueqi-pass' };
  let stateData = makeState();
  let failNext = null;
  const accounts = {
    getActive: () => active,
    ensureSocialSession: async () => 'social-token',
    socialRequest: async (endpoint, options) => {
      calls.push({ endpoint, method: options.method, body: options.body });
      if (failNext) {
        const err = failNext;
        failNext = null;
        throw err;
      }
      if (endpoint === '/state') return JSON.parse(JSON.stringify(stateData));
      if (endpoint === '/invites/respond') {
        const source = (stateData.incomingInvites || []).find((item) => item.id === options.body.inviteId) || {};
        return {
          invite: {
            id: options.body.inviteId,
            status: options.body.action === 'accept' ? 'accepted' : 'declined',
            payload: source.payload || {},
            from: source.from || null,
          },
        };
      }
      if (endpoint === '/request') return { request: { id: 1, status: 'pending' } };
      return {};
    },
    invalidateSocialSession: (id) => invalidated.push(id),
  };
  const lan = {
    joinInvite: async (payload, instanceId) => {
      joins.push({ payload, instanceId });
      return { instanceId, address: payload.endpoint.address, port: payload.endpoint.port };
    },
  };
  const service = createSocialService({
    accounts,
    lan,
    onUpdate: (payload) => updates.push(payload),
    onInvite: (invite) => invites.push(invite),
    onLog: () => {},
    pollMs: 60000,
  });
  return {
    service,
    calls,
    invalidated,
    updates,
    invites,
    joins,
    setState: (value) => { stateData = value; },
    setActive: (value) => { active = value; },
    failNext: (err) => { failNext = err; },
  };
}

test('refresh 获取好友状态并只通知一次新邀请', async () => {
  const h = makeHarness();
  const invite = { id: 'inv_1', from: { id: 'yq_other', displayName: '好友' }, payload: { endpoint: { address: '10.0.0.2', port: 25565 } }, createdAt: 1, expiresAt: 2 };
  h.setState(makeState({ incomingInvites: [invite] }));
  await h.service.refresh();
  assert.equal(h.service.status().data.profile.id, 'yq_me');
  assert.equal(h.invites.length, 1);
  assert.equal(h.invites[0].id, 'inv_1');
  const updateCount = h.updates.length;
  await h.service.refresh();
  assert.equal(h.invites.length, 1);
  assert.equal(h.updates.length, updateCount);
});

test('发送好友申请并触发状态刷新', async () => {
  const h = makeHarness();
  await h.service.refresh();
  const result = await h.service.sendFriendRequest('yq_other', '一起玩');
  assert.equal(result.request.status, 'pending');
  const requestCall = h.calls.find((item) => item.endpoint === '/request');
  assert.ok(requestCall);
  assert.deepEqual(requestCall.body, { userId: 'yq_other', message: '一起玩' });
});

test('接受好友邀请后自动调用 LAN 加入', async () => {
  const h = makeHarness();
  const invite = { id: 'inv_1', from: { id: 'yq_other', displayName: '好友' }, payload: { endpoint: { address: '10.0.0.2', port: 25565 }, room: { version: '1.21.1' } }, createdAt: 1, expiresAt: 2 };
  h.setState(makeState({ incomingInvites: [invite] }));
  await h.service.refresh();
  const result = await h.service.respondInvite('inv_1', 'accept', 'ins_1');
  assert.equal(result.invite.status, 'accepted');
  assert.equal(result.join.instanceId, 'ins_1');
  assert.equal(h.joins.length, 1);
  assert.equal(h.joins[0].instanceId, 'ins_1');
  assert.equal(h.joins[0].payload.endpoint.address, '10.0.0.2');
  const respond = h.calls.find((item) => item.endpoint === '/invites/respond');
  assert.deepEqual(respond.body, { inviteId: 'inv_1', action: 'accept' });
});

test('社交接口 401 时使本地会话失效', async () => {
  const h = makeHarness();
  await h.service.refresh();
  const err = new Error('登录已过期');
  err.statusCode = 401;
  err.code = 'token_expired';
  h.failNext(err);
  await h.service.refresh();
  assert.deepEqual(h.invalidated, ['acc_1']);
  assert.match(h.service.status().error || '', /过期/);
});

test('切换账号后清空旧账号状态并重新获取', async () => {
  const h = makeHarness();
  h.setState(makeState({ profile: { id: 'yq_one', kind: 'pass', displayName: '一', nickname: '一', playerName: 'One', avatar: '', bio: '' } }));
  await h.service.refresh();
  assert.equal(h.service.status().data.profile.id, 'yq_one');
  h.setState(makeState({ profile: { id: 'yq_two', kind: 'pass', displayName: '二', nickname: '二', playerName: 'Two', avatar: '', bio: '' } }));
  h.setActive({ id: 'acc_2', type: 'yueqi-pass' });
  await h.service.refresh();
  assert.equal(h.service.status().data.profile.id, 'yq_two');
  assert.equal(h.service.status().accountId, 'acc_2');
});
