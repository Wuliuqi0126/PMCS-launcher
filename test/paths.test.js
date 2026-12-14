'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const { createPaths } = require('../main/paths');

function createMigrationFixture(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-paths-'));
  const gameDir = path.join(root, 'game');
  fs.mkdirSync(path.join(gameDir, 'versions'), { recursive: true });
  fs.mkdirSync(path.join(gameDir, 'instances', 'ins_test', 'mods'), { recursive: true });
  fs.writeFileSync(path.join(gameDir, 'versions', 'version.json'), '{"id":"test"}');
  fs.writeFileSync(path.join(gameDir, 'instances', 'ins_test', 'mods', 'example.jar'), Buffer.from([1, 2, 3, 4]));

  const store = {
    gameDir,
    resourceRoot: gameDir,
    instances: [],
    updateConfig(patch) {
      if (patch.gameDir) this.gameDir = patch.gameDir;
      if (patch.resourceDir) this.resourceRoot = patch.resourceDir;
    },
  };
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return { root, gameDir, store };
}

test('game directory migration copies, verifies, updates config and removes the old directory', async (t) => {
  const { root, gameDir, store } = createMigrationFixture(t);
  const target = path.join(root, 'moved-game');
  const paths = createPaths({ store, launcher: { status: () => [] } });

  const result = await paths.migrateGameDir(target);
  assert.equal(result.changed, true);
  assert.equal(store.gameDir, target);
  assert.equal(store.resourceRoot, target);
  assert.equal(fs.readFileSync(path.join(target, 'versions', 'version.json'), 'utf8'), '{"id":"test"}');
  assert.deepEqual([...fs.readFileSync(path.join(target, 'instances', 'ins_test', 'mods', 'example.jar'))], [1, 2, 3, 4]);
  assert.equal(fs.existsSync(gameDir), false);
  assert.equal(fs.existsSync(path.join(target, '.pmcs-directory.json')), true);
});

test('game directory migration refuses to run while Java is active', async (t) => {
  const { root, store } = createMigrationFixture(t);
  const paths = createPaths({
    store,
    launcher: { status: () => [{ pid: 42, instanceId: 'ins_test' }] },
  });
  await assert.rejects(
    () => paths.migrateGameDir(path.join(root, 'moved-game')),
    /请先退出正在运行的游戏/,
  );
});
