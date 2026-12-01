'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createInviteService, encrypt, decrypt } = require('../main/invite');

test('invite key round-trips host and port', () => {
  const service = createInviteService();
  const state = service.create({
    host: '2408:8207:1234:5678:9abc:def0:1234:5678',
    port: 54321,
    name: '今晚八点',
  });
  assert.equal(state.active, true);
  assert.ok(state.key.length > 40);
  assert.match(state.key, /^今晚八点@/);

  const resolved = service.resolve(state.key);
  assert.equal(resolved.host, '2408:8207:1234:5678:9abc:def0:1234:5678');
  assert.equal(resolved.port, 54321);
  assert.equal(resolved.name, '今晚八点');
  assert.equal(resolved.secret, state.key.split('@')[1].split('.')[0]);
});

test('rearm extends an existing key without changing its address', () => {
  const service = createInviteService();
  const first = service.create({ host: 'example.com', port: 25565, name: 'room' });
  const renewed = service.rearm();
  assert.equal(renewed.key, first.key);
  assert.equal(renewed.host, 'example.com');
  assert.equal(renewed.port, 25565);
});

test('encrypt/decrypt envelope is authenticated', () => {
  const secret = 'test-secret';
  const envelope = encrypt({ v: 1, host: '127.0.0.1', port: 25565 }, secret);
  assert.deepEqual(decrypt(envelope, secret), { v: 1, host: '127.0.0.1', port: 25565 });
  assert.throws(() => decrypt(envelope, 'wrong-secret'));
});
