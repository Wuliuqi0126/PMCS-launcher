'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  REQUIRED_SERVICES,
  createIpcContext,
} = require('../main/ipc/context');

test('IPC context requires every registered domain dependency', () => {
  const complete = Object.fromEntries(REQUIRED_SERVICES.map((key) => [key, () => null]));
  assert.doesNotThrow(() => createIpcContext(complete));
  delete complete.ipv6;
  assert.throws(
    () => createIpcContext(complete),
    /IPC 上下文缺少依赖：ipv6/,
  );
});
