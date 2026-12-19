'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { Store } = require('../main/store');

function createStore(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-store-'));
  const paths = {
    userData: path.join(temp, 'user-data'),
    appData: path.join(temp, 'app-data'),
  };
  const app = {
    getPath(name) {
      if (!paths[name]) throw new Error(`unexpected app path: ${name}`);
      return paths[name];
    },
  };
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  return { store: new Store(app), temp };
}

test('store persists instances and play sessions in isolated directories', (t) => {
  const { store } = createStore(t);
  const instance = store.createInstance({
    name: 'Test Instance',
    versionId: '1.21.1',
    loader: 'fabric',
    memoryMb: 4096,
  });

  assert.equal(store.libraryPublic().activeInstanceId, instance.id);
  assert.ok(fs.existsSync(path.join(store.instanceDir(instance), 'mods')));

  store.recordPlaySession({
    instanceId: instance.id,
    durationMs: 60_000,
    startedAt: Date.now() - 60_000,
    endedAt: Date.now(),
  });
  const stats = store.playStats();
  assert.ok(stats.weekMs >= 60_000);
  assert.equal(stats.sessions, 1);
});

test('store clamps memory and can remove an instance with its files', (t) => {
  const { store } = createStore(t);
  store.updateConfig({ memoryMb: 999_999 });
  assert.equal(store.config.memoryMb, 32768);

  const instance = store.createInstance({ name: 'Delete Me', versionId: '1.20.1' });
  const instanceDir = store.instanceDir(instance);
  assert.ok(fs.existsSync(instanceDir));
  store.deleteInstance(instance.id, true);
  assert.equal(store.getInstance(instance.id), null);
  assert.equal(fs.existsSync(instanceDir), false);
});
