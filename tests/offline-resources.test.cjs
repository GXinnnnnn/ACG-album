'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { gzipSync } = require('node:zlib');
const { ReadableStream } = require('node:stream/web');
const { createOfflineResources } = require('../src/offline-resources.cjs');

const RELEASE = 'https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.4/';
const FILE = 'ACG-album-Offline-Resources-20261013.sqlite.gz';
const DESCRIPTOR = RELEASE + 'ACG-album-Offline-Resources.json';
const sha = (data) => crypto.createHash('sha256').update(data).digest('hex');
function fixture() {
  const db = Buffer.alloc(8192, 42);
  Buffer.from('SQLite format 3\0').copy(db);
  const gzip = gzipSync(db);
  const indexManifest = {
    manifestVersion: 1, readerSchemaVersion: 1, variant: 'full',
    dataVersion: '2026-10-13.210353Z', bundled: true, database: 'subjects.sqlite',
    bytes: db.length, sha256: sha(db), counts: { subjects: 1 }, rawRecordsPreserved: true
  };
  return {
    db, gzip, indexManifest,
    descriptor: {
      format: 'acg-album-offline-resources', version: 1, compression: 'gzip',
      fileName: FILE, url: RELEASE + FILE, bytes: gzip.length, sha256: sha(gzip),
      uncompressedBytes: db.length, uncompressedSha256: sha(db), indexManifest,
      sourceText: '# Original provenance\nBangumi community / bangumi/Archive\n'
    },
    contract: { enabled: true, uncompressedBytes: db.length, uncompressedSha256: sha(db), indexManifest }
  };
}
function response(bytes, { status = 200, headers = {}, chunkSize = 7 } = {}) {
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += chunkSize) controller.enqueue(bytes.subarray(i, i + chunkSize));
      controller.close();
    }
  }), { status, headers });
}
async function setup(t, options = {}) {
  // Even test scratch stays in the delegated worktree.
  const root = await fs.mkdtemp(path.join(__dirname, '.acg-offline-test-'));
  t.after(async () => {
    assert.equal(path.dirname(root), __dirname);
    await fs.rm(root, { recursive: true, force: true });
  });
  const resourcesPath = path.join(root, 'resources');
  await fs.mkdir(resourcesPath);
  const f = fixture(), events = [], calls = [], hooks = [];
  const fetch = async (url, init) => {
    calls.push({ url, init });
    if (options.transport) return options.transport(url, init, f);
    if (url === DESCRIPTOR) return response(Buffer.from(JSON.stringify(f.descriptor)));
    assert.equal(url, RELEASE + FILE);
    return response(f.gzip, { headers: { 'content-length': String(f.gzip.length) } });
  };
  const service = createOfflineResources({
    resourcesPath, fetch, notify: (event) => events.push(event),
    beforeActivate: async () => hooks.push('before'), afterActivate: async () => hooks.push('after'),
    testOnlyFixtureContract: f.contract, ...options.service
  });
  return { root, resourcesPath, f, events, calls, hooks, service, destination: path.join(resourcesPath, 'local-index') };
}
async function noStaging(s) {
  assert.deepEqual((await fs.readdir(s.resourcesPath)).filter((name) => name.startsWith('.acg-offline-')), []);
}
async function absent(file) {
  await assert.rejects(fs.lstat(file), { code: 'ENOENT' });
}

test('streams verified gzip into exactly three install-local files and reuses valid resources without fetch', async (t) => {
  const s = await setup(t);
  assert.deepEqual((await s.service.info()).state, { phase: 'idle', received: 0, total: 0, message: '', error: '' });
  assert.equal(s.calls.length, 0);
  const result = await s.service.download();
  assert.equal(result.available, true);
  assert.equal(result.destination, s.destination);
  assert.equal(result.state.phase, 'complete');
  assert.deepEqual((await fs.readdir(s.destination)).sort(), ['SOURCE.md', 'manifest.json', 'subjects.sqlite']);
  assert.deepEqual(await fs.readFile(path.join(s.destination, 'subjects.sqlite')), s.f.db);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(s.destination, 'manifest.json'), 'utf8')), s.f.indexManifest);
  assert.equal(await fs.readFile(path.join(s.destination, 'SOURCE.md'), 'utf8'), s.f.descriptor.sourceText);
  assert.deepEqual(s.hooks, ['before', 'after']);
  assert.deepEqual([...new Set(s.events.map((event) => event.phase))], ['downloading', 'verifying', 'installing', 'complete']);
  assert.ok(s.events.some((event) => event.received === s.f.gzip.length && event.total === s.f.gzip.length));
  assert.ok(s.calls.every(({ init }) => init.redirect === 'manual' && init.credentials === 'omit' && init.signal));
  for (const event of s.events) assert.deepEqual(Object.keys(event).sort(), ['error', 'message', 'phase', 'received', 'total']);
  s.f.gzip[0] ^= 1;
  assert.equal((await s.service.download()).available, true);
  assert.equal(s.calls.length, 2);
  await noStaging(s);
});

test('production refuses synthetic databases even when descriptorUrl is injected', async (t) => {
  const s = await setup(t, { service: { testOnlyFixtureContract: undefined, descriptorUrl: DESCRIPTOR } });
  await assert.rejects(s.service.download(), /清单|manifest|原始/i);
  await absent(s.destination);
  await noStaging(s);
});

for (const [name, mutate] of [
  ['compressed checksum mismatch', (f) => { f.descriptor.sha256 = '0'.repeat(64); }],
  ['truncated compressed stream', (f) => { f.gzip = f.gzip.subarray(0, -1); f.descriptor.bytes = f.gzip.length; f.descriptor.sha256 = sha(f.gzip); }],
  ['compressed size overflow', (f) => { f.descriptor.bytes--; }],
  ['decompression bomb bounded by pinned decoded bytes', (f) => { f.gzip = gzipSync(Buffer.alloc(f.db.length * 100)); f.descriptor.bytes = f.gzip.length; f.descriptor.sha256 = sha(f.gzip); }],
  ['decoded checksum mismatch', (f) => { const changed = Buffer.from(f.db); changed[100] ^= 1; f.gzip = gzipSync(changed); f.descriptor.bytes = f.gzip.length; f.descriptor.sha256 = sha(f.gzip); }],
  ['wrong SQLite header even with matching decoded hash', (f) => { f.db[0] ^= 1; f.gzip = gzipSync(f.db); f.contract.uncompressedSha256 = f.indexManifest.sha256 = f.descriptor.uncompressedSha256 = sha(f.db); f.descriptor.bytes = f.gzip.length; f.descriptor.sha256 = sha(f.gzip); }],
  ['manifest database traversal', (f) => { f.descriptor.indexManifest = { ...f.indexManifest, database: '../subjects.sqlite' }; }],
  ['changed original manifest', (f) => { f.descriptor.indexManifest = { ...f.indexManifest, variant: 'lite' }; }],
  ['noncanonical URL', (f) => { f.descriptor.url = RELEASE + FILE + '?download=1'; }],
  ['wrong release', (f) => { f.descriptor.url = f.descriptor.url.replace('v1.2.4', 'v1.2.5'); }],
  ['oversized descriptor', (f) => { f.descriptor.sourceText = 'x'.repeat(128 * 1024); }],
  ['too-large compressed budget', (f) => { f.descriptor.bytes = 8 * 1024 ** 3 + 1; }]
]) {
  test(`${name} fails closed and cleans only staging`, async (t) => {
    const s = await setup(t);
    mutate(s.f);
    await assert.rejects(s.service.download());
    assert.equal((await s.service.info()).state.phase, 'error');
    assert.equal(s.hooks.length, 0);
    await absent(s.destination);
    await noStaging(s);
  });
}

async function writeExisting(s) {
  await fs.mkdir(s.destination);
  await fs.writeFile(path.join(s.destination, 'subjects.sqlite'), s.f.db);
  await fs.writeFile(path.join(s.destination, 'manifest.json'), JSON.stringify(s.f.indexManifest));
  await fs.writeFile(path.join(s.destination, 'SOURCE.md'), s.f.descriptor.sourceText);
}

for (const [walBytes, shmBytes] of [[0, 0], [0, 32768], [0, null], [null, 32768]]) {
  test(`existing complete resources accept known readonly sidecars WAL=${walBytes} SHM=${shmBytes} without fetch or writes`, async (t) => {
    const s = await setup(t);
    await writeExisting(s);
    // Existing provenance may use the full 128 KiB inspection allowance.
    await fs.writeFile(path.join(s.destination, 'SOURCE.md'), 'x'.repeat(128 * 1024));
    if (walBytes !== null) await fs.writeFile(path.join(s.destination, 'subjects.sqlite-wal'), Buffer.alloc(walBytes));
    if (shmBytes !== null) await fs.writeFile(path.join(s.destination, 'subjects.sqlite-shm'), Buffer.alloc(shmBytes, 37));
    const names = (await fs.readdir(s.destination)).sort();
    const before = await Promise.all(names.map(async (name) => [name, sha(await fs.readFile(path.join(s.destination, name))), (await fs.stat(path.join(s.destination, name))).mtimeMs]));
    assert.equal((await s.service.info()).available, true);
    const result = await s.service.download();
    assert.equal(result.available, true);
    assert.equal(result.state.phase, 'complete');
    assert.equal(s.calls.length, 0);
    assert.deepEqual(s.hooks, []);
    assert.deepEqual((await fs.readdir(s.destination)).sort(), names);
    assert.deepEqual(await Promise.all(names.map(async (name) => [name, sha(await fs.readFile(path.join(s.destination, name))), (await fs.stat(path.join(s.destination, name))).mtimeMs])), before);
    assert.deepEqual(await fs.readdir(s.resourcesPath), ['local-index']);
  });
}

for (const [name, bytes] of [['subjects.sqlite-wal', 1], ['subjects.sqlite-shm', 1], ['subjects.sqlite-shm', 32769], ['subjects.sqlite-journal', 0]]) {
  test(`existing malformed sidecar ${name} (${bytes} bytes) fails closed without fetch or changes`, async (t) => {
    const s = await setup(t);
    await writeExisting(s);
    const sidecar = path.join(s.destination, name);
    await fs.writeFile(sidecar, Buffer.alloc(bytes, 19));
    const before = await fs.readFile(sidecar), names = (await fs.readdir(s.destination)).sort();
    assert.equal((await s.service.info()).available, false);
    await assert.rejects(s.service.download());
    assert.equal(s.calls.length, 0);
    assert.deepEqual(await fs.readFile(sidecar), before);
    assert.deepEqual((await fs.readdir(s.destination)).sort(), names);
    assert.deepEqual(await fs.readdir(s.resourcesPath), ['local-index']);
    assert.deepEqual(s.hooks, []);
  });
}

test('existing hardlinked sidecar is rejected and preserved', async (t) => {
  const s = await setup(t);
  await writeExisting(s);
  const outside = path.join(s.root, 'outside-wal');
  await fs.writeFile(outside, '');
  await fs.link(outside, path.join(s.destination, 'subjects.sqlite-wal'));
  assert.equal((await s.service.info()).available, false);
  await assert.rejects(s.service.download());
  assert.equal(s.calls.length, 0);
  assert.equal((await fs.stat(outside)).nlink, 2);
  assert.deepEqual(await fs.readdir(s.resourcesPath), ['local-index']);
});

test('unknown existing target stays untouched without any network request', async (t) => {
  const s = await setup(t);
  await fs.mkdir(s.destination);
  await fs.writeFile(path.join(s.destination, 'personal.txt'), 'never touch');
  assert.equal((await s.service.info()).available, false);
  await assert.rejects(s.service.download(), /现有|已存在|未知/);
  assert.equal(await fs.readFile(path.join(s.destination, 'personal.txt'), 'utf8'), 'never touch');
  assert.equal(s.calls.length, 0);
  await noStaging(s);
});

test('partial existing index and hardlinked index file are not accepted', async (t) => {
  const s = await setup(t);
  await fs.mkdir(s.destination);
  await fs.writeFile(path.join(s.destination, 'manifest.json'), JSON.stringify(s.f.indexManifest));
  await assert.rejects(s.service.download());
  await fs.writeFile(path.join(s.root, 'external.sqlite'), s.f.db);
  await fs.link(path.join(s.root, 'external.sqlite'), path.join(s.destination, 'subjects.sqlite'));
  assert.equal((await s.service.info()).available, false);
  await assert.rejects(s.service.download());
  assert.deepEqual(await fs.readFile(path.join(s.root, 'external.sqlite')), s.f.db);
  assert.equal(s.calls.length, 0);
});

test('junction destination and linked ancestry are rejected without following or cleanup', async (t) => {
  const s = await setup(t);
  const elsewhere = path.join(s.root, 'elsewhere');
  await fs.mkdir(elsewhere);
  await fs.writeFile(path.join(elsewhere, 'keep.txt'), 'keep');
  await fs.symlink(elsewhere, s.destination, process.platform === 'win32' ? 'junction' : 'dir');
  await assert.rejects(s.service.download(), /链接|路径/);
  assert.equal(await fs.readFile(path.join(elsewhere, 'keep.txt'), 'utf8'), 'keep');
  const linkedResources = path.join(s.root, 'linked-resources');
  await fs.symlink(s.resourcesPath, linkedResources, process.platform === 'win32' ? 'junction' : 'dir');
  const other = createOfflineResources({ resourcesPath: linkedResources, fetch: async () => assert.fail('must not fetch') });
  assert.equal((await other.info()).available, false);
  await assert.rejects(other.download(), /链接|路径/);
  assert.equal(s.calls.length, 0);
});

test('target created during reader shutdown is preserved and readers reopen on failure', async (t) => {
  let s;
  s = await setup(t, { service: { beforeActivate: async () => {
    s.hooks.push('before'); await fs.mkdir(s.destination); await fs.writeFile(path.join(s.destination, 'foreign'), 'preserve');
  } } });
  await assert.rejects(s.service.download(), /现有|已存在|改变/);
  assert.deepEqual(s.hooks, ['before', 'after']);
  assert.equal(await fs.readFile(path.join(s.destination, 'foreign'), 'utf8'), 'preserve');
  await noStaging(s);
});

test('in-place staged database change during shutdown fails closed', async (t) => {
  let s;
  s = await setup(t, { service: { beforeActivate: async () => {
    s.hooks.push('before');
    const stage = (await fs.readdir(s.resourcesPath)).find((name) => name.startsWith('.acg-offline-') && name !== '.acg-offline-lock');
    const file = await fs.open(path.join(s.resourcesPath, stage, 'index', 'subjects.sqlite'), 'r+');
    try { await file.write(Buffer.from('changed!'), 0, 8, 100); } finally { await file.close(); }
  } } });
  await assert.rejects(s.service.download(), /改变/);
  assert.deepEqual(s.hooks, ['before', 'after']);
  await absent(s.destination);
  await noStaging(s);
});

test('beforeActivate failure still reopens readers and leaves destination absent', async (t) => {
  let s;
  s = await setup(t, { service: { beforeActivate: async () => { s.hooks.push('before'); throw new Error('close failed'); } } });
  await assert.rejects(s.service.download(), /close failed/);
  assert.deepEqual(s.hooks, ['before', 'after']);
  await absent(s.destination);
  await noStaging(s);
});

test('afterActivate failure reports error but does not delete successfully activated index', async (t) => {
  const s = await setup(t, { service: { afterActivate: async () => { throw new Error('reopen failed'); } } });
  await assert.rejects(s.service.download(), /reopen failed/);
  assert.equal((await s.service.info()).available, true);
  assert.deepEqual(await fs.readFile(path.join(s.destination, 'subjects.sqlite')), s.f.db);
  await noStaging(s);
});

test('cancel aborts a stalled descriptor transport even if transport ignores its signal', async (t) => {
  let requested;
  const started = new Promise((resolve) => { requested = resolve; });
  const s = await setup(t, { transport: async () => { requested(); return new Promise(() => {}); } });
  const work = s.service.download();
  await started;
  s.service.cancel();
  await assert.rejects(work, { code: 'OFFLINE_RESOURCES_CANCELLED' });
  assert.equal((await s.service.info()).state.phase, 'cancelled');
  await noStaging(s);
  await absent(s.destination);
});

test('cancel interrupts partial body stream, concurrent downloads reject, and retry has a new generation', async (t) => {
  let cancelBody = 0, started;
  const stalled = new Promise((resolve) => { started = resolve; });
  let hang = true;
  const s = await setup(t, { transport: async (url, init, f) => {
    if (url === DESCRIPTOR) return response(Buffer.from(JSON.stringify(f.descriptor)));
    if (!hang) return response(f.gzip);
    return new Response(new ReadableStream({
      start(controller) { controller.enqueue(f.gzip.subarray(0, 8)); started(); },
      cancel() { cancelBody++; }
    }));
  } });
  const work = s.service.download();
  await stalled;
  await assert.rejects(s.service.download(), /进行|下载/);
  s.service.cancel();
  await assert.rejects(work, { code: 'OFFLINE_RESOURCES_CANCELLED' });
  assert.equal(cancelBody, 1);
  await noStaging(s);
  await absent(s.destination);
  hang = false;
  assert.equal((await s.service.download()).available, true);
});

test('cancel during reader shutdown waits for shutdown before reopening and cannot activate stale work', async (t) => {
  let started, release, s;
  const entered = new Promise((resolve) => { started = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  s = await setup(t, { service: { beforeActivate: async () => {
    s.hooks.push('before-start'); started(); await held; s.hooks.push('before-end');
  } } });
  const work = s.service.download();
  // Attach immediately: the buggy early-abort path must not become an unhandled rejection.
  const outcome = work.then(() => null, (error) => error);
  await entered;
  s.service.cancel();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(s.hooks, ['before-start']);
  release();
  assert.equal((await outcome).code, 'OFFLINE_RESOURCES_CANCELLED');
  assert.deepEqual(s.hooks, ['before-start', 'before-end', 'after']);
  await absent(s.destination);
  await noStaging(s);
});

test('a failed reader reopen is attempted once and preserves the activated database', async (t) => {
  let count = 0;
  const s = await setup(t, { service: { afterActivate: async () => { count++; throw new Error('reopen failed'); } } });
  await assert.rejects(s.service.download(), /reopen failed/);
  assert.equal(count, 1);
  assert.equal((await s.service.info()).available, true);
  await noStaging(s);
});

test('total timeout interrupts a never-resolving transport and clears staging', async (t) => {
  const s = await setup(t, { transport: () => new Promise(() => {}), service: { timeoutMs: 40 } });
  await assert.rejects(s.service.download(), { code: 'OFFLINE_RESOURCES_TIMEOUT' });
  assert.equal((await s.service.info()).state.phase, 'error');
  await noStaging(s);
});

test('idle timeout interrupts a stalled response body', async (t) => {
  const s = await setup(t, { transport: async (url, init, f) => url === DESCRIPTOR
    ? response(Buffer.from(JSON.stringify(f.descriptor)))
    : new Response(new ReadableStream({ start(controller) { controller.enqueue(f.gzip.subarray(0, 8)); } })),
    service: { idleTimeoutMs: 40 }
  });
  await assert.rejects(s.service.download(), { code: 'OFFLINE_RESOURCES_TIMEOUT' });
  await noStaging(s);
  await absent(s.destination);
});

test('stream byte limits work without Content-Length and cancel the open body on rejection', async (t) => {
  let cancelled = 0, assetSignal;
  const s = await setup(t, { transport: async (url, init, f) => {
    if (url === DESCRIPTOR) return response(Buffer.from(JSON.stringify(f.descriptor)));
    assetSignal = init.signal;
    return new Response(new ReadableStream({
      start(controller) { controller.enqueue(Buffer.concat([f.gzip, Buffer.alloc(100)])); },
      cancel() { cancelled++; }
    }));
  } });
  await assert.rejects(s.service.download(), /超过/);
  assert.equal(cancelled, 1);
  assert.equal(assetSignal.aborted, true);
  await noStaging(s);
  await absent(s.destination);
});

test('header rejection cancels an unread response body', async (t) => {
  let cancelled = 0;
  const s = await setup(t, { transport: async (url, init, f) => {
    if (url === DESCRIPTOR) return response(Buffer.from(JSON.stringify(f.descriptor)));
    return new Response(new ReadableStream({ cancel() { cancelled++; } }), {
      headers: { 'content-length': String(f.gzip.length + 1) }
    });
  } });
  await assert.rejects(s.service.download(), /大小/);
  assert.equal(cancelled, 1);
  await noStaging(s);
});

test('unsafe redirects are refused before requesting their host', async (t) => {
  const s = await setup(t, { transport: async () => new Response(null, { status: 302, headers: { location: 'https://evil.test/payload' } }) });
  await assert.rejects(s.service.download(), /不安全/);
  assert.equal(s.calls.length, 1);
  await noStaging(s);
});

test('install path unavailable and insufficient staging budget fail without profile fallback', async (t) => {
  const s = await setup(t, { service: { maxStagingBytes: 100 } });
  await assert.rejects(s.service.download(), /空间|预算/);
  await noStaging(s);
  await absent(s.destination);
  const missing = createOfflineResources({ resourcesPath: path.join(s.root, 'missing'), fetch: async () => assert.fail('no fetch') });
  await assert.rejects(missing.download(), /安装|路径/);
  await absent(path.join(s.root, 'missing'));
});

test('write denial is reported before fetch and never falls back outside the installation', async (t) => {
  const s = await setup(t);
  const open = fs.open;
  fs.open = async (file, ...args) => {
    if (file === path.join(s.resourcesPath, '.acg-offline-lock'))
      throw Object.assign(new Error('permission denied'), { code: 'EACCES' });
    return open(file, ...args);
  };
  try { await assert.rejects(s.service.download(), /安装目录不可写/); } finally { fs.open = open; }
  assert.equal(s.calls.length, 0);
  assert.deepEqual(await fs.readdir(s.root), ['resources']);
  assert.deepEqual(await fs.readdir(s.resourcesPath), []);
});

test('foreign staging and lock files are never removed or reused', async (t) => {
  const s = await setup(t);
  const unknown = path.join(s.resourcesPath, '.acg-offline-foreign');
  await fs.mkdir(unknown);
  await fs.writeFile(path.join(unknown, 'keep'), 'keep');
  const lock = path.join(s.resourcesPath, '.acg-offline-lock');
  await fs.writeFile(lock, 'foreign');
  await assert.rejects(s.service.download());
  assert.equal(await fs.readFile(lock, 'utf8'), 'foreign');
  assert.equal(await fs.readFile(path.join(unknown, 'keep'), 'utf8'), 'keep');
  assert.equal(s.calls.length, 0);
});
