'use strict';
// Native integration candidate: run only on disposable CI installations, after check-mac-full.
// Real helper success uses its standalone CLI and real parent/ready handshake.
// Rollback injects only a restart failure; mount/copy/signature/DB/activation stay real.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const { FULL, digest, runCli } = require('./mac-support.cjs');
const { inspectApp } = require('./check-mac-full.cjs');
const { detachMacVolume } = require('./mac-volume-detach.cjs');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const command = async (exe, args, timeout = 120000) =>
  (await exec(exe, args, { timeout, maxBuffer: 1024 * 1024 })).stdout.trim();
async function until(read, timeout = 20 * 60 * 1000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const result = await read(); if (result) return result; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    await wait(250);
  }
  throw new Error('Timed out waiting for owned updater evidence');
}
async function electronNode(executable, script, args, log) {
  const handle = await fs.open(log, 'wx', 0o600);
  try {
    const env = { ...process.env, ELECTRON_RUN_AS_NODE: '1' };
    delete env.ACG_TEST;
    delete env.ACG_LOCAL_INDEX_PATH;
    const child = spawn(executable, [script, ...args], {
      env,
      stdio: ['ignore', handle.fd, handle.fd]
    });
    const status = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { child.kill('SIGTERM'); reject(new Error('Electron Node probe timeout')); }, 30 * 60 * 1000);
      child.once('error', error => { clearTimeout(timer); reject(error); });
      child.once('exit', (code, signal) => { clearTimeout(timer); resolve({ code, signal }); });
    });
    assert.deepEqual(status, { code: 0, signal: null });
  } finally { await handle.close(); }
}
// This GUI pass is explicit follow-up, not instrumentation of the automatic restart.
async function profileGui({ executable, profile, data, media, directory, scenario, seeded }) {
  const { _electron } = require('@playwright/test');
  const { once } = require('node:events');
  const { exerciseGuiLibrary } = require('./mac-gui-library.cjs');
  const env = { ...process.env, ACG_TEST: '1', ACG_DATA_DIR: data, ACG_USER_DATA_DIR: profile };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.ACG_LOCAL_INDEX_PATH;
  let app, exited;
  const errors = [];
  const seeding = !seeded;
  try {
    app = await _electron.launch({ executablePath: executable, env, timeout: 90000,
      args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
    exited = once(app.process(), 'exit');
    await app.evaluate(({ session }) => session.defaultSession.webRequest.onBeforeRequest(
      { urls: ['http://*/*', 'https://*/*'] }, (_request, done) => done({ cancel: true })));
    await app.context().setOffline(true);
    const page = await app.firstWindow();
    page.on('pageerror', error => errors.push(error.message));
    await page.waitForSelector('#local-search-button', { timeout: 90000 });
    const runtime = await app.evaluate(({ app }) => ({ version: app.getVersion(), packaged: app.isPackaged,
      userData: app.getPath('userData'), data: process.env.ACG_DATA_DIR, arch: process.arch }));
    assert.deepEqual(runtime, { version: FULL.version, packaged: true, userData: profile, data, arch: process.arch });
    const rpc = (method, args = {}) => page.evaluate(({ method, args }) => window.album.call(method, args), { method, args });
    if (!seeded) {
      await page.waitForSelector('#modal[open] #settings-panel-metadata:not([hidden])', { timeout: 60000 });
      await page.click('#modal-close');
      const library = await exerciseGuiLibrary(app, page, {
        importRoot: media, originalAlbum: path.join(media, 'Original Album') });
      assert.equal(library.after.favorite, 1);
      let picker;
      let custom;
      try {
        picker = await app.evaluateHandle(({ dialog }, file) => {
          const state = { original: dialog.showOpenDialog, calls: 0 };
          state.replacement = async (_window, options) => {
            if (!_window || options?.title !== '选择自定义全局壁纸' || ++state.calls !== 1 ||
                JSON.stringify(options.properties) !== JSON.stringify(['openFile', 'dontAddToRecent']) ||
                JSON.stringify(options.filters) !== JSON.stringify([{ name: '图片', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'heic', 'heif', 'tif', 'tiff'] }]))
              throw new Error('Unexpected wallpaper chooser request');
            return { canceled: false, filePaths: [file] };
          };
          dialog.showOpenDialog = state.replacement;
          return state;
        }, path.join(media, 'wallpaper-original.png'));
        custom = await rpc('wallpaperImport');
        assert.match(custom?.id, /^custom-[a-f0-9]{64}$/);
        assert.equal(await app.evaluate((_electron, state) => state.calls, picker), 1);
      } finally {
        if (picker) {
          try {
            await app.evaluate(({ dialog }, state) => {
              const unchanged = dialog.showOpenDialog === state.replacement;
              dialog.showOpenDialog = state.original;
              if (!unchanged) throw new Error('Wallpaper chooser changed');
            }, picker);
          } finally { await picker.dispose(); }
        }
      }
      const preferences = { nickname: 'Mac updater profile', autoMatch: false, metadataOnboardingSeen: true,
        wallpaperEnabled: true, wallpaperLight: custom.id, wallpaperDark: custom.id, wallpaperBlurAmount: 14 };
      for (const [key, value] of Object.entries(preferences)) await rpc('settings', { key, value });
      seeded = { preferences, custom, album: library.after, root: library.scan.root,
        photo: path.join(library.after.path, 'photo.png') };
    }
    const state = await rpc('init', { lightweight: true });
    assert.equal(state.dataDir, data);
    for (const [key, value] of Object.entries(seeded.preferences)) assert.deepEqual(state.settings[key], value, key);
    assert.ok(state.roots.some(root => root.id === seeded.root && root.path === media));
    const album = await rpc('get', { id: seeded.album.id });
    assert.equal(album.path, seeded.album.path);
    assert.equal(album.root, seeded.root);
    assert.equal(album.favorite, 1);
    const photo = await rpc('get', { path: seeded.photo });
    assert.equal(photo.path, seeded.photo);
    assert.equal(photo.root, seeded.root);
    const custom = (await rpc('wallpaperList')).find(entry => entry.id === seeded.custom.id);
    assert.ok(custom && custom.builtin === false);
    assert.equal(custom.url, seeded.custom.url);
    const decoded = await page.evaluate(async url => {
      const image = new Image(); image.src = url; await image.decode();
      return { width: image.naturalWidth, height: image.naturalHeight };
    }, custom.url);
    assert.ok(decoded.width > 0 && decoded.height > 0, 'Stored wallpaper must decode through the real image protocol');
    let renderer = null;
    if (!seeding) {
      await page.waitForFunction(() => document.querySelector('#footer-status')?.textContent === '就绪', null, { timeout: 90000 });
      await page.waitForFunction(url => {
        const layer = document.querySelector('#app-wallpaper');
        const image = layer?.querySelector('img');
        return document.documentElement.dataset.wallpaper === 'on' && layer && !layer.hidden &&
          image?.src === url && image.naturalWidth > 0 && image.naturalHeight > 0;
      }, custom.url, { timeout: 90000 });
      renderer = await page.evaluate(() => ({ footer: document.querySelector('#footer-status').textContent,
        wallpaper: document.documentElement.dataset.wallpaper,
        displayedUrl: document.querySelector('#app-wallpaper img').src }));
      assert.equal(renderer.displayedUrl, custom.url);
    }
    const status = await rpc('localIndexStatus');
    assert.equal(status.available, true);
    assert.equal(status.variant, 'full');
    assert.equal(status.path, path.resolve(path.dirname(executable), '../Resources/local-index/subjects.sqlite'));
    await page.screenshot({ path: path.join(directory, scenario + (seeding ? '-seed.png' : '-updated-profile.png')) });
    assert.deepEqual(errors, []);
    return { seeded, runtime, album, photo, decoded, renderer, status, explicitGuiReady: !seeding };
  } finally {
    if (app) {
      await app.close();
      const [code, signal] = await exited;
      assert.equal(code, 0); assert.equal(signal, null);
    }
  }
}
async function ownedRestartPid(executable, profile) {
  const lines = (await command('/bin/ps', ['-ww', '-axo', 'pid=,command='])).split('\n');
  const matches = lines.map(line => line.trim().match(/^(\d+)\s+(.*)$/)).filter(Boolean)
    .filter(row => row[2] === executable + ' --user-data-dir=' + profile);
  assert.ok(matches.length <= 1);
  return matches.length ? Number(matches[0][1]) : null;
}
async function helperReport(log, artifact) {
  let raw = '';
  let firstContent = 0;
  let failure;
  try {
    return await until(async () => {
      raw = await fs.readFile(log, 'utf8');
      if (!raw.trim()) return null; // writeFile may have created an empty file first.
      if (!firstContent) firstContent = Date.now();
      if (!raw.trimStart().startsWith('{')) throw new Error('Standalone helper failed; raw install.log preserved');
      try { return JSON.parse(raw); }
      catch (error) {
        if (!(error instanceof SyntaxError) || Date.now() - firstContent > 5000) throw error;
        return null; // Bounded retry for an incomplete success JSON write.
      }
    });
  } catch (error) {
    failure = error;
    throw error;
  } finally {
    // Preserve raw results and the private detach journal even when the helper fails.
    const preservationErrors = [];
    try {
      await fs.writeFile(artifact, raw || '[No helper result bytes observed before failure/timeout]\n', { flag: 'wx' });
    } catch (error) { preservationErrors.push(error); }
    try {
      await fs.copyFile(path.join(path.dirname(log), 'detach-diagnostics.jsonl'),
        path.join(path.dirname(artifact), path.basename(artifact, '.log') + '-detach-diagnostics.jsonl'),
        fs.constants.COPYFILE_EXCL);
    } catch (error) { if (error.code !== 'ENOENT') preservationErrors.push(error); }
    if (preservationErrors.length) {
      if (!failure) throw new AggregateError(preservationErrors, 'Could not preserve helper artifacts');
      console.error('Could not preserve all helper artifacts: ' + preservationErrors.map(error => error.stack || String(error)).join('\n'));
    }
  }
}
async function main() {
  assert.equal(process.platform, 'darwin');
  assert.equal(process.arch, process.env.ACG_MAC_EXPECT_ARCH);
  assert.equal(FULL.version, '1.2.5', 'Fresh verified Full lock is required');
  const output = path.resolve(process.env.ACG_MAC_OUTPUT);
  const evidence = path.join(output, `verification-${process.arch}`);
  const directory = path.join(evidence, 'manual-update');
  await fs.mkdir(directory); // Never reuse previous acceptance data.
  const workspace = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'acg-native-update-')));
  const mount = path.join(workspace, 'mounted');
  await fs.mkdir(mount);
  const dmg = path.join(output, `ACG-album-Setup-${FULL.version}-Full-universal.dmg`);
  const build = JSON.parse(await fs.readFile(path.join(output, 'build-report.json'), 'utf8'));
  assert.equal(await digest(dmg), build.sha256);
  const results = [];
  let mounted = false;
  try {
    const source = path.join(mount, 'ACG-album.app');
    for (const scenario of ['success', 'rollback']) {
      const root = path.join(workspace, scenario);
      await fs.mkdir(root);
      const rootIdentity = (await fs.stat(root, { bigint: true })).ino;
      const bundle = path.join(root, 'ACG-album.app');
      mounted = true;
      await command('/usr/bin/hdiutil', ['attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mount, dmg]);
      await command('/usr/bin/ditto', [source, bundle], 30 * 60 * 1000);
      await detachMacVolume(mount);
      mounted = false; // The production helper must attach its own readonly mount.
      const executable = path.join(bundle, 'Contents/MacOS/ACG-album');
      const profile = path.join(root, 'profile');
      const data = path.join(root, 'data');
      const media = path.join(root, 'media');
      const temp = path.join(root, 'temp');
      for (const folder of [profile, data, media, temp]) await fs.mkdir(folder);
      const originalAlbum = path.join(media, 'Original Album');
      await fs.mkdir(originalAlbum);
      const image = path.join(evidence, 'original-photo.png'); // Valid native-probe image from check-mac-full.
      await fs.copyFile(image, path.join(originalAlbum, 'photo.png'));
      await fs.copyFile(image, path.join(media, 'wallpaper-original.png'));
      const seededGui = await profileGui({ executable, profile, data, media, directory, scenario });
      const seeded = seededGui.seeded;
      const preservedFiles = [seeded.photo, path.join(media, 'wallpaper-original.png'),
        path.join(data, 'wallpapers', seeded.custom.id + '.webp')];
      const before = await Promise.all(preservedFiles.map(file => digest(file)));
      const libraryFile = path.join(data, 'library.sqlite');
      assert.ok((await fs.stat(libraryFile)).size > 0, 'Seed must create the real catalogue database');
      const script = path.join(root, 'parent.cjs');
      const reportFile = path.join(root, 'parent-result.json');
      const helperPath = path.join(bundle, 'Contents/Resources/app.asar/src/update-mac-install.cjs');
      const plan = { executable, dataDirectory: data, userData: profile, installer: dmg,
        sha256: build.sha256, edition: 'full', version: FULL.version, currentVersion: FULL.version,
        repository: 'GXinnnnnn/ACG-album', temporaryDirectory: temp, protectedPaths: [media],
        platform: 'darwin', packaged: true, testMode: false };
      const body = `
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { EventEmitter } = require('node:events');
const helper = require(${JSON.stringify(helperPath)});
(async () => {
  assert.equal(process.platform, 'darwin');
  assert.equal(process.arch, ${JSON.stringify(process.arch)});
  assert.ok(process.versions.electron);
  assert.equal(process.env.ELECTRON_RUN_AS_NODE, '1');
  const plan = { ...${JSON.stringify(plan)}, parentPid: process.pid };
  // Packaged service initialization and info() must make zero update requests.
  let requests = 0;
  const { createUpdater } = require(${JSON.stringify(path.join(bundle, 'Contents/Resources/app.asar/src/update-service.cjs'))});
  const updater = createUpdater({ app: { isPackaged: true, getPath: name => name === 'exe' ? plan.executable : plan.userData },
    fetch: async () => { requests++; throw new Error('Unexpected startup update request'); },
    getLibrary: async () => ({ settings: {}, dataDir: plan.dataDirectory }), testMode: false });
  await updater.info();
  await new Promise(resolve => setTimeout(resolve, 1000));
  assert.equal(requests, 0);
  if (${JSON.stringify(scenario)} === 'success') {
    const result = await helper.launchInstaller(plan);
    assert.ok(!result.staging.startsWith(${JSON.stringify(bundle)} + '/'));
    assert.equal(await fs.readFile(require('node:path').join(result.staging, 'ready'), 'utf8'), 'ready');
    await fs.writeFile(${JSON.stringify(reportFile)}, JSON.stringify({ ready: true, parentPid: process.pid, ...result }), { flag: 'wx' });
    // The helper must wait for this actual parent to exit before touching the app.
    process.exit(0);
  } else {
    const original = (await fs.stat(${JSON.stringify(bundle)}, { bigint: true })).ino.toString();
    let launches = 0;
    await assert.rejects(helper.runInstallation(plan, {
      waitForParent: async pid => assert.equal(pid, process.pid),
      spawnProcess: () => { const child = new EventEmitter(); child.unref = () => {}; launches++;
        queueMicrotask(() => child.emit('error', new Error('owned-restart-failure'))); return child; }
    }), /owned-restart-failure/);
    assert.equal((await fs.stat(${JSON.stringify(bundle)}, { bigint: true })).ino.toString(), original);
    assert.equal(launches, 2, 'Failed new launch and restored-original restart are both attempted');
    await fs.writeFile(${JSON.stringify(reportFile)}, JSON.stringify({ rollback: true, originalInodeRestored: true, realMountCopySignatureHash: true, injectedRestartFailure: true }), { flag: 'wx' });
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
`;
      await fs.writeFile(script, body, { flag: 'wx', mode: 0o600 });
      await electronNode(executable, script, [], path.join(directory, scenario + '-parent.log'));
      const parent = JSON.parse(await fs.readFile(reportFile, 'utf8'));
      let installation;
      if (scenario === 'success') {
        installation = await helperReport(parent.log, path.join(directory, scenario + '-helper-install.log'));
        assert.equal(installation.ok, true);
        assert.equal(installation.version, FULL.version);
        // Actual detached process stability is separate from explicit GUI readiness below.
        const restartedPid = await until(() => ownedRestartPid(executable, profile), 30000);
        assert.ok(restartedPid > 1 && restartedPid !== process.pid);
        const observedAt = Date.now();
        try {
          while (Date.now() - observedAt < 5000) {
            assert.equal(await ownedRestartPid(executable, profile), restartedPid, 'Automatic restarted app exited during stability observation');
            process.kill(restartedPid, 0);
            await wait(250);
          }
          installation.automaticProcessStableMs = Date.now() - observedAt;
          installation.automaticRendererReady = 'not instrumented';
        } finally {
          // Revalidate the exact owned executable/profile pair before sending any signal.
          if (await ownedRestartPid(executable, profile) === restartedPid) {
            process.kill(restartedPid, 'SIGTERM');
            await until(async () => { try { process.kill(restartedPid, 0); return false; } catch (error) { if (error.code === 'ESRCH') return true; throw error; } }, 30000);
          }
        }
        installation.restartedPid = restartedPid;
      }
      const inspection = await inspectApp(bundle); // Real FAT slices, codesign, Full DB and seven wallpapers.
      assert.deepEqual(await Promise.all(preservedFiles.map(file => digest(file))), before);
      const updatedGui = await profileGui({ executable, profile, data, media, directory, scenario, seeded });
      assert.deepEqual(await Promise.all(preservedFiles.map(file => digest(file))), before);
      results.push({ scenario, parent, installation, inspection, seededGui, updatedGui,
        preservation: { actualProfileQueried: true, actualSettings: seeded.preferences,
          actualRoot: media, actualAlbum: seeded.album.id, files: preservedFiles.map((file, i) => ({ file, sha256: before[i] })) },
        automaticProcessRestart: scenario === 'success', automaticRendererReady: 'not instrumented',
        explicitFollowupGuiReady: true,
        noStartupUpdateRequests: 'packaged updater constructor and info(); GUI startup covered separately by controller contracts',
        sameVersionMechanismProbe: true });
      await fs.writeFile(path.join(directory, scenario + '-result.json'), JSON.stringify(results.at(-1), null, 2) + '\n', { flag: 'wx' });
      // Only completed, disposable CI fixtures; retain all report/log evidence outside root.
      // This avoids retaining four additional Full bundles on the constrained runner.
      assert.equal(path.dirname(root), workspace);
      assert.equal(await fs.realpath(root), root);
      assert.equal((await fs.stat(root, { bigint: true })).ino, rootIdentity);
      await fs.rm(root, { recursive: true });
    }
    await fs.writeFile(path.join(directory, 'report.json'), JSON.stringify({ ok: true, nativeArch: process.arch,
      sha256: build.sha256, sourceCommit: build.sourceCommit, workspace, results,
      limits: ['Same 1.2.5 DMG exercises installer replacement; release discovery/version policy is covered separately.',
        'Rollback injects restart failure only; real native mount, copy, hashing, signature and filesystem activation remain enabled.'] }, null, 2) + '\n', { flag: 'wx' });
  } catch (error) {
    await fs.writeFile(path.join(directory, 'error.json'), JSON.stringify({ error: error.stack, workspace }, null, 2) + '\n', { flag: 'wx' });
    throw error;
  } finally {
    if (mounted) await detachMacVolume(mount);
  }
}
if (require.main === module) runCli(main);
module.exports = { main };
