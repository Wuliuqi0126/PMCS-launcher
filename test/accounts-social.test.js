'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Accounts } = require('../main/accounts');

function makeAccounts() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-accounts-'));
  const app = { getPath: () => dir };
  const store = { config: {}, updateConfig(patch) { Object.assign(this.config, patch); } };
  const accounts = new Accounts(app, store);
  return {
    accounts,
    dir,
    cleanup() { fs.rmSync(dir, { recursive: true, force: true }); },
  };
}

test('月七通行证资料字段与会话保存', () => {
  const fx = makeAccounts();
  try {
    const raw = fx.accounts.applyPassSession({
      token: 'pass-token',
      expiresAt: Date.now() + 3600000,
      account: {
        id: 'yq_test_0001',
        username: 'TestUser',
        kind: 'pass',
        playerName: 'TestPlayer',
        nickname: '测试昵称',
        uuid: '00000000-0000-0000-0000-000000000001',
        createdAt: 1,
        avatar: 'data:image/png;base64,AAAA',
        bio: '你好',
      },
    });
    assert.equal(raw.passId, 'yq_test_0001');
    assert.equal(raw.nickname, '测试昵称');
    assert.equal(raw.avatar, 'data:image/png;base64,AAAA');
    assert.equal(raw.bio, '你好');
    const safe = fx.accounts.sanitize(raw);
    assert.equal(safe.kind, 'pass');
    assert.equal(safe.userId, 'yq_test_0001');
    assert.equal(safe.nickname, '测试昵称');
    assert.equal(safe.avatar, 'data:image/png;base64,AAAA');
    assert.equal(safe.socialReady, true);
  } finally {
    fx.cleanup();
  }
});

test('微软联动通行证资料与会话保存', () => {
  const fx = makeAccounts();
  try {
    const ms = {
      id: 'acc_ms_1',
      type: 'microsoft',
      name: 'AlexCraft',
      uuid: '11111111111111111111111111111111',
      createdAt: new Date().toISOString(),
    };
    fx.accounts.data.accounts.push(ms);
    fx.accounts.applyMicrosoftSocialSession(ms, {
      token: 'social-token',
      expiresAt: Date.now() + 3600000,
      account: {
        id: 'ms_1234567890abcdef',
        username: 'ms_1234567890ab',
        kind: 'microsoft',
        playerName: 'ms_abcdef123456',
        nickname: '联动账号',
        uuid: '11111111111111111111111111111111',
        createdAt: 1,
        avatar: 'data:image/jpeg;base64,BBBB',
        bio: '微软联动',
      },
    });
    const safe = fx.accounts.sanitize(ms);
    assert.equal(safe.kind, 'microsoft');
    assert.equal(safe.userId, 'ms_1234567890abcdef');
    assert.equal(safe.nickname, '联动账号');
    assert.equal(safe.avatar, 'data:image/jpeg;base64,BBBB');
    assert.equal(safe.bio, '微软联动');
    assert.equal(safe.socialReady, true);
    assert.equal(fx.accounts.socialTokenOf(ms), 'social-token');
    assert.equal(safe.name, 'AlexCraft');
  } finally {
    fx.cleanup();
  }
});

test('资料更新同时更新通行证与联动账号的本地资料', async () => {
  const fx = makeAccounts();
  try {
    const passRaw = fx.accounts.applyPassSession({
      token: 'pass-token',
      expiresAt: Date.now() + 3600000,
      account: {
        id: 'yq_update_1',
        username: 'Updater',
        kind: 'pass',
        playerName: 'Updater',
        nickname: '旧昵称',
        uuid: '00000000-0000-0000-0000-000000000002',
        createdAt: 1,
        avatar: '',
        bio: '',
      },
    });
    fx.accounts.passRequest = async (endpoint) => {
      assert.equal(endpoint, '/profile');
      return {
        account: {
          id: 'yq_update_1',
          username: 'Updater',
          kind: 'pass',
          playerName: 'NewPlayer',
          nickname: '新中文昵称',
          uuid: '00000000-0000-0000-0000-000000000002',
          createdAt: 1,
          avatar: 'data:image/png;base64,CCCC',
          bio: '新签名',
        },
      };
    };
    const updated = await fx.accounts.updateSocialProfile(passRaw.id, {
      nickname: '新中文昵称',
      playerName: 'NewPlayer',
      bio: '新签名',
      avatar: 'data:image/png;base64,CCCC',
    });
    assert.equal(updated.nickname, '新中文昵称');
    assert.equal(updated.name, 'NewPlayer');
    assert.equal(updated.avatar, 'data:image/png;base64,CCCC');
    assert.equal(updated.bio, '新签名');

    const ms = {
      id: 'acc_ms_2',
      type: 'microsoft',
      name: 'MsPlayer',
      uuid: '22222222222222222222222222222222',
      createdAt: new Date().toISOString(),
    };
    fx.accounts.data.accounts.push(ms);
    fx.accounts.applyMicrosoftSocialSession(ms, {
      token: 'social-token-2',
      expiresAt: Date.now() + 3600000,
      account: {
        id: 'ms_2222222222222222',
        username: 'ms_222222222222',
        kind: 'microsoft',
        playerName: 'ms_333333333333',
        nickname: 'MsPlayer',
        uuid: '22222222222222222222222222222222',
        createdAt: 1,
        avatar: '',
        bio: '',
      },
    });
    fx.accounts.passRequest = async () => ({
      account: {
        id: 'ms_2222222222222222',
        username: 'ms_222222222222',
        kind: 'microsoft',
        playerName: 'ms_333333333333',
        nickname: '微软联动昵称',
        uuid: '22222222222222222222222222222222',
        createdAt: 1,
        avatar: 'data:image/webp;base64,DDDD',
        bio: '微软签名',
      },
    });
    const msSafe = await fx.accounts.updateSocialProfile(ms.id, {
      nickname: '微软联动昵称',
      bio: '微软签名',
      avatar: 'data:image/webp;base64,DDDD',
    });
    assert.equal(msSafe.kind, 'microsoft');
    assert.equal(msSafe.nickname, '微软联动昵称');
    assert.equal(msSafe.avatar, 'data:image/webp;base64,DDDD');
    assert.equal(msSafe.name, 'MsPlayer');
  } finally {
    fx.cleanup();
  }
});

test('清除社交会话不会删除微软刷新令牌', () => {
  const fx = makeAccounts();
  try {
    const ms = {
      id: 'acc_ms_3',
      type: 'microsoft',
      name: 'ExpireTest',
      uuid: '33333333333333333333333333333333',
      refreshToken: { enc: false, data: Buffer.from('refresh-token').toString('base64') },
      createdAt: new Date().toISOString(),
    };
    fx.accounts.data.accounts.push(ms);
    fx.accounts.applyMicrosoftSocialSession(ms, {
      token: 'social-token-3',
      expiresAt: Date.now() + 3600000,
      account: {
        id: 'ms_4444444444444444',
        username: 'ms_444444444444',
        kind: 'microsoft',
        playerName: 'ms_555555555555',
        nickname: 'ExpireTest',
        uuid: '33333333333333333333333333333333',
        createdAt: 1,
        avatar: '',
        bio: '',
      },
    });
    fx.accounts.invalidateSocialSession(ms.id);
    assert.equal(fx.accounts.socialTokenOf(ms), '');
    assert.equal(fx.accounts.decryptSecret(ms.refreshToken), 'refresh-token');
  } finally {
    fx.cleanup();
  }
});
