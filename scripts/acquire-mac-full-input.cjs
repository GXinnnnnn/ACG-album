'use strict';
// Read-only draft-release acquisition. Never upload/publish; never print tokens.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { FULL, digest } = require('./mac-support.cjs');
async function main() {
  if (!process.env.GH_TOKEN) throw new Error('Scoped GitHub token required for draft release read');
  const parent = process.env.RUNNER_TEMP;
  if (!parent || !path.isAbsolute(parent)) throw new Error('Absolute RUNNER_TEMP required');
  const directory = path.join(parent, 'acg-full-input-1.2.4');
  await fsp.mkdir(directory); // Exclusive fresh directory, no reuse/overwrite.
  const result = spawnSync('gh', ['release', 'download', 'v1.2.4',
    '--repo', 'GXinnnnnn/ACG-album', '--pattern', FULL.installer, '--dir', directory],
    { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('Draft Full download failed');
  const filename = path.join(directory, FULL.installer);
  const before = await fsp.lstat(filename);
  if (!before.isFile() || before.isSymbolicLink() || before.size !== FULL.installerBytes)
    throw new Error('Draft Full size/type mismatch');
  if (await digest(filename) !== FULL.installerSha256) throw new Error('Draft Full SHA mismatch');
  const after = await fsp.lstat(filename);
  if (before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs)
    throw new Error('Draft Full changed during validation');
  if (!process.env.GITHUB_ENV || /[\r\n\0]/.test(filename)) throw new Error('Unsafe CI environment destination');
  await fsp.appendFile(process.env.GITHUB_ENV, 'ACG_MAC_FULL_INSTALLER=' + filename + '\n');
  console.log(JSON.stringify({ installer: FULL.installer, bytes: after.size,
    sha256: FULL.installerSha256, inputMode: 'authenticated-draft-local', verified: true }));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
