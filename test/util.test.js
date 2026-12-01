'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
  isPathInside,
  sanitizeFileName,
  formatBytes,
  parseJavaMajor,
  offlineUuid,
  hashFileAlgorithms,
} = require('../main/util');

test('isPathInside accepts descendants and rejects siblings', () => {
  const root = path.resolve('D:/Games/PMCS launcher');
  assert.equal(isPathInside(root, path.join(root, 'instances')), true);
  assert.equal(isPathInside(root, root), true);
  assert.equal(isPathInside(root, path.resolve('D:/Games/other')), false);
  assert.equal(isPathInside(root, path.resolve('D:/Games/PMCS launcher-backup')), false);
});

test('sanitizeFileName removes reserved characters and trailing dots', () => {
  assert.equal(sanitizeFileName('a<b>c:d?.jar'), 'a_b_c_d_.jar');
  assert.equal(sanitizeFileName('name...'), 'name');
  assert.equal(sanitizeFileName('', 'fallback'), 'fallback');
});

test('formatBytes follows binary units', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(1024 ** 2), '1.0 MB');
  assert.equal(formatBytes(1024 ** 3 * 1.5), '1.50 GB');
});

test('parseJavaMajor handles legacy and modern version strings', () => {
  assert.equal(parseJavaMajor('openjdk version "21.0.2" 2024-01-16'), 21);
  assert.equal(parseJavaMajor('java version "1.8.0_402"'), 8);
  assert.equal(parseJavaMajor('openjdk 17.0.10 2024-01-16'), 17);
  assert.equal(parseJavaMajor('not java'), null);
});

test('offlineUuid is deterministic and formatted', () => {
  const value = offlineUuid('Steve');
  assert.match(value, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
  assert.equal(value, offlineUuid('Steve'));
  assert.notEqual(value, offlineUuid('Alex'));
});

test('hashFileAlgorithms computes multiple digests in one pass', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-test-'));
  const file = path.join(dir, 'payload.txt');
  fs.writeFileSync(file, 'hello');
  try {
    const result = await hashFileAlgorithms(file, ['sha1', 'sha256']);
    assert.equal(result.sha1, 'aaf4c61ddcc5e8a2dabede0f3b482cd9aea9434d');
    assert.equal(result.sha256, '2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
