'use strict';

const fs = require('fs');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  INVOKE_CHANNELS,
  EVENT_CHANNELS,
  assertInvokeChannel,
  assertEventChannel,
  validateInvokeArguments,
} = require('../shared/ipc-contract');

const root = path.resolve(__dirname, '..');

function literalChannels(source, pattern) {
  return [...new Set([...source.matchAll(pattern)].map((match) => match[1]))].sort();
}

test('main IPC handlers exactly match the shared contract', () => {
  const source = fs.readdirSync(path.join(root, 'main', 'ipc'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => fs.readFileSync(path.join(root, 'main', 'ipc', name), 'utf8'))
    .join('\n');
  const registered = literalChannels(source, /\bhandle\('([^']+)'/g);
  assert.deepEqual(registered, [...INVOKE_CHANNELS].sort());
});

test('main event emitters only use declared event channels', () => {
  const source = fs.readdirSync(path.join(root, 'main'))
    .filter((name) => name.endsWith('.js'))
    .map((name) => fs.readFileSync(path.join(root, 'main', name), 'utf8'))
    .join('\n');
  const emitted = [
    ...literalChannels(source, /broadcast\('([^']+)'/g),
    ...literalChannels(source, /webContents\.send\('([^']+)'/g),
  ];
  const declared = new Set(EVENT_CHANNELS);
  for (const channel of emitted) assert.ok(declared.has(channel), `undeclared event channel: ${channel}`);
});

test('preload imports the shared contract instead of maintaining another channel list', () => {
  const source = fs.readFileSync(path.join(root, 'preload.src.js'), 'utf8');
  assert.match(source, /require\('\.\/shared\/ipc-contract'\)/);
  assert.doesNotMatch(source, /new Set\(/);
});

test('channel guards reject undeclared invoke and event channels', () => {
  assert.throws(() => assertInvokeChannel('test:unknown'), /未授权的调用/);
  assert.throws(() => assertEventChannel('test:unknown'), /未授权的事件/);
  assert.doesNotThrow(() => assertInvokeChannel('app:bootstrap'));
});

test('high-risk IPC arguments are validated before dispatch', () => {
  assert.throws(
    () => validateInvokeArguments('app:openExternal', ['file:///C:/secret.txt']),
    /HTTP\(S\)/,
  );
  assert.throws(
    () => validateInvokeArguments('paths:migrate', [{ type: 'unknown', path: 'C:\\game' }]),
    /game 或 resources/,
  );
  assert.doesNotThrow(
    () => validateInvokeArguments('app:openExternal', ['https://example.com/']),
  );
});
