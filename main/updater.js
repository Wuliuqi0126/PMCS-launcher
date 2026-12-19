'use strict';

const RELEASE_API = 'https://api.github.com/repos/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const RELEASE_PAGE = 'https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const CACHE_MS = 60 * 60 * 1000;
const DEFAULT_MANIFEST_URLS = [
  'https://raw.githubusercontent.com/Wuliuqi0126/PMCS-launcher/main/updates/latest.json',
  'https://cdn.jsdelivr.net/gh/Wuliuqi0126/PMCS-launcher@main/updates/latest.json',
  'https://ghfast.top/https://raw.githubusercontent.com/Wuliuqi0126/PMCS-launcher/main/updates/latest.json',
  'https://gh-proxy.com/https://raw.githubusercontent.com/Wuliuqi0126/PMCS-launcher/main/updates/latest.json',
];
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function parseVersion(value) {
  return String(value || '').replace(/^v/i, '').split(/[.+-]/).map((part) => (/^\d+$/.test(part) ? Number(part) : part.toLowerCase()));
}

function compareVersions(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const x = left[i] ?? 0;
    const y = right[i] ?? 0;
    if (typeof x === 'number' && typeof y === 'number' && x !== y) return x < y ? -1 : 1;
    if (typeof x === 'string' && typeof y === 'string' && x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

function proxyFetch(url, options = {}) {
  try {
    const electron = require('electron');
    if (electron?.net?.fetch) return electron.net.fetch(url, options);
  } catch (_) { /* fall back to Node fetch */ }
  return fetch(url, options);
}

async function probeUrl(url, timeout = 5000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const started = Date.now();
  try {
    const response = await proxyFetch(url, {
      headers: { Range: 'bytes=0-65535', 'User-Agent': 'PMCSLauncher-update-probe' },
      signal: controller.signal,
      redirect: 'follow',
    });
    if (!response.ok && response.status !== 206) throw new Error(`HTTP ${response.status}`);
    let bytes = 0;
    let firstByteMs = null;
    const reader = response.body?.getReader();
    if (!reader) throw new Error('无响应体');
    while (bytes < 64 * 1024) {
      const { done, value } = await reader.read();
      if (done) break;
      if (firstByteMs == null) firstByteMs = Date.now() - started;
      bytes += value?.byteLength || 0;
    }
    try { await reader.cancel(); } catch (_) { /* ignore */ }
    const elapsed = Math.max(1, Date.now() - started);
    return { url, ok: bytes > 16 * 1024, bytes, firstByteMs: firstByteMs ?? elapsed, bytesPerSecond: Math.round(bytes / (elapsed / 1000)) };
  } finally {
    clearTimeout(timer);
  }
}

async function downloadViaFetch(url, destination, options = {}) {
  const controller = new AbortController();
  const signal = options.signal;
  const onAbort = () => controller.abort();
  if (signal) signal.addEventListener('abort', onAbort, { once: true });
  const response = await proxyFetch(url, { signal: controller.signal, redirect: 'follow', headers: { 'User-Agent': 'PMCSLauncher-update' } });
  if (!response.ok && response.status !== 206) throw new Error(`HTTP ${response.status}`);
  const total = Number(response.headers.get('content-length')) || Number(options.size) || 0;
  const temp = `${destination}.part`;
  const hash = crypto.createHash('sha256');
  const handle = await require('fs/promises').open(temp, 'w');
  let downloaded = 0;
  try {
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value?.byteLength) continue;
      await handle.write(Buffer.from(value));
      hash.update(Buffer.from(value));
      downloaded += value.byteLength;
      if (options.onProgress) options.onProgress({ downloaded, total, percent: total ? Math.min(99, downloaded / total * 100) : 0 });
    }
  } finally {
    await handle.close();
    if (signal) signal.removeEventListener('abort', onAbort);
  }
  if (options.size && downloaded !== Number(options.size)) throw new Error('更新包大小不匹配');
  if (options.sha256) {
    const actual = hash.digest('hex');
    if (actual.toLowerCase() !== String(options.sha256).toLowerCase()) throw new Error('更新包 SHA-256 校验失败');
  }
  await require('fs/promises').rename(temp, destination).catch(async () => {
    await require('fs/promises').rm(destination, { force: true });
    await require('fs/promises').rename(temp, destination);
  });
  return { url, size: downloaded };
}

function createUpdater({ app, shell, tasks, getManifestUrl, onInstallStart }) {
  let cached = null;
  let checkedAt = 0;
  let pending = null;

  function currentVersion() {
    return app.getVersion();
  }

  function sourceLabel(url) {
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (host.includes('github')) return 'GitHub';
      if (host.includes('r2.dev') || host.includes('cloudflare')) return 'Cloudflare R2';
      return host;
    } catch (_) { return '下载源'; }
  }

  async function fetchManifest(url) {
    if (!url) return null;
    const response = await proxyFetch(url, {
      headers: { 'User-Agent': `PMCS-launcher/${currentVersion()}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw new Error(`清单请求失败（HTTP ${response.status}）`);
    const data = await response.json();
    const asset = Array.isArray(data.assets) ? data.assets[0] : null;
    const urls = [...new Set([...(asset?.urls || []), asset?.url].filter(Boolean))];
    if (!data.version || !urls.length) throw new Error('清单格式无效');
    return {
      latest: String(data.version).replace(/^v/i, ''),
      name: String(data.name || 'PMCS launcher 更新'),
      url: String(data.url || RELEASE_PAGE),
      publishedAt: data.publishedAt || '',
      notes: String(data.notes || '').slice(0, 5000),
      asset: {
        name: String(asset.name || ''),
        size: Number(asset.size) || 0,
        url: urls[0],
        urls,
        digest: String(asset.sha256 || '').startsWith('sha256:') ? asset.sha256 : (asset.sha256 ? `sha256:${asset.sha256}` : ''),
      },
    };
  }

  async function fetchLatest() {
    const manifestUrls = [...new Set([getManifestUrl?.(), ...DEFAULT_MANIFEST_URLS].filter(Boolean))];
    const [apiResult, ...manifestResults] = await Promise.allSettled([
      (async () => {
        const response = await proxyFetch(RELEASE_API, {
          headers: {
            Accept: 'application/vnd.github+json',
            'User-Agent': `PMCS-launcher/${currentVersion()}`,
          },
          signal: AbortSignal.timeout(9000),
        });
        if (!response.ok) throw new Error(`GitHub Release 请求失败（HTTP ${response.status}）`);
        const data = await response.json();
        const setup = Array.isArray(data.assets)
          ? data.assets.find((asset) => /Setup\.exe$/i.test(asset.name)) || data.assets.find((asset) => /\.exe$/i.test(asset.name))
          : null;
        return {
          latest: String(data.tag_name || data.name || '').replace(/^v/i, ''),
          name: String(data.name || ''),
          url: String(data.html_url || RELEASE_PAGE),
          publishedAt: data.published_at || '',
          notes: String(data.body || '').slice(0, 5000),
          asset: setup ? { name: setup.name, size: setup.size, url: setup.browser_download_url, urls: [setup.browser_download_url], digest: setup.digest || '' } : null,
        };
      })(),
      ...manifestUrls.map((url) => fetchManifest(url)),
    ]);
    const candidates = [apiResult, ...manifestResults]
      .filter((item) => item.status === 'fulfilled' && item.value)
      .map((item) => item.value)
      .sort((a, b) => compareVersions(b.latest, a.latest));
    if (!candidates.length) throw new Error('GitHub 与镜像清单均不可用');
    const best = { ...candidates[0] };
    // 同一版本合并所有下载地址；清单源优先，GitHub 作为回退。
    if (best.asset) {
      const urls = [];
      for (const item of candidates) {
        if (compareVersions(item.latest, best.latest) !== 0 || !item.asset) continue;
        for (const url of item.asset.urls || [item.asset.url]) if (url && !urls.includes(url)) urls.push(url);
      }
      best.asset = { ...best.asset, urls, url: urls[0] };
    }
    return best;
  }

  function state(data, error = '') {
    const current = currentVersion();
    const latest = data?.latest || '';
    return {
      current,
      latest,
      available: Boolean(latest && compareVersions(latest, current) > 0),
      name: data?.name || '',
      url: data?.url || RELEASE_PAGE,
      publishedAt: data?.publishedAt || '',
      notes: data?.notes || '',
      asset: data?.asset || null,
      checkedAt: checkedAt ? new Date(checkedAt).toISOString() : '',
      error,
    };
  }

  async function check({ force = false } = {}) {
    if (!force && cached && Date.now() - checkedAt < CACHE_MS) return state(cached);
    if (pending) return pending;
    pending = (async () => {
      try {
        const data = await fetchLatest();
        cached = data;
        checkedAt = Date.now();
        return state(data);
      } catch (err) {
        return state(cached, err.message || String(err));
      } finally {
        pending = null;
      }
    })();
    return pending;
  }

  function updateDir() {
    const base = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe'));
    const candidate = path.join(base, 'updates');
    try {
      fs.mkdirSync(candidate, { recursive: true });
      return candidate;
    } catch (_) {
      const fallback = path.join(app.getPath('userData'), 'updates');
      fs.mkdirSync(fallback, { recursive: true });
      return fallback;
    }
  }

  async function download() {
    const data = await check({ force: true });
    if (!data.available) throw new Error('当前已是最新版本');
    const assetUrls = [...new Set([...(data.asset?.urls || []), data.asset?.url].filter(Boolean))];
    if (!assetUrls.length) throw new Error('新版本没有可用的安装包');
    const destination = path.join(updateDir(), data.asset.name || `PMCS-${data.latest}-Setup.exe`);
    const task = tasks?.start({ title: `下载 PMCS launcher ${data.latest}`, kind: 'update', stage: '测速选择更新源' });
    const probes = await Promise.allSettled(assetUrls.map((url) => probeUrl(url, 5000)));
    const ordered = probes.filter((item) => item.status === 'fulfilled' && item.value.ok).map((item) => item.value).sort((a, b) => b.bytesPerSecond - a.bytesPerSecond).map((item) => item.url);
    const downloadUrls = ordered.length ? ordered : assetUrls;
    if (task) task.update({ stage: '下载更新包', detail: `更新源：${sourceLabel(downloadUrls[0])}` });
    try {
      const digest = String(data.asset.digest || '');
      let lastError;
      for (const url of downloadUrls) {
        try {
          await downloadViaFetch(url, destination, {
            size: data.asset.size,
            sha256: digest.startsWith('sha256:') ? digest.slice(7) : undefined,
            signal: task?.signal,
            onProgress: (progress) => task?.update({
              stage: '下载更新包',
              percent: progress.percent || 0,
              downloaded: progress.downloaded || 0,
              total: progress.total || data.asset.size || 0,
              detail: `${sourceLabel(url)} · ${data.asset.name}`,
            }),
          });
          lastError = null;
          break;
        } catch (err) {
          lastError = err;
          if (err?.name === 'AbortError') throw err;
        }
      }
      if (lastError) throw lastError;
      task?.done({ stage: '更新包下载完成', percent: 100, detail: destination });
      return { path: destination, version: data.latest, size: data.asset.size || 0 };
    } catch (err) {
      task?.fail(err);
      throw err;
    }
  }

  async function install(file) {
    const target = String(file || '');
    if (!target || !/PMCS.*Setup\.exe$/i.test(path.basename(target))) throw new Error('更新包无效');
    if (!fs.existsSync(target)) throw new Error('更新包不存在，请重新下载');
    if (onInstallStart) onInstallStart();
    const quote = (value) => `'${String(value).replace(/'/g, "''")}'`;
    const script = [
      `$target = ${quote(target)}`,
      'Start-Sleep -Milliseconds 1800',
      '$p = Start-Process -FilePath $target -PassThru',
      '$p.WaitForExit()',
      'Start-Sleep -Milliseconds 800',
      'Remove-Item -LiteralPath $target -Force -ErrorAction SilentlyContinue',
    ].join('; ');
    const child = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', script], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    setTimeout(() => app.quit(), 900);
    return { ok: true, installDir: path.dirname(target) };
  }

  async function reveal(file) {
    const target = String(file || '');
    if (!target || !fs.existsSync(target)) throw new Error('安装包不存在，请重新下载');
    shell.showItemInFolder(target);
    return true;
  }

  async function openRelease() {
    const url = cached?.url || RELEASE_PAGE;
    await shell.openExternal(url);
    return true;
  }

  return { check, download, install, reveal, openRelease, currentVersion };
}

module.exports = { createUpdater, compareVersions, RELEASE_PAGE };
