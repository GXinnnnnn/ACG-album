'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(
  require('node:path').join(__dirname, '../src/ui/masonry.js'),
  'utf8'
);
function fixture() {
  const images = [];
  class Image {
    constructor() {
      images.push(this);
    }
    set src(value) {
      this.url = value;
    }
    get src() {
      return this.url;
    }
    decode() {
      return Promise.resolve();
    }
  }
  const context = vm.createContext({ Image, thumb: (n, width) => `thumb:${n.id}?size=${width}` });
  vm.runInContext(source + '\nthis.warmer = createCoverWarmer();', context);
  return { images, warmer: context.warmer };
}
const nodes = (count, start = 0) =>
  Array.from({ length: count }, (_, i) => ({ id: i + start, kind: 'image' }));
test('cover prewarm caps concurrency and decoded retention, reuses sources, releases on route change', async () => {
  const { warmer, images } = fixture();
  warmer.update(nodes(100), 256);
  assert.equal(images.length, 4);
  assert.ok(images.every((image) => image.fetchPriority === 'low' && image.decoding === 'async'));
  for (let i = 0; i < 64; i++) {
    images[i].onload();
    await new Promise(setImmediate);
  }
  assert.equal(images.length, 64);
  warmer.update(nodes(100), 256);
  assert.equal(images.length, 64, 'unchanged covers do not request or decode again');
  warmer.clear();
  assert.ok(images.every((image) => image.src === '' && image.onload === null));
  warmer.update(nodes(10, 1000), 256);
  assert.equal(images.length, 68);
  warmer.clear();
});
test('prewarm byte budget and stale decode completion cannot revive a previous route', async () => {
  const { warmer, images } = fixture();
  warmer.update(nodes(100), 1024);
  const stale = images[0].onload;
  warmer.clear();
  stale();
  await new Promise(setImmediate);
  assert.equal(images.length, 4);
  warmer.update(nodes(100), 1024);
  for (let i = 4; i < 8; i++) {
    images[i].onload();
    await new Promise(setImmediate);
  }
  assert.equal(images.length, 8, 'only four 1024×1400 RGBA covers fit the 24 MiB budget');
  warmer.clear();
});
test('failed and superseded speculative covers release their slots', () => {
  const { warmer, images } = fixture();
  warmer.update(nodes(10), 256);
  images[0].onerror();
  assert.equal(images.length, 5);
  warmer.update(nodes(4, 100), 256);
  assert.equal(images.length, 9);
  assert.ok(images.slice(0, 5).every((image) => image.src === ''));
  warmer.clear();
});
