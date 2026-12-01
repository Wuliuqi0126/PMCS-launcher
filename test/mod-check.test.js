'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { compareVersions, inMavenRange, inFabricRange } = require('../main/mod-check');

test('compareVersions orders numeric and pre-release segments', () => {
  assert.equal(compareVersions('1.20.1', '1.20.2'), -1);
  assert.equal(compareVersions('1.20.2', '1.20.2'), 0);
  assert.equal(compareVersions('1.21', '1.20.9'), 1);
  assert.equal(compareVersions('1.20.1-pre1', '1.20.1'), -1);
});

test('inMavenRange supports inclusive and exclusive bounds', () => {
  assert.equal(inMavenRange('1.20.1', '[1.20,1.21)'), true);
  assert.equal(inMavenRange('1.20', '[1.20,1.21)'), true);
  assert.equal(inMavenRange('1.21', '[1.20,1.21)'), false);
  assert.equal(inMavenRange('1.21', '[1.20,1.21]'), true);
  assert.equal(inMavenRange('1.19.4', '[1.20,1.21)'), false);
  assert.equal(inMavenRange('1.20.1', '*'), true);
  assert.equal(inMavenRange('1.20.1', ''), true);
});

test('inFabricRange supports wildcards and comparators', () => {
  assert.equal(inFabricRange('1.20.1', '1.20.x'), true);
  assert.equal(inFabricRange('1.21', '1.20.x'), false);
  assert.equal(inFabricRange('1.20.4', '>=1.20'), true);
  assert.equal(inFabricRange('1.19.4', '>=1.20'), false);
  assert.equal(inFabricRange('1.20.1', '>=1.20 <1.21'), true);
  assert.equal(inFabricRange('1.21', '>=1.20 <1.21'), false);
});
