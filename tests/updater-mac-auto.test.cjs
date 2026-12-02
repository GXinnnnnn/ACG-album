'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const syncFs = require('node:fs');
const nativePath = require('node:path');
const path = nativePath.posix;
const os = require('node:os');
const vm = require('node:vm');
const { createRequire } = require('node:module');
const { createHash } = require('node:crypto');
const mac = require('../src/update-mac-install.cjs');
const serviceFile = require.resolve('../src/update-service.cjs');
const nativeRequire = createRequire(serviceFile);
const payload = Buffer.from('synthetic DMG bytes; never mount or execute');
const sha256 = createHash('sha256').update(payload).digest('hex');
const repository = 'fixture-owner/fixture-repo';
const version = '1.2.3';
const name = `ACG-album-Setup-${version}-Full-universal.dmg`;
const url = `https://github.com/${repository}/releases/download/v${version}/${name}`;
const offer = () => ({
  status: 'available',
  repository,
  latestVersion: version,
  assets: [
    { name, edition: 'full', url, size: payload.length, sha256, checksumUrl: '', verifiable: true }
  ]
});
const argumentsForInstall = { confirm: true, repository, version, edition: 'full', mode: 'full' };

async function fixture(t, options = {}) {
  // Keep native-to-virtual paths stable across macOS /var -> /private/var.
  const nativeRoot = await fs.realpath(
    await fs.mkdtemp(nativePath.join(os.tmpdir(), 'acg-mac-service-'))
  );
  t.after(() => fs.rm(nativeRoot, { recursive: true, force: true }));
  const root = '/fixture';
  // A synthetic POSIX host lets the production Mac plan run unchanged on Windows.
  // Only /tmp is modeled as a symlink; arbitrary linked parents stay rejected.
  const real = (value) => {
    if (value === '/') return nativePath.dirname(nativeRoot);
    if (value === '/private') value = '/fixture/private';
    if (value === '/private/tmp' || value.startsWith('/private/tmp/'))
      value = '/fixture/cache' + value.slice('/private/tmp'.length);
    assert.ok(typeof value === 'string' && (value === root || value.startsWith(root + '/')), value);
    return nativePath.join(nativeRoot, ...value.slice(root.length).split('/').filter(Boolean));
  };
  const virtual = (value) => {
    const result = path.join(root, ...nativePath.relative(nativeRoot, value).split(nativePath.sep));
    return result === '/fixture/cache' || result.startsWith('/fixture/cache/')
      ? '/private/tmp' + result.slice('/fixture/cache'.length)
      : result;
  };
  const paths = {
    exe: '/fixture/Applications/ACG-album.app/Contents/MacOS/ACG-album',
    userData: '/fixture/profile 用户',
    data: '/fixture/library 资料',
    media: '/fixture/original media',
    temp: '/private/tmp',
    tempAlias: '/tmp'
  };
  const bundle = '/fixture/Applications/ACG-album.app';
  const resources = path.join(bundle, 'Contents/Resources');
  const index = path.join(resources, 'local-index');
  const manifestFile = path.join(index, 'manifest.json');
  for (const directory of [
    path.dirname(paths.exe),
    paths.userData,
    paths.data,
    paths.media,
    '/private',
    paths.temp,
    index
  ])
    await fs.mkdir(real(directory), { recursive: true });
  await fs.writeFile(real(paths.exe), 'NOT AN EXECUTABLE');
  await fs.writeFile(real(path.join(paths.data, 'library.sqlite')), 'profile, roots and tokens');
  await fs.mkdir(real(path.join(paths.data, 'wallpapers')));
  await fs.writeFile(real(path.join(paths.data, 'wallpapers/original.png')), 'custom wallpaper');
  await fs.writeFile(real(path.join(paths.media, 'original.jpg')), 'original image');
  const database = Buffer.from('synthetic Full database');
  await fs.writeFile(real(path.join(index, 'subjects.sqlite')), database);
  const writeEdition = async (variant) =>
    fs.writeFile(
      real(manifestFile),
      JSON.stringify({
        manifestVersion: 1,
        bundled: true,
        variant,
        database: 'subjects.sqlite',
        dataVersion: 'fixture-v1',
        readerSchemaVersion: 1,
        bytes: database.length,
        sha256: 'a'.repeat(64)
      })
    );
  await writeEdition(options.edition || 'full');
  const events = [],
    calls = [],
    launches = [],
    realpaths = [],
    prefixes = [];
  let quits = 0,
    network = 0;
  const library = {
    dataDir: paths.data,
    roots: [{ path: paths.media }],
    settings: { githubRepository: repository, wallpaperLight: 'custom-fixture' }
  };
  const hostFs = new Proxy(fs, {
    get(target, key) {
      if (key === 'lstat')
        return (value, ...args) =>
          value === '/tmp'
            ? Promise.resolve({ isSymbolicLink: () => true })
            : fs.lstat(real(value), ...args);
      if (key === 'realpath')
        return async (value) => {
          realpaths.push(value);
          if (options.realpathFailure) throw new Error('canonical temp unavailable');
          return value === paths.tempAlias ? paths.temp : virtual(await fs.realpath(real(value)));
        };
      if (key === 'mkdtemp')
        return async (prefix) => {
          prefixes.push(prefix);
          return virtual(await fs.mkdtemp(real(prefix)));
        };
      if (key === 'rename') return (from, to) => fs.rename(real(from), real(to));
      if (typeof target[key] === 'function')
        return (value, ...args) => target[key](real(value), ...args);
      return target[key];
    }
  });
  const hostSyncFs = {
    ...syncFs,
    lstatSync: (value, ...args) => syncFs.lstatSync(real(value), ...args),
    readFileSync: (value, ...args) => syncFs.readFileSync(real(value), ...args),
    createReadStream: (value, ...args) => syncFs.createReadStream(real(value), ...args)
  };
  const windowsOnly = () => {
    throw new Error('Windows install path used for Mac');
  };
  const runtime = nativeRequire('./runtime-update.cjs');
  const macAdapter = {
    canonicalizePath: mac.canonicalizePath,
    installationPlan: (input) => {
      calls.push('plan');
      return mac.installationPlan(input);
    },
    preflightInstallation: async (plan) => {
      calls.push('preflight');
      if (options.failure === 'preflight') throw new Error('Mac preflight failed');
      assert.equal(plan.directory, bundle);
    },
    launchInstaller: async (plan) => {
      calls.push('launch');
      if (options.failure === 'launch') throw new Error('Mac helper not ready');
      launches.push(plan);
    }
  };
  const loaded = { exports: {} };
  const customRequire = (request) => {
    if (request === 'node:path') return path;
    if (request === 'node:fs/promises') return hostFs;
    if (request === 'node:fs') return hostSyncFs;
    if (request === './update-mac-install.cjs') return macAdapter;
    if (request === './update-install.cjs')
      return {
        installationPlan: windowsOnly,
        launchInstaller: windowsOnly,
        preflightInstallation: windowsOnly
      };
    if (request === './runtime-update.cjs')
      return {
        ...runtime,
        assertRuntimeOwnership: windowsOnly,
        prepareFontOverlay: windowsOnly
      };
    return nativeRequire(request);
  };
  new vm.Script(
    '(function(require, module, exports) {\n' + syncFs.readFileSync(serviceFile, 'utf8') + '\n})',
    { filename: serviceFile }
  ).runInThisContext()(customRequire, loaded, loaded.exports);
  const app = {
    isPackaged: options.packaged ?? true,
    getPath: (key) => paths[key],
    quit: () => {
      calls.push('quit');
      quits++;
    }
  };
  const service = loaded.exports.createUpdater({
    app,
    platform: 'darwin',
    arch: options.arch || 'arm64',
    testMode: options.testMode || false,
    tempDirectory: paths.tempAlias,
    getLibrary: async () => library,
    notify: (event) => events.push(event),
    fetch: async () => {
      network++;
      return new Response(payload);
    },
    ...options.overrides
  });
  await service.setRelease(offer());
  return {
    service,
    paths,
    bundle,
    resources,
    library,
    events,
    calls,
    launches,
    realpaths,
    prefixes,
    writeEdition,
    real,
    read: (value) => fs.readFile(real(value), 'utf8'),
    quits: () => quits,
    network: () => network
  };
}

for (const arch of ['arm64', 'x64']) {
  test(`packaged Full Mac ${arch} reports the app root and allows automatic installation`, async (t) => {
    const f = await fixture(t, { arch });
    const info = await f.service.info();
    assert.equal(info.currentEdition, 'full');
    assert.equal(info.installationDirectory, f.bundle);
    assert.equal(info.canDownload, true);
    assert.equal(info.canInstall, true);
    assert.equal(info.userDataDirectory, f.paths.userData);
  });
}

for (const options of [
  { packaged: false },
  { testMode: true },
  { arch: 'ia32' },
  { edition: 'lite' }
]) {
  test(`unsupported Mac context is blocked before network or helpers: ${JSON.stringify(options)}`, async (t) => {
    const f = await fixture(t, options);
    const info = await f.service.info();
    assert.equal(info.canDownload, false);
    assert.equal(info.canInstall, false);
    await assert.rejects(f.service.download({ edition: 'full' }), /发布页.*完整包/);
    await assert.rejects(f.service.install(argumentsForInstall), /发布页.*完整包/);
    assert.equal(f.network(), 0);
    assert.deepEqual(f.calls, []);
  });
}

test('Mac download canonicalizes temp and keeps Full DMG verified until explicit handoff', async (t) => {
  const f = await fixture(t);
  for (const directory of [f.paths.temp, f.paths.data, f.paths.userData])
    assert.equal(await fs.realpath(f.real(directory)), f.real(directory));
  const release = await f.service.setRelease({
    ...offer(),
    assets: [
      ...offer().assets,
      { name: 'unexpected.exe', edition: 'full', url: 'https://example.com' },
      { kind: 'runtime-manifest', name: 'runtime.json', url: 'https://example.com' }
    ]
  });
  assert.equal(release.assets.length, 1);
  assert.equal(release.runtime, null);
  const ready = await f.service.download({ edition: 'full' });
  assert.equal(ready.phase, 'ready');
  assert.equal(ready.sha256, sha256);
  assert.equal(ready.mode, 'full');
  assert.deepEqual(f.realpaths, [f.paths.tempAlias, f.paths.temp]);
  assert.ok(f.prefixes[0].startsWith(f.paths.temp + '/ACG-album-update-'));
  assert.equal(f.network(), 1);
  assert.deepEqual(f.calls, []);
  assert.equal(f.quits(), 0);
  const download = (await fs.readdir(f.real(f.paths.temp)))[0];
  assert.equal(
    await f.read(path.join(f.paths.temp, download, 'installer.dmg')),
    payload.toString()
  );
  await f.service.install(argumentsForInstall);
  assert.deepEqual(f.calls, ['plan', 'preflight', 'launch', 'quit']);
  const plan = f.launches[0];
  assert.equal(plan.repository, repository);
  assert.equal(plan.directory, f.bundle);
  assert.equal(plan.executable, f.paths.exe);
  assert.equal(plan.dataDirectory, f.paths.data);
  assert.equal(plan.userData, f.paths.userData);
  assert.equal(plan.temporaryDirectory, f.paths.temp);
  assert.equal(plan.parentPid, process.pid);
  assert.deepEqual(plan.protectedPaths, [f.paths.data, f.paths.userData, f.paths.media]);
  assert.equal(plan.sha256, sha256);
  assert.equal(
    await f.read(path.join(f.paths.data, 'wallpapers/original.png')),
    'custom wallpaper'
  );
  assert.equal(await f.read(path.join(f.paths.media, 'original.jpg')), 'original image');
  assert.equal(
    await f.read(path.join(f.paths.data, 'library.sqlite')),
    'profile, roots and tokens'
  );
});

test('Mac rejects edition switches and runtime mode before download', async (t) => {
  const f = await fixture(t);
  for (const args of [
    { edition: 'lite' },
    { edition: 'standard' },
    { edition: 'full', mode: 'runtime' }
  ])
    await assert.rejects(f.service.download(args), /Mac.*Full|Mac.*完整包/);
  assert.equal(f.network(), 0);
  assert.deepEqual(f.prefixes, []);
});

for (const failure of ['preflight', 'launch']) {
  test(`Mac ${failure} failure preserves ready download and keeps the parent open`, async (t) => {
    const f = await fixture(t, { failure });
    await f.service.download({ edition: 'full' });
    await assert.rejects(f.service.install(argumentsForInstall), /Mac/);
    assert.equal(f.service.snapshot().phase, 'ready');
    assert.equal(f.quits(), 0);
    assert.equal(f.calls.includes('launch'), failure === 'launch');
    assert.equal(
      await f.read(path.join(f.paths.data, 'wallpapers/original.png')),
      'custom wallpaper'
    );
  });
}

test('injected preflight and launcher still receive a Mac plan and must resolve before quit', async (t) => {
  let releaseLaunch, started;
  const pending = new Promise((resolve) => {
    releaseLaunch = resolve;
  });
  const ready = new Promise((resolve) => {
    started = resolve;
  });
  const observed = [];
  const f = await fixture(t, {
    overrides: {
      preflight: async (plan) => {
        observed.push('preflight');
        assert.equal(plan.repository, repository);
      },
      launch: async (plan) => {
        observed.push('launch');
        assert.equal(plan.identifier, 'local.acg.album');
        started();
        await pending;
      }
    }
  });
  await f.service.download({ edition: 'full' });
  const installing = f.service.install(argumentsForInstall);
  await ready;
  assert.equal(f.quits(), 0);
  assert.deepEqual(observed, ['preflight', 'launch']);
  releaseLaunch();
  await installing;
  assert.equal(f.quits(), 1);
});

for (const change of [
  'repository',
  'version',
  'edition',
  'mode',
  'release',
  'file',
  'installedEdition'
]) {
  test(`Mac rechecks release/profile binding and download integrity: ${change}`, async (t) => {
    const f = await fixture(t);
    await f.service.download({ edition: 'full' });
    const args = { ...argumentsForInstall };
    if (change === 'repository') f.library.settings.githubRepository = 'other/repo';
    if (change === 'version') args.version = '9.0.0';
    if (change === 'edition') args.edition = 'lite';
    if (change === 'mode') args.mode = 'runtime';
    if (change === 'release') await f.service.setRelease({ ...offer(), latestVersion: '9.0.0' });
    if (change === 'installedEdition') await f.writeEdition('lite');
    if (change === 'file') {
      const downloaded = (await fs.readdir(f.real(f.paths.temp)))[0];
      await fs.writeFile(f.real(path.join(f.paths.temp, downloaded, 'installer.dmg')), 'tampered');
    }
    await assert.rejects(f.service.install(args), /改变|发布页|不支持|Full/);
    assert.deepEqual(f.calls, []);
    assert.equal(f.quits(), 0);
  });
}

test('Mac original-media overlap is rejected before installer preflight', async (t) => {
  const f = await fixture(t);
  f.library.roots = [{ path: path.join(f.bundle, 'photos') }];
  await f.service.download({ edition: 'full' });
  await assert.rejects(f.service.install(argumentsForInstall), /重叠/);
  assert.deepEqual(f.calls, []);
  assert.equal(f.quits(), 0);
});

test('Mac temp canonicalization failure creates no download and executes no helper', async (t) => {
  const f = await fixture(t, { realpathFailure: true });
  await assert.rejects(f.service.download({ edition: 'full' }), /canonical temp unavailable/);
  assert.equal(f.network(), 0);
  assert.deepEqual(f.prefixes, []);
  assert.deepEqual(f.calls, []);
});
