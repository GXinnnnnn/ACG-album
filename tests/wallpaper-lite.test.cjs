'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const spec = require('../src/wallpaper-settings.cjs');
const { BUILTINS, createWallpaperService } = require('../src/wallpaper.cjs');
const custom = 'custom-' + 'a'.repeat(64);
const builtinIds = Array.from({ length: 7 }, (_, i) => 'builtin-bilibili-' + String(i + 1).padStart(2, '0'));

test('all seven wallpapers are offered with a 6px default and explicit blur preserved', async () => {
  assert.deepEqual(spec.builtinIds, builtinIds);
  assert.deepEqual(BUILTINS.map(x => x.id), builtinIds);
  assert.equal(spec.normalize().wallpaperBlurAmount, 6);
  for (const amount of [14, 0, 27])
    assert.equal(spec.normalize({ wallpaperBlurAmount: amount }).wallpaperBlurAmount, amount);
  assert.equal(spec.normalize({ wallpaperBlurAmount: NaN }).wallpaperBlurAmount, 6);
  // An absent managed directory is read without creating or changing a profile.
  const service = createWallpaperService({ dataDir: path.join(__dirname, 'unused-wallpaper-fixture') });
  assert.deepEqual((await service.list()).map(x => x.id), builtinIds);
  for (const id of builtinIds) {
    const response = await service.response({ url: 'acg-image://wallpaper/' + id });
    assert.equal(response.status, 200, id);
    assert.equal(response.headers.get('content-type'), 'image/webp');
    assert.ok((await response.arrayBuffer()).byteLength > 0);
  }
});

test('formerly retired selections, hidden/order/crops and custom gallery remain intact', () => {
  for (const id of builtinIds) {
    const input = {
      wallpaperEnabled: true, wallpaperLight: id, wallpaperDark: id, wallpaperBlurAmount: 14,
      wallpaperGallery: {version: 1,
        light: {hidden: [id], order: [id, custom], crops: {
          [id]: {x: 1,y: 2,scale: 100}, [custom]: {x: 12,y: 88,scale: 150}}},
        dark: {hidden: [id], order: [custom, id], crops: {[id]: {x: 98,y: 4,scale: 75}}}}
    };
    const original = structuredClone(input);
    const next = spec.normalize(input);
    assert.equal(next.wallpaperLight, id);
    assert.equal(next.wallpaperDark, id);
    assert.equal(next.wallpaperEnabled, true);
    assert.equal(next.wallpaperBlurAmount, 14);
    assert.deepEqual(next.wallpaperGallery, original.wallpaperGallery);
    assert.deepEqual(input, original);
    assert.deepEqual(spec.normalize(next), next);
    assert.equal(spec.valid('wallpaperLight', id), true);
    assert.deepEqual(spec.cropFor(next, 'light', id), input.wallpaperGallery.light.crops[id]);
  }
  for (const key of ['wallpaperLight', 'wallpaperDark'])
    assert.equal(spec.normalize({ [key]: custom })[key], custom);
});

test('maximum seven-plus-64 gallery preserves every record', () => {
  const ids = builtinIds.concat(Array.from({length:64},(_,i) => 'custom-'+i.toString(16).padStart(64,'0')));
  const g = spec.normalize().wallpaperGallery;
  g.light.hidden = ids.slice();
  g.light.order = ids.slice();
  g.light.crops = Object.fromEntries(ids.map(id => [id,{x:25,y:75,scale:100}]));
  assert.equal(spec.galleryLimit, 71);
  assert.equal(spec.valid('wallpaperGallery', g), true);
  assert.deepEqual(spec.normalize({wallpaperGallery:g}).wallpaperGallery, g);
});

test('Electron packaging includes all seven original WebP assets at version 1.2.4', () => {
  const pkg = require('../package.json');
  assert.equal(pkg.version, '1.2.4');
  const files = pkg.build.files;
  assert.ok(files.includes('src/assets/wallpapers/builtin-bilibili-*.webp'));
  assert.ok(!files.some(pattern => pattern.startsWith('!src/assets/wallpapers/')));
  for (const id of builtinIds) {
    const bytes = fs.readFileSync(path.join(__dirname, '../src/assets/wallpapers', id + '.webp'));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
});
