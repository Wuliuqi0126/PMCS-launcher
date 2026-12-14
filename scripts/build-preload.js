'use strict';

const path = require('path');
const esbuild = require('esbuild');

esbuild.build({
  entryPoints: [path.resolve(__dirname, '..', 'preload.src.js')],
  bundle: true,
  outfile: path.resolve(__dirname, '..', 'preload.js'),
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  legalComments: 'none',
  logLevel: 'info',
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
