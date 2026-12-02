'use strict';

const RELEASE_API = 'https://api.github.com/repos/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const RELEASE_PAGE = 'https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const CACHE_MS = 60 * 60 * 1000;
const { downloadFile } = require('./http');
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

function createUpdater({ app, shell, tasks }) {
  let cached = null;
  let checkedAt = 0;
  let pending = null;

  function currentVersion() {
    return app.getVersion();
  }

  async function fetchLatest() {
    const response = await fetch(RELEASE_API, {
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
      asset: setup ? { name: setup.name, size: setup.size, url: setup.browser_download_url, digest: setup.digest || '' } : null,
    };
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

  async function download() {
    const data = await check({ force: true });
    if (!data.available) throw new Error('当前已是最新版本');
    if (!data.asset?.url) throw new Error('新版本没有可用的安装包');
    const destination = path.join(app.getPath('temp'), data.asset.name || `PMCS-${data.latest}-Setup.exe`);
    const task = tasks?.start({ title: `下载 PMCS launcher ${data.latest}`, kind: 'update', stage: '连接 GitHub' });
    try {
      const digest = String(data.asset.digest || '');
      await downloadFile(data.asset.url, destination, {
        size: data.asset.size,
        sha256: digest.startsWith('sha256:') ? digest.slice(7) : undefined,
        skipSourceProbe: true,
        segmentThreshold: 4 * 1024 * 1024,
        onProgress: (progress) => task?.update({
          stage: '下载更新包',
          percent: progress.percent || 0,
          downloaded: progress.downloaded || 0,
          total: progress.total || data.asset.size || 0,
          detail: data.asset.name,
        }),
      });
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
    const installDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe'));
    const command = `start /wait "" "${target}" /S "/D=${installDir}" & del /f /q "${target}"`;
    const child = spawn('cmd.exe', ['/c', command], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    setTimeout(() => app.quit(), 1200);
    return { ok: true, installDir };
  }

  async function openRelease() {
    const url = cached?.url || RELEASE_PAGE;
    await shell.openExternal(url);
    return true;
  }

  return { check, download, install, openRelease, currentVersion };
}

module.exports = { createUpdater, compareVersions, RELEASE_PAGE };
