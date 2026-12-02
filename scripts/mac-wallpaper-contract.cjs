'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
function verifyWallpaperPayload(asar, archive, entries) {
  const expected = Array.from({ length: 7 }, (_, i) => 'builtin-bilibili-' + String(i + 1).padStart(2, '0'));
  const files = entries.filter(name => /^src\/assets\/wallpapers\/builtin-.*\.webp$/i.test(name)).sort();
  assert.deepEqual(files, expected.map(id => `src/assets/wallpapers/${id}.webp`),
    'ASAR must contain exactly seven built-in WebP wallpapers');
  const context = vm.createContext({ module: { exports: {} } });
  // Execute the actual packaged pure settings contract with a bounded timeout.
  vm.runInContext(asar.extractFile(archive, 'src/wallpaper-settings.cjs').toString('utf8'), context,
    { filename: 'packaged-wallpaper-settings.cjs', timeout: 1000 });
  const result = vm.runInContext(`JSON.stringify({ ids: module.exports.builtinIds,
    defaults: module.exports.normalize(),
    explicit: module.exports.normalize({wallpaperBlurAmount:14}).wallpaperBlurAmount })`, context,
    { timeout: 1000 });
  const settings = JSON.parse(result);
  assert.deepEqual(settings.ids, expected);
  assert.equal(settings.defaults.wallpaperLight, 'builtin-bilibili-05');
  assert.equal(settings.defaults.wallpaperDark, 'builtin-bilibili-07');
  assert.equal(settings.defaults.wallpaperBlurAmount, 6);
  assert.equal(settings.explicit, 14, 'Existing explicit blur must be preserved');
  return { files, defaultBlurAmount: 6, explicitBlur14Preserved: true };
}
module.exports = { verifyWallpaperPayload };
