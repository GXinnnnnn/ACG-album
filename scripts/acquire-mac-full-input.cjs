'use strict';
// Read-only draft-release acquisition. Never upload/publish; never print tokens.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { FULL, digest } = require('./mac-support.cjs');
const API = 'repos/GXinnnnnn/ACG-album/releases';
const RELEASE_ID = 466116554;
const ASSET_ID = 821673673;
let stage = 'environment';
function ghToFile(endpoint, filename, accept) {
  const fd = fs.openSync(filename, 'wx', 0o600);
  try {
    // Direct stdout to an exclusive file descriptor: no large buffered output or pipes.
    // Suppress CLI stderr too: failures must not expose auth/debug/redirect information.
    const result = spawnSync('gh', ['api', '--hostname', 'github.com', endpoint,
      '-H', 'Accept: ' + accept], { stdio: ['ignore', fd, 'ignore'] });
    if (result.error || result.status !== 0) throw new Error('Authenticated Full API request failed');
  } finally {
    fs.closeSync(fd);
  }
}
function validateAsset(asset, expectedBrowserUrl) {
  if (asset.id !== ASSET_ID || asset.name !== FULL.installer || asset.state !== 'uploaded' ||
      asset.size !== FULL.installerBytes || asset.digest !== 'sha256:' + FULL.installerSha256 ||
      asset.url !== 'https://api.github.com/' + API + '/assets/' + ASSET_ID ||
      asset.browser_download_url !== expectedBrowserUrl)
    throw new Error('Draft Full asset metadata mismatch');
}
async function main() {
  if (!process.env.GH_TOKEN) throw new Error('Scoped GitHub token required for draft release read');
  const parent = process.env.RUNNER_TEMP;
  if (!parent || !path.isAbsolute(parent)) throw new Error('Absolute RUNNER_TEMP required');
  const directory = path.join(parent, 'acg-full-input-' + FULL.version);
  await fsp.mkdir(directory); // Exclusive fresh directory, no reuse/overwrite.
  stage = 'release-metadata';
  const releaseFile = path.join(directory, 'release.json');
  ghToFile(API + '/' + RELEASE_ID, releaseFile, 'application/vnd.github+json');
  const release = JSON.parse(await fsp.readFile(releaseFile, 'utf8'));
  if (release.id !== RELEASE_ID || release.draft !== true || release.tag_name !== 'v' + FULL.version ||
      release.url !== 'https://api.github.com/' + API + '/' + RELEASE_ID || !Array.isArray(release.assets))
    throw new Error('Draft Full release metadata mismatch');
  // GitHub draft browser routes may use an untagged token even when tag_name is the requested version.
  // Derive metadata expectations from this already identity-checked release; never fetch this URL.
  const htmlPrefix = 'https://github.com/GXinnnnnn/ACG-album/releases/tag/';
  if (typeof release.html_url !== 'string' || !release.html_url.startsWith(htmlPrefix))
    throw new Error('Draft Full release browser route mismatch');
  const route = release.html_url.slice(htmlPrefix.length);
  if (route !== 'v' + FULL.version && !(route.length === 29 && /^untagged-[0-9a-f]{20}$/.test(route)))
    throw new Error('Draft Full release browser route mismatch');
  const expectedBrowserUrl = 'https://github.com/GXinnnnnn/ACG-album/releases/download/' + route + '/' + FULL.installer;
  const matches = release.assets.filter(asset => asset.name === FULL.installer || asset.id === ASSET_ID);
  if (matches.length !== 1) throw new Error('Draft Full release asset association mismatch');
  validateAsset(matches[0], expectedBrowserUrl);
  stage = 'asset-metadata';
  const assetFile = path.join(directory, 'asset.json');
  ghToFile(API + '/assets/' + ASSET_ID, assetFile, 'application/vnd.github+json');
  validateAsset(JSON.parse(await fsp.readFile(assetFile, 'utf8')), expectedBrowserUrl);
  const filename = path.join(directory, FULL.installer);
  stage = 'asset-download';
  ghToFile(API + '/assets/' + ASSET_ID, filename, 'application/octet-stream');
  stage = 'payload-verification';
  const before = await fsp.lstat(filename);
  if (!before.isFile() || before.isSymbolicLink() || before.size !== FULL.installerBytes)
    throw new Error('Draft Full size/type mismatch');
  if (await digest(filename) !== FULL.installerSha256) throw new Error('Draft Full SHA mismatch');
  const after = await fsp.lstat(filename);
  if (before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs)
    throw new Error('Draft Full changed during validation');
  stage = 'environment-export';
  if (!process.env.GITHUB_ENV || /[\r\n\0]/.test(filename)) throw new Error('Unsafe CI environment destination');
  await fsp.appendFile(process.env.GITHUB_ENV, 'ACG_MAC_FULL_INSTALLER=' + filename + '\n');
  console.log(JSON.stringify({ installer: FULL.installer, bytes: after.size,
    sha256: FULL.installerSha256, releaseId: RELEASE_ID, assetId: ASSET_ID,
    inputMode: 'authenticated-draft-api-local', verified: true }));
}
main().catch(() => { console.error('Full input acquisition failed at ' + stage + '; retained fresh directory for diagnosis'); process.exitCode = 1; });
