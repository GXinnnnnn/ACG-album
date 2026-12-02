'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const spec = require('../src/wallpaper-settings.cjs');
const { BUILTINS } = require('../src/wallpaper.cjs');
const custom = 'custom-' + 'a'.repeat(64);

test('only default light and dark wallpapers are offered with a 6px default', () => {
  assert.deepEqual(spec.builtinIds, ['builtin-bilibili-05', 'builtin-bilibili-07']);
  assert.deepEqual(BUILTINS.map(x => x.id), spec.builtinIds);
  assert.equal(spec.normalize().wallpaperBlurAmount, 6);
  assert.equal(spec.normalize({wallpaperBlurAmount: 14}).wallpaperBlurAmount, 14);
  assert.equal(spec.normalize({wallpaperBlurAmount: 0}).wallpaperBlurAmount, 0);
  assert.equal(spec.normalize({wallpaperBlurAmount: NaN}).wallpaperBlurAmount, 6);
});

test('retired selections fall back per theme without losing custom gallery or explicit blur', () => {
  const input = {
    wallpaperEnabled: true, wallpaperLight: 'builtin-bilibili-01', wallpaperDark: 'builtin-bilibili-06', wallpaperBlurAmount: 14,
    wallpaperGallery: {version: 1,
      light: {hidden: ['builtin-bilibili-03', 'builtin-bilibili-05'], order: ['builtin-bilibili-01', custom, 'builtin-bilibili-05'], crops: {
        'builtin-bilibili-01': {x: 1,y: 2,scale: 100}, [custom]: {x: 12,y: 88,scale: 150}}},
      dark: {hidden: [], order: [custom], crops: {[custom]: {x: 98,y: 4,scale: 75}}}}
  };
  const original = structuredClone(input);
  const next = spec.normalize(input);
  assert.equal(next.wallpaperLight, 'builtin-bilibili-05');
  assert.equal(next.wallpaperDark, 'builtin-bilibili-07');
  assert.equal(next.wallpaperEnabled, true);
  assert.equal(next.wallpaperBlurAmount, 14);
  assert.deepEqual(next.wallpaperGallery.light.hidden, ['builtin-bilibili-05']);
  assert.deepEqual(next.wallpaperGallery.light.order, [custom, 'builtin-bilibili-05']);
  assert.deepEqual(next.wallpaperGallery.light.crops, {[custom]: {x: 12,y: 88,scale: 150}});
  assert.deepEqual(next.wallpaperGallery.dark.crops, original.wallpaperGallery.dark.crops);
  assert.deepEqual(input, original);
  assert.deepEqual(spec.normalize(next), next);
  assert.equal(spec.valid('wallpaperLight', 'builtin-bilibili-01'), false);
});

test('maximum old seven-plus-64 gallery migrates without rejecting custom records', () => {
  const retired = Array.from({length:7}, (_,i) => 'builtin-bilibili-'+String(i+1).padStart(2,'0'));
  const ids = retired.concat(Array.from({length:64},(_,i) => 'custom-'+i.toString(16).padStart(64,'0')));
  const g = spec.normalize().wallpaperGallery;
  g.light.order = ids;
  g.light.crops = Object.fromEntries(ids.map(id => [id,{x:25,y:75,scale:100}]));
  const normalized = spec.normalize({wallpaperGallery:g}).wallpaperGallery;
  assert.equal(normalized.light.order.length, 66);
  assert.equal(Object.keys(normalized.light.crops).length, 66);
  assert.deepEqual(normalized.light.order.slice(2), ids.slice(7));
});

test('packaging filters old wallpapers even when source originals remain', () => {
  const files = require('../package.json').build.files;
  assert.ok(files.includes('!src/assets/wallpapers/builtin-bilibili-*.webp'));
  for (const id of spec.builtinIds) assert.ok(files.includes('src/assets/wallpapers/'+id+'.webp'));
});
