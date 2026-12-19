'use strict';

// 月七通行证账号资产同步：
// - 账号资料跟随登录账号（服务端按认证结果覆盖）；
// - 本地皮肤库与当前已选皮肤作为外观资产上传；
// - 登录 / 切换账号时下载云端皮肤库并恢复外观；启动时只合并云端文件，
//   本地已有选中的皮肤时以本地为准；本地皮肤变化后自动重新上传；
// - 云端披风字段暂未与本地外观功能打通，但上传时会保留，避免丢数据。

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pngDimensions } = require('./skins');
const { ensureDir } = require('./util');

const MAX_SKINS = 80;
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const SKIN_DIMENSIONS = new Set(['64x64', '64x32']);

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function safePngName(raw) {
  const name = String(raw == null ? '' : raw).trim();
  if (!name || name.length > 120) return '';
  if (name !== path.basename(name)) return '';
  if (name.includes('/') || name.includes('\\')) return '';
  if (!/\.png$/i.test(name)) return '';
  return name;
}

function cloudName(dir, original) {
  const ext = '.png';
  const base = original.slice(0, original.length - ext.length);
  let index = 1;
  for (;;) {
    const suffix = index === 1 ? ' (云端)' : ` (云端 ${index})`;
    let candidateBase = base;
    const maxBase = 120 - suffix.length - ext.length;
    if (candidateBase.length > maxBase) candidateBase = candidateBase.slice(0, maxBase);
    const candidate = candidateBase + suffix + ext;
    if (!fs.existsSync(path.join(dir, candidate))) return candidate;
    index += 1;
  }
}

function decodeCloudSkin(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const filename = safePngName(entry.filename);
  const encoded = typeof entry.data === 'string' ? entry.data.trim() : '';
  if (!filename || !encoded) return null;
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(encoded) || encoded.length % 4 !== 0) return null;
  let buffer;
  try {
    buffer = Buffer.from(encoded, 'base64');
  } catch (_) {
    return null;
  }
  if (!buffer.length || buffer.length > MAX_FILE_BYTES) return null;
  if (!buffer.subarray(0, PNG_SIGNATURE.length).equals(PNG_SIGNATURE)) return null;
  const dims = pngDimensions(buffer);
  if (!dims || !SKIN_DIMENSIONS.has(`${dims.width}x${dims.height}`)) return null;
  return { filename, buffer, sha256: sha256(buffer) };
}

function localSkinMap(dir) {
  const map = new Map();
  let files = [];
  try {
    files = fs.readdirSync(dir);
  } catch (_) {
    return map;
  }
  for (const name of files) {
    const safe = safePngName(name);
    if (!safe) continue;
    try {
      const full = path.join(dir, safe);
      const stat = fs.statSync(full);
      if (!stat.isFile() || stat.size <= 0 || stat.size > MAX_FILE_BYTES) continue;
      const buffer = fs.readFileSync(full);
      const dims = pngDimensions(buffer);
      if (!dims || !SKIN_DIMENSIONS.has(`${dims.width}x${dims.height}`)) continue;
      map.set(safe, { buffer, sha256: sha256(buffer) });
    } catch (_) { /* skip broken file */ }
  }
  return map;
}

function mergeCloudSkins(cloud, dir, log) {
  const map = {};
  let written = 0;
  const list = Array.isArray(cloud && cloud.skins) ? cloud.skins.slice(0, MAX_SKINS) : [];
  const existing = localSkinMap(dir);
  for (const entry of list) {
    const decoded = decodeCloudSkin(entry);
    if (!decoded) continue;
    const current = existing.get(decoded.filename);
    let target = decoded.filename;
    if (current && current.sha256 !== decoded.sha256) {
      target = cloudName(dir, decoded.filename);
    }
    try {
      const full = path.join(dir, target);
      if (!fs.existsSync(full)) {
        fs.writeFileSync(full, decoded.buffer);
        written += 1;
      }
      map[decoded.filename] = target;
    } catch (err) {
      log(`restore skin failed: ${err.message}`);
    }
  }
  return { map, written };
}

function createAssetSync({ store, accounts, skins, onUpdate, onLog } = {}) {
  const log = typeof onLog === 'function' ? onLog : () => {};
  let state = {
    status: 'idle',
    reason: '',
    accountId: '',
    lastSyncAt: null,
    updatedAt: null,
    skins: 0,
    restoredSkins: 0,
    appliedSkin: null,
    appliedRestored: false,
    error: '',
  };
  let chain = Promise.resolve();
  let uploadTimer = null;

  function snapshotState() {
    return { ...state };
  }

  function updateState(patch) {
    state = { ...state, ...patch };
    try {
      if (typeof onUpdate === 'function') onUpdate(snapshotState());
    } catch (err) {
      log(`asset state listener failed: ${err.message}`);
    }
    return snapshotState();
  }

  function errorText(err) {
    const message = String((err && err.message) || err || '').trim();
    return message || '请稍后再试';
  }

  function accountSession(accountId) {
    const account = accountId ? accounts.get(accountId) : accounts.getActive();
    if (!account || (account.type !== 'yueqi-pass' && account.type !== 'microsoft')) return null;
    const token = typeof accounts.socialTokenOf === 'function'
      ? accounts.socialTokenOf(account)
      : accounts.passTokenOf(account);
    if (!token) return null;
    return { account, token };
  }

  function skinDir() {
    const dir = path.join(store.resourceRoot, 'skins');
    ensureDir(dir);
    return dir;
  }

  function localAppliedSkin(listed) {
    const wanted = store.config && store.config.skin;
    if (!wanted) return null;
    return (listed.items || []).some((item) => item.filename === wanted) ? wanted : null;
  }

  function readLocalSelection() {
    const listed = skins.list();
    const items = [];
    for (const item of listed.items || []) {
      const filename = safePngName(item.filename);
      if (!filename) continue;
      const dataUrl = String(item.dataUrl || '');
      const comma = dataUrl.indexOf(',');
      const encoded = comma >= 0 ? dataUrl.slice(comma + 1) : '';
      if (!encoded) continue;
      let buffer;
      try {
        buffer = Buffer.from(encoded, 'base64');
      } catch (_) {
        continue;
      }
      items.push({ filename, data: encoded, sha256: sha256(buffer) });
    }
    return { items, appliedSkin: localAppliedSkin(listed) };
  }

  function buildSnapshot(account, options = {}) {
    const local = readLocalSelection();
    const skinsPayload = local.items.slice(0, MAX_SKINS).map((item) => ({
      filename: item.filename,
      sha256: item.sha256,
      data: item.data,
    }));
    const applied = options.appliedSkin || local.appliedSkin;
    const validApplied = applied && skinsPayload.some((item) => item.filename === applied) ? applied : null;
    const snapshot = {
      version: 1,
      profile: (() => {
        const pass = account.type === 'yueqi-pass';
        return {
          id: pass ? (account.passId || account.id || '') : (account.socialId || ''),
          username: pass ? (account.username || '') : (account.socialUsername || ''),
          playerName: pass ? (account.name || '') : (account.socialPlayerName || ''),
          nickname: pass ? (account.nickname || '') : (account.socialNickname || ''),
          uuid: pass ? (account.uuid || '') : (account.socialUuid || ''),
          createdAt: account.createdAt || null,
        };
      })(),
      skins: skinsPayload,
      appliedSkin: validApplied,
      capes: Array.isArray(options.capes) ? options.capes : [],
      appliedCape: options.appliedCape || null,
    };
    if (Buffer.byteLength(JSON.stringify({ assets: snapshot })) > MAX_UPLOAD_BYTES) {
      throw new Error('皮肤库过大，暂时无法同步到云端');
    }
    return snapshot;
  }

  function activeInstance() {
    const activeId = store.library && store.library.activeInstanceId;
    return activeId ? store.getInstance(activeId) : null;
  }

  async function restoreAppliedSkin(target) {
    if (!target) return false;
    const instance = activeInstance();
    if (!instance || instance.status !== 'ready' || instance.loader === 'vanilla') return false;
    if (store.config.skin === target && store.config.skinInstanceId === instance.id) return true;
    try {
      await skins.apply(target, instance.id);
      return true;
    } catch (err) {
      log(`apply restored skin failed: ${err.message}`);
      return false;
    }
  }

  async function syncFull(accountId, reason) {
    const session = accountSession(accountId);
    if (!session) return snapshotState();
    const { account, token } = session;
    const reasonMode = reason || 'sync';
    updateState({
      status: 'syncing',
      reason: reasonMode,
      accountId: account.id,
      error: '',
      restoredSkins: 0,
      appliedRestored: false,
      appliedSkin: null,
    });
    try {
      const remote = await accounts.assetRequest('/snapshot', {
        token,
        method: 'GET',
        timeout: 30000,
      });
      const cloud = remote && remote.assets ? remote.assets : null;
      const localListing = skins.list();
      const appliedBefore = localAppliedSkin(localListing);
      let restoredSkins = 0;
      let cloudAppliedTarget = null;
      if (cloud) {
        const merged = mergeCloudSkins(cloud, skinDir(), log);
        restoredSkins = merged.written;
        if (cloud.appliedSkin && merged.map[cloud.appliedSkin]) {
          cloudAppliedTarget = merged.map[cloud.appliedSkin];
        }
      }

      const cloudWins = reasonMode === 'login'
        || reasonMode === 'account'
        || (reasonMode === 'startup' && !appliedBefore);
      let uploadApplied = appliedBefore;
      let appliedRestored = false;
      if (cloudAppliedTarget) {
        if (cloudWins) {
          appliedRestored = await restoreAppliedSkin(cloudAppliedTarget);
          uploadApplied = cloudAppliedTarget;
        } else {
          uploadApplied = appliedBefore || null;
        }
      }

      const snapshot = buildSnapshot(account, {
        appliedSkin: uploadApplied || undefined,
        capes: cloud ? cloud.capes : [],
        appliedCape: cloud ? cloud.appliedCape : null,
      });
      const saved = await accounts.assetRequest('/snapshot', {
        token,
        method: 'POST',
        body: { assets: snapshot },
        timeout: 60000,
      });
      const updatedAt = saved && saved.updatedAt ? saved.updatedAt : (remote && remote.updatedAt ? remote.updatedAt : null);
      return updateState({
        status: 'synced',
        reason: reasonMode,
        accountId: account.id,
        lastSyncAt: Date.now(),
        updatedAt,
        skins: snapshot.skins.length,
        restoredSkins,
        appliedSkin: snapshot.appliedSkin || null,
        appliedRestored: Boolean(appliedRestored),
        error: '',
      });
    } catch (err) {
      const message = errorText(err);
      log(`asset sync failed (${reasonMode}): ${message}`);
      return updateState({
        status: 'error',
        reason: reasonMode,
        accountId: account.id,
        error: message,
      });
    }
  }

  function enqueueSync(accountId, reason) {
    const task = () => syncFull(accountId, reason);
    chain = chain.then(task).catch((err) => {
      log(`asset sync queue failed: ${errorText(err)}`);
      return snapshotState();
    });
    return chain;
  }

  function afterLogin(accountId, reason = 'login') {
    if (!accountId) return Promise.resolve(snapshotState());
    const account = accounts.get(accountId);
    if (!account || (account.type !== 'yueqi-pass' && account.type !== 'microsoft')) return Promise.resolve(snapshotState());
    return enqueueSync(accountId, reason);
  }

  function queueUpload(reason = 'skin') {
    const active = accounts.getActive();
    if (!active || (active.type !== 'yueqi-pass' && active.type !== 'microsoft')) return;
    if (uploadTimer) clearTimeout(uploadTimer);
    uploadTimer = setTimeout(() => {
      uploadTimer = null;
      const current = accounts.getActive();
      if (!current || (current.type !== 'yueqi-pass' && current.type !== 'microsoft')) return;
      enqueueSync(current.id, reason);
    }, 700);
    if (uploadTimer && typeof uploadTimer.unref === 'function') uploadTimer.unref();
  }

  function status() {
    return snapshotState();
  }

  function dispose() {
    if (uploadTimer) clearTimeout(uploadTimer);
    uploadTimer = null;
  }

  return {
    afterLogin,
    queueUpload,
    status,
    dispose,
  };
}

module.exports = { createAssetSync };
