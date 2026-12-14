'use strict';

const path = require('path');
const { fileURLToPath } = require('url');
const {
  assertInvokeChannel,
  validateInvokeArguments,
} = require('../shared/ipc-contract');

function assertTrustedIpcEvent(event, mainWindow, expectedRendererFile) {
  if (!mainWindow || event.sender !== mainWindow.webContents || !event.senderFrame) {
    throw new Error('拒绝来自未知窗口的 IPC 请求');
  }
  let senderFile = '';
  try {
    const senderUrl = new URL(event.senderFrame.url);
    if (senderUrl.protocol !== 'file:') throw new Error('unexpected protocol');
    senderFile = path.resolve(fileURLToPath(senderUrl));
  } catch (_) {
    throw new Error('拒绝来自非本地页面的 IPC 请求');
  }
  if (senderFile !== path.resolve(expectedRendererFile)) {
    throw new Error('拒绝来自未知页面的 IPC 请求');
  }
}

function createIpcHandlerRegistrar({ ipcMain, getMainWindow, expectedRendererFile }) {
  return function handle(channel, listener) {
    assertInvokeChannel(channel);
    ipcMain.handle(channel, (event, ...args) => {
      assertTrustedIpcEvent(event, getMainWindow(), expectedRendererFile);
      validateInvokeArguments(channel, args);
      return listener(event, ...args);
    });
  };
}

module.exports = {
  assertTrustedIpcEvent,
  createIpcHandlerRegistrar,
};
