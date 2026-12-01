'use strict';

const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'renderer', 'src', 'app');
const output = path.join(root, 'renderer', 'app.js');

const files = fs.readdirSync(sourceDir)
  .filter((name) => name.endsWith('.js'))
  .sort();

if (!files.length) throw new Error('renderer/src/app 中没有可构建的源文件');

const parts = files.map((name) => {
  const file = path.join(sourceDir, name);
  const text = fs.readFileSync(file, 'utf8');
  return `/* ==== ${name} ==== */\n${text}${text.endsWith('\n') ? '' : '\n'}`;
});

const next = parts.join('\n');
const previous = fs.existsSync(output) ? fs.readFileSync(output, 'utf8') : '';
if (previous !== next) fs.writeFileSync(output, next);
console.log(`App bundle built: ${files.length} route sources -> renderer/app.js`);
