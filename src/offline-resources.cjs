'use strict';

const fs = require('node:fs/promises');
const { constants } = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Readable, Transform, Writable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { createGunzip } = require('node:zlib');
const { isDeepStrictEqual } = require('node:util');
const { fetchAsset } = require('./update-release.cjs');

const RELEASE = 'https://github.com/GXinnnnnn/ACG-album/releases/download/v1.2.4/';
const FILE_NAME = 'ACG-album-Offline-Resources-20261013.sqlite.gz';
const DESCRIPTOR_URL = RELEASE + 'ACG-album-Offline-Resources.json';
const MAX_DESCRIPTOR_BYTES = 128 * 1024;
const MAX_COMPRESSED_BYTES = 8 * 1024 ** 3;
const SQLITE_HEADER = Buffer.from('SQLite format 3\0');
const ORIGINAL_MANIFEST = {
  manifestVersion: 1,
  readerSchemaVersion: 1,
  variant: 'full',
  dataVersion: '2026-10-13.210353Z',
  bundled: true,
  database: 'subjects.sqlite',
  bytes: 4734013440,
  sha256: 'd4aea4e16c0b2aacf00c2947c66fb8d78428a4a9103f257f4f458e67c77787ff',
  counts: { subjects: 695909, characters: 223927, persons: 103653, indexedLinks: 4614852 },
  rawRecordsPreserved: true,
  source: {
    repository: 'https://github.com/bangumi/Archive',
    downloadUrl: 'https://github.com/bangumi/Archive/releases/download/archive/dump-2026-10-13.210353Z.zip',
    sha256: '19d12d42502fefeb4a2b14561cc978986a554320b06ca4bbf454d1830b101f90',
    archiveBytes: 445853444
  },
  attribution: 'Bangumi community / bangumi/Archive; see docs/LOCAL_SEARCH_DATA.md'
};
const LITE_BYTES = 1051807744;
const LITE_SHA256 = 'd627f0dd20120aa56c60298e286c6ab8dd0eb235e12b72368b9f56e396ca5b81';
const HEX = /^[a-f\d]{64}$/;
// SQLite can create these two bounded sidecars when opening an existing bundle.
// Newly staged bundles still contain only the three descriptor-owned files.
const knownExistingFiles = new Set(['subjects.sqlite', 'manifest.json', 'SOURCE.md', 'subjects.sqlite-wal', 'subjects.sqlite-shm']);

function failure(message, code = 'OFFLINE_RESOURCES_INVALID') {
  return Object.assign(new Error(message), { code });
}
function sameFile(a, b) {
  return a.dev === b.dev && a.ino === b.ino && a.isDirectory() === b.isDirectory();
}
function safeFile(stat) {
  return stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1;
}
function samePath(a, b) {
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}
async function maybeStat(file) {
  try { return await fs.lstat(file); } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}
// Checking every component also detects Windows directory junctions. realpath
// catches filesystem redirection that is not represented as a normal symlink.
async function directoryChain(directory) {
  const result = [];
  let current = path.parse(directory).root;
  const parts = directory.slice(current.length).split(path.sep).filter(Boolean);
  for (const part of [null, ...parts]) {
    if (part !== null) current = path.join(current, part);
    const stat = await fs.lstat(current);
    if (!stat.isDirectory() || stat.isSymbolicLink() || !samePath(await fs.realpath(current), current))
      throw failure('离线资料安装路径含链接或不是实际目录。');
    result.push({ file: current, stat });
  }
  return result;
}
async function assertChain(chain) {
  const latest = await directoryChain(chain.at(-1).file);
  if (latest.length !== chain.length || latest.some((entry, i) => !sameFile(entry.stat, chain[i].stat)))
    throw failure('离线资料安装路径已改变，请重试。');
}
async function openRegular(file, maxBytes, expectedSize, allowEmpty = false) {
  const stat = await fs.lstat(file);
  if (!safeFile(stat) || stat.size < (allowEmpty ? 0 : 1) || stat.size > maxBytes || (expectedSize !== undefined && stat.size !== expectedSize))
    throw failure('现有离线资料文件不是可读取的原始文件，或含链接。');
  const handle = await fs.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    const opened = await handle.stat();
    if (!safeFile(opened) || !sameFile(opened, stat) || opened.size !== stat.size)
      throw failure('离线资料文件已改变或含硬链接。');
    return handle;
  } catch (error) {
    await handle.close();
    throw error;
  }
}
function abortable(promise, signal, lateValue) {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const aborted = () => reject(signal.reason);
    signal.addEventListener('abort', aborted, { once: true });
    Promise.resolve(promise).then((value) => {
      signal.removeEventListener('abort', aborted);
      if (signal.aborted) {
        Promise.resolve(lateValue?.(value)).catch(() => {});
        reject(signal.reason);
      } else resolve(value);
    }, (error) => {
      signal.removeEventListener('abort', aborted);
      reject(error);
    });
  });
}
function limitedOption(value, fallback, name) {
  if (value === undefined) return fallback;
  if (!Number.isSafeInteger(value) || value <= 0 || value > fallback)
    throw failure(`离线资料 ${name} 参数无效。`);
  return value;
}

/**
 * No startup work or network: callers explicitly await info() / download().
 * notify receives snapshots; download rejects after publishing error/cancelled.
 * testOnlyFixtureContract.enabled is the explicit opt-in for small unit fixtures.
 */
function createOfflineResources({
  resourcesPath,
  fetch: transport = globalThis.fetch,
  notify = () => {},
  beforeActivate = async () => {},
  afterActivate = async () => {},
  descriptorUrl = DESCRIPTOR_URL,
  timeoutMs,
  idleTimeoutMs,
  maxStagingBytes,
  testOnlyFixtureContract
} = {}) {
  if (typeof resourcesPath !== 'string' || !path.isAbsolute(resourcesPath))
    throw failure('离线资料需要有效的应用安装目录。');
  const resources = path.resolve(resourcesPath);
  const destination = path.join(resources, 'local-index');
  const fixture = testOnlyFixtureContract?.enabled === true ? testOnlyFixtureContract : null;
  if (testOnlyFixtureContract !== undefined && !fixture)
    throw failure('测试资料合同必须显式启用。');
  const totalTimeout = limitedOption(timeoutMs, 30 * 60 * 1000, 'timeoutMs');
  const idleTimeout = limitedOption(idleTimeoutMs, 60 * 1000, 'idleTimeoutMs');
  const budget = limitedOption(maxStagingBytes, MAX_COMPRESSED_BYTES + ORIGINAL_MANIFEST.bytes + MAX_DESCRIPTOR_BYTES, 'maxStagingBytes');
  if (descriptorUrl !== DESCRIPTOR_URL && (!fixture || !/^https:\/\/github\.com\/GXinnnnnn\/ACG-album\/releases\/download\/v1\.2\.4\/[A-Za-z0-9.-]+\.json$/.test(descriptorUrl)))
    throw failure('离线资料清单必须使用固定的官方发布地址。');
  let state = { phase: 'idle', received: 0, total: 0, message: '', error: '' };
  let active = null, generation = 0;
  const snapshot = () => ({ ...state });
  function publish(patch, run) {
    if (run && active !== run) return snapshot();
    state = { ...state, ...patch };
    // UI listeners cannot break integrity verification or reader recovery.
    try { notify(snapshot()); } catch {}
    return snapshot();
  }
  function contract() {
    return fixture ? { bytes: fixture.uncompressedBytes, sha256: fixture.uncompressedSha256, manifest: fixture.indexManifest }
      : { bytes: ORIGINAL_MANIFEST.bytes, sha256: ORIGINAL_MANIFEST.sha256, manifest: ORIGINAL_MANIFEST };
  }
  function validManifest(value, forDownload = false) {
    const pin = contract();
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
      value.manifestVersion !== 1 || value.readerSchemaVersion !== 1 || value.bundled !== true ||
      value.database !== 'subjects.sqlite' || value.dataVersion !== '2026-10-13.210353Z' ||
      Object.hasOwn(value, 'files') || !Number.isSafeInteger(value.bytes) || value.bytes < 16 || !HEX.test(value.sha256)) return false;
    if (forDownload) return value.variant === 'full' && value.bytes === pin.bytes && value.sha256 === pin.sha256 && isDeepStrictEqual(value, pin.manifest);
    return (value.variant === 'full' && value.bytes === pin.bytes && value.sha256 === pin.sha256) ||
      (!fixture && value.variant === 'lite' && value.bytes === LITE_BYTES && value.sha256 === LITE_SHA256);
  }
  function validateDescriptor(value) {
    const pin = contract();
    if (!value || value.format !== 'acg-album-offline-resources' || value.version !== 1 || value.compression !== 'gzip' ||
      value.fileName !== FILE_NAME || value.url !== RELEASE + FILE_NAME ||
      !Number.isSafeInteger(value.bytes) || value.bytes <= 0 || value.bytes > MAX_COMPRESSED_BYTES || !HEX.test(value.sha256) ||
      !Number.isSafeInteger(pin.bytes) || pin.bytes < 16 || !HEX.test(pin.sha256) ||
      value.uncompressedBytes !== pin.bytes || value.uncompressedSha256 !== pin.sha256 || !validManifest(value.indexManifest, true) ||
      typeof value.sourceText !== 'string' || !value.sourceText.trim() || Buffer.byteLength(value.sourceText) > 64 * 1024 || value.sourceText.includes('\0'))
      throw failure('离线资料清单与原始 schema 1 完整资料不符。');
    return value;
  }
  async function inspect() {
    const chain = await directoryChain(resources);
    const item = await maybeStat(destination);
    if (!item) return { chain, available: false };
    if (!item.isDirectory() || item.isSymbolicLink() || !samePath(await fs.realpath(destination), destination))
      throw failure('现有离线资料路径含链接或不是实际目录。');
    const children = await fs.readdir(destination);
    if (children.some((name) => !knownExistingFiles.has(name)) || !children.includes('manifest.json') || !children.includes('subjects.sqlite'))
      throw failure('现有 local-index 含未知或不完整资料，无法覆盖。');
    const manifestFile = await openRegular(path.join(destination, 'manifest.json'), 64 * 1024);
    let manifest;
    try { manifest = JSON.parse(await manifestFile.readFile('utf8')); } finally { await manifestFile.close(); }
    if (!validManifest(manifest)) throw failure('现有 local-index 清单不是已知原始资料，无法覆盖。');
    const database = await openRegular(path.join(destination, 'subjects.sqlite'), manifest.bytes, manifest.bytes);
    try {
      const header = Buffer.alloc(16);
      const { bytesRead } = await database.read(header, 0, 16, 0);
      if (bytesRead !== 16 || !header.equals(SQLITE_HEADER)) throw failure('现有资料 SQLite 文件头无效。');
    } finally { await database.close(); }
    if (children.includes('SOURCE.md')) {
      const source = await openRegular(path.join(destination, 'SOURCE.md'), 128 * 1024);
      try { await source.readFile(); } finally { await source.close(); }
    }
    for (const [name, maximum] of [['subjects.sqlite-wal', 0], ['subjects.sqlite-shm', 32768]]) {
      if (!children.includes(name)) continue;
      const sidecar = await openRegular(path.join(destination, name), maximum, undefined, true);
      try {
        const before = await sidecar.stat();
        if (before.size !== 0 && before.size !== maximum) throw failure('现有 SQLite 辅助文件大小无效。');
        // One bounded read checks readability without following a growing sidecar.
        const { bytesRead } = await sidecar.read(Buffer.alloc(maximum + 1), 0, maximum + 1, 0);
        const after = await sidecar.stat();
        if (bytesRead !== before.size || after.size !== before.size)
          throw failure('现有 SQLite 辅助文件已改变或大小无效。');
      } finally { await sidecar.close(); }
    }
    await assertChain(chain);
    if (!sameFile(item, await fs.lstat(destination))) throw failure('现有离线资料路径已改变。');
    return { chain, available: true };
  }
  async function info() {
    try {
      const result = await inspect();
      if (!active && result.available) state = { ...state, phase: 'complete', message: '离线资料已完整安装。', error: '' };
      return { available: result.available, destination, state: snapshot() };
    } catch (error) {
      if (!active) state = { ...state, phase: 'error', message: '无法使用现有离线资料。', error: error.message };
      return { available: false, destination, state: snapshot() };
    }
  }
  async function download() {
    if (active) throw failure('离线资料下载正在进行。', 'OFFLINE_RESOURCES_BUSY');
    const run = { generation: ++generation, controller: new AbortController(), committed: false };
    active = run;
    const signal = run.controller.signal;
    let timer, idleTimer, chain, stage, lock, readersAttempted = false, readersRestored = false;
    const owned = new Map(), responses = new Set();
    const check = () => {
      signal.throwIfAborted();
      if (active !== run || generation !== run.generation) throw failure('离线资料任务已失效。');
    };
    const touch = () => {
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => run.controller.abort(failure('离线资料下载长时间无响应，请重试。', 'OFFLINE_RESOURCES_TIMEOUT')), idleTimeout);
    };
    const markOwned = async (file) => {
      const stat = await fs.lstat(file);
      if (stat.isSymbolicLink() || (!stat.isDirectory() && !safeFile(stat))) throw failure('离线资料暂存路径含链接。');
      owned.set(file, stat);
      return stat;
    };
    const assertOwned = async (file) => {
      const stat = await fs.lstat(file);
      if (!owned.has(file) || !sameFile(stat, owned.get(file)) || stat.isSymbolicLink() || (!stat.isDirectory() && !safeFile(stat)))
        throw failure('离线资料暂存路径已改变或含链接。');
    };
    const createFile = async (file) => {
      await assertChain(chain);
      await assertOwned(path.dirname(file));
      const handle = await fs.open(file, 'wx', 0o600);
      try {
        const stat = await markOwned(file);
        if (!sameFile(stat, await handle.stat())) throw failure('离线资料暂存文件已改变。');
        return handle;
      } catch (error) { await handle.close(); throw error; }
    };
    // Never recursive-remove a pathname just because it has our prefix. Validate
    // the identities and the complete child allowlist before deleting anything.
    const cleanup = async () => {
      if (!chain) return;
      try {
        await assertChain(chain);
        const entries = [...owned].sort((a, b) => b[0].length - a[0].length);
        for (const [file, original] of entries) {
          const stat = await maybeStat(file);
          if (!stat) continue;
          if (!sameFile(stat, original) || stat.isSymbolicLink() || (!stat.isDirectory() && !safeFile(stat))) return;
          if (stat.isDirectory()) {
            for (const name of await fs.readdir(file)) if (!owned.has(path.join(file, name))) return;
          }
        }
        for (const [file, stat] of entries) {
          await assertChain(chain);
          if (!await maybeStat(file)) continue;
          await assertOwned(file);
          if (stat.isDirectory()) await fs.rmdir(file); else await fs.unlink(file);
        }
      } catch { /* Uncertain ownership is left untouched for manual inspection. */ }
    };
    const streamBody = (response) => {
      if (!response.body || typeof response.body.getReader !== 'function') throw failure('离线资料服务器未提供可流式读取的内容。');
      const encoding = response.headers?.get('content-encoding');
      if (encoding && encoding !== 'identity') throw failure('离线资料传输编码无效。');
      return Readable.fromWeb(response.body);
    };
    const fetchResponse = async (url) => {
      check(); touch();
      const response = await abortable(fetchAsset(transport, url, signal), signal, (late) => late.body?.cancel());
      responses.add(response);
      check(); touch();
      if (response.url) {
        const final = new URL(response.url);
        if (final.protocol !== 'https:' || final.username || final.password || final.port || final.hash ||
          !['github.com', 'release-assets.githubusercontent.com', 'objects.githubusercontent.com'].includes(final.hostname)) {
          await response.body?.cancel();
          throw failure('离线资料下载重定向不安全。');
        }
      }
      return response;
    };
    const checkLength = (response, maximum, exact = false) => {
      const length = response.headers?.get('content-length');
      if (length !== null && length !== undefined && (!/^\d+$/.test(length) || !Number.isSafeInteger(Number(length)) || Number(length) > maximum || (exact && Number(length) !== maximum)))
        throw failure('离线资料下载大小与清单不符。');
    };
    const writeStream = (handle) => new Writable({
      write(chunk, encoding, callback) { handle.writeFile(chunk).then(() => callback(), callback); }
    });
    try {
      let current;
      try { current = await inspect(); } catch (error) {
        if (error.code === 'ENOENT') throw failure('应用安装路径不存在或不可写，无法安装离线资料。');
        throw error;
      }
      chain = current.chain;
      if (current.available) {
        publish({ phase: 'complete', message: '离线资料已完整安装。', error: '' }, run);
        return { available: true, destination, state: snapshot() };
      }
      check();
      await assertChain(chain);
      lock = path.join(resources, '.acg-offline-lock');
      let lockFile;
      try { lockFile = await fs.open(lock, 'wx', 0o600); } catch (error) {
        throw failure(error.code === 'EEXIST' ? '离线资料安装锁已存在，请确认没有其他安装任务。' : '应用安装目录不可写，请使用有写入权限的安装位置。');
      }
      try { await markOwned(lock); } finally { await lockFile.close(); }
      try { stage = await fs.mkdtemp(path.join(resources, '.acg-offline-')); } catch {
        throw failure('应用安装目录不可写，无法暂存离线资料。');
      }
      await markOwned(stage);
      timer = setTimeout(() => run.controller.abort(failure('离线资料下载超时，请重试。', 'OFFLINE_RESOURCES_TIMEOUT')), totalTimeout);
      publish({ phase: 'downloading', received: 0, total: 0, message: '正在获取离线资料。', error: '' }, run);
      check();
      const descriptorResponse = await fetchResponse(descriptorUrl);
      checkLength(descriptorResponse, MAX_DESCRIPTOR_BYTES);
      const chunks = [];
      let descriptorBytes = 0;
      await pipeline(streamBody(descriptorResponse), new Writable({
        write(chunk, encoding, callback) {
          touch(); descriptorBytes += chunk.length;
          if (descriptorBytes > MAX_DESCRIPTOR_BYTES) callback(failure('离线资料清单超过 128 KiB 限制。'));
          else { chunks.push(chunk); callback(); }
        }
      }), { signal });
      check();
      const descriptor = validateDescriptor(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      if (descriptor.bytes + descriptor.uncompressedBytes + descriptorBytes > budget) throw failure('离线资料暂存空间预算不足。');
      const space = await fs.statfs(resources);
      if (space.bavail * space.bsize < descriptor.bytes + descriptor.uncompressedBytes + descriptorBytes)
        throw failure('应用安装目录剩余空间不足，无法安装离线资料。');
      check();
      const compressed = path.join(stage, 'payload.gz');
      const compressedFile = await createFile(compressed);
      let received = 0;
      const hash = crypto.createHash('sha256');
      publish({ total: descriptor.bytes }, run);
      try {
        const response = await fetchResponse(descriptor.url);
        checkLength(response, descriptor.bytes, true);
        await pipeline(streamBody(response), new Transform({
          transform(chunk, encoding, callback) {
            try {
              check(); touch(); received += chunk.length;
              if (received > descriptor.bytes) throw failure('离线资料压缩内容超过清单大小。');
              hash.update(chunk);
              publish({ received }, run);
              callback(null, chunk);
            } catch (error) { callback(error); }
          }
        }), writeStream(compressedFile), { signal });
        check();
        publish({ phase: 'verifying', received, message: '正在校验并展开离线资料。' }, run);
        if (received !== descriptor.bytes || hash.digest('hex') !== descriptor.sha256)
          throw failure('离线资料压缩文件大小或 SHA-256 校验失败。');
      } finally { await compressedFile.close(); }
      check(); clearTimeout(idleTimer);
      await assertChain(chain);
      await assertOwned(stage);
      const index = path.join(stage, 'index');
      await fs.mkdir(index);
      await markOwned(index);
      const databaseFile = await createFile(path.join(index, 'subjects.sqlite'));
      const input = await openRegular(compressed, descriptor.bytes, descriptor.bytes);
      let decoded = 0, header = Buffer.alloc(0);
      const decodedHash = crypto.createHash('sha256');
      try {
        await assertOwned(compressed);
        await pipeline(input.createReadStream({ autoClose: false }), createGunzip(), new Transform({
          transform(chunk, encoding, callback) {
            try {
              check(); decoded += chunk.length;
              if (decoded > descriptor.uncompressedBytes) throw failure('离线资料展开内容超过原始大小限制。');
              decodedHash.update(chunk);
              if (header.length < 16) header = Buffer.concat([header, chunk.subarray(0, 16 - header.length)]);
              callback(null, chunk);
            } catch (error) { callback(error); }
          }
        }), writeStream(databaseFile), { signal });
        check();
        if (decoded !== descriptor.uncompressedBytes || decodedHash.digest('hex') !== descriptor.uncompressedSha256 || !header.equals(SQLITE_HEADER))
          throw failure('离线资料原始数据库大小、SHA-256 或 SQLite 文件头校验失败。');
        await databaseFile.sync();
      } finally { await input.close(); await databaseFile.close(); }
      for (const [name, contents] of [['manifest.json', JSON.stringify(descriptor.indexManifest, null, 2) + '\n'], ['SOURCE.md', descriptor.sourceText]]) {
        check();
        const file = await createFile(path.join(index, name));
        try { await file.writeFile(contents, 'utf8'); await file.sync(); } finally { await file.close(); }
      }
      check();
      await assertChain(chain);
      for (const file of owned.keys()) await assertOwned(file);
      if (await maybeStat(destination)) throw failure('现有 local-index 已存在，无法覆盖。');
      const sealed = new Map();
      const stamp = (stat) => `${stat.dev}:${stat.ino}:${stat.size}:${stat.mtimeNs}:${stat.ctimeNs}:${stat.nlink}`;
      for (const file of owned.keys()) sealed.set(file, stamp(await fs.lstat(file, { bigint: true })));
      publish({ phase: 'installing', message: '正在启用离线资料。' }, run);
      check();
      readersAttempted = true;
      // Shutdown is a lifecycle barrier: cancellation must wait for it to settle
      // before reopening, otherwise a late close could undo reader recovery.
      await beforeActivate();
      check();
      await assertChain(chain);
      for (const file of owned.keys()) {
        await assertOwned(file);
        if (stamp(await fs.lstat(file, { bigint: true })) !== sealed.get(file))
          throw failure('已校验的离线资料暂存内容已改变。');
      }
      if (await maybeStat(destination)) throw failure('现有 local-index 已存在，无法覆盖。');
      check();
      await fs.rename(index, destination);
      run.committed = true;
      // The activated directory is no longer staging and is never cleanup-owned.
      for (const file of [...owned.keys()]) if (file === index || file.startsWith(index + path.sep)) owned.delete(file);
      readersRestored = true;
      await afterActivate();
      publish({ phase: 'complete', message: '离线资料已完整安装。', error: '' }, run);
      return { available: true, destination, state: snapshot() };
    } catch (error) {
      let problem = signal.aborted && !run.committed ? signal.reason : error;
      run.controller.abort(problem);
      if (readersAttempted && !readersRestored) {
        // Even a partially failing shutdown must give the reader a chance to reopen.
        readersRestored = true;
        try { await afterActivate(); } catch (reopenError) {
          problem = failure(`${problem.message}；重新打开离线资料失败：${reopenError.message}`);
        }
      }
      const cancelled = problem.code === 'OFFLINE_RESOURCES_CANCELLED';
      publish({ phase: cancelled ? 'cancelled' : 'error', message: cancelled ? '离线资料下载已取消。' : '离线资料安装失败。', error: problem.message || String(problem) }, run);
      throw problem;
    } finally {
      clearTimeout(timer); clearTimeout(idleTimer);
      for (const response of responses) {
        if (response.body && !response.body.locked) response.body.cancel().catch(() => {});
      }
      await cleanup();
      if (active === run) active = null;
    }
  }
  function cancel() {
    if (active && !active.committed) active.controller.abort(failure('离线资料下载已取消。', 'OFFLINE_RESOURCES_CANCELLED'));
    return snapshot();
  }
  return { info, download, cancel };
}

module.exports = { createOfflineResources };
