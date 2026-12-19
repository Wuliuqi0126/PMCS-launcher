'use strict';

const crypto = require('crypto');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  downloadFile,
  setDownloadSource,
} = require('../main/http');

const payload = Buffer.from('PMCS launcher download integration test\n'.repeat(128));
const payloadSha256 = crypto.createHash('sha256').update(payload).digest('hex');

async function createServer(t) {
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push({ url: req.url, range: req.headers.range || '' });
    if (req.url === '/fail') {
      res.writeHead(503);
      res.end('unavailable');
      return;
    }
    if (req.url === '/wrong') {
      res.writeHead(200, { 'Content-Length': 7 });
      res.end('wrong!!');
      return;
    }

    const range = /^bytes=(\d+)-$/.exec(req.headers.range || '');
    if (range) {
      const start = Number(range[1]);
      res.writeHead(206, {
        'Accept-Ranges': 'bytes',
        'Content-Length': payload.length - start,
        'Content-Range': `bytes ${start}-${payload.length - 1}/${payload.length}`,
      });
      res.end(payload.subarray(start));
      return;
    }
    res.writeHead(200, {
      'Accept-Ranges': 'bytes',
      'Content-Length': payload.length,
    });
    res.end(payload);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { base, requests };
}

function createDestination(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pmcs-http-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return { dir, destination: path.join(dir, 'artifact.bin') };
}

test('downloadFile verifies hashes, writes atomically and reports progress', async (t) => {
  const { base, requests } = await createServer(t);
  const { destination } = createDestination(t);
  const progress = [];
  setDownloadSource('official');

  const result = await downloadFile(`${base}/file`, destination, {
    sha256: payloadSha256,
    segmented: false,
    skipSourceProbe: true,
    retries: 0,
    onProgress: (item) => progress.push(item),
  });

  assert.equal(result.path, destination);
  assert.equal(result.size, payload.length);
  assert.deepEqual(fs.readFileSync(destination), payload);
  assert.equal(fs.existsSync(`${destination}.part`), false);
  assert.equal(requests.length, 1);
  assert.ok(progress.length > 0);
  assert.equal(progress.at(-1).percent, 100);
});

test('downloadFile falls back to the next URL after a server error', async (t) => {
  const { base, requests } = await createServer(t);
  const { destination } = createDestination(t);
  setDownloadSource('official');

  const result = await downloadFile([`${base}/fail`, `${base}/file`], destination, {
    sha256: payloadSha256,
    segmented: false,
    skipSourceProbe: true,
    retries: 0,
  });

  assert.equal(result.url, `${base}/file`);
  assert.deepEqual(fs.readFileSync(destination), payload);
  assert.deepEqual(requests.map((item) => item.url), ['/fail', '/file']);
});

test('downloadFile resumes an existing partial file with a Range request', async (t) => {
  const { base, requests } = await createServer(t);
  const { destination } = createDestination(t);
  const split = 137;
  fs.writeFileSync(`${destination}.part`, payload.subarray(0, split));
  setDownloadSource('official');

  const result = await downloadFile(`${base}/file`, destination, {
    sha256: payloadSha256,
    segmented: false,
    skipSourceProbe: true,
    retries: 0,
  });

  assert.equal(result.resumed, true);
  assert.deepEqual(fs.readFileSync(destination), payload);
  assert.equal(requests[0].range, `bytes=${split}-`);
});

test('downloadFile rejects a checksum mismatch and removes temporary data', async (t) => {
  const { base } = await createServer(t);
  const { destination } = createDestination(t);
  setDownloadSource('official');

  await assert.rejects(
    downloadFile(`${base}/wrong`, destination, {
      sha256: payloadSha256,
      segmented: false,
      skipSourceProbe: true,
      retries: 0,
    }),
    /校验失败/,
  );
  assert.equal(fs.existsSync(destination), false);
  assert.equal(fs.existsSync(`${destination}.part`), false);
});
