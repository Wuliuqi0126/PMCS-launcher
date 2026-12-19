"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  try {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  } catch (e) {
    throw mod = 0, e;
  }
};

// shared/ipc-contract.js
var require_ipc_contract = __commonJS({
  "shared/ipc-contract.js"(exports2, module2) {
    "use strict";
    var INVOKE_CHANNELS = Object.freeze([
      "app:bootstrap",
      "system:memory",
      "paths:migrate",
      "app:openExternal",
      "clipboard:write",
      "speedtest:run",
      "updater:check",
      "updater:download",
      "updater:install",
      "updater:reveal",
      "updater:open",
      "app:openPath",
      "app:pickDirectory",
      "app:pickFile",
      "window:minimize",
      "window:maximize",
      "window:close",
      "app:closePromptReady",
      "app:closeAction",
      "window:isMaximized",
      "config:update",
      "sources:status",
      "sources:test",
      "versions:list",
      "versions:detail",
      "versions:install",
      "versions:delete",
      "cache:info",
      "cache:clear",
      "instances:create",
      "instances:repair",
      "instances:delete",
      "instances:rename",
      "instances:setActive",
      "instances:openFolder",
      "loader:versions",
      "launch:preflight",
      "launch:start",
      "launch:kill",
      "launch:log",
      "launch:running",
      "lan:state",
      "lan:worlds",
      "lan:hostStart",
      "network:info",
      "ipv6:state",
      "ipv6:open",
      "ipv6:close",
      "invite:state",
      "invite:create",
      "invite:rearm",
      "invite:rename",
      "invite:resolve",
      "resourcesShare:state",
      "resourcesShare:start",
      "resourcesShare:stop",
      "resourcesShare:download",
      "lan:stopHost",
      "lan:setPort",
      "lan:join",
      "lan:preflight",
      "lan:inspectRemote",
      "accounts:list",
      "accounts:passRegister",
      "accounts:passLogin",
      "accounts:setActive",
      "accounts:remove",
      "accounts:msStart",
      "accounts:msPoll",
      "accounts:updateProfile",
      "java:detect",
      "java:ensure",
      "mods:search",
      "mods:install",
      "mods:installed",
      "modpacks:install",
      "modpacks:import",
      "mods:toggle",
      "mods:remove",
      "mods:openFolder",
      "shaders:installed",
      "shaders:openFolder",
      "shaders:remove",
      "task:pause",
      "task:resume",
      "task:cancel",
      "skins:list",
      "skins:import",
      "skins:apply",
      "skins:remove",
      "skins:openFolder",
      "components:list",
      "shaders:provision",
      "mods:cleanup-preview",
      "mods:cleanup-apply",
      "components:toggle",
      "tailscale:status",
      "tailscale:install",
      "tailscale:login",
      "playit:status",
      "playit:install",
      "playit:claim",
      "playit:start",
      "playit:stop",
      "playit:openDashboard",
      "backups:latest",
      "backups:create",
      "resources:latest",
      "resources:scan",
      "resources:openPath",
      "offlineLan:status",
      "offlineLan:install",
      "offlineLan:ensure",
      "offlineLan:patchServer",
      "saves:list",
      "saves:state",
      "saves:shareStart",
      "saves:shareStop",
      "saves:download",
      "social:state",
      "social:refresh",
      "social:search",
      "social:request",
      "social:respondRequest",
      "social:dm",
      "social:groupCreate",
      "social:messages",
      "social:messageSend",
      "social:inviteFriends",
      "social:respondInvite"
    ]);
    var EVENT_CHANNELS = Object.freeze([
      "task:update",
      "instances:changed",
      "bootstrap:reload",
      "lan:update",
      "network:update",
      "resources-share:update",
      "tailscale:changed",
      "playit:changed",
      "game:log",
      "game:exit",
      "window:maximized",
      "app:closeRequest",
      "resources:scan-progress",
      "resources:scan-done",
      "saves:changed",
      "assets:changed",
      "social:update",
      "social:invite"
    ]);
    var invokeChannelSet = new Set(INVOKE_CHANNELS);
    var eventChannelSet = new Set(EVENT_CHANNELS);
    var validateArguments = Object.freeze({
      "app:openExternal": (args) => {
        if (args.length !== 1 || typeof args[0] !== "string" || !/^https?:\/\//i.test(args[0])) {
          throw new Error("app:openExternal \u53EA\u63A5\u53D7\u4E00\u4E2A HTTP(S) \u5730\u5740");
        }
      },
      "paths:migrate": (args) => {
        const payload = args[0];
        if (!payload || typeof payload !== "object" || typeof payload.path !== "string" || !payload.path.trim()) {
          throw new Error("paths:migrate \u9700\u8981\u5305\u542B path \u7684\u5BF9\u8C61");
        }
        if (!["game", "resources"].includes(payload.type)) {
          throw new Error("paths:migrate \u7684 type \u5FC5\u987B\u662F game \u6216 resources");
        }
      },
      "app:openPath": (args) => {
        if (typeof args[0] !== "string" || !args[0].trim()) throw new Error("app:openPath \u9700\u8981\u4E00\u4E2A\u8DEF\u5F84");
        if (args[1] != null && !["open", "reveal"].includes(args[1])) {
          throw new Error("app:openPath \u7684 mode \u5FC5\u987B\u662F open \u6216 reveal");
        }
      },
      "updater:install": (args) => {
        if (typeof args[0] !== "string" || !args[0].trim()) throw new Error("updater:install \u9700\u8981\u4E00\u4E2A\u5B89\u88C5\u5305\u8DEF\u5F84");
      },
      "updater:reveal": (args) => {
        if (typeof args[0] !== "string" || !args[0].trim()) throw new Error("updater:reveal \u9700\u8981\u4E00\u4E2A\u5B89\u88C5\u5305\u8DEF\u5F84");
      },
      "resources:openPath": (args) => {
        const payload = args[0];
        if (!payload || typeof payload !== "object" || typeof payload.path !== "string" || !payload.path.trim()) {
          throw new Error("resources:openPath \u9700\u8981\u5305\u542B path \u7684\u5BF9\u8C61");
        }
      }
    });
    function assertInvokeChannel(channel) {
      if (!invokeChannelSet.has(channel)) throw new Error(`\u672A\u6388\u6743\u7684\u8C03\u7528: ${channel}`);
    }
    function assertEventChannel2(channel) {
      if (!eventChannelSet.has(channel)) throw new Error(`\u672A\u6388\u6743\u7684\u4E8B\u4EF6: ${channel}`);
    }
    function validateInvokeArguments2(channel, args) {
      assertInvokeChannel(channel);
      const validator = validateArguments[channel];
      if (validator) validator(args);
    }
    module2.exports = {
      INVOKE_CHANNELS,
      EVENT_CHANNELS,
      assertInvokeChannel,
      assertEventChannel: assertEventChannel2,
      validateInvokeArguments: validateInvokeArguments2
    };
  }
});

// preload.src.js
var { contextBridge, ipcRenderer } = require("electron");
var {
  assertEventChannel,
  validateInvokeArguments
} = require_ipc_contract();
function invoke(channel, ...args) {
  try {
    validateInvokeArguments(channel, args);
  } catch (err) {
    return Promise.reject(err);
  }
  return ipcRenderer.invoke(channel, ...args);
}
contextBridge.exposeInMainWorld("oasis", {
  platform: process.platform,
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome
  },
  invoke,
  on(channel, listener) {
    assertEventChannel(channel);
    if (typeof listener !== "function") throw new TypeError("\u4E8B\u4EF6\u76D1\u542C\u5668\u5FC5\u987B\u662F\u51FD\u6570");
    const wrapped = (_event, payload) => listener(payload);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  writeClipboard(text) {
    return invoke("clipboard:write", String(text == null ? "" : text));
  },
  window: {
    minimize: () => invoke("window:minimize"),
    maximize: () => invoke("window:maximize"),
    close: () => invoke("window:close"),
    isMaximized: () => invoke("window:isMaximized")
  }
});
