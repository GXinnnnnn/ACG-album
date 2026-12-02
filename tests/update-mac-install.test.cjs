'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { installationPlan } = require('../src/update-mac-install.cjs');

function options(overrides = {}) {
  return {
    executable: '/Applications/ACG-album.app/Contents/MacOS/ACG-album',
    dataDirectory: '/Users/album/library',
    userData: '/Users/album/profile',
    installer: '/Users/album/download/update-Full-universal.dmg',
    temporaryDirectory: '/private/tmp',
    protectedPaths: ['/Users/album/photos', '/Users/album/wallpapers'],
    sha256: 'a'.repeat(64),
    parentPid: 1234,
    edition: 'full',
    version: '1.1.2',
    repository: 'GXinnnnnn/ACG-album',
    platform: 'darwin',
    packaged: true,
    testMode: false,
    ...overrides
  };
}

test('Mac plan preserves original external profile and accepts only the Full DMG contract', () => {
  const plan = installationPlan(options());
  assert.equal(plan.directory, '/Applications/ACG-album.app');
  assert.equal(plan.identifier, 'local.acg.album');
  assert.equal(plan.dataDirectory, '/Users/album/library');
  assert.equal(plan.userData, '/Users/album/profile');
  assert.equal(plan.repository, 'GXinnnnnn/ACG-album');
  assert.deepEqual(plan.protectedPaths, options().protectedPaths);
  for (const change of [
    { platform: 'win32' },
    { packaged: false },
    { testMode: true },
    { edition: 'lite' },
    { mode: 'runtime' },
    { repository: '../foreign' },
    { version: '1.2' },
    { parentPid: 0 },
    { sha256: 'bad' },
    { executable: '/Applications/Other.app/Contents/MacOS/ACG-album' },
    { executable: '/Applications/ACG-album.app/Contents/MacOS/other' },
    { installer: '/Users/album/update.zip' },
    { userData: '/Users/album/../profile' },
    { userData: '/Applications/ACG-album.app/profile' },
    { dataDirectory: '/Applications' },
    { protectedPaths: ['/Applications/ACG-album.app/photos'] },
    { protectedPaths: ['/'] },
    { temporaryDirectory: '/Applications/ACG-album.app/tmp' },
    { installer: '/Applications/ACG-album.app/update.dmg' }
  ])
    assert.throws(() => installationPlan(options(change)), undefined, JSON.stringify(change));
});

const nativeFs = require('node:fs/promises');
const nativePath = require('node:path');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { EventEmitter } = require('node:events');
const {
  preflightInstallation,
  runInstallation,
  launchInstaller,
  verifyBundle
} = require('../src/update-mac-install.cjs');

function fatExecutable({
  little = false,
  wide = false,
  cpus = [0x01000007, 0x0100000c],
  version = '1.1.2'
} = {}) {
  const order = little ? 'LE' : 'BE';
  const entry = wide ? 32 : 20;
  const start = Math.ceil((8 + entry * cpus.length) / 16) * 16;
  const bytes = Buffer.alloc(start + 32 * cpus.length);
  const write32 = (value, offset) => bytes['writeUInt32' + order](value, offset);
  write32(wide ? 0xcafebabf : 0xcafebabe, 0);
  write32(cpus.length, 4);
  for (const [i, cpu] of cpus.entries()) {
    const row = 8 + i * entry;
    const offset = start + 32 * i;
    write32(cpu, row);
    write32(cpu === 0x01000007 ? 3 : 0, row + 4);
    if (wide) {
      bytes['writeBigUInt64' + order](BigInt(offset), row + 8);
      bytes['writeBigUInt64' + order](32n, row + 16);
    } else {
      write32(offset, row + 8);
      write32(32, row + 12);
    }
    write32(4, row + (wide ? 24 : 16));
    bytes.writeUInt32LE(0xfeedfacf, offset);
    bytes.writeUInt32LE(cpu, offset + 4);
    bytes.writeUInt32LE(cpu === 0x01000007 ? 3 : 0, offset + 8);
    bytes.writeUInt32LE(2, offset + 12); // Minimal MH_EXECUTE slice header.
  }
  return Buffer.concat([bytes, Buffer.from('\n' + version)]);
}

async function fixture(t, changes = {}) {
  // macOS tmpdir may use /var while realpath returns /private/var.
  const root = await nativeFs.realpath(
    await nativeFs.mkdtemp(nativePath.join(os.tmpdir(), 'acg-mac-install-test-'))
  );
  // Only this invocation's explicitly created fixture is removed.
  t.after(() => nativeFs.rm(root, { recursive: true, force: true }));
  const real = (value) => {
    assert.ok(value === '/fixture' || value.startsWith('/fixture/'), value);
    return nativePath.join(root, ...value.slice('/fixture'.length).split('/').filter(Boolean));
  };
  const virtual = (value) =>
    '/fixture/' + nativePath.relative(root, value).split(nativePath.sep).join('/');
  const app = '/fixture/Applications/ACG-album.app';
  const opt = options({
    executable: app + '/Contents/MacOS/ACG-album',
    dataDirectory: '/fixture/library',
    userData: '/fixture/profile',
    installer: '/fixture/download/verified.dmg',
    temporaryDirectory: '/fixture/temp',
    protectedPaths: ['/fixture/media', '/fixture/wallpapers'],
    ...changes
  });
  const f = { root, real, virtual, opt, app, commands: [], spawns: [], fail: '' };
  async function bundle(destination, version) {
    await nativeFs.mkdir(real(destination + '/Contents/MacOS'), { recursive: true });
    await nativeFs.mkdir(real(destination + '/Contents/Resources/local-index'), {
      recursive: true
    });
    await nativeFs.writeFile(
      real(destination + '/Contents/Info.plist'),
      JSON.stringify({
        CFBundleIdentifier: 'local.acg.album',
        CFBundleShortVersionString: version,
        CFBundleExecutable: 'ACG-album'
      })
    );
    await nativeFs.writeFile(
      real(destination + '/Contents/MacOS/ACG-album'),
      fatExecutable({ version })
    );
    await nativeFs.chmod(real(destination + '/Contents/MacOS/ACG-album'), 0o755);
    const database = Buffer.alloc(512);
    database.write('SQLite format 3\0');
    database.writeUInt16BE(512, 16);
    database[18] = 1;
    database[19] = 1;
    await nativeFs.writeFile(
      real(destination + '/Contents/Resources/local-index/manifest.json'),
      JSON.stringify({
        manifestVersion: 1,
        bundled: true,
        variant: 'full',
        database: 'subjects.sqlite',
        dataVersion: 'fixture-full-v1',
        readerSchemaVersion: 1,
        bytes: database.length,
        sha256: createHash('sha256').update(database).digest('hex')
      })
    );
    await nativeFs.writeFile(
      real(destination + '/Contents/Resources/local-index/subjects.sqlite'),
      database
    );
  }
  for (const dir of [
    '/fixture/Applications',
    '/fixture/download',
    '/fixture/temp',
    '/fixture/library',
    '/fixture/profile',
    '/fixture/media',
    '/fixture/wallpapers'
  ])
    await nativeFs.mkdir(real(dir), { recursive: true });
  for (const dir of ['library', 'profile', 'media', 'wallpapers'])
    await nativeFs.writeFile(real('/fixture/' + dir + '/sentinel'), dir + '-unchanged');
  await bundle(app, '1.1.1');
  await bundle('/fixture/payload/ACG-album.app', '1.1.2');
  await nativeFs.writeFile(real(opt.installer), 'verified complete DMG bytes');
  opt.sha256 = createHash('sha256').update('verified complete DMG bytes').digest('hex');
  const fileSystem = {};
  for (const method of [
    'lstat',
    'access',
    'open',
    'readFile',
    'writeFile',
    'readdir',
    'readlink',
    'chmod',
    'mkdir'
  ])
    fileSystem[method] = (value, ...args) => nativeFs[method](real(value), ...args);
  // Ancestor checks include the virtual filesystem's root.
  fileSystem.lstat = (value, ...args) =>
    nativeFs.lstat(value === '/' || value === '/fixture' ? root : real(value), ...args);
  fileSystem.access = async (value, ...args) => {
    if (f.fail === 'unwritable' && value === '/fixture/Applications') {
      const error = new Error('access denied');
      error.code = 'EACCES';
      throw error;
    }
    return nativeFs.access(real(value), ...args);
  };
  fileSystem.realpath = async (value) => virtual(await nativeFs.realpath(real(value)));
  fileSystem.mkdtemp = async (value) => virtual(await nativeFs.mkdtemp(real(value)));
  fileSystem.rename = async (source, destination) => {
    if (f.fail === 'backup' && source === app) throw new Error('backup failed');
    if (
      destination === app &&
      source.endsWith('/incoming.app') &&
      ['activation', 'rollback'].includes(f.fail)
    )
      throw new Error('activation rename failed');
    if (destination === app && source.endsWith('/backup.app') && f.fail === 'rollback')
      throw new Error('restoration rename failed');
    // Emulate POSIX directory replacement on Windows, only for the empty app
    // reservation checked by production immediately before its atomic rename.
    if (destination === app) {
      try {
        await nativeFs.rmdir(real(destination));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    }
    await nativeFs.rename(real(source), real(destination));
    if (f.fail === 'reserve-collision' && source === app && destination.endsWith('/backup.app')) {
      await nativeFs.mkdir(real(app));
      await nativeFs.writeFile(real(app + '/unrelated'), 'never overwrite me');
    }
  };
  f.deps = {
    fileSystem,
    waitForParent: async () => {
      if (f.fail === 'parent') throw new Error('parent did not exit');
    },
    runCommand: async (command, args) => {
      f.commands.push([command, [...args]]);
      if (command === '/usr/bin/plutil') {
        const values = JSON.parse(await nativeFs.readFile(real(args.at(-1)), 'utf8'));
        return values[args[1]];
      }
      if (command === '/usr/bin/codesign') {
        if (f.fail === 'signature' && args.at(-1).includes('acg-album-mount-'))
          throw new Error('invalid signature');
        return '';
      }
      if (command === '/usr/bin/hdiutil') {
        if (args[0] === 'attach') {
          const mount = args[args.indexOf('-mountpoint') + 1];
          await nativeFs.cp(
            real('/fixture/payload/ACG-album.app'),
            real(mount + '/ACG-album.app'),
            { recursive: true }
          );
          if (f.fail === 'arch')
            await nativeFs.writeFile(
              real(mount + '/ACG-album.app/Contents/MacOS/ACG-album'),
              fatExecutable({ cpus: [0x0100000c] })
            );
          if (f.fail === 'attach') throw new Error('attach failed after mount');
        } else if (f.fail === 'detach') throw new Error('detach failed');
        return '';
      }
      if (command === '/usr/bin/ditto') {
        f.payloadCopies = (f.payloadCopies || 0) + 1;
        if (f.copyBudget && f.payloadCopies > f.copyBudget)
          throw Object.assign(new Error('ENOSPC: no capacity for another Full payload'), {
            code: 'ENOSPC'
          });
        for (const name of await nativeFs.readdir(real(args[0])))
          await nativeFs.cp(
            nativePath.join(real(args[0]), name),
            nativePath.join(real(args[1]), name),
            { recursive: true, force: false, errorOnExist: true }
          );
        return '';
      }
      throw new Error('Unexpected command ' + command);
    },
    spawnProcess: (executable, args, spawnOptions) => {
      const child = new EventEmitter();
      child.unref = () => {
        child.unreferenced = true;
      };
      child.kill = () => {
        child.killed = true;
      };
      f.spawns.push({ executable, args, options: spawnOptions, child });
      queueMicrotask(() => {
        if (f.fail === 'restart' && f.spawns.length === 1)
          child.emit('error', new Error('restart failed'));
        else {
          child.emit('spawn');
          if (args[1] === '--apply-mac-update' && f.fail !== 'ready')
            nativeFs
              .writeFile(
                real(nativePath.posix.join(nativePath.posix.dirname(args[2]), 'ready')),
                'ready'
              )
              .catch(() => {});
        }
      });
      return child;
    }
  };
  f.bundle = bundle;
  f.read = async (value) => {
    const bytes = await nativeFs.readFile(real(value));
    return value.endsWith('/Contents/MacOS/ACG-album')
      ? bytes.subarray(bytes.lastIndexOf(10) + 1).toString('utf8')
      : bytes.toString('utf8');
  };
  f.assertPreserved = async () => {
    for (const dir of ['library', 'profile', 'media', 'wallpapers'])
      assert.equal(await f.read('/fixture/' + dir + '/sentinel'), dir + '-unchanged');
    assert.equal(await f.read(opt.installer), 'verified complete DMG bytes');
  };
  return f;
}

async function helperRuntime(f, { electron = true, missingOriginal = false } = {}) {
  const source = await nativeFs.readFile(
    nativePath.join(__dirname, '../src/update-mac-install.cjs'),
    'utf8'
  );
  const filename = '/fixture/parent-source.asar/src/update-mac-install.cjs';
  const state = { virtualCalls: [], physicalCalls: [], originalRequires: 0 };
  const runtimeProcess = { ...process, versions: { ...process.versions } };
  Object.defineProperty(runtimeProcess, 'noAsar', {
    get: () => false,
    set() {
      throw new Error('The importer must never change process.noAsar');
    }
  });
  if (electron) runtimeProcess.versions.electron = '40.10.6';
  else delete runtimeProcess.versions.electron;
  const tracked = (target, calls) =>
    new Proxy(target, {
      get(object, method) {
        if (typeof object[method] !== 'function') return object[method];
        return (...args) => {
          calls.push([method, ...args]);
          return object[method](...args);
        };
      }
    });
  const virtualFs = new Proxy(
    {},
    {
      get(_object, method) {
        return (...args) => {
          state.virtualCalls.push([method, ...args]);
          if (method === 'readFile' && args[0] === filename) return Promise.resolve(source);
          if (!electron) return f.deps.fileSystem[method](...args);
          throw new Error(
            'Unexpected Electron-patched filesystem call: ' + String(method) + ' ' + args[0]
          );
        };
      }
    }
  );
  const module = { exports: {} };
  require('node:vm').runInNewContext(source, {
    module,
    __filename: filename,
    process: runtimeProcess,
    Buffer,
    setTimeout,
    clearTimeout,
    console,
    require(name) {
      if (name === 'node:fs/promises') return virtualFs;
      if (name === 'original-fs') {
        state.originalRequires++;
        if (missingOriginal) throw new Error('original-fs unavailable');
        return { promises: tracked(f.deps.fileSystem, state.physicalCalls) };
      }
      return require(name);
    }
  });
  const { fileSystem: _injected, ...deps } = f.deps;
  return { api: module.exports, state, process: runtimeProcess, source, filename, deps };
}

test('Electron verifyBundle uses the physical default without changing noAsar', async (t) => {
  const f = await fixture(t);
  const archive = f.app + '/Contents/Resources/app.asar';
  await nativeFs.writeFile(f.real(archive), 'synthetic archive marker');
  const runtime = await helperRuntime(f);
  await runtime.api.verifyBundle(f.app, '1.1.1', { runCommand: f.deps.runCommand });
  await runtime.api.assertNoLinkedAncestors(archive);
  assert.equal(await runtime.api.canonicalizePath(archive), archive);
  assert.ok(
    runtime.state.physicalCalls.some(([method, file]) => method === 'lstat' && file === archive)
  );
  assert.equal(runtime.state.originalRequires, 1);
  assert.deepEqual(runtime.state.virtualCalls, []);
  assert.equal(runtime.process.noAsar, false);
});

test('ASAR-internal helper source is copied virtually while launcher defaults stay physical', async (t) => {
  const f = await fixture(t);
  const runtime = await helperRuntime(f);
  const result = await runtime.api.launchInstaller(
    runtime.api.installationPlan(f.opt),
    runtime.deps
  );
  assert.equal(await f.read(result.staging + '/install.cjs'), runtime.source);
  assert.deepEqual(runtime.state.virtualCalls, [['readFile', runtime.filename, 'utf8']]);
  assert.ok(runtime.state.physicalCalls.some(([method]) => method === 'writeFile'));
  assert.equal(runtime.process.noAsar, false);
  await f.assertPreserved();
});

for (const rollback of [false, true]) {
  test(
    'direct installation keeps the physical default through ' +
      (rollback ? 'rollback' : 'activation'),
    async (t) => {
      const f = await fixture(t);
      for (const bundle of [f.app, '/fixture/payload/ACG-album.app'])
        await nativeFs.writeFile(
          f.real(bundle + '/Contents/Resources/app.asar'),
          'synthetic archive marker'
        );
      const runtime = await helperRuntime(f);
      if (rollback) f.fail = 'restart';
      const installation = runtime.api.runInstallation(
        runtime.api.installationPlan(f.opt),
        runtime.deps
      );
      if (rollback) await assert.rejects(installation, /restart failed/);
      else await installation;
      const archives = runtime.state.physicalCalls
        .filter(([method, file]) => method === 'lstat' && file.endsWith('/app.asar'))
        .map(([, file]) => file);
      assert.ok(archives.some((file) => file.includes('acg-album-mount-')));
      assert.ok(archives.some((file) => file.includes('/incoming.app/')));
      assert.ok(archives.includes(f.app + '/Contents/Resources/app.asar'));
      assert.equal(await f.read(f.opt.executable), rollback ? '1.1.1' : '1.1.2');
      assert.deepEqual(runtime.state.virtualCalls, []);
      assert.equal(runtime.state.originalRequires, 1);
      assert.equal(runtime.process.noAsar, false);
      await f.assertPreserved();
    }
  );
}

test('ordinary Node keeps its filesystem default without requesting original-fs', async (t) => {
  const f = await fixture(t);
  const runtime = await helperRuntime(f, { electron: false });
  await runtime.api.verifyBundle(f.app, '1.1.1', { runCommand: f.deps.runCommand });
  assert.ok(runtime.state.virtualCalls.length);
  assert.deepEqual(runtime.state.physicalCalls, []);
  assert.equal(runtime.state.originalRequires, 0);
  assert.equal(runtime.process.noAsar, false);
});

test('Electron original-fs failure cannot silently fall back to patched fs', async (t) => {
  const f = await fixture(t);
  await assert.rejects(helperRuntime(f, { missingOriginal: true }), /original-fs unavailable/);
});

test('explicit filesystem injection remains authoritative inside Electron', async (t) => {
  const f = await fixture(t);
  const runtime = await helperRuntime(f);
  await runtime.api.verifyBundle(f.app, '1.1.1', f.deps);
  assert.deepEqual(runtime.state.physicalCalls, []);
  assert.deepEqual(runtime.state.virtualCalls, []);
  assert.equal(runtime.process.noAsar, false);
});

const busyDetach = (changes = {}) =>
  Object.assign(new Error('hdiutil detach failed'), {
    code: 16,
    signal: null,
    killed: false,
    stdout: 'raw detach stdout\n',
    stderr: 'hdiutil: could not unmount disk2 - Resource busy\n',
    ...changes
  });
function detachScenario(f, results, { diagnosticsFail = false } = {}) {
  const original = f.deps.runCommand;
  const state = { calls: [], waits: [], records: [], probes: [], targetRenames: 0 };
  const rename = f.deps.fileSystem.rename;
  f.deps.fileSystem.rename = async (source, target) => {
    if (source === f.app || target === f.app) state.targetRenames++;
    return rename(source, target);
  };
  f.deps.wait = async (ms) => state.waits.push(ms);
  f.deps.recordDiagnostic = async (record) => {
    if (diagnosticsFail) throw new Error('diagnostic journal unavailable');
    state.records.push(record);
  };
  f.deps.runCommand = async (command, args, configuration) => {
    if (command === '/usr/bin/hdiutil' && args[0] === 'detach') {
      assert.equal(state.targetRenames, 0, 'Detach must complete before target replacement');
      state.calls.push({ command, args, configuration });
      assert.ok(results.length, 'No additional detach attempts are permitted');
      const result = results.shift();
      if (result instanceof Error) throw result;
      return result;
    }
    if (command === '/usr/sbin/lsof' || (command === '/usr/bin/hdiutil' && args[0] === 'info')) {
      state.probes.push({ command, args, configuration });
      if (diagnosticsFail) throw new Error('diagnostic command unavailable');
      return { stdout: 'raw owned-volume diagnostic\n', stderr: 'raw diagnostic warning\n' };
    }
    return original(command, args, configuration);
  };
  return state;
}

for (const busyCount of [1, 2]) {
  test(`owned-volume busy retries ${busyCount} times and activates only after detach succeeds`, async (t) => {
    const f = await fixture(t);
    const state = detachScenario(f, [
      ...Array.from({ length: busyCount }, (_, index) =>
        busyDetach(index ? { stderr: 'hdiutil: 卷忙\n' } : {})
      ),
      { stdout: 'disk2 ejected\n', stderr: '' }
    ]);
    await runInstallation(installationPlan(f.opt), f.deps);
    assert.equal(state.calls.length, busyCount + 1);
    assert.deepEqual(state.waits, [500, 1000].slice(0, busyCount));
    assert.equal(state.probes.length, 3, 'Only the first busy result collects bounded probes');
    for (const { command, args, configuration } of state.probes) {
      assert.ok(command === '/usr/sbin/lsof' || command === '/usr/bin/hdiutil');
      assert.equal(configuration.timeoutMs, 2000);
      assert.equal(configuration.raw, true);
      assert.equal(args.includes('-force'), false);
      assert.equal(args.includes('ps'), false);
    }
    assert.deepEqual(state.probes[0].args, ['-nP', '-F0pcftn', '+f', '--', state.calls[0].args[1]]);
    assert.deepEqual(state.probes[1].args, [
      '-nP',
      '-a',
      '-p',
      String(process.pid),
      '-d',
      'cwd,txt',
      '-F0pcftn'
    ]);
    assert.deepEqual(state.probes[2].args, ['info', '-plist']);
    const attempts = state.records.filter((record) => record.event === 'detach-attempt');
    assert.deepEqual(
      attempts.map((record) => record.code),
      [...Array(busyCount).fill(16), 0]
    );
    assert.equal(attempts[0].stderr, 'hdiutil: could not unmount disk2 - Resource busy\n');
    assert.equal(attempts[0].stdout, 'raw detach stdout\n');
    assert.equal(attempts.at(-1).stdout, 'disk2 ejected\n');
    assert.equal(
      state.records.some((record) => 'env' in record || 'environment' in record),
      false
    );
    await f.assertPreserved();
  });
}

test('busy exhaustion shares one three-attempt budget with finally and preserves the original', async (t) => {
  const f = await fixture(t);
  const inode = (await nativeFs.lstat(f.real(f.app), { bigint: true })).ino;
  const last = busyDetach();
  const state = detachScenario(f, [busyDetach(), busyDetach(), last]);
  await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), (error) => error === last);
  assert.equal(state.calls.length, 3);
  assert.deepEqual(state.waits, [500, 1000]);
  assert.equal(state.targetRenames, 0);
  assert.equal((await nativeFs.lstat(f.real(f.app), { bigint: true })).ino, inode);
  assert.equal(await f.read(f.opt.executable), '1.1.1');
  for (const call of state.calls) assert.deepEqual(call.args, ['detach', state.calls[0].args[1]]);
  assert.ok((await nativeFs.lstat(f.real(state.calls[0].args[1]))).isDirectory());
  const workspace = (await nativeFs.readdir(f.real('/fixture/Applications'))).find((name) =>
    name.startsWith('.ACG-album-update-')
  );
  assert.ok(
    (
      await nativeFs.lstat(f.real('/fixture/Applications/' + workspace + '/incoming.app'))
    ).isDirectory()
  );
  await f.assertPreserved();
});

for (const changes of [
  { stderr: 'hdiutil: permission denied\n' },
  { code: null, signal: 'SIGTERM', killed: true },
  { signal: 'SIGTERM' },
  { killed: true },
  { code: 'ENOENT' },
  { code: '16' },
  { code: undefined },
  { code: 0 },
  { signal: undefined },
  { stderr: '', message: 'Resource busy appears only in the message' }
]) {
  test('non-retryable detach preserves the exact error: ' + JSON.stringify(changes), async (t) => {
    const f = await fixture(t);
    const failure = busyDetach(changes);
    const state = detachScenario(f, [failure]);
    await assert.rejects(
      runInstallation(installationPlan(f.opt), f.deps),
      (error) => error === failure
    );
    assert.equal(state.calls.length, 1);
    assert.deepEqual(state.waits, []);
    assert.equal(state.probes.length, 0);
    assert.equal(state.targetRenames, 0);
    await f.assertPreserved();
  });
}

for (const phase of ['signature', 'copy', 'hash']) {
  test('work failure and exhausted cleanup preserve both original errors: ' + phase, async (t) => {
    const f = await fixture(t);
    const work = new Error('original source ' + phase + ' failure');
    const last = busyDetach();
    const state = detachScenario(f, [busyDetach(), busyDetach(), last]);
    const run = f.deps.runCommand;
    f.deps.runCommand = async (command, args, configuration) => {
      if (
        phase === 'signature' &&
        command === '/usr/bin/codesign' &&
        args.at(-1).includes('acg-album-mount-')
      )
        throw work;
      if (phase === 'copy' && command === '/usr/bin/ditto') throw work;
      return run(command, args, configuration);
    };
    const open = f.deps.fileSystem.open;
    f.deps.fileSystem.open = (file, ...args) => {
      if (
        phase === 'hash' &&
        file.includes('acg-album-mount-') &&
        file.endsWith('/subjects.sqlite')
      )
        throw work;
      return open(file, ...args);
    };
    await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), (error) => {
      assert.ok(error instanceof AggregateError);
      assert.equal(error.cause, work);
      assert.deepEqual(error.errors, [work, last]);
      return true;
    });
    assert.equal(state.calls.length, 3);
    assert.equal(state.targetRenames, 0);
    await f.assertPreserved();
  });
}

for (const succeeds of [false, true]) {
  test('diagnostic failures cannot change busy retry outcome: ' + succeeds, async (t) => {
    const f = await fixture(t);
    const last = busyDetach();
    const state = detachScenario(
      f,
      succeeds ? [busyDetach(), 'detached\n'] : [busyDetach(), busyDetach(), last],
      { diagnosticsFail: true }
    );
    if (succeeds) await runInstallation(installationPlan(f.opt), f.deps);
    else
      await assert.rejects(
        runInstallation(installationPlan(f.opt), f.deps),
        (error) => error === last
      );
    assert.equal(state.calls.length, succeeds ? 2 : 3);
    assert.equal(state.probes.length, 3);
    await f.assertPreserved();
  });
}

for (const failure of ['', 'sqlite', 'fat']) {
  test(
    'source SQLite and FAT handles are closed before detach: ' + (failure || 'success'),
    async (t) => {
      const f = await fixture(t);
      const opened = [];
      const active = new Set();
      const open = f.deps.fileSystem.open;
      f.deps.fileSystem.open = async (file, ...args) => {
        const handle = await open(file, ...args);
        opened.push(file);
        active.add(handle);
        const source = file.includes('acg-album-mount-');
        return {
          stat: (...values) => handle.stat(...values),
          read: (...values) => {
            if (source && failure === 'fat' && file.endsWith('/MacOS/ACG-album'))
              throw new Error('source FAT read failure');
            return handle.read(...values);
          },
          createReadStream: (...values) => {
            if (source && failure === 'sqlite' && file.endsWith('/subjects.sqlite'))
              return (async function* () {
                throw new Error('source SQLite read failure');
              })();
            return handle.createReadStream(...values);
          },
          close: async () => {
            try {
              await handle.close();
            } finally {
              active.delete(handle);
            }
          }
        };
      };
      const run = f.deps.runCommand;
      f.deps.runCommand = async (command, args, configuration) => {
        if (command === '/usr/bin/hdiutil' && args[0] === 'detach') assert.equal(active.size, 0);
        return run(command, args, configuration);
      };
      if (failure)
        await assert.rejects(
          runInstallation(installationPlan(f.opt), f.deps),
          /source .* read failure/
        );
      else await runInstallation(installationPlan(f.opt), f.deps);
      assert.equal(active.size, 0);
      assert.ok(
        opened.some(
          (file) => file.includes('acg-album-mount-') && file.endsWith('/MacOS/ACG-album')
        )
      );
      if (failure !== 'fat')
        assert.ok(
          opened.some(
            (file) => file.includes('acg-album-mount-') && file.endsWith('/subjects.sqlite')
          )
        );
      await f.assertPreserved();
    }
  );
}

async function nativeHelperReport(fileSystem = nativeFs, log = console) {
  const source = await nativeFs.readFile(
    nativePath.join(__dirname, '../scripts/check-mac-update.cjs'),
    'utf8'
  );
  const module = { exports: {} };
  require('node:vm').runInNewContext(source + '\nmodule.exports = helperReport;', {
    module,
    console: log,
    require(name) {
      if (name === 'node:fs/promises') return fileSystem;
      if (name.startsWith('./')) return {};
      return require(name);
    }
  });
  return module.exports;
}
for (const succeeds of [false, true]) {
  test(
    'native report preserves raw detach sidecar on helper ' + (succeeds ? 'success' : 'failure'),
    async (t) => {
      const f = await fixture(t);
      const log = f.real('/fixture/download/install.log');
      const artifact = f.real('/fixture/profile/helper.log');
      const raw = succeeds ? '{"ok":true}' : 'Error: original helper detach failure\n';
      const sidecar = '{"event":"detach-attempt","stderr":"raw busy\\n"}\n';
      await nativeFs.writeFile(log, raw);
      await nativeFs.writeFile(f.real('/fixture/download/detach-diagnostics.jsonl'), sidecar);
      const report = await nativeHelperReport();
      if (succeeds) assert.equal((await report(log, artifact)).ok, true);
      else await assert.rejects(report(log, artifact), /Standalone helper failed/);
      assert.equal(await nativeFs.readFile(artifact, 'utf8'), raw);
      assert.equal(
        await nativeFs.readFile(f.real('/fixture/profile/helper-detach-diagnostics.jsonl'), 'utf8'),
        sidecar
      );
    }
  );
}
test('native report journal-copy failure preserves the original helper error', async (t) => {
  const f = await fixture(t);
  const log = f.real('/fixture/download/install.log');
  await nativeFs.writeFile(log, 'Error: original helper failure\n');
  const warnings = [];
  const report = await nativeHelperReport(
    {
      ...nativeFs,
      copyFile: async (_source, _target, flags) => {
        assert.equal(flags, nativeFs.constants.COPYFILE_EXCL);
        throw Object.assign(new Error('sidecar copy denied'), { code: 'EACCES' });
      }
    },
    { error: (message) => warnings.push(message) }
  );
  await assert.rejects(
    report(log, f.real('/fixture/profile/helper.log')),
    /Standalone helper failed/
  );
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /sidecar copy denied/);
});

test('native fixtures preserve canonical path round trips and executable access', async (t) => {
  const f = await fixture(t);
  assert.equal(await nativeFs.realpath(f.root), f.root);
  for (const executable of [
    f.opt.executable,
    '/fixture/payload/ACG-album.app/Contents/MacOS/ACG-album'
  ]) {
    assert.equal(f.virtual(await nativeFs.realpath(f.real(executable))), executable);
    await nativeFs.access(f.real(executable), nativeFs.constants.X_OK);
  }
});

test('preflight validates original signed identity, external profiles and whole DMG without mounting', async (t) => {
  const f = await fixture(t);
  const plan = await preflightInstallation(installationPlan(f.opt), f.deps);
  assert.equal(plan.currentVersion, '1.1.1');
  assert.ok(plan.targetIdentity);
  assert.equal(
    f.commands.some(([command]) => command.includes('hdiutil')),
    false
  );
  assert.equal(f.spawns.length, 0);
  await f.assertPreserved();
  f.fail = 'unwritable';
  await assert.rejects(preflightInstallation(plan, f.deps), /不可写/);
  f.fail = '';
  await nativeFs.writeFile(f.real(f.opt.installer), 'changed download');
  await assert.rejects(preflightInstallation(plan, f.deps), /SHA-256 changed/);
});

test('transaction mounts readonly, stages and verifies exact Full universal bundle, backs up and restarts original profile', async (t) => {
  const f = await fixture(t);
  const plan = await preflightInstallation(installationPlan(f.opt), f.deps);
  f.commands.length = 0;
  const result = await runInstallation(plan, f.deps);
  assert.equal(await f.read(f.opt.executable), '1.1.2');
  assert.equal(await f.read(result.backup + '/Contents/MacOS/ACG-album'), '1.1.1');
  const attach = f.commands.find(
    ([command, args]) => command.endsWith('/hdiutil') && args[0] === 'attach'
  );
  assert.ok(attach[1].includes('-readonly'));
  assert.ok(attach[1].includes('-nobrowse'));
  assert.equal(attach[1].at(-1), f.opt.installer);
  assert.equal(f.spawns.length, 1);
  assert.equal(f.spawns[0].executable, f.opt.executable);
  assert.deepEqual(f.spawns[0].args, ['--user-data-dir=' + f.opt.userData]);
  assert.equal(f.spawns[0].options.env.ACG_DATA_DIR, f.opt.dataDirectory);
  assert.equal(f.spawns[0].options.env.ACG_USER_DATA_DIR, f.opt.userData);
  assert.equal(f.spawns[0].options.env.ELECTRON_RUN_AS_NODE, undefined);
  assert.equal(f.spawns[0].options.detached, true);
  assert.equal(f.spawns[0].child.unreferenced, true);
  await f.assertPreserved();
});

for (const failure of ['signature', 'arch', 'attach', 'detach', 'backup']) {
  test(
    'rejects ' + failure + ' before modifying the original and detaches its own mount',
    async (t) => {
      const f = await fixture(t);
      f.fail = failure;
      await assert.rejects(runInstallation(installationPlan(f.opt), f.deps));
      assert.equal(await f.read(f.opt.executable), '1.1.1');
      assert.ok(
        f.commands.some(([command, args]) => command.endsWith('/hdiutil') && args[0] === 'detach')
      );
      await f.assertPreserved();
    }
  );
}
for (const failure of ['activation', 'restart']) {
  test(
    'rolls back ' + failure + ' failure, restarts old profile and retains recovery evidence',
    async (t) => {
      const f = await fixture(t);
      f.fail = failure;
      await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /failed/);
      assert.equal(await f.read(f.opt.executable), '1.1.1');
      const workspace = (await nativeFs.readdir(f.real('/fixture/Applications'))).find((name) =>
        name.startsWith('.ACG-album-update-')
      );
      await assert.rejects(
        nativeFs.lstat(f.real('/fixture/Applications/' + workspace + '/backup.app')),
        { code: 'ENOENT' }
      );
      assert.equal(f.spawns.at(-1).options.env.ACG_USER_DATA_DIR, f.opt.userData);
      await f.assertPreserved();
    }
  );
}
for (const failure of ['rollback', 'reserve-collision']) {
  test(
    'retains backup and never overwrites unrelated bundle when ' +
      failure +
      ' prevents restoration',
    async (t) => {
      const f = await fixture(t);
      f.fail = failure;
      await assert.rejects(
        runInstallation(installationPlan(f.opt), f.deps),
        /rollback failed.*Original backup retained/
      );
      const workspace = (await nativeFs.readdir(f.real('/fixture/Applications'))).find((name) =>
        name.startsWith('.ACG-album-update-')
      );
      assert.equal(
        await f.read('/fixture/Applications/' + workspace + '/backup.app/Contents/MacOS/ACG-album'),
        '1.1.1'
      );
      if (failure === 'reserve-collision')
        assert.equal(await f.read(f.app + '/unrelated'), 'never overwrite me');
      assert.equal(f.spawns.length, 0);
      await f.assertPreserved();
    }
  );
}

test('post-exit DMG tampering restarts only the pinned original without mounting', async (t) => {
  const f = await fixture(t);
  const plan = await preflightInstallation(installationPlan(f.opt), f.deps);
  f.commands.length = 0;
  await nativeFs.writeFile(f.real(f.opt.installer), 'tampered after explicit install');
  await assert.rejects(runInstallation(plan, f.deps), /SHA-256 changed/);
  assert.equal(await f.read(f.opt.executable), '1.1.1');
  assert.equal(f.spawns.length, 1);
  assert.equal(
    f.commands.some(([command]) => command.includes('hdiutil')),
    false
  );
  assert.equal(f.spawns[0].options.env.ACG_USER_DATA_DIR, f.opt.userData);
});

test('parent timeout never invokes commands, mounts, copies or restarts', async (t) => {
  const f = await fixture(t);
  f.fail = 'parent';
  await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /parent did not exit/);
  assert.equal(f.commands.length, 0);
  assert.equal(f.spawns.length, 0);
  assert.deepEqual(await nativeFs.readdir(f.real('/fixture/Applications')), ['ACG-album.app']);
});

test('replacement identity/version/edition mismatch never activates a mounted app', async (t) => {
  for (const [key, value] of [
    ['CFBundleIdentifier', 'unrelated.app'],
    ['CFBundleShortVersionString', '9.9.9'],
    ['CFBundleExecutable', 'other']
  ]) {
    const f = await fixture(t);
    const file = '/fixture/payload/ACG-album.app/Contents/Info.plist';
    const plist = JSON.parse(await f.read(file));
    plist[key] = value;
    await nativeFs.writeFile(f.real(file), JSON.stringify(plist));
    await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /does not match/);
    assert.equal(await f.read(f.opt.executable), '1.1.1');
    await f.assertPreserved();
  }
  const f = await fixture(t);
  const index = '/fixture/payload/ACG-album.app/Contents/Resources/local-index/manifest.json';
  await nativeFs.writeFile(
    f.real(index),
    JSON.stringify({
      manifestVersion: 1,
      bundled: true,
      variant: 'lite',
      database: 'subjects.sqlite'
    })
  );
  await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /not the Full edition/);
});

test('launcher writes helper and JSON CreateNew in owned staging, passes paths only as argv and waits for readiness', async (t) => {
  const f = await fixture(t, { userData: '/fixture/profile with spaces;$(touch nope)' });
  await nativeFs.mkdir(f.real(f.opt.userData));
  const result = await launchInstaller(installationPlan(f.opt), f.deps);
  const launch = f.spawns[0];
  assert.equal(launch.options.env.ELECTRON_RUN_AS_NODE, '1');
  assert.equal(launch.options.stdio, 'ignore');
  assert.equal(launch.options.detached, true);
  assert.equal(launch.child.unreferenced, true);
  const saved = JSON.parse(await f.read(launch.args[2]));
  assert.equal(saved.userData, f.opt.userData);
  assert.equal(saved.currentVersion, '1.1.1');
  const source = await f.read(launch.args[0]);
  assert.ok(!source.includes(f.opt.userData));
  assert.ok(source.includes("flag: 'wx'"));
  assert.ok(result.log.startsWith(result.staging + '/'));
  assert.equal(
    f.commands.some(([command]) => command.includes('hdiutil')),
    false
  );
  await f.assertPreserved();
});

test('physical alias of a protected path cannot hide overlap with the application', async (t) => {
  const f = await fixture(t, { protectedPaths: ['/fixture/alias-media'] });
  const previous = f.deps.fileSystem.lstat;
  f.deps.fileSystem.lstat = (value, ...args) =>
    previous(value === '/fixture/alias-media' ? f.app : value, ...args);
  await assert.rejects(preflightInstallation(installationPlan(f.opt), f.deps), /overlap/);
  assert.equal(f.spawns.length, 0);
});

test('bundle links must stay within the exact case-sensitive bundle, while framework links may remain internal', async (t) => {
  const f = await fixture(t);
  const marker = f.app + '/Contents/FrameworkLink';
  await nativeFs.writeFile(f.real(marker), 'synthetic symlink marker');
  const previous = f.deps.fileSystem.lstat;
  f.deps.fileSystem.lstat = (value, ...args) =>
    value === marker ? Promise.resolve({ isSymbolicLink: () => true }) : previous(value, ...args);
  f.deps.fileSystem.readlink = async () => 'MacOS';
  f.deps.fileSystem.realpath = async () => f.app + '/Contents/MacOS';
  await verifyBundle(f.app, '1.1.1', f.deps);
  f.deps.fileSystem.readlink = async () => '../../ACG-ALBUM.app/secrets';
  f.deps.fileSystem.realpath = async () => '/fixture/Applications/ACG-ALBUM.app/secrets';
  await assert.rejects(verifyBundle(f.app, '1.1.1', f.deps), /escaping link/);
});

test('linked ancestors are rejected even for missing profile/media leaves', async (t) => {
  const f = await fixture(t, { protectedPaths: ['/fixture/linked-parent/missing-media'] });
  const previous = f.deps.fileSystem.lstat;
  f.deps.fileSystem.lstat = (value, ...args) =>
    value === '/fixture/linked-parent'
      ? Promise.resolve({ isSymbolicLink: () => true })
      : previous(value, ...args);
  await assert.rejects(preflightInstallation(installationPlan(f.opt), f.deps), /contains a link/);
  assert.equal(f.commands.length, 0);
});

test('target identity and DMG are rechecked after staging before moving the old app', async (t) => {
  for (const kind of ['identity', 'download']) {
    const f = await fixture(t);
    const plan = await preflightInstallation(installationPlan(f.opt), f.deps);
    const previous = f.deps.runCommand;
    f.deps.runCommand = async (command, args, ...rest) => {
      const result = await previous(command, args, ...rest);
      if (command.endsWith('/hdiutil') && args[0] === 'detach') {
        if (kind === 'identity') {
          await nativeFs.rename(f.real(f.app), f.real(f.app + '.moved'));
          await f.bundle(f.app, '1.1.1');
        } else await nativeFs.writeFile(f.real(f.opt.installer), 'changed after mount');
      }
      return result;
    };
    await assert.rejects(
      runInstallation(plan, f.deps),
      kind === 'identity' ? /bundle changed/ : /SHA-256 changed/
    );
    assert.equal(await f.read(f.opt.executable), '1.1.1');
    assert.equal(
      f.commands.some(([command]) => command.includes('sudo')),
      false
    );
    if (kind === 'identity') assert.equal(f.spawns.length, 0);
  }
});

for (const kind of [
  'missing',
  'directory',
  'empty',
  'manifest',
  'header',
  'length',
  'hash',
  'schema',
  'dataVersion',
  'hardlink'
]) {
  test('Full database rejects ' + kind + ' before replacing the original', async (t) => {
    const f = await fixture(t);
    const directory = '/fixture/payload/ACG-album.app/Contents/Resources/local-index';
    const database = directory + '/subjects.sqlite';
    const manifestFile = directory + '/manifest.json';
    const manifest = JSON.parse(await f.read(manifestFile));
    if (kind === 'missing' || kind === 'directory') {
      await nativeFs.unlink(f.real(database));
      if (kind === 'directory') await nativeFs.mkdir(f.real(database));
    }
    if (kind === 'empty') await nativeFs.writeFile(f.real(database), '');
    if (kind === 'header') {
      const bytes = Buffer.alloc(512);
      await nativeFs.writeFile(f.real(database), bytes);
      manifest.sha256 = createHash('sha256').update(bytes).digest('hex');
    }
    if (kind === 'length') manifest.bytes++;
    if (kind === 'hash') manifest.sha256 = 'b'.repeat(64);
    if (kind === 'schema') manifest.readerSchemaVersion = 99;
    if (kind === 'dataVersion') manifest.dataVersion = '';
    if (kind === 'hardlink') {
      const previous = f.deps.fileSystem.lstat;
      f.deps.fileSystem.lstat = async (value, ...args) => {
        const stat = await previous(value, ...args);
        if (value.endsWith('/subjects.sqlite'))
          stat.nlink = typeof stat.nlink === 'bigint' ? 2n : 2;
        return stat;
      };
    }
    await nativeFs.writeFile(
      f.real(manifestFile),
      kind === 'manifest' ? '{malformed' : JSON.stringify(manifest)
    );
    await assert.rejects(runInstallation(installationPlan(f.opt), f.deps));
    assert.equal(await f.read(f.opt.executable), '1.1.1');
    assert.equal(
      f.commands.some(([command]) => command.endsWith('/ditto')),
      false
    );
    await f.assertPreserved();
  });
}

for (const failure of ['', 'activation', 'restart']) {
  test(
    'one Full-copy capacity budget supports activation and zero-copy rollback: ' +
      (failure || 'success'),
    async (t) => {
      const f = await fixture(t);
      f.copyBudget = 1;
      f.fail = failure;
      if (failure) await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /failed/);
      else {
        const result = await runInstallation(installationPlan(f.opt), f.deps);
        await assert.rejects(nativeFs.lstat(f.real(result.workspace + '/incoming.app')), {
          code: 'ENOENT'
        });
      }
      assert.equal(f.payloadCopies, 1);
      assert.equal(await f.read(f.opt.executable), failure ? '1.1.1' : '1.1.2');
      await f.assertPreserved();
    }
  );
}

test('Full index identity stays pinned from mounted source through staging', async (t) => {
  const f = await fixture(t);
  const previous = f.deps.runCommand;
  f.deps.runCommand = async (command, args, ...rest) => {
    const result = await previous(command, args, ...rest);
    if (command.endsWith('/ditto')) {
      const file = args[1] + '/Contents/Resources/local-index/manifest.json';
      const manifest = JSON.parse(await f.read(file));
      manifest.dataVersion = 'foreign-but-valid-data';
      await nativeFs.writeFile(f.real(file), JSON.stringify(manifest));
    }
    return result;
  };
  await assert.rejects(runInstallation(installationPlan(f.opt), f.deps), /identity changed/);
  assert.equal(await f.read(f.opt.executable), '1.1.1');
});

test('plan lexical checks cannot hide protected paths behind a standard system alias', () => {
  assert.throws(
    () =>
      installationPlan(
        options({
          executable: '/private/var/ACG-album.app/Contents/MacOS/ACG-album',
          userData: '/var/ACG-album.app/profile'
        })
      ),
    /重叠/
  );
});

test('known macOS root aliases require their exact system targets and reject arbitrary links', async () => {
  const { canonicalizePath } = require('../src/update-mac-install.cjs');
  const fileSystem = {
    lstat: async (value) => ({
      isSymbolicLink: () => ['/var', '/tmp', '/private/var/evil'].includes(value),
      isDirectory: () => true
    }),
    realpath: async (value) => (value === '/var' ? '/private/var' : '/private/tmp')
  };
  assert.equal(
    await canonicalizePath('/var/folders/profile', fileSystem),
    '/private/var/folders/profile'
  );
  assert.equal(await canonicalizePath('/tmp/update.dmg', fileSystem), '/private/tmp/update.dmg');
  await assert.rejects(canonicalizePath('/var/evil/photos', fileSystem), /contains a link/);
  fileSystem.realpath = async () => '/unrelated';
  await assert.rejects(canonicalizePath('/var/folders/profile', fileSystem), /system alias/);
});

test('alias normalization preserves the original explicit profile environment and restart argument', async (t) => {
  const f = await fixture(t);
  await nativeFs.mkdir(f.real('/fixture/system-private'));
  await nativeFs.mkdir(f.real('/fixture/system-var/folders/profile'), { recursive: true });
  await nativeFs.mkdir(f.real('/fixture/system-var/folders/library'));
  const mapped = (value) =>
    value === '/private'
      ? '/fixture/system-private'
      : value.startsWith('/private/var')
        ? value.replace('/private/var', '/fixture/system-var')
        : value;
  const previous = { ...f.deps.fileSystem };
  for (const key of Object.keys(previous)) {
    f.deps.fileSystem[key] = (value, ...args) => previous[key](mapped(value), ...args);
  }
  f.deps.fileSystem.lstat = (value, ...args) =>
    value === '/var'
      ? Promise.resolve({ isSymbolicLink: () => true })
      : previous.lstat(mapped(value), ...args);
  f.deps.fileSystem.realpath = (value) =>
    value === '/var' ? Promise.resolve('/private/var') : previous.realpath(mapped(value));
  f.opt.userData = '/var/folders/profile';
  f.opt.dataDirectory = '/var/folders/library';
  const plan = await preflightInstallation(installationPlan(f.opt), f.deps);
  assert.equal(plan.userData, '/private/var/folders/profile');
  assert.equal(plan.dataDirectory, '/private/var/folders/library');
  await runInstallation(plan, f.deps);
  assert.equal(f.spawns[0].options.env.ACG_USER_DATA_DIR, '/var/folders/profile');
  assert.equal(f.spawns[0].options.env.ACG_DATA_DIR, '/var/folders/library');
  assert.deepEqual(f.spawns[0].args, ['--user-data-dir=/var/folders/profile']);
});

test('launcher readiness timeout leaves parent running and terminates unready helper', async (t) => {
  const f = await fixture(t);
  f.fail = 'ready';
  await assert.rejects(
    launchInstaller(installationPlan(f.opt), { ...f.deps, readyTimeoutMs: 5 }),
    /did not become ready/
  );
  assert.equal(f.spawns[0].child.killed, true);
  assert.equal(await f.read(f.opt.executable), '1.1.1');
});

for (const wide of [false, true]) {
  for (const little of [false, true]) {
    test(`bounded Mach-O FAT${wide ? 64 : 32} ${little ? 'little' : 'big'}-endian verification needs no lipo`, async (t) => {
      const f = await fixture(t);
      await nativeFs.writeFile(
        f.real(f.opt.executable),
        fatExecutable({ wide, little, cpus: [0x0100000c, 0x01000007], version: '1.1.1' })
      );
      const previous = { ...f.deps.fileSystem };
      const reads = [];
      let closed = false;
      f.deps.fileSystem.readFile = (value, ...args) => {
        assert.notEqual(value, f.opt.executable, 'Executable must not be read as a whole');
        return previous.readFile(value, ...args);
      };
      f.deps.fileSystem.open = async (value, ...args) => {
        const handle = await previous.open(value, ...args);
        if (value !== f.opt.executable) return handle;
        return {
          stat: (...statArgs) => handle.stat(...statArgs),
          read: (buffer, offset, length, position) => {
            assert.ok(buffer.length <= 8192);
            reads.push([position, length]);
            return handle.read(buffer, offset, length, position);
          },
          close: async () => {
            closed = true;
            await handle.close();
          }
        };
      };
      await verifyBundle(f.app, '1.1.1', { ...f.deps, universal: true });
      assert.deepEqual(reads, [
        [0, 8],
        [8, wide ? 64 : 40]
      ]);
      assert.equal(closed, true);
      assert.equal(
        f.commands.some(([command]) => command.endsWith('/lipo')),
        false
      );
      await f.assertPreserved();
    });
  }
}

for (const kind of [
  'thin',
  'magic',
  'short-prefix',
  'zero-arch',
  'arch-budget',
  'truncated-table',
  'duplicate',
  'unknown',
  'missing',
  'overlap',
  'header-overlap',
  'zero-offset',
  'zero-size',
  'out-of-bounds',
  'truncated-slice',
  'misaligned',
  'align-budget',
  '64-offset-overflow',
  '64-size-overflow',
  '64-reserved'
]) {
  test('Mach-O FAT rejects ' + kind, async (t) => {
    const f = await fixture(t);
    let bytes = fatExecutable({ wide: kind.startsWith('64-'), version: '1.1.1' });
    if (kind === 'thin') bytes.writeUInt32BE(0xfeedfacf);
    if (kind === 'magic') bytes.writeUInt32BE(0xdeadbeef);
    if (kind === 'short-prefix') bytes = bytes.subarray(0, 7);
    if (kind === 'zero-arch') bytes.writeUInt32BE(0, 4);
    if (kind === 'arch-budget') bytes.writeUInt32BE(17, 4);
    if (kind === 'truncated-table') bytes = bytes.subarray(0, 47);
    if (kind === 'duplicate') bytes.writeUInt32BE(0x01000007, 28);
    if (kind === 'unknown') bytes.writeUInt32BE(0x01000012, 28);
    if (kind === 'missing') bytes = fatExecutable({ cpus: [0x0100000c] });
    if (kind === 'overlap') bytes.writeUInt32BE(64, 36);
    if (kind === 'header-overlap') bytes.writeUInt32BE(16, 16);
    if (kind === 'zero-offset') bytes.writeUInt32BE(0, 16);
    if (kind === 'zero-size') bytes.writeUInt32BE(0, 20);
    if (kind === 'out-of-bounds') bytes.writeUInt32BE(0xffffffff, 20);
    if (kind === 'truncated-slice') bytes = bytes.subarray(0, bytes.length - 16);
    if (kind === 'misaligned') bytes.writeUInt32BE(49, 16);
    if (kind === 'align-budget') bytes.writeUInt32BE(64, 24);
    if (kind === '64-offset-overflow') bytes.writeBigUInt64BE(1n << 60n, 16);
    if (kind === '64-size-overflow') bytes.writeBigUInt64BE(1n << 63n, 24);
    if (kind === '64-reserved') bytes.writeUInt32BE(1, 36);
    await nativeFs.writeFile(f.real(f.opt.executable), bytes);
    await assert.rejects(
      verifyBundle(f.app, '1.1.1', { ...f.deps, universal: true }),
      /Mach-O|universal/
    );
    assert.equal(
      f.commands.some(([command]) => command.endsWith('/lipo')),
      false
    );
    await f.assertPreserved();
  });
}

for (const kind of [
  'hardlink',
  'opened-inode',
  'changed-mtime',
  'changed-size',
  'short-prefix-read',
  'short-table-read'
]) {
  test('Mach-O executable file guard rejects ' + kind + ' and closes its handle', async (t) => {
    const f = await fixture(t);
    const previous = { ...f.deps.fileSystem };
    let closed = false;
    if (kind === 'hardlink') {
      f.deps.fileSystem.lstat = async (value, ...args) => {
        const stat = await previous.lstat(value, ...args);
        if (value === f.opt.executable && args[0]?.bigint) stat.nlink = 2n;
        return stat;
      };
    }
    f.deps.fileSystem.open = async (value, ...args) => {
      const handle = await previous.open(value, ...args);
      if (value !== f.opt.executable) return handle;
      let stats = 0;
      return {
        stat: async (...statArgs) => {
          const stat = await handle.stat(...statArgs);
          stats++;
          if (kind === 'opened-inode') stat.ino++;
          if (stats > 1 && kind === 'changed-mtime') stat.mtimeNs++;
          if (stats > 1 && kind === 'changed-size') stat.size++;
          return stat;
        },
        read: async (buffer, offset, length, position) => {
          const result = await handle.read(buffer, offset, length, position);
          if (
            (kind === 'short-prefix-read' && position === 0) ||
            (kind === 'short-table-read' && position === 8)
          )
            result.bytesRead--;
          return result;
        },
        close: async () => {
          closed = true;
          await handle.close();
        }
      };
    };
    await assert.rejects(
      verifyBundle(f.app, '1.1.1', { ...f.deps, universal: true }),
      /Mach-O|universal|changed|regular/
    );
    assert.equal(closed, kind !== 'hardlink');
    assert.equal(
      f.commands.some(([command]) => command.endsWith('/lipo')),
      false
    );
  });
}
