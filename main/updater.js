'use strict';

const RELEASE_API = 'https://api.github.com/repos/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const RELEASE_PAGE = 'https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases/latest';
const CACHE_MS = 60 * 60 * 1000;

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

function createUpdater({ app, shell }) {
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
      asset: setup ? { name: setup.name, size: setup.size, url: setup.browser_download_url } : null,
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

  async function openRelease() {
    const url = cached?.url || RELEASE_PAGE;
    await shell.openExternal(url);
    return true;
  }

  return { check, openRelease, currentVersion };
}

module.exports = { createUpdater, compareVersions, RELEASE_PAGE };
