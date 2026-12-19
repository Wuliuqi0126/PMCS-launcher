'use strict';

const path = require('path');
const { pathToFileURL } = require('url');
const test = require('node:test');
const assert = require('node:assert/strict');
const { assertTrustedIpcEvent } = require('../main/ipc-security');

const expectedFile = path.resolve('/tmp/pmcs/renderer/index.html');
const webContents = {};
const mainWindow = { webContents };

test('trusted IPC events must come from the launcher renderer file', () => {
  const event = {
    sender: webContents,
    senderFrame: { url: `${pathToFileURL(expectedFile).href}#/home` },
  };
  assert.doesNotThrow(() => assertTrustedIpcEvent(event, mainWindow, expectedFile));
});

test('trusted IPC events reject unknown windows and remote pages', () => {
  assert.throws(
    () => assertTrustedIpcEvent({ sender: {}, senderFrame: null }, mainWindow, expectedFile),
    /未知窗口/,
  );
  assert.throws(
    () => assertTrustedIpcEvent({
      sender: webContents,
      senderFrame: { url: 'https://example.com/app' },
    }, mainWindow, expectedFile),
    /非本地页面/,
  );
  assert.throws(
    () => assertTrustedIpcEvent({
      sender: webContents,
      senderFrame: { url: pathToFileURL(path.resolve('/tmp/other.html')).href },
    }, mainWindow, expectedFile),
    /未知页面/,
  );
});
