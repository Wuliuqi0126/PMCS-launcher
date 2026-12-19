'use strict';

const crypto = require('crypto');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const { spawnSync } = require('child_process');
const { pipeline } = require('stream/promises');

const root = path.resolve(__dirname, '..');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = String(packageJson.version || '').replace(/^v/i, '');
const checkOnly = process.argv.includes('--check');

const distDir = path.join(root, 'dist');
const releaseDir = path.join(root, 'releases', version);
const unpackedDir = path.join(distDir, 'win-unpacked');
const setupName = `PMCSLauncher-${version}-Setup.exe`;
const portableName = `PMCSLauncher-${version}-Portable.zip`;
const setupPath = path.join(releaseDir, setupName);
const portablePath = path.join(releaseDir, portableName);
const installerSource = path.join(distDir, 'PMCSLauncherSetup.exe');
const uninstallerSource = path.join(distDir, 'Uninstall.exe');
const installerSourcesDir = path.join(distDir, 'installer-src');

function fail(message) {
  throw new Error(message);
}

function assertInsideRoot(target) {
  const resolved = path.resolve(target);
  const relative = path.relative(root, resolved);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    fail(`构建路径不在项目目录内：${resolved}`);
  }
  return resolved;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, ...options.env },
    stdio: 'inherit',
    windowsHide: true,
    shell: process.platform === 'win32' && /\.cmd$/i.test(command),
  });
  if (result.error) fail(`${command} 启动失败：${result.error.message}`);
  if (result.status !== 0) fail(`${command} 执行失败，退出码 ${result.status}`);
}

function findCsc() {
  const windowsDir = process.env.WINDIR || 'C:\\Windows';
  const candidates = [
    path.join(windowsDir, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe'),
    path.join(windowsDir, 'Microsoft.NET', 'Framework', 'v4.0.30319', 'csc.exe'),
  ];
  return candidates.find((candidate) => fs.existsSync(candidate)) || '';
}

function powershellQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function compileInstaller(csc, output, sources, manifest = '') {
  const icon = path.join(root, 'assets', 'icon.ico');
  const args = [
    '/nologo',
    '/target:winexe',
    '/codepage:65001',
    `/win32icon:${icon}`,
    `/out:${output}`,
    '/r:System.IO.Compression.dll',
    '/r:System.IO.Compression.FileSystem.dll',
    '/r:System.Windows.Forms.dll',
    '/r:System.Drawing.dll',
    '/r:System.Management.dll',
  ];
  if (manifest) args.push(`/win32manifest:${manifest}`);
  args.push(...sources);
  run(csc, args);
}

async function sha256(file) {
  const hash = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest('hex');
}

function validateEnvironment() {
  if (!/^\d+\.\d+\.\d+$/.test(version)) {
    fail(`当前版本 "${version}" 不是 x.y.z 格式，不能自动发布`);
  }
  if (process.platform !== 'win32') {
    fail('Windows 安装包必须在 Windows 环境构建');
  }

  const required = [
    path.join(root, 'installer', 'builder', 'OLSetup.cs'),
    path.join(root, 'installer', 'builder', 'SetupForm.cs'),
    path.join(root, 'installer', 'builder', 'OLUninstall.cs'),
    path.join(root, 'installer', 'admin.manifest'),
    path.join(root, 'assets', 'icon.ico'),
  ];
  const missing = required.filter((file) => !fs.existsSync(file));
  if (missing.length) fail(`发布构建缺少文件：\n${missing.join('\n')}`);

  const csc = findCsc();
  if (!csc) fail('未找到 .NET Framework 4.x csc.exe，无法编译安装器');
  return csc;
}

async function createPortableArchive() {
  if (!fs.existsSync(unpackedDir)) {
    fail(`Electron 应用目录不存在：${unpackedDir}`);
  }
  await fsp.mkdir(releaseDir, { recursive: true });
  const script = [
    '$ErrorActionPreference = "Stop"',
    'Add-Type -AssemblyName System.IO.Compression.FileSystem',
    `$source = ${powershellQuote(unpackedDir)}`,
    `$destination = ${powershellQuote(portablePath)}`,
    'if (Test-Path -LiteralPath $destination) { Remove-Item -LiteralPath $destination -Force }',
    '[System.IO.Compression.ZipFile]::CreateFromDirectory(',
    '  $source,',
    '  $destination,',
    '  [System.IO.Compression.CompressionLevel]::Optimal,',
    '  $false',
    ')',
  ].join('\n');
  run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script]);
  if (!fs.existsSync(portablePath)) fail('便携包生成失败');
}

async function createSelfExtractingInstaller() {
  const installerSize = (await fsp.stat(installerSource)).size;
  const archiveSize = (await fsp.stat(portablePath)).size;
  if (installerSize <= 0 || archiveSize <= 0) fail('安装器或应用载荷为空');

  await fsp.copyFile(installerSource, setupPath);
  await pipeline(
    fs.createReadStream(portablePath),
    fs.createWriteStream(setupPath, { flags: 'a' }),
  );

  const footer = Buffer.alloc(24);
  footer.write('OLSETUP1', 0, 'ascii');
  footer.writeBigInt64LE(BigInt(installerSize), 8);
  footer.writeBigInt64LE(BigInt(archiveSize), 16);
  await fsp.appendFile(setupPath, footer);
}

async function writeReleaseMetadata() {
  run(process.execPath, [path.join(root, 'scripts', 'make-update-manifest.js'), version]);
  await fsp.copyFile(
    path.join(root, 'updates', 'latest.json'),
    path.join(releaseDir, 'latest.json'),
  );

  const setupHash = await sha256(setupPath);
  const portableHash = await sha256(portablePath);
  const notes = [
    `# PMCS launcher ${version}`,
    '',
    '## 下载',
    '',
    `- 安装程序：\`${setupName}\``,
    `- 便携版：\`${portableName}\``,
    '',
    '## SHA-256',
    '',
    `- \`${setupName}\`：\`${setupHash}\``,
    `- \`${portableName}\`：\`${portableHash}\``,
    '',
    '## 安装包说明',
    '',
    '- 安装程序继续使用项目内置的 WinForms 引导器，不经过 NSIS 临时解压。',
    '- 便携版解压后可直接运行 `PMCS launcher.exe`。',
    '- 客户端更新时会校验安装包大小与可用哈希，再执行安装。',
    '',
  ].join('\n');
  await fsp.writeFile(path.join(releaseDir, 'RELEASE_NOTES.md'), notes, 'utf8');
  await fsp.writeFile(
    path.join(releaseDir, 'SHA256SUMS.txt'),
    `${setupHash}  ${setupName}\n${portableHash}  ${portableName}\n`,
    'utf8',
  );
}

async function build() {
  const csc = validateEnvironment();
  if (checkOnly) {
    console.log(`Release build check passed: ${version}`);
    return;
  }

  assertInsideRoot(distDir);
  assertInsideRoot(releaseDir);
  await fsp.rm(distDir, { recursive: true, force: true });
  await fsp.mkdir(installerSourcesDir, { recursive: true });

  run(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', 'build:renderer']);
  const builder = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'electron-builder.cmd' : 'electron-builder');
  if (!fs.existsSync(builder)) fail('未安装 electron-builder，请先运行 npm ci');
  run(builder, ['--win', 'dir']);

  const setupSource = await fsp.readFile(path.join(root, 'installer', 'builder', 'OLSetup.cs'), 'utf8');
  const setupFormSource = await fsp.readFile(path.join(root, 'installer', 'builder', 'SetupForm.cs'), 'utf8');
  const uninstallSource = await fsp.readFile(path.join(root, 'installer', 'builder', 'OLUninstall.cs'), 'utf8');
  const setupFile = path.join(installerSourcesDir, 'OLSetup.cs');
  const setupFormFile = path.join(installerSourcesDir, 'SetupForm.cs');
  const uninstallFile = path.join(installerSourcesDir, 'OLUninstall.cs');
  await fsp.writeFile(setupFile, setupSource.replaceAll('2.25.2', version), 'utf8');
  await fsp.writeFile(setupFormFile, setupFormSource.replaceAll('2.25.2', version), 'utf8');
  await fsp.writeFile(uninstallFile, uninstallSource.replaceAll('2.25.2', version), 'utf8');

  compileInstaller(
    csc,
    installerSource,
    [setupFile, setupFormFile],
    path.join(root, 'installer', 'admin.manifest'),
  );
  compileInstaller(csc, uninstallerSource, [uninstallFile]);
  await fsp.copyFile(uninstallerSource, path.join(unpackedDir, 'Uninstall.exe'));

  await createPortableArchive();
  await createSelfExtractingInstaller();
  await writeReleaseMetadata();

  console.log(`Release ready: ${releaseDir}`);
  console.log(`- ${setupName}`);
  console.log(`- ${portableName}`);
}

build().catch((err) => {
  console.error(`Release build failed: ${err.message}`);
  process.exitCode = 1;
});
