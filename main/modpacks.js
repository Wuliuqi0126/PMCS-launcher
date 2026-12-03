'use strict';

const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const { fetchJson, downloadFile } = require('./http');
const { ensureDir, sanitizeFileName, exists, writeJson } = require('./util');

const MR_API = 'https://api.modrinth.com/v2';
const MR_MCIM = 'https://mod.mcimirror.top/modrinth/v2';
const CF_MCIM = 'https://mod.mcimirror.top/curseforge/v1';

function createModpacks({ store, installer, tasks }) {
  function api(mirror) {
    return mirror === 'mcim' ? MR_MCIM : MR_API;
  }

  function safeJoin(root, relative) {
    const target = path.resolve(root, relative);
    const base = path.resolve(root);
    if (target !== base && !target.startsWith(base + path.sep)) throw new Error('整合包包含非法路径');
    return target;
  }

  async function installCurseForge(projectId, mirror, task, localFile = '') {
    let packFile;
    let temp;
    if (localFile) {
      packFile = { fileName: path.basename(localFile), fileLength: fs.statSync(localFile).size, hashes: [] };
      temp = localFile;
      task.update({ stage: '读取本地整合包', percent: 8, detail: packFile.fileName });
    } else {
      const filesData = await fetchJson(`${CF_MCIM}/mods/${encodeURIComponent(projectId)}/files?pageSize=50&index=0`, { timeout: 30000, retries: 2 });
      packFile = (filesData.data || []).find((item) => item.downloadUrl && /\.zip$/i.test(item.fileName || ''));
      if (!packFile) throw new Error('这个 CurseForge 整合包没有可下载的 zip 文件');
      temp = path.join(store.gameDir, 'cache', 'modpacks', sanitizeFileName(packFile.fileName, `${projectId}.zip`));
      ensureDir(path.dirname(temp));
      task.update({ stage: '下载整合包', percent: 8, detail: packFile.fileName });
      await downloadFile(packFile.downloadUrl, temp, {
        size: packFile.fileLength,
        sha1: (packFile.hashes || []).find((hash) => hash.algo === 1)?.value || '',
        timeout: 180000,
        retries: 2,
        signal: task.signal,
        onProgress: (p) => task.update({ stage: '下载整合包', percent: 8 + (p.percent || 0) * 0.25, detail: packFile.fileName, downloaded: p.downloaded, total: p.total }),
      });
    }
    const zip = new AdmZip(temp);
    const manifestEntry = zip.getEntry('manifest.json');
    if (!manifestEntry) throw new Error('CurseForge 整合包缺少 manifest.json');
    const manifest = JSON.parse(manifestEntry.getData().toString('utf8'));
    const mc = manifest.minecraft || {};
    const versionId = String(mc.version || '');
    if (!versionId) throw new Error('整合包没有声明 Minecraft 版本');
    const loaderEntry = (mc.modLoaders || []).find((item) => item.primary) || (mc.modLoaders || [])[0] || {};
    const loaderId = String(loaderEntry.id || '');
    const [rawLoader, ...versionParts] = loaderId.split('-');
    const loader = ['forge', 'neoforge', 'fabric', 'quilt'].includes(rawLoader) ? rawLoader : 'vanilla';
    const loaderVersion = versionParts.join('-');
    const project = projectId ? await fetchJson(`${CF_MCIM}/mods/${encodeURIComponent(projectId)}`, { timeout: 20000, retries: 1 }).catch(() => null) : null;
    const name = String(manifest.name || project?.data?.name || path.basename(localFile || '整合包').replace(/\.zip$/i, '') || 'CurseForge 整合包').slice(0, 40);
    task.update({ stage: '创建匹配实例', percent: 38, detail: `${versionId} · ${loader}` });
    const instance = store.createInstance({ name, versionId, loader, loaderVersion, memoryMb: store.config.memoryMb });
    await installer.ensureInstance(instance.id);
    const root = store.instanceDir(instance);
    const packDir = path.join(root, 'modpacks');
    ensureDir(packDir);
    const packName = sanitizeFileName(packFile.fileName, `${projectId}.zip`);
    fs.copyFileSync(temp, path.join(packDir, packName));
    const overridePrefix = String(manifest.overrides || 'overrides').replace(/\\/g, '/').replace(/\/+$/, '');
    let count = 0;
    for (const entry of zip.getEntries()) {
      if (entry.isDirectory) continue;
      const entryName = entry.entryName.replace(/\\/g, '/');
      if (!entryName.startsWith(`${overridePrefix}/`)) continue;
      const relative = entryName.slice(overridePrefix.length + 1);
      if (!relative) continue;
      const dest = safeJoin(root, relative);
      ensureDir(path.dirname(dest));
      fs.writeFileSync(dest, entry.getData());
      count += 1;
    }
    const manifestFiles = Array.isArray(manifest.files) ? manifest.files.filter((item) => item.required !== false) : [];
    const installedMods = {};
    const missing = [];
    for (let i = 0; i < manifestFiles.length; i += 1) {
      const item = manifestFiles[i];
      const projectID = String(item.projectID || '');
      const fileID = String(item.fileID || '');
      if (!projectID || !fileID) continue;
      task.update({ stage: '下载整合包内容', percent: 40 + (i / Math.max(1, manifestFiles.length)) * 55, detail: `文件 ${i + 1} / ${manifestFiles.length}` });
      const fileData = await fetchJson(`${CF_MCIM}/mods/${encodeURIComponent(projectID)}/files/${encodeURIComponent(fileID)}`, { timeout: 20000, retries: 2 });
      const file = fileData.data || fileData;
      const filename = sanitizeFileName(file.fileName || `${projectID}-${fileID}.jar`, `${projectID}.jar`);
      if (!file.downloadUrl) {
        missing.push({ projectID, fileID, filename });
        count += 1;
        continue;
      }
      const dest = path.join(root, 'mods', filename);
      ensureDir(path.dirname(dest));
      await downloadFile(file.downloadUrl, dest, {
        size: file.fileLength,
        sha1: (file.hashes || []).find((hash) => hash.algo === 1)?.value || '',
        timeout: 180000,
        retries: 2,
        signal: task.signal,
      });
      if (/\.jar$/i.test(filename)) installedMods[filename] = { projectId: projectID, source: 'curseforge', title: filename.replace(/\.jar$/i, ''), filename, installedAt: new Date().toISOString(), enabled: true };
      count += 1;
    }
    if (Object.keys(installedMods).length) writeJson(path.join(root, 'mods', '.oasis-mods.json'), { version: 1, mods: installedMods });
    if (missing.length) writeJson(path.join(root, 'mods', '.oasis-missing-downloads.json'), { version: 1, files: missing });
    task.done({ stage: missing.length ? `需要手动补充 ${missing.length} 个文件` : '整合包安装完成', detail: missing.length ? '详见实例 mods/.oasis-missing-downloads.json' : `${count} 个文件` });
    return { ok: true, instance: store.getInstance(instance.id), count, missing };
  }

  async function install(projectId, options = {}) {
    const source = options.source === 'curseforge' ? 'curseforge' : 'modrinth';
    const localFile = options.localFile ? path.resolve(String(options.localFile)) : '';
    const mirror = options.mirror === 'direct' ? 'direct' : store.config.modMirror === 'direct' ? 'direct' : 'mcim';
    const task = tasks.start({ title: localFile ? '导入整合包' : '安装整合包', kind: 'modpack', meta: { projectId, source, localFile } });
    let temp = null;
    let ownsTemp = !localFile;
    try {
      task.update({ stage: '查找整合包版本', percent: 4, detail: projectId });
      if (source === 'curseforge') return await installCurseForge(projectId, mirror, task, localFile);
      let version = null;
      let file = { filename: localFile ? path.basename(localFile) : '', size: localFile ? fs.statSync(localFile).size : 0, hashes: {} };
      if (localFile) {
        temp = localFile;
      } else {
      const versions = await fetchJson(`${api(mirror)}/project/${encodeURIComponent(projectId)}/version`, { timeout: 30000, retries: 2 });
      version = (versions || []).find((item) => (item.files || []).some((f) => /\.mrpack$/i.test(f.filename || '')));
      if (!version) throw new Error('没有找到 .mrpack 整合包文件');
      file = version.files.find((item) => /\.mrpack$/i.test(item.filename || ''));
      temp = path.join(store.gameDir, 'cache', 'modpacks', sanitizeFileName(file.filename, `${projectId}.mrpack`));
      ensureDir(path.dirname(temp));
      task.update({ stage: '下载整合包', percent: 10, detail: file.filename });
      await downloadFile(
        [...new Set([file.url, file.url?.replace('cdn.modrinth.com', 'mod.mcimirror.top')].filter(Boolean))],
        temp,
        { sha1: file.hashes?.sha1, sha512: file.hashes?.sha512, size: file.size, timeout: 180000, retries: 2, signal: task.signal, onProgress: (p) => task.update({ stage: '下载整合包', percent: 10 + (p.percent || 0) * 0.25, detail: file.filename, downloaded: p.downloaded, total: p.total }) },
      );
      }
      const zip = new AdmZip(temp);
      const indexEntry = zip.getEntry('modrinth.index.json');
      if (!indexEntry) throw new Error('整合包缺少 modrinth.index.json');
      const index = JSON.parse(indexEntry.getData().toString('utf8'));
      const deps = index.dependencies || {};
      const versionId = String(deps.minecraft || '');
      if (!versionId) throw new Error('整合包没有声明 Minecraft 版本');
      const loader = deps['fabric-loader'] ? 'fabric' : deps['quilt-loader'] ? 'quilt' : deps.forge ? 'forge' : deps.neoforge ? 'neoforge' : 'vanilla';
      const loaderVersion = deps['fabric-loader'] || deps['quilt-loader'] || deps.forge || deps.neoforge || '';
      const project = projectId ? await fetchJson(`${api(mirror)}/project/${encodeURIComponent(projectId)}`, { timeout: 20000, retries: 1 }).catch(() => null) : null;
      const name = String(index.name || project?.title || path.basename(localFile || '整合包').replace(/\.mrpack$/i, '') || '整合包').slice(0, 40);
      task.update({ stage: '创建匹配实例', percent: 38, detail: `${versionId} · ${loader}` });
      const instance = store.createInstance({ name, versionId, loader, loaderVersion, memoryMb: store.config.memoryMb });
      await installer.ensureInstance(instance.id);
      const root = store.instanceDir(instance);
      const packDir = path.join(root, 'modpacks');
      ensureDir(packDir);
      const packName = sanitizeFileName(file.filename, `${projectId}.mrpack`);
      fs.copyFileSync(temp, path.join(packDir, packName));
      writeJson(path.join(packDir, '.oasis-mods.json'), {
        version: 1,
        mods: { [packName]: { projectId: String(projectId), source: 'modrinth', title: name, versionId: version?.id || '', versionNumber: version?.version_number || '', filename: packName, installedAt: new Date().toISOString(), enabled: true } },
      });
      let count = 0;
      for (const entry of zip.getEntries()) {
        if (entry.isDirectory) continue;
        const name = entry.entryName.replace(/\\/g, '/');
        const relative = name.startsWith('overrides/') ? name.slice('overrides/'.length) : name.startsWith('client-overrides/') ? name.slice('client-overrides/'.length) : '';
        if (!relative) continue;
        const dest = safeJoin(root, relative);
        ensureDir(path.dirname(dest));
        fs.writeFileSync(dest, entry.getData());
        count += 1;
      }
      const files = Array.isArray(index.files) ? index.files : [];
      const manifest = {};
      for (let i = 0; i < files.length; i += 1) {
        const item = files[i];
        if (item.env?.client === 'unsupported') continue;
        if (!item.path || !item.downloads?.length) continue;
        const dest = safeJoin(root, item.path);
        ensureDir(path.dirname(dest));
        task.update({ stage: '下载整合包内容', percent: 40 + (i / Math.max(1, files.length)) * 55, detail: path.basename(item.path) });
        await downloadFile(item.downloads, dest, { sha1: item.hashes?.sha1, sha512: item.hashes?.sha512, size: item.fileSize, timeout: 180000, retries: 2, signal: task.signal });
        if (/\.jar$/i.test(item.path)) {
          const filename = path.basename(item.path);
          manifest[filename] = { projectId: '', source: 'modpack', manual: true, title: filename.replace(/\.jar$/i, ''), filename, installedAt: new Date().toISOString(), enabled: true };
        }
        count += 1;
      }
      if (Object.keys(manifest).length) writeJson(path.join(root, 'mods', '.oasis-mods.json'), { version: 1, mods: manifest });
      task.done({ stage: '整合包安装完成', detail: `${count} 个文件` });
      return { ok: true, instance: store.getInstance(instance.id), count };
    } catch (err) {
      task.fail(err);
      throw err;
    } finally {
      if (ownsTemp && temp && exists(temp)) {
        try { fs.unlinkSync(temp); } catch (_) { /* keep cache on failure */ }
      }
    }
  }

  async function importLocal(filePath) {
    const file = path.resolve(String(filePath || ''));
    if (!fs.existsSync(file)) throw new Error('整合包文件不存在');
    const zip = new AdmZip(file);
    const source = zip.getEntry('modrinth.index.json') ? 'modrinth' : zip.getEntry('manifest.json') ? 'curseforge' : '';
    if (!source) throw new Error('无法识别整合包：需要 modrinth.index.json 或 manifest.json');
    return install('', { localFile: file, source, mirror: store.config.modMirror });
  }

  return { install, importLocal };
}

module.exports = { createModpacks };
