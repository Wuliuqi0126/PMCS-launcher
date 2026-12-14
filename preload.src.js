'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const {
  assertEventChannel,
  validateInvokeArguments,
} = require('./shared/ipc-contract');

function invoke(channel, ...args) {
  try {
    validateInvokeArguments(channel, args);
  } catch (err) {
    return Promise.reject(err);
  }
  return ipcRenderer.invoke(channel, ...args);
}

contextBridge.exposeInMainWorld('oasis', {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
  },
  invoke,
  on(channel, listener) {
    assertEventChannel(channel);
    if (typeof listener !== 'function') throw new TypeError('事件监听器必须是函数');
    const wrapped = (_event, payload) => listener(payload);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  writeClipboard(text) {
    return invoke('clipboard:write', String(text == null ? '' : text));
  },
  window: {
    minimize: () => invoke('window:minimize'),
    maximize: () => invoke('window:maximize'),
    close: () => invoke('window:close'),
    isMaximized: () => invoke('window:isMaximized'),
  },
});
