'use strict';
const { fetchAsset, readLimited, githubAssetUrl, MAX_INSTALLER_BYTES } = require('./update-release.cjs');
const { validRepository } = require('./repository.cjs');
// Public, version-bound release metadata remains available when GitHub's anonymous
// REST API is rate limited. It is fetched only after a user-initiated version check.
async function publishedReleaseMetadata(fetch, repository, tag, signal) {
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(String(tag))?.[1];
  if (!version || !validRepository(repository)) throw new Error('更新清单的版本或仓库无效。');
  const name = `ACG-album-Update-Manifest-${version}.json`;
  const base = `https://github.com/${repository}/releases/download/${encodeURIComponent(tag)}/`;
  const response = await fetchAsset(fetch, base + name, signal);
  const data = JSON.parse(await readLimited(response, 128 * 1024));
  if (!data || data.format !== 'acg-album-updates' || data.version !== 1 ||
      data.tag_name !== tag || data.draft !== false || data.prerelease !== false ||
      data.html_url !== `https://github.com/${repository}/releases/tag/${encodeURIComponent(tag)}` ||
      !Array.isArray(data.assets) || !data.assets.length || data.assets.length > 32)
    throw new Error('公开更新清单与已确认的发布版本不一致。');
  const seen = new Set();
  for (const asset of data.assets) {
    if (!asset || typeof asset.name !== 'string' || asset.name.length > 180 ||
        seen.has(asset.name) || !Number.isSafeInteger(asset.size) || asset.size <= 0 ||
        asset.size > MAX_INSTALLER_BYTES || !/^sha256:[a-f\d]{64}$/i.test(asset.digest) ||
        !githubAssetUrl(asset.browser_download_url, repository, tag, asset.name))
      throw new Error('公开更新清单中的附件或校验值无效。');
    seen.add(asset.name);
  }
  return { tag_name: data.tag_name, html_url: data.html_url, draft: false, prerelease: false, assets: data.assets };
}
module.exports = { publishedReleaseMetadata };
