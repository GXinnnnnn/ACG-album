'use strict';

// Standalone on purpose: this file is copied outside the running .app before it
// is launched with Electron's Node mode. Never execute a helper from the DMG.
const path = require('node:path').posix;
const virtualFs = require('node:fs/promises');
// Bundle validation needs physical files, not Electron's cached ASAR directories.
const fs = process.versions.electron ? require('original-fs').promises : virtualFs;
const { constants } = require('node:fs');
const os = require('node:os');
const { createHash } = require('node:crypto');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const exec = promisify(execFile);
const IDENTIFIER = 'local.acg.album';
const APP = 'ACG-album.app';
const EXECUTABLE = 'Contents/MacOS/ACG-album';
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function contains(directory, value, foldCase = true) {
  const relative = path.relative(
    foldCase ? directory.toLowerCase() : directory,
    foldCase ? value.toLowerCase() : value
  );
  return (
    relative === '' ||
    (relative !== '..' && !relative.startsWith('../') && !path.isAbsolute(relative))
  );
}
const SYSTEM_ALIASES = { '/var': '/private/var', '/tmp': '/private/tmp' };
function canonicalName(value) {
  for (const [alias, target] of Object.entries(SYSTEM_ALIASES))
    if (value === alias || value.startsWith(alias + '/')) return target + value.slice(alias.length);
  return value;
}
function overlaps(a, b) {
  a = canonicalName(a);
  b = canonicalName(b);
  return contains(a, b) || contains(b, a);
}
function validPath(value) {
  return (
    typeof value === 'string' &&
    value.startsWith('/') &&
    value !== '/' &&
    value.length < 4096 &&
    !/[\x00-\x1f\x7f\\]/.test(value) &&
    path.normalize(value) === value
  );
}
function installationPlan({
  executable,
  dataDirectory,
  userData,
  installer,
  sha256,
  parentPid,
  edition,
  version,
  repository,
  protectedPaths = [],
  temporaryDirectory,
  mode = 'full',
  platform = process.platform,
  packaged,
  testMode = process.env.ACG_TEST === '1'
} = {}) {
  if (platform !== 'darwin' || packaged !== true || testMode)
    throw new Error('仅正式 Mac 应用支持应用内安装更新。');
  if (
    ![executable, dataDirectory, userData, installer].every(validPath) ||
    (temporaryDirectory !== undefined && !validPath(temporaryDirectory)) ||
    !Array.isArray(protectedPaths) ||
    !protectedPaths.every(validPath)
  )
    throw new Error('Mac 更新路径无效；请使用独立的程序、资料和原图目录。');
  const directory = path.dirname(path.dirname(path.dirname(executable)));
  if (
    path.basename(directory) !== APP ||
    executable !== path.join(directory, EXECUTABLE) ||
    !installer.endsWith('.dmg') ||
    !/^[a-f\d]{64}$/i.test(sha256 || '') ||
    !Number.isSafeInteger(parentPid) ||
    parentPid <= 0 ||
    edition !== 'full' ||
    mode !== 'full' ||
    !/^\d+\.\d+\.\d+$/.test(version || '') ||
    !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository || '') ||
    repository.split('/').some((part) => part === '.' || part === '..')
  )
    throw new Error('Mac 完整包安装信息无效。');
  const external = [
    dataDirectory,
    userData,
    installer,
    ...protectedPaths,
    ...(temporaryDirectory ? [temporaryDirectory] : [])
  ];
  if (external.some((value) => overlaps(directory, value)))
    throw new Error('程序目录与资料、原图或更新临时目录重叠，无法安全更新。');
  return {
    mode,
    executable,
    directory,
    dataDirectory,
    userData,
    installer,
    sha256: sha256.toLowerCase(),
    parentPid,
    edition,
    version,
    repository,
    identifier: IDENTIFIER,
    protectedPaths: [...protectedPaths],
    ...(temporaryDirectory ? { temporaryDirectory } : {})
  };
}
function dependencies(options = {}) {
  return {
    fileSystem: fs,
    runCommand: async (command, args, { timeoutMs = 30000, raw = false } = {}) => {
      const result = await exec(command, args, {
        encoding: 'utf8',
        timeout: timeoutMs,
        maxBuffer: 1024 * 1024,
        windowsHide: true
      });
      return raw ? result : result.stdout.trim();
    },
    wait: delay,
    recordDiagnostic: async () => {},
    spawnProcess: spawn,
    waitForParent: async (pid) => {
      const deadline = Date.now() + 120000;
      while (true) {
        try {
          process.kill(pid, 0);
        } catch (error) {
          if (error.code === 'ESRCH') return;
          throw error;
        }
        if (Date.now() >= deadline)
          throw new Error('Application did not exit within 120 seconds; update was not started.');
        await delay(250);
      }
    },
    ...options
  };
}
async function assertNoLinkedAncestors(value, fileSystem = fs, { allowMissing = false } = {}) {
  let current = '/';
  const parts = value.slice(1).split('/');
  for (let i = 0; i < parts.length; i++) {
    current = path.join(current, parts[i]);
    let stat;
    try {
      stat = await fileSystem.lstat(current);
    } catch (error) {
      if (allowMissing && error.code === 'ENOENT') return;
      throw error;
    }
    if (stat.isSymbolicLink() || (i < parts.length - 1 && !stat.isDirectory()))
      throw new Error('Update path contains a link or non-directory: ' + current);
  }
}
async function canonicalizePath(value, fileSystem = fs, { allowMissing = false } = {}) {
  if (!validPath(value)) throw new Error('Invalid Mac update path.');
  const canonical = canonicalName(value);
  if (canonical !== value) {
    const alias = Object.keys(SYSTEM_ALIASES).find(
      (key) => value === key || value.startsWith(key + '/')
    );
    if (
      !(await fileSystem.lstat(alias)).isSymbolicLink() ||
      (await fileSystem.realpath(alias)) !== SYSTEM_ALIASES[alias]
    )
      throw new Error('Unexpected macOS system alias: ' + alias);
  }
  await assertNoLinkedAncestors(canonical, fileSystem, { allowMissing });
  return canonical;
}
const identity = (stat) => `${stat.dev}:${stat.ino}`;
const fileIdentity = async (value, fileSystem) =>
  identity(await fileSystem.lstat(value, { bigint: true }));
async function assertSeparatedPaths(plan, fileSystem) {
  const ancestors = async (value) => {
    const ids = [];
    while (true) {
      try {
        ids.push(await fileIdentity(value, fileSystem));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      const parent = path.dirname(value);
      if (parent === value) return ids;
      value = parent;
    }
  };
  const targetId = await fileIdentity(plan.directory, fileSystem);
  const targetAncestors = await ancestors(plan.directory);
  for (const value of [
    plan.dataDirectory,
    plan.userData,
    plan.installer,
    plan.temporaryDirectory,
    ...plan.protectedPaths
  ]) {
    const externalAncestors = await ancestors(value);
    let externalId;
    try {
      externalId = await fileIdentity(value, fileSystem);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (
      externalAncestors.includes(targetId) ||
      (externalId && targetAncestors.includes(externalId))
    )
      throw new Error('Application and protected paths physically overlap.');
  }
}
async function hashFile(file, fileSystem, { sqlite = false, bytes } = {}) {
  await assertNoLinkedAncestors(file, fileSystem);
  const before = await fileSystem.lstat(file, { bigint: true });
  if (!before.isFile() || (sqlite && (before.nlink !== 1n || before.size !== BigInt(bytes))))
    throw new Error('Update file must be a regular unlinked file of the expected size.');
  const handle = await fileSystem.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    if (identity(await handle.stat({ bigint: true })) !== identity(before))
      throw new Error('Update file changed while opening.');
    if (sqlite) {
      const header = Buffer.alloc(100);
      const { bytesRead } = await handle.read(header, 0, header.length, 0);
      const pageSize = header.readUInt16BE(16) === 1 ? 65536 : header.readUInt16BE(16);
      if (
        bytesRead !== 100 ||
        header.subarray(0, 16).toString('binary') !== 'SQLite format 3\0' ||
        pageSize < 512 ||
        pageSize > 65536 ||
        pageSize & (pageSize - 1) ||
        bytes % pageSize !== 0 ||
        ![1, 2].includes(header[18]) ||
        ![1, 2].includes(header[19])
      )
        throw new Error('Full database has an invalid SQLite header.');
    }
    const hash = createHash('sha256');
    for await (const chunk of handle.createReadStream({
      autoClose: false,
      start: 0,
      highWaterMark: 1024 * 1024
    }))
      hash.update(chunk);
    const after = await handle.stat({ bigint: true });
    if (after.size !== before.size || after.mtimeNs !== before.mtimeNs)
      throw new Error('DMG changed while hashing.');
    return hash.digest('hex');
  } finally {
    await handle.close();
  }
}
async function verifyUniversalExecutable(file, fileSystem) {
  await assertNoLinkedAncestors(file, fileSystem);
  const before = await fileSystem.lstat(file, { bigint: true });
  const invalid = () =>
    new Error('Update executable is not a valid x86_64/arm64 universal FAT Mach-O file.');
  if (!before.isFile() || before.nlink !== 1n || before.size < 8n) throw invalid();
  const unchanged = (stat) =>
    stat.isFile() &&
    stat.nlink === 1n &&
    identity(stat) === identity(before) &&
    stat.size === before.size &&
    stat.mtimeNs === before.mtimeNs;
  const handle = await fileSystem.open(file, constants.O_RDONLY | (constants.O_NOFOLLOW || 0));
  try {
    if (!unchanged(await handle.stat({ bigint: true })))
      throw new Error('Executable changed while opening.');
    const header = Buffer.alloc(8192);
    if ((await handle.read(header, 0, 8, 0)).bytesRead !== 8) throw invalid();
    const [order, entry] =
      {
        0xcafebabe: ['BE', 20],
        0xbebafeca: ['LE', 20],
        0xcafebabf: ['BE', 32],
        0xbfbafeca: ['LE', 32]
      }[header.readUInt32BE(0)] || [];
    if (!order) throw invalid();
    const u32 = (offset) => header['readUInt32' + order](offset);
    const count = u32(4);
    const length = 8 + count * entry;
    if (count < 1 || count > 16 || length > header.length || BigInt(length) > before.size)
      throw invalid();
    if ((await handle.read(header, 8, length - 8, 8)).bytesRead !== length - 8) throw invalid();
    const cpus = new Set();
    const ranges = [];
    for (let row = 8; row < length; row += entry) {
      const cpu = u32(row);
      const wide = entry === 32;
      const offset = wide ? header['readBigUInt64' + order](row + 8) : BigInt(u32(row + 8));
      const size = wide ? header['readBigUInt64' + order](row + 16) : BigInt(u32(row + 12));
      const align = u32(row + (wide ? 24 : 16));
      const end = offset + size;
      if (
        ![0x01000007, 0x0100000c].includes(cpu) ||
        cpus.has(cpu) ||
        offset < BigInt(length) ||
        size === 0n ||
        end > before.size ||
        align > 63 ||
        offset % (1n << BigInt(align)) !== 0n ||
        (wide && u32(row + 28) !== 0) ||
        ranges.some(([start, stop]) => offset < stop && end > start)
      )
        throw invalid();
      cpus.add(cpu);
      ranges.push([offset, end]);
    }
    if (cpus.size !== 2) throw invalid();
    if (
      !unchanged(await handle.stat({ bigint: true })) ||
      !unchanged(await fileSystem.lstat(file, { bigint: true }))
    )
      throw new Error('Executable changed during architecture verification.');
  } finally {
    await handle.close();
  }
}
async function assertBundleTree(bundle, fileSystem) {
  // Electron frameworks contain legitimate relative symlinks. They must resolve
  // within this exact bundle; ancestor links and escaping links are forbidden.
  const pending = [bundle];
  while (pending.length) {
    const current = pending.pop();
    const stat = await fileSystem.lstat(current);
    if (stat.isSymbolicLink()) {
      const link = await fileSystem.readlink(current);
      if (
        path.isAbsolute(link) ||
        !contains(bundle, path.resolve(path.dirname(current), link), false) ||
        !contains(bundle, await fileSystem.realpath(current), false)
      )
        throw new Error('Application bundle contains an escaping link: ' + current);
    } else if (stat.isDirectory()) {
      for (const name of await fileSystem.readdir(current)) pending.push(path.join(current, name));
    } else if (!stat.isFile())
      throw new Error('Application bundle contains a special file: ' + current);
  }
}
async function verifyBundle(
  bundle,
  expectedVersion,
  { universal = false, expectedIndexIdentity, ...options } = {}
) {
  const { fileSystem, runCommand } = dependencies(options);
  const executable = path.join(bundle, EXECUTABLE);
  const plist = path.join(bundle, 'Contents/Info.plist');
  await assertNoLinkedAncestors(bundle, fileSystem);
  await assertNoLinkedAncestors(executable, fileSystem);
  await assertNoLinkedAncestors(plist, fileSystem);
  if (
    !(await fileSystem.lstat(bundle)).isDirectory() ||
    !(await fileSystem.lstat(executable)).isFile() ||
    !(await fileSystem.lstat(plist)).isFile()
  )
    throw new Error('Application bundle layout is invalid.');
  await fileSystem.access(executable, constants.X_OK);
  const field = (key) => runCommand('/usr/bin/plutil', ['-extract', key, 'raw', '-o', '-', plist]);
  const id = await field('CFBundleIdentifier');
  const version = await field('CFBundleShortVersionString');
  const name = await field('CFBundleExecutable');
  if (
    id !== IDENTIFIER ||
    name !== 'ACG-album' ||
    !/^\d+\.\d+\.\d+$/.test(version) ||
    (expectedVersion && version !== expectedVersion)
  )
    throw new Error(
      'Application identifier, executable or version does not match the verified update.'
    );
  await assertBundleTree(bundle, fileSystem);
  await runCommand('/usr/bin/codesign', ['--verify', '--deep', '--strict', bundle], {
    timeoutMs: 120000
  });
  let indexIdentity;
  if (universal) {
    await verifyUniversalExecutable(executable, fileSystem);
    const manifest = path.join(bundle, 'Contents/Resources/local-index/manifest.json');
    await assertNoLinkedAncestors(manifest, fileSystem);
    const stat = await fileSystem.lstat(manifest);
    if (!stat.isFile() || stat.nlink !== 1 || stat.size <= 0 || stat.size > 65536)
      throw new Error('Full index manifest is invalid.');
    const index = JSON.parse(await fileSystem.readFile(manifest, 'utf8'));
    if (
      index.manifestVersion !== 1 ||
      index.bundled !== true ||
      index.variant !== 'full' ||
      index.database !== 'subjects.sqlite' ||
      index.readerSchemaVersion !== 1 ||
      typeof index.dataVersion !== 'string' ||
      !index.dataVersion ||
      index.dataVersion.length > 128 ||
      !Number.isSafeInteger(index.bytes) ||
      index.bytes < 512 ||
      !/^[a-f\d]{64}$/.test(index.sha256 || '')
    )
      throw new Error('Update application is not the Full edition or has invalid index identity.');
    indexIdentity = {
      dataVersion: index.dataVersion,
      readerSchemaVersion: index.readerSchemaVersion,
      bytes: index.bytes,
      sha256: index.sha256
    };
    if (
      expectedIndexIdentity &&
      JSON.stringify(indexIdentity) !== JSON.stringify(expectedIndexIdentity)
    )
      throw new Error('Full index identity changed during staging.');
    const database = path.join(path.dirname(manifest), index.database);
    if (
      (await hashFile(database, fileSystem, { sqlite: true, bytes: index.bytes })) !== index.sha256
    )
      throw new Error('Full database SHA-256 does not match its manifest.');
  }
  return {
    version,
    identity: await fileIdentity(bundle, fileSystem),
    ...(indexIdentity ? { indexIdentity } : {})
  };
}
async function preflightInstallation(input, options = {}) {
  const deps = dependencies(options);
  const { fileSystem } = deps;
  const normalized = { ...input };
  for (const key of ['executable', 'installer', 'dataDirectory', 'userData', 'temporaryDirectory'])
    normalized[key] = await canonicalizePath(
      input[key] ?? (key === 'temporaryDirectory' ? os.tmpdir() : undefined),
      fileSystem,
      { allowMissing: ['dataDirectory', 'userData'].includes(key) }
    );
  normalized.protectedPaths = await Promise.all(
    (input.protectedPaths || []).map((value) =>
      canonicalizePath(value, fileSystem, { allowMissing: true })
    )
  );
  const originals = {
    originalDataDirectory: input.originalDataDirectory ?? input.dataDirectory,
    originalUserData: input.originalUserData ?? input.userData
  };
  for (const [original, canonical] of [
    ['originalDataDirectory', 'dataDirectory'],
    ['originalUserData', 'userData']
  ])
    if (
      (await canonicalizePath(originals[original], fileSystem, { allowMissing: true })) !==
      normalized[canonical]
    )
      throw new Error('Original profile path no longer matches its canonical directory.');
  const plan = installationPlan({
    ...normalized,
    platform: 'darwin',
    packaged: true,
    testMode: false
  });
  for (const value of [plan.directory, plan.installer, plan.temporaryDirectory])
    await assertNoLinkedAncestors(value, fileSystem);
  for (const value of [plan.dataDirectory, plan.userData, ...plan.protectedPaths])
    await assertNoLinkedAncestors(value, fileSystem, { allowMissing: true });
  await assertSeparatedPaths(plan, fileSystem);
  if (!(await fileSystem.lstat(plan.temporaryDirectory)).isDirectory())
    throw new Error('Temporary directory is invalid.');
  try {
    await fileSystem.access(path.dirname(plan.directory), constants.W_OK | constants.X_OK);
    await fileSystem.access(plan.directory, constants.W_OK | constants.X_OK);
  } catch {
    throw new Error(
      '应用目录不可写；请手动更新 /Applications 中的应用。自动更新不会请求提权或改用其他资料目录。'
    );
  }
  const original = await verifyBundle(plan.directory, input.currentVersion, deps);
  if (input.targetIdentity && input.targetIdentity !== original.identity)
    throw new Error('Original application bundle changed after preflight.');
  if ((await hashFile(plan.installer, fileSystem)) !== plan.sha256)
    throw new Error('DMG SHA-256 changed; installation was not started.');
  return {
    ...plan,
    ...originals,
    targetIdentity: original.identity,
    currentVersion: original.version
  };
}
async function restart(plan, deps) {
  const userData = plan.originalUserData ?? plan.userData;
  const dataDirectory = plan.originalDataDirectory ?? plan.dataDirectory;
  if (
    (await canonicalizePath(userData, deps.fileSystem, { allowMissing: true })) !==
      canonicalName(plan.userData) ||
    (await canonicalizePath(dataDirectory, deps.fileSystem, { allowMissing: true })) !==
      canonicalName(plan.dataDirectory)
  )
    throw new Error('Original profile path changed; refusing to restart with another profile.');
  const env = { ...process.env, ACG_DATA_DIR: dataDirectory, ACG_USER_DATA_DIR: userData };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = deps.spawnProcess(plan.executable, ['--user-data-dir=' + userData], {
    cwd: plan.directory,
    env,
    detached: true,
    stdio: 'ignore'
  });
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('spawn', resolve);
  });
  child.unref();
}
async function ownedDirectory(parent, prefix, fileSystem) {
  await assertNoLinkedAncestors(parent, fileSystem);
  const directory = await fileSystem.mkdtemp(path.join(parent, prefix));
  await fileSystem.chmod(directory, 0o700);
  return directory;
}
async function renameIntoReservation(source, destination, reservationIdentity, fileSystem) {
  await assertNoLinkedAncestors(destination, fileSystem);
  if (
    (await fileIdentity(destination, fileSystem)) !== reservationIdentity ||
    (await fileSystem.readdir(destination)).length !== 0
  )
    throw new Error('Application reservation changed; refusing to replace it.');
  // Workspace and target share their parent volume. POSIX rename replaces this
  // owned empty directory without copying another multi-gigabyte Full payload.
  await fileSystem.rename(source, destination);
  return fileIdentity(destination, fileSystem);
}
function errorDetails(error, depth = 0) {
  return {
    name: error?.name,
    message: String(error?.message ?? error),
    stack: error?.stack,
    code: error?.code ?? null,
    signal: error?.signal ?? null,
    killed: error?.killed === true,
    stdout: String(error?.stdout ?? ''),
    stderr: String(error?.stderr ?? ''),
    ...(depth < 3 && error?.cause ? { cause: errorDetails(error.cause, depth + 1) } : {}),
    ...(depth < 3 && error instanceof AggregateError
      ? { errors: error.errors.map((item) => errorDetails(item, depth + 1)) }
      : {})
  };
}
async function recordDiagnostic(deps, record) {
  try {
    await deps.recordDiagnostic({ at: new Date().toISOString(), ...record });
  } catch {
    // Diagnostics must never change installation, retry or recovery decisions.
  }
}
async function diagnoseBusyMount(mount, deps) {
  await recordDiagnostic(deps, {
    event: 'busy-helper',
    mount,
    pid: process.pid,
    ppid: process.ppid,
    executable: process.execPath,
    cwd: process.cwd()
  });
  const probes = [
    ['/usr/sbin/lsof', ['-nP', '-F0pcftn', '+f', '--', mount]],
    ['/usr/sbin/lsof', ['-nP', '-a', '-p', String(process.pid), '-d', 'cwd,txt', '-F0pcftn']],
    ['/usr/bin/hdiutil', ['info', '-plist']]
  ];
  for (const [command, args] of probes) {
    try {
      const result = await deps.runCommand(command, args, { timeoutMs: 2000, raw: true });
      await recordDiagnostic(deps, {
        event: 'busy-probe',
        mount,
        command,
        args,
        code: 0,
        stdout: String(result?.stdout ?? result ?? ''),
        stderr: String(result?.stderr ?? '')
      });
    } catch (error) {
      await recordDiagnostic(deps, {
        event: 'busy-probe',
        mount,
        command,
        args,
        ...errorDetails(error)
      });
    }
  }
}
async function detachOwnedMount(mount, state, deps) {
  const command = '/usr/bin/hdiutil';
  const args = ['detach', mount];
  while (state.attempts < 3) {
    const attempt = ++state.attempts;
    try {
      const result = await deps.runCommand(command, args, { timeoutMs: 30000, raw: true });
      await recordDiagnostic(deps, {
        event: 'detach-attempt',
        mount,
        command,
        args,
        attempt,
        code: 0,
        stdout: String(result?.stdout ?? result ?? ''),
        stderr: String(result?.stderr ?? '')
      });
      return;
    } catch (error) {
      await recordDiagnostic(deps, {
        event: 'detach-attempt',
        mount,
        command,
        args,
        attempt,
        ...errorDetails(error)
      });
      const busy =
        Number.isInteger(error?.code) &&
        error.code > 0 &&
        error.signal === null &&
        !error.killed &&
        /\bResource busy\b|(?:卷|资源)(?:正)?忙/i.test(String(error.stderr ?? ''));
      if (!busy) throw error;
      if (attempt === 1) {
        try {
          await diagnoseBusyMount(mount, deps);
        } catch {}
      }
      if (attempt === 3) throw error;
      await deps.wait([500, 1000][attempt - 1]);
    }
  }
}
async function runInstallation(input, options = {}) {
  const deps = dependencies(options);
  const { fileSystem, runCommand } = deps;
  // Keep the launcher's pinned original available for a safe restart even if
  // the first post-exit preflight rejects a subsequently modified download.
  let plan = {
    ...installationPlan({ ...input, platform: 'darwin', packaged: true, testMode: false }),
    targetIdentity: input.targetIdentity,
    currentVersion: input.currentVersion,
    originalDataDirectory: input.originalDataDirectory,
    originalUserData: input.originalUserData
  };
  // A timed-out parent must leave both the installation and mounted volumes alone.
  await deps.waitForParent(plan.parentPid);
  let workspace,
    mount,
    mounted = false,
    backedUp = false,
    activatedIdentity;
  let failure;
  const detachState = { attempts: 0 };
  try {
    plan = await preflightInstallation(input, deps);
    workspace = await ownedDirectory(
      path.dirname(plan.directory),
      '.ACG-album-update-',
      fileSystem
    );
    mount = await ownedDirectory(plan.temporaryDirectory, 'acg-album-mount-', fileSystem);
    for (const value of [plan.dataDirectory, plan.userData, plan.installer, ...plan.protectedPaths])
      if (overlaps(workspace, value) || overlaps(mount, value))
        throw new Error('Owned update staging overlaps a protected path.');
    const source = path.join(mount, APP);
    // All parameters are argv values, never executable shell text.
    // Attempt detach even when attach fails after mounting but before returning.
    mounted = true;
    await runCommand(
      '/usr/bin/hdiutil',
      ['attach', '-readonly', '-nobrowse', '-noautoopen', '-mountpoint', mount, plan.installer],
      { timeoutMs: 120000 }
    );
    const replacement = await verifyBundle(source, plan.version, { ...deps, universal: true });
    const incoming = path.join(workspace, 'incoming.app');
    await fileSystem.mkdir(incoming, { mode: 0o700 }); // CreateNew, never merge into a pre-existing sibling.
    await runCommand('/usr/bin/ditto', [source, incoming], { timeoutMs: 30 * 60 * 1000 });
    await verifyBundle(incoming, plan.version, {
      ...deps,
      universal: true,
      expectedIndexIdentity: replacement.indexIdentity
    });
    // Release the source volume before activation. A detach failure is still safe.
    await detachOwnedMount(mount, detachState, deps);
    mounted = false;
    await preflightInstallation(plan, deps); // Target identity, protected ancestors and DMG hash again.
    const backup = path.join(workspace, 'backup.app'); // Private workspace, destination has never existed.
    await fileSystem.rename(plan.directory, backup);
    backedUp = true;
    // Refuse an existing target. Recheck our exclusive, empty reservation before
    // the same-volume rename; this is not a dirfd lock against a hostile user race.
    await fileSystem.mkdir(plan.directory, { mode: 0o755 });
    activatedIdentity = await fileIdentity(plan.directory, fileSystem);
    activatedIdentity = await renameIntoReservation(
      incoming,
      plan.directory,
      activatedIdentity,
      fileSystem
    );
    await verifyBundle(plan.directory, plan.version, {
      ...deps,
      universal: true,
      expectedIndexIdentity: replacement.indexIdentity
    });
    await restart(plan, deps);
    return { directory: plan.directory, backup, workspace, version: plan.version };
  } catch (error) {
    failure = error;
    if (backedUp) {
      try {
        if (activatedIdentity) {
          await assertNoLinkedAncestors(plan.directory, fileSystem);
          if ((await fileIdentity(plan.directory, fileSystem)) !== activatedIdentity)
            throw new Error('Application path changed; refusing to overwrite it during rollback.');
          await fileSystem.rename(plan.directory, path.join(workspace, 'failed.app'));
        }
        // Exclusive reservation also prevents rollback overwriting a foreign app.
        await fileSystem.mkdir(plan.directory, { mode: 0o755 });
        const reservationIdentity = await fileIdentity(plan.directory, fileSystem);
        await renameIntoReservation(
          path.join(workspace, 'backup.app'),
          plan.directory,
          reservationIdentity,
          fileSystem
        );
        await verifyBundle(plan.directory, plan.currentVersion, deps);
      } catch (rollback) {
        throw new Error(
          `Mac update failed: ${error.message}; rollback failed: ${rollback.message}. Original backup retained at ${path.join(workspace, 'backup.app')}`,
          { cause: error }
        );
      }
    }
    // Only restart the original after successful validation/restoration. Spawn
    // acknowledgement does not claim the new GUI is healthy; keep the backup.
    if (plan) {
      try {
        if (!backedUp && (await fileIdentity(plan.directory, fileSystem)) !== plan.targetIdentity)
          throw new Error('Original bundle changed; refusing to restart another application.');
        await verifyBundle(plan.directory, plan.currentVersion, deps);
        await restart(plan, deps);
      } catch {
        /* Leave recovery copies in place; the original error is primary. */
      }
    }
    throw error;
  } finally {
    // One budget per owned mount: a failed main-path detach must not start a
    // second retry series in finally. Earlier work failures still need cleanup.
    if (mounted && detachState.attempts === 0) {
      try {
        await detachOwnedMount(mount, detachState, deps);
        mounted = false;
      } catch (error) {
        if (!failure) throw error;
        await recordDiagnostic(deps, {
          event: 'cleanup-detach-failure',
          workError: errorDetails(failure),
          detachError: errorDetails(error)
        });
        throw new AggregateError(
          [failure, error],
          'Mac update and owned-volume detach both failed.',
          { cause: failure }
        );
      }
    }
    // No recursive cleanup: backup, failed payload and diagnostics remain owned
    // recovery evidence. Never delete DMG, profile, wallpaper or media paths.
  }
}
async function launchInstaller(input, options = {}) {
  const deps = dependencies(options);
  const { fileSystem, spawnProcess } = deps;
  const plan = await preflightInstallation(input, deps);
  const staging = await ownedDirectory(
    path.dirname(plan.installer),
    '.acg-mac-helper-',
    fileSystem
  );
  const script = path.join(staging, 'install.cjs');
  const planFile = path.join(staging, 'plan.json');
  // The parent imports this source from inside app.asar; only this read is virtual.
  await fileSystem.writeFile(script, await virtualFs.readFile(__filename, 'utf8'), {
    flag: 'wx',
    mode: 0o600
  });
  await fileSystem.writeFile(planFile, JSON.stringify(plan), { flag: 'wx', mode: 0o600 });
  const child = spawnProcess(plan.executable, [script, '--apply-mac-update', planFile], {
    detached: true,
    stdio: 'ignore',
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }
  });
  let childError;
  child.once('error', (error) => {
    childError = error;
  });
  await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('spawn', resolve);
  });
  const ready = path.join(staging, 'ready');
  const deadline = Date.now() + (options.readyTimeoutMs ?? 15000);
  while (true) {
    if (childError) throw childError;
    try {
      if ((await fileSystem.readFile(ready, 'utf8')) === 'ready') break;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    if (Date.now() >= deadline) {
      child.kill();
      throw new Error('Mac update helper did not become ready; application has not exited.');
    }
    await delay(25);
  }
  child.unref();
  return { staging, log: path.join(staging, 'install.log') };
}
module.exports = {
  installationPlan,
  preflightInstallation,
  launchInstaller,
  runInstallation,
  verifyBundle,
  assertNoLinkedAncestors,
  canonicalizePath
};

if (require.main === module && process.argv[2] === '--apply-mac-update') {
  (async () => {
    if (process.platform !== 'darwin') throw new Error('Mac update helper requires macOS.');
    const planFile = process.argv[3];
    if (!validPath(planFile)) throw new Error('Invalid helper plan path.');
    await assertNoLinkedAncestors(planFile);
    if ((await fs.lstat(planFile)).size > 65536) throw new Error('Helper plan is too large.');
    const plan = JSON.parse(await fs.readFile(planFile, 'utf8'));
    if (plan.parentPid !== process.ppid)
      throw new Error('Update helper is not attached to its own application parent.');
    // The journal lives beside the copied helper, never on its source volume.
    // Failure to collect diagnostics must not change an update's outcome.
    let journal;
    try {
      journal = await fs.open(
        path.join(path.dirname(planFile), 'detach-diagnostics.jsonl'),
        'wx',
        0o600
      );
    } catch {}
    try {
      await fs.writeFile(path.join(path.dirname(planFile), 'ready'), 'ready', {
        flag: 'wx',
        mode: 0o600
      });
      const result = await runInstallation(plan, {
        recordDiagnostic: async (record) => {
          if (journal) await journal.appendFile(JSON.stringify(record) + '\n');
        }
      });
      await fs.writeFile(
        path.join(path.dirname(planFile), 'install.log'),
        JSON.stringify({ ok: true, ...result }),
        { flag: 'wx', mode: 0o600 }
      );
    } catch (error) {
      await fs.writeFile(
        path.join(path.dirname(planFile), 'install.log'),
        (error.stack || String(error)) + '\n' + JSON.stringify(errorDetails(error)),
        { flag: 'wx', mode: 0o600 }
      );
      throw error;
    } finally {
      if (journal) await journal.close().catch(() => {});
    }
  })().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
