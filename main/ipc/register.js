'use strict';

const { registerSystemIpc } = require('./system');
const { registerGameIpc } = require('./game');
const { registerContentIpc } = require('./content');
const { registerNetworkIpc } = require('./network');
const { registerSocialIpc } = require('./social');

function registerIpcHandlers(handle, context) {
  registerSystemIpc(handle, context);
  registerGameIpc(handle, context);
  registerContentIpc(handle, context);
  registerNetworkIpc(handle, context);
  registerSocialIpc(handle, context);
}

module.exports = { registerIpcHandlers };
