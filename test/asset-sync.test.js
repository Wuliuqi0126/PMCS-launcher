'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createAssetSync } = require('../main/asset-sync');

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function pngHeader(seed = 0) {
  const header = Buffer.alloc(33);
  PNG_SIGNATURE.copy(header, 0);
  header.writeUInt32BE(13, 8);
  header.write('IHDR', 12, 'ascii');
  header.writeUInt32BE(64, 16);
  header.writeUInt32BE(64, 20);
  header[24] = 8;
  header[25] = 6;
  return Buffer.concat([header, Buffer.from(`seed-${seed}`)]);
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeFixture(initialRemote = null) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-asset-sync-'));
  const skinsDir = path.join(dir, 'skins');
  fs.mkdirSync(skinsDir, { recursive: true });
  const store = {
    resourceRoot: dir,
    config: {},
    library: { activeInstanceId: 'ins_1' },
    getInstance(id) {
      return id === 'ins_1' ? { id, status: 'ready', loader: 'fabric', name: '测试实例' } : null;
    },
  };
  const account = {
    id: 'acc_1',
    type: 'yueqi-pass',
    passId: 'yq_asset_user',
    username: 'AssetUser',
    name: 'AssetUser',
    nickname: 'AssetUser',
    uuid: '00000000-0000-0000-0000-000000000001',
    createdAt: '2026-12-19T00:00:00.000Z',
  };
  const requests = [];
  let remote = initialRemote;
  const accounts = {
    data: { accounts: [account], activeId: account.id },
    get(id) { return id === account.id ? account : null; },
    getActive() { return account; },
    passTokenOf() { return 'test-token'; },
    async assetRequest(endpoint, options = {}) {
      requests.push({ endpoint, method: options.method || 'GET' });
      if (endpoint !== '/snapshot') throw new Error('unexpected endpoint');
      if ((options.method || 'GET') === 'GET') {
        return { assets: remote, updatedAt: remote ? 1 : null };
      }
      remote = options.body && options.body.assets ? options.body.assets : null;
      return { updatedAt: Date.now(), summary: { skins: remote?.skins?.length || 0 } };
    },
  };
  const applied = [];
  const skins = {
    list() {
      const items = fs.readdirSync(skinsDir)
        .filter((name) => name.endsWith('.png'))
        .map((filename) => {
          const buffer = fs.readFileSync(path.join(skinsDir, filename));
          return {
            filename,
            dataUrl: 'data:image/png;base64,' + buffer.toString('base64'),
            applied: store.config.skin === filename,
          };
        });
      return { dir: skinsDir, items };
    },
    async apply(filename, instanceId) {
      applied.push({ filename, instanceId });
      store.config.skin = filename;
      store.config.skinInstanceId = instanceId;
      return { filename, instanceId };
    },
  };
  const states = [];
  const sync = createAssetSync({
    store,
    accounts,
    skins,
    onUpdate: (state) => states.push(state),
    onLog: () => {},
  });
  return {
    dir,
    skinsDir,
    store,
    account,
    accounts,
    skins,
    sync,
    states,
    requests,
    applied,
    getRemote: () => remote,
    setRemote: (value) => { remote = value; },
    cleanup: () => fs.rmSync(dir, { recursive: true, force: true }),
  };
}

test('登录时把账号资料、皮肤库和当前皮肤上传到云端', async () => {
  const fx = makeFixture();
  try {
    const a = pngHeader(1);
    const b = pngHeader(2);
    fs.writeFileSync(path.join(fx.skinsDir, 'look-a.png'), a);
    fs.writeFileSync(path.join(fx.skinsDir, 'look-b.png'), b);
    fx.store.config.skin = 'look-a.png';
    fx.store.config.skinInstanceId = 'ins_1';

    await fx.sync.afterLogin('acc_1', 'login');
    const remote = fx.getRemote();
    assert.ok(remote);
    assert.equal(remote.version, 1);
    assert.equal(remote.profile.username, 'AssetUser');
    assert.equal(remote.profile.playerName, 'AssetUser');
    assert.equal(remote.profile.id, 'yq_asset_user');
    assert.deepEqual(remote.skins.map((item) => item.filename).sort(), ['look-a.png', 'look-b.png']);
    assert.equal(remote.appliedSkin, 'look-a.png');
    const skinA = remote.skins.find((item) => item.filename === 'look-a.png');
    assert.equal(skinA.sha256, sha256(a));
    assert.equal(fx.sync.status().status, 'synced');
    assert.equal(fx.sync.status().skins, 2);
    assert.deepEqual(fx.requests.map((item) => item.method), ['GET', 'POST']);
  } finally {
    fx.cleanup();
  }
});

test('登录时下载云端皮肤库并应用云端选择的皮肤', async () => {
  const cloudSkin = pngHeader(3);
  const remote = {
    version: 1,
    profile: { username: 'AssetUser' },
    skins: [{ filename: 'cloud.png', sha256: sha256(cloudSkin), data: cloudSkin.toString('base64') }],
    appliedSkin: 'cloud.png',
    capes: [],
    appliedCape: null,
  };
  const fx = makeFixture(remote);
  try {
    await fx.sync.afterLogin('acc_1', 'login');
    assert.ok(fs.existsSync(path.join(fx.skinsDir, 'cloud.png')));
    assert.equal(fx.store.config.skin, 'cloud.png');
    assert.equal(fx.store.config.skinInstanceId, 'ins_1');
    assert.equal(fx.applied.length, 1);
    assert.equal(fx.sync.status().restoredSkins, 1);
    assert.equal(fx.sync.status().appliedRestored, true);
    assert.equal(fx.getRemote().appliedSkin, 'cloud.png');
  } finally {
    fx.cleanup();
  }
});

test('启动同步不会用云端选择覆盖本地已应用的皮肤', async () => {
  const localSkin = pngHeader(4);
  const cloudSkin = pngHeader(5);
  const remote = {
    version: 1,
    skins: [{ filename: 'cloud.png', sha256: sha256(cloudSkin), data: cloudSkin.toString('base64') }],
    appliedSkin: 'cloud.png',
    capes: [],
    appliedCape: null,
  };
  const fx = makeFixture(remote);
  try {
    fs.writeFileSync(path.join(fx.skinsDir, 'local.png'), localSkin);
    fx.store.config.skin = 'local.png';
    fx.store.config.skinInstanceId = 'ins_1';
    await fx.sync.afterLogin('acc_1', 'startup');
    assert.ok(fs.existsSync(path.join(fx.skinsDir, 'cloud.png')));
    assert.equal(fx.store.config.skin, 'local.png');
    assert.equal(fx.applied.length, 0);
    const uploaded = fx.getRemote();
    assert.equal(uploaded.appliedSkin, 'local.png');
    assert.deepEqual(uploaded.skins.map((item) => item.filename).sort(), ['cloud.png', 'local.png']);
  } finally {
    fx.cleanup();
  }
});

test('同名但内容不同的云端皮肤不会覆盖本地文件', async () => {
  const localSkin = pngHeader(6);
  const cloudSkin = pngHeader(7);
  const remote = {
    version: 1,
    skins: [{ filename: 'look.png', sha256: sha256(cloudSkin), data: cloudSkin.toString('base64') }],
    appliedSkin: 'look.png',
    capes: [],
    appliedCape: null,
  };
  const fx = makeFixture(remote);
  try {
    fs.writeFileSync(path.join(fx.skinsDir, 'look.png'), localSkin);
    await fx.sync.afterLogin('acc_1', 'login');
    assert.equal(fs.readFileSync(path.join(fx.skinsDir, 'look.png')).equals(localSkin), true);
    const restoredName = fs.readdirSync(fx.skinsDir).find((name) => name.includes('云端'));
    assert.ok(restoredName);
    assert.equal(fs.readFileSync(path.join(fx.skinsDir, restoredName)).equals(cloudSkin), true);
    assert.equal(fx.store.config.skin, restoredName);
    const uploaded = fx.getRemote();
    assert.equal(uploaded.appliedSkin, restoredName);
    assert.ok(uploaded.skins.some((item) => item.filename === restoredName));
  } finally {
    fx.cleanup();
  }
});

test('本地皮肤变化后会自动上传到云端', async () => {
  const fx = makeFixture();
  try {
    await fx.sync.afterLogin('acc_1', 'login');
    assert.equal(fx.getRemote().skins.length, 0);
    const added = pngHeader(8);
    fs.writeFileSync(path.join(fx.skinsDir, 'new.png'), added);
    fx.sync.queueUpload('skin');
    await wait(1000);
    const remote = fx.getRemote();
    assert.equal(remote.skins.length, 1);
    assert.equal(remote.skins[0].filename, 'new.png');
    assert.equal(fx.sync.status().reason, 'skin');
  } finally {
    fx.cleanup();
  }
});
