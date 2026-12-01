'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const spec = require('../src/appearance-settings.cjs');
const app = fs.readFileSync(require.resolve('../src/ui/app.js'), 'utf8');
function fixture() {
  let handler, serial = 0, flushes = 0;
  const timers = new Map(), changes = [];
  class Element { closest() { return this.editing || false; } }
  const target = new Element(), state = { settings: { density: 166 } };
  const viewport = { clientHeight: 800, addEventListener(type, fn, options) {
    assert.equal(type, 'wheel'); assert.equal(options.passive, false); handler = fn;
  } };
  const document = { activeElement: null, querySelector: () => null };
  const context = vm.createContext({ Element, document, S: state, pendingDisplay: {},
    $: (s) => s === '#viewport' ? viewport : { hidden: true },
    window: { albumAppearanceSpec: spec, albumAppearanceControls: {
      set(key, value) { changes.push(value); state.settings[key] = value; },
      async flush() { flushes++; }
    } },
    attempt: (fn) => fn(), clearTimeout: (id) => timers.delete(id),
    setTimeout(fn) { timers.set(++serial, fn); return serial; }
  });
  vm.runInContext(app.slice(app.indexOf('// Preview each wheel tick'), app.indexOf("$$('[data-window]')")), context);
  return { state, context, changes, document, target,
    wheel(extra = {}) { const e = { ctrlKey: true, target, deltaY: -12, preventDefault() { this.prevented = true; }, ...extra }; handler(e); return e; },
    async flush() { const tasks = [...timers.values()]; timers.clear(); tasks.forEach((fn) => fn()); await Promise.resolve(); },
    get flushes() { return flushes; }
  };
}
test('Ctrl wheel visits every integer in the slider range and clamps at either end', async () => {
  const f = fixture(); f.state.settings.density = spec.ranges.density.min;
  for (let n = 121; n <= 360; n++) { f.wheel(); assert.equal(f.state.settings.density, n); }
  f.wheel(); assert.equal(f.state.settings.density, 360);
  for (let n = 359; n >= 120; n--) { f.wheel({ deltaY: 12 }); assert.equal(f.state.settings.density, n); }
  f.wheel({ deltaY: 12 }); assert.equal(f.state.settings.density, 120);
  await f.flush(); assert.equal(f.flushes, 1);
});
test('a burst follows the current directory or slider value instead of its previous target', () => {
  const f = fixture(); f.wheel(); assert.equal(f.state.settings.density, 167);
  f.state.settings.density = 240; // directory restoration or slider input during debounce
  f.wheel(); assert.equal(f.state.settings.density, 241);
});
test('pixel, line and page wheel modes change size; plain scrolling and editors retain input', () => {
  for (const deltaMode of [0, 1, 2]) { const f = fixture(); f.wheel({ deltaMode, deltaY: -1 }); assert.ok(f.state.settings.density > 166); }
  const f = fixture();
  for (const extra of [{ ctrlKey: false }, { metaKey: true }, { shiftKey: true }, { altKey: true }, { defaultPrevented: true }])
    assert.equal(f.wheel(extra).prevented, undefined);
  f.target.editing = true; assert.equal(f.wheel().prevented, undefined);
  f.target.editing = false; f.document.querySelector = () => ({});
  assert.equal(f.wheel().prevented, undefined);
  assert.deepEqual(f.changes, []);
});
