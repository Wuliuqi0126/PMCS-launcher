'use strict';

const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const keepReleases = Math.max(1, Number(process.env.KEEP_RELEASES) || 2);
const keepSources = Math.max(1, Number(process.env.KEEP_SOURCES) || 1);

function parseVersion(name) {
  const match = String(name).match(/(\d+)\.(\d+)\.(\d+)/);
  return match ? match.slice(1).map(Number) : [0, 0, 0];
}
function compareVersion(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  for (let i = 0; i < 3; i += 1) if (left[i] !== right[i]) return left[i] - right[i];
  return 0;
}
let freed = 0;
function remove(target) {
  if (!fs.existsSync(target)) return;
  const stat = fs.statSync(target);
  if (stat.isDirectory()) {
    freed += fs.readdirSync(target, { withFileTypes: true }).reduce((sum, entry) => {
      const child = path.join(target, entry.name);
      if (entry.isDirectory()) {
        const size = dirSize(child);
        fs.rmSync(child, { recursive: true, force: true });
        return sum + size;
      }
      const size = fs.statSync(child).size;
      fs.rmSync(child, { force: true });
      return sum + size;
    }, 0);
    fs.rmdirSync(target);
    return;
  }
  freed += stat.size;
  fs.rmSync(target, { force: true });
}
function dirSize(target) {
  if (!fs.existsSync(target)) return 0;
  return fs.readdirSync(target, { withFileTypes: true }).reduce((sum, entry) => {
    const child = path.join(target, entry.name);
    return sum + (entry.isDirectory() ? dirSize(child) : fs.statSync(child).size);
  }, 0);
}

// 构建产物每次都可以重新生成
remove(path.join(root, 'dist'));

// 保留最近 N 个版本安装包
const releasesDir = path.join(root, 'releases');
if (fs.existsSync(releasesDir)) {
  const versions = fs.readdirSync(releasesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && /^\d+\.\d+\.\d+$/.test(entry.name))
    .map((entry) => entry.name)
    .sort(compareVersion);
  for (const version of versions.slice(0, Math.max(0, versions.length - keepReleases))) {
    remove(path.join(releasesDir, version));
  }

  // 保留最近 N 份源码备份
  const sourceDir = path.join(releasesDir, 'source');
  if (fs.existsSync(sourceDir)) {
    const sources = fs.readdirSync(sourceDir)
      .filter((name) => /^PMCS launcher-.*源码备份\.zip$/i.test(name))
      .sort(compareVersion);
    for (const name of sources.slice(0, Math.max(0, sources.length - keepSources))) {
      remove(path.join(sourceDir, name));
    }
  }
}

// 清理根目录遗留的旧源码包和临时文件
for (const name of fs.readdirSync(root)) {
  if (/^PMCS launcher-.*源码备份\.zip$/i.test(name)) remove(path.join(root, name));
  if (/\.(part|tmp)$/i.test(name)) remove(path.join(root, name));
}

console.log(`清理完成，释放 ${(freed / 1024 / 1024).toFixed(1)} MB`);
