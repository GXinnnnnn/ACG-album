'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { verifyWallpaperPayload } = require('../scripts/mac-wallpaper-contract.cjs');
const source = fs.readFileSync(path.join(__dirname, '../src/wallpaper-settings.cjs'));
const entries = Array.from({ length: 7 }, (_, i) => `src/assets/wallpapers/builtin-bilibili-${String(i + 1).padStart(2, '0')}.webp`);
const asar = { extractFile: (_archive, name) => { assert.equal(name, 'src/wallpaper-settings.cjs'); return source; } };
test('accepts packaged seven-wallpaper contract with defaults05/07 and preserves explicit blur14', () => {
  assert.deepEqual(verifyWallpaperPayload(asar, 'mock.asar', entries), {
    files: entries, defaultBlurAmount: 6, explicitBlur14Preserved: true });
});
test('rejects an accidentally bundled unknown eighth wallpaper', () => {
  assert.throws(() => verifyWallpaperPayload(asar, 'mock.asar', [...entries,
    'src/assets/wallpapers/builtin-bilibili-08.webp']), /exactly seven/);
});
test('rejects each missing built-in wallpaper', () => {
  for (const missing of entries)
    assert.throws(() => verifyWallpaperPayload(asar, 'mock.asar', entries.filter(name => name !== missing)), /exactly seven/);
});
test('rejects packaged settings that default to blur14', () => {
  const bad = source.toString().replace('max: 40, default: 6', 'max: 40, default: 14');
  assert.notEqual(bad, source.toString());
  assert.throws(() => verifyWallpaperPayload({extractFile: () => Buffer.from(bad)}, 'mock.asar', entries));
});
test('rejects changing the default light/dark selections when seven entries remain', () => {
  for (const [from, to] of [
    ["wallpaperLight: 'builtin-bilibili-05'", "wallpaperLight: 'builtin-bilibili-01'"],
    ["wallpaperDark: 'builtin-bilibili-07'", "wallpaperDark: 'builtin-bilibili-02'"]
  ]) {
    const bad = source.toString().replace(from, to); assert.notEqual(bad, source.toString());
    assert.throws(() => verifyWallpaperPayload({extractFile: () => Buffer.from(bad)}, 'mock.asar', entries));
  }
});
