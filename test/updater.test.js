'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions } = require('../main/updater');

test('compareVersions detects newer releases', () => {
  assert.equal(compareVersions('2.13.0', '2.13.0'), 0);
  assert.equal(compareVersions('2.14.0', '2.13.0'), 1);
  assert.equal(compareVersions('2.13.0', '2.14.0'), -1);
  assert.equal(compareVersions('v2.13.1', '2.13.0'), 1);
});
