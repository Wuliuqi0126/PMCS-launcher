'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const version = String(process.argv[2] || require(path.join(root, 'package.json')).version).replace(/^v/i, '');
const proxyBases = String(process.env.GH_PROXY_BASES || 'https://ghfast.top,https://gh-proxy.com').split(',').map((item) => item.trim().replace(/\/+$/, '')).filter(Boolean);
const releaseDir = path.join(root, 'releases', version);
const setupName = `PMCSLauncher-${version}-Setup.exe`;
const setupPath = path.join(releaseDir, setupName);
const portableName = `PMCSLauncher-${version}-Portable.zip`;
const portablePath = path.join(releaseDir, portableName);
if (!fs.existsSync(setupPath)) throw new Error(`缺少安装包：${setupPath}`);

function sha256(file) {
  return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}
function urls(name) {
  const github = `https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases/download/v${version}/${name}`;
  const list = proxyBases.map((base) => `${base}/${github}`);
  const r2 = String(process.env.R2_PUBLIC_BASE || '').replace(/\/+$/, '');
  if (r2) list.unshift(`${r2}/releases/${version}/${name}`);
  list.push(github);
  return [...new Set(list)];
}
const assets = [{
  name: setupName,
  size: fs.statSync(setupPath).size,
  sha256: sha256(setupPath),
  urls: urls(setupName),
}];
if (fs.existsSync(portablePath)) {
  assets.push({ name: portableName, size: fs.statSync(portablePath).size, sha256: sha256(portablePath), urls: urls(portableName) });
}
const manifest = {
  version,
  name: `PMCS launcher ${version}`,
  publishedAt: new Date().toISOString(),
  url: `https://github.com/Wuliuqi0126/PMCS-launcher-releases/releases/tag/v${version}`,
  notes: `PMCS launcher ${version} 更新`,
  assets,
};
const out = path.join(root, 'updates', 'latest.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
console.log(`Manifest: ${out}`);
console.log(assets.map((item) => `${item.name} ${item.sha256}`).join('\n'));
