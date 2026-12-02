'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { verifyWallpaperPayload } = require('../scripts/mac-wallpaper-contract.cjs');
const source = fs.readFileSync(path.join(__dirname, '../src/wallpaper-settings.cjs'));
const entries = ['05','07'].map(id => `src/assets/wallpapers/builtin-bilibili-${id}.webp`);
const asar = { extractFile: (_archive, name) => { assert.equal(name, 'src/wallpaper-settings.cjs'); return source; } };
test('accepts packaged two-wallpaper contract and preserves explicit blur14', () => {
  assert.deepEqual(verifyWallpaperPayload(asar, 'mock.asar', entries), {
    files: entries, defaultBlurAmount: 6, explicitBlur14Preserved: true });
});
test('rejects an accidentally bundled retired wallpaper', () => {
  assert.throws(() => verifyWallpaperPayload(asar, 'mock.asar', [...entries,
    'src/assets/wallpapers/builtin-bilibili-01.webp']), /exactly Light05 and Dark07/);
});
test('rejects missing default image', () => {
  assert.throws(() => verifyWallpaperPayload(asar, 'mock.asar', entries.slice(1)), /exactly Light05 and Dark07/);
});
test('rejects packaged settings that default to blur14', () => {
  const bad = source.toString().replace('max: 40, default: 6', 'max: 40, default: 14');
  assert.notEqual(bad, source.toString());
  assert.throws(() => verifyWallpaperPayload({extractFile: () => Buffer.from(bad)}, 'mock.asar', entries));
});
