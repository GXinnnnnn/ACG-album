'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/ui/display.js'), 'utf8');
const spec = require('../src/appearance-settings.cjs');
function deferred() {
  let resolve, reject;
  const promise = new Promise((done, fail) => {
    resolve = done;
    reject = fail;
  });
  return { promise, resolve, reject };
}
function control(dataset = {}) {
  return {
    dataset,
    attributes: {},
    classes: new Set(),
    classList: {
      toggle(name, selected) {
        selected ? this.owner.classes.add(name) : this.owner.classes.delete(name);
      }
    },
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
  };
}
function fixture(width = 3840, dpr = 1) {
  const details = control(),
    buttons = [135, 165, 192].map((density) => control({ density: String(density) }));
  for (const button of [details, ...buttons]) button.classList.owner = button;
  const viewport = {
      scrollTop: 700,
      clientHeight: 600,
      addEventListener() {},
      getBoundingClientRect: () => ({ top: 100 })
    },
    toolbar = { getBoundingClientRect: () => ({ bottom: 160 }) },
    back = {},
    dataset = {},
    settings = { density: 186, ratio: 'poster', details: true },
    events = [],
    previews = [],
    grid = {
      active: true,
      total: 180,
      captureAnchor(clearance) {
        events.push({ type: 'capture', scroll: viewport.scrollTop, clearance });
        return { index: 17, offset: 96 };
      },
      layout(render) {
        events.push({ type: 'layout', render, details: settings.details });
      },
      restoreAnchor(index, offset) {
        events.push({ type: 'restore', index, offset });
      },
      render() {
        events.push({ type: 'render' });
      }
    };
  const elements = {
    '#viewport': viewport,
    '#toolbar': toolbar,
    '#details-toggle': details,
    '#back-to-top': back,
    '#card-size-controls': { addEventListener() {} }
  };
  const styles = new Map(),
    listeners = new Map(),
    root = {
      clientWidth: width,
      dataset,
      style: { setProperty: (key, value) => styles.set(key, value) }
    };
  const context = vm.createContext({
    S: { settings },
    window: {
      albumAppearanceSpec: spec,
      innerWidth: width,
      devicePixelRatio: dpr,
      addEventListener: (name, callback) => listeners.set(name, callback)
    },
    grid,
    document: { documentElement: root },
    $: (selector) => elements[selector] || null,
    $$: (selector) => (selector === '[data-density]' ? buttons : previews),
    api: async (method, args) => events.push({ type: 'persist', method, ...args }),
    applySettings: () => vm.runInContext('applyDisplaySettings()', context)
  });
  vm.runInContext(source, context);
  return {
    context,
    settings,
    dataset,
    details,
    buttons,
    viewport,
    grid,
    events,
    previews,
    root,
    styles,
    listeners
  };
}

test('card presets select 120/155/196 and retain explicit legacy and custom widths', async () => {
  const f = fixture();
  const presets = vm.runInContext('cardDisplayPresets.map((preset) => preset.width)', f.context);
  assert.deepEqual([...presets], [120, 155, 196]);
  for (const width of [120, 155, 196, 135, 165, 192, 128, 166, 195, 222, 267.5]) {
    await f.context.changeDisplaySetting('density', width);
    assert.equal(f.settings.density, width);
    assert.equal(
      f.dataset.cardSize,
      width === 135 ? 'compact' : width === 192 ? 'large' : 'standard'
    );
    assert.deepEqual(
      f.buttons
        .filter((button) => button.attributes['aria-pressed'] === 'true')
        .map((button) => Number(button.dataset.density)),
      [120, 155, 196].includes(width) ? [width] : []
    );
  }
});

test('responsive preset selection uses CSS viewport widths without multiplying DPR', async () => {
  for (const [width, expected] of [
    [1920, [120, 155, 191]],
    [2560, [124, 150, 188]],
    [3840, [120, 155, 196]]
  ]) {
    for (const dpr of [1, 1.25, 1.5, 2]) {
      const f = fixture(width, dpr);
      f.context.applyDisplaySettings();
      assert.deepEqual([...f.context.cardPresets()], expected);
      assert.deepEqual(
        f.buttons.map((button) => Number(button.dataset.density)),
        expected
      );
      assert.equal(f.styles.get('--card-base-size'), spec.cardScaleBase(width) + 'px');
      assert.equal(f.styles.get('--card-scale'), String(186 / spec.cardScaleBase(width)));
      for (const [index, density] of expected.entries()) {
        await f.context.changeDisplaySetting('density', density);
        assert.equal(f.settings.density, density);
        assert.equal(f.buttons[index].attributes['aria-pressed'], 'true');
        const legacy = spec.legacyCardPresets(width).indexOf(density);
        assert.equal(f.dataset.cardSize, ['compact', 'standard', 'large'][legacy] || 'standard');
      }
    }
  }
});

test('resize updates existing preset objects and controls while preserving a saved continuous width', async () => {
  const f = fixture(3840),
    presets = vm.runInContext('cardDisplayPresets', f.context);
  f.settings.density = 222;
  f.context.applyDisplaySettings();
  f.context.initializeDisplayControls();
  const writes = f.events.length;
  f.root.clientWidth = 1920;
  f.listeners.get('resize')();
  assert.equal(vm.runInContext('cardDisplayPresets', f.context), presets);
  assert.deepEqual(
    [...presets].map((preset) => preset.width),
    [120, 155, 191]
  );
  assert.deepEqual(
    f.buttons.map((button) => Number(button.dataset.density)),
    [120, 155, 191]
  );
  assert.equal(f.settings.density, 222);
  assert.equal(f.events.length, writes, 'A resize neither persists nor relayouts a numeric width');
  assert.equal(f.styles.get('--card-scale'), String(222 / 155));
  assert.ok(f.buttons.every((button) => button.attributes['aria-pressed'] === 'false'));
  await f.context.changeDisplaySetting('density', Number(f.buttons[1].dataset.density));
  assert.equal(f.settings.density, 155);
  assert.equal(f.styles.get('--card-scale'), '1');
  assert.ok(f.events.some((event) => event.type === 'persist' && event.value === 155));
  f.root.clientWidth = 2560;
  f.context.applyDisplaySettings();
  assert.deepEqual(
    f.buttons.map((button) => Number(button.dataset.density)),
    [124, 150, 188]
  );
  assert.equal(f.settings.density, 155, 'An earlier preset choice remains the saved numeric value');
  assert.ok(f.buttons.every((button) => button.attributes['aria-pressed'] === 'false'));
});

function appearanceController(f, save) {
  let next = 0;
  const frames = new Map();
  Object.assign(f.context, {
    CustomEvent: class {},
    requestAnimationFrame(callback) {
      frames.set(++next, callback);
      return next;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
    setTimeout: () => ++next,
    clearTimeout() {},
    viewKey: () => 'library',
    overviewPreviewController: null
  });
  f.context.document.querySelectorAll = () => [];
  f.context.window.dispatchEvent = () => {};
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '../src/ui/appearance.js'), 'utf8'),
    f.context
  );
  const controller = f.context.window.albumAppearance.createController({
    settings: () => f.context.S.settings,
    save,
    previewDensity: f.context.previewDisplayDensity,
    finishDensity: f.context.finishDisplayDensity
  });
  f.context.window.albumAppearanceControls = controller;
  return controller;
}
function summaryReader(f, response) {
  const app = fs.readFileSync(path.join(__dirname, '../src/ui/app.js'), 'utf8'),
    start = app.indexOf('async function loadSummary()'),
    end = app.indexOf('async function loadPage(', start);
  assert.ok(start >= 0 && end > start);
  Object.assign(f.context, {
    summarySettingsApplied: true,
    summaryDetailsVersion: 0,
    summaryDetailsDirty: false,
    renderSummaryStats() {},
    updateSidebar() {},
    renderSourceStatus() {},
    // This fixture exercises the legacy global controller. Scoped directory
    // persistence and restoration have their own browse-density integration suite.
    browseDensityMemory: { beginRead() {}, hydrate() {}, cancelRead() {}, snapshot: () => ({}) },
    legacyBrowseDensity: undefined,
    restoreBrowseDensity() {},
    api: () => response.promise
  });
  f.context.window.albumWallpaper = { snapshot: () => 0, mergeSummary: (value) => value };
  vm.runInContext(app.slice(start, end), f.context);
  return f.context.loadSummary;
}

test('an unconfigured profile follows medium across initial widths and native window restoration without saving', () => {
  for (const dpr of [1, 1.25, 1.5, 2]) {
    for (const width of [980, 1920, 2240, 2560, 3200, 3840, 5120]) {
      const f = fixture(width, dpr);
      f.settings.density = 166;
      f.settings.densityConfigured = false;
      f.context.applyDisplaySettings();
      f.context.initializeDisplayControls();
      for (const restoredWidth of [width, 1600, 3840, 2560, 1920]) {
        f.root.clientWidth = restoredWidth;
        f.listeners.get('resize')();
        const medium = spec.cardPresets(restoredWidth)[1];
        assert.equal(f.settings.density, medium);
        assert.equal(f.styles.get('--card-width'), medium + 'px');
        assert.equal(f.styles.get('--card-scale'), String(medium / spec.cardScaleBase(restoredWidth)));
        assert.equal(f.buttons[1].attributes['aria-pressed'], 'true');
        assert.equal(f.settings.densityConfigured, false);
      }
      assert.ok(f.events.some((event) => event.type === 'layout'));
      assert.ok(
        f.events.every((event) => event.type === 'layout'),
        'responsive defaults reflow without becoming saved user preferences'
      );
    }
  }
});

test('same-medium and slider choices survive resize and a summary arriving after a pending save finishes', async () => {
  for (const [initial, configured, choice] of [
    [155, false, 155],
    [155, false, 222],
    [166, true, 222]
  ]) {
    const f = fixture(1920),
      write = deferred(),
      response = deferred(),
      saves = [];
    Object.assign(f.settings, { density: initial, densityConfigured: configured });
    const controller = appearanceController(f, async (key, value) => {
      saves.push([key, value]);
      await write.promise;
    });
    f.context.applyDisplaySettings();
    f.context.initializeDisplayControls();
    let saving;
    if (choice === initial) saving = f.context.changeDisplaySetting('density', choice);
    else {
      controller.set('density', choice);
      saving = controller.flush();
    }
    await Promise.resolve();
    assert.equal(
      f.context.S.settings.densityConfigured,
      true,
      'intent is recorded before IPC completes'
    );
    const reading = summaryReader(f, response)();
    f.root.clientWidth = 3840;
    f.listeners.get('resize')();
    assert.equal(
      f.context.S.settings.density,
      choice,
      'a pending save must not become a new medium'
    );
    write.resolve();
    await saving;
    response.resolve({
      settings: { density: initial, densityConfigured: configured, ratio: 'square' },
      roots: []
    });
    await reading;
    assert.equal(
      f.context.S.settings.density,
      choice,
      'late init keeps the last explicit numeric width'
    );
    assert.equal(f.context.S.settings.densityConfigured, true);
    assert.equal(f.context.S.settings.ratio, 'square', 'unrelated summary fields still merge');
    f.root.clientWidth = 2560;
    f.listeners.get('resize')();
    assert.equal(f.context.S.settings.density, choice);
    await f.context.changeDisplaySetting('density', choice);
    assert.deepEqual(
      saves,
      [['density', choice]],
      'same-value change/blur stays coalesced after explicit selection'
    );
  }
});

test('details persist before capture so scrolling during a write stays authoritative', async () => {
  const f = fixture(),
    write = deferred();
  f.context.api = () => write.promise;
  const changing = f.context.changeDisplaySetting('details', false);
  await Promise.resolve();
  assert.equal(f.settings.details, true);
  assert.deepEqual(f.events, []);
  f.viewport.scrollTop = 1400;
  write.resolve();
  await changing;
  assert.equal(f.settings.details, false);
  assert.equal(f.dataset.mediaDetails, 'off');
  assert.equal(f.details.attributes['aria-pressed'], 'false');
  assert.equal(f.details.attributes['aria-label'], '显示卡片详情');
  assert.match(f.details.title, /相册附加信息/);
  assert.deepEqual(f.events, [
    { type: 'capture', scroll: 1400, clearance: 72 },
    { type: 'layout', render: false, details: false },
    { type: 'restore', index: 17, offset: 96 },
    { type: 'render' }
  ]);
  await f.context.changeDisplaySetting('details', true);
  assert.equal(f.dataset.mediaDetails, 'on');
  assert.equal(f.details.attributes['aria-pressed'], 'true');
});

test('a failed details write preserves the current view and later toggles still work', async () => {
  const f = fixture();
  f.context.applyDisplaySettings();
  f.context.api = async () => {
    throw new Error('settings write failed');
  };
  await assert.rejects(f.context.changeDisplaySetting('details', false), /settings write failed/);
  assert.equal(f.settings.details, true);
  assert.equal(f.dataset.mediaDetails, 'on');
  assert.deepEqual(f.events, []);
  f.context.api = async () => {};
  await f.context.changeDisplaySetting('details', false);
  assert.equal(f.dataset.mediaDetails, 'off');
});

test('expanded category previews preserve the visible card when hidden subtitles shrink earlier rows', async () => {
  const f = fixture();
  f.grid.active = false;
  let top = 220;
  const preview = {
    isConnected: true,
    getBoundingClientRect: () => ({ top, bottom: top + 300 })
  };
  f.previews.push({ getBoundingClientRect: () => ({ top: -300, bottom: 0 }) }, preview);
  f.context.applySettings = () => {
    f.context.applyDisplaySettings();
    top -= 30;
  };
  await f.context.changeDisplaySetting('details', false);
  assert.equal(f.viewport.scrollTop, 670);
  assert.equal(f.dataset.mediaDetails, 'off');
  assert.equal(
    f.events.some((event) => event.type === 'restore'),
    false
  );
});

test('invalid details values cannot persist or disturb layout', async () => {
  const f = fixture();
  for (const value of ['false', 0, null])
    await assert.rejects(f.context.changeDisplaySetting('details', value), /不支持的显示设置/);
  assert.equal(f.settings.details, true);
  assert.deepEqual(f.events, []);
});
