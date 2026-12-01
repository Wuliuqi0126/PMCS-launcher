'use strict';

const https = require('https');
const { probeSources } = require('./http');

const TESTS = {
  mods: [
    { id: 'modrinth', label: 'Modrinth 直连', url: 'https://api.modrinth.com/v2/search?limit=1' },
    { id: 'mcim', label: 'MCIM 镜像', url: 'https://mod.mcimirror.top/modrinth/v2/search?limit=1' },
  ],
  shaders: [
    { id: 'modrinth', label: 'Modrinth 光影 API', url: 'https://api.modrinth.com/v2/search?limit=1&facets=%5B%5B%22project_type%3Ashader%22%5D%5D' },
    { id: 'mcim', label: 'MCIM 光影镜像', url: 'https://mod.mcimirror.top/modrinth/v2/search?limit=1&facets=%5B%5B%22project_type%3Ashader%22%5D%5D' },
  ],
  java: [
    { id: 'tuna', label: '清华 TUNA Adoptium', url: 'https://mirrors.tuna.tsinghua.edu.cn/Adoptium/' },
    { id: 'adoptium', label: 'Adoptium 官方', url: 'https://api.adoptium.net/v3/info/available_releases' },
  ],
};

function measure(url, timeout = 7000) {
  return new Promise((resolve) => {
    const started = Date.now();
    let firstByteMs = null;
    let bytes = 0;
    const req = https.get(url, {
      timeout,
      headers: { 'User-Agent': 'PMCSLauncher/2.17.0 speedtest', Accept: '*/*' },
    }, (res) => {
      res.on('data', (chunk) => {
        if (firstByteMs == null) firstByteMs = Date.now() - started;
        bytes += chunk.length;
        if (bytes >= 128 * 1024) {
          res.destroy();
          finish(res.statusCode);
        }
      });
      res.on('end', () => finish(res.statusCode));
      res.on('error', (err) => finish(res.statusCode, err.message));
    });
    function finish(status, error = '') {
      if (req.done) return;
      req.done = true;
      const elapsed = Math.max(1, Date.now() - started);
      resolve({
        ok: status >= 200 && status < 400 && !error,
        status,
        error,
        firstByteMs: firstByteMs ?? elapsed,
        elapsedMs: elapsed,
        bytes,
        bytesPerSecond: Math.round(bytes / (elapsed / 1000)),
      });
    }
    req.on('timeout', () => { req.destroy(); finish(0, '连接超时'); });
    req.on('error', (err) => finish(0, err.message || String(err)));
    req.done = false;
  });
}

async function run(category) {
  const kind = String(category || '');
  if (kind === 'game') {
    const data = await probeSources({ maxBytes: 64 * 1024, timeout: 3000 });
    return { category: 'game', at: Date.now(), game: data };
  }
  if (!TESTS[kind]) throw new Error('未知测速分类');
  const results = await Promise.all(TESTS[kind].map(async (item) => ({
    ...item,
    ...(await measure(item.url)),
  })));
  return { category: kind, at: Date.now(), results };
}

module.exports = { run, measure };
