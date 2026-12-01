'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../src/ui/masonry.js'), 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '../src/ui/app.js'), 'utf8');
const thumbSource = appSource.slice(
  appSource.indexOf('function thumb('),
  appSource.indexOf('function applySettings()')
);

function element(id, document) {
  const shell = { style: {} },
    info = { style: {} },
    image = {
      style: {},
      writes: [],
      getAttribute: (name) => (name === 'src' ? image.src : null),
      get src() {
        return this.writes.at(-1) || '';
      },
      set src(value) {
        this.writes.push(value);
      }
    };
  const node = {
    dataset: id ? { id: String(id) } : {},
    style: {},
    removals: 0,
    focusCalls: [],
    focus(options) {
      this.focusCalls.push(options);
      document.activeElement = node;
    },
    contains: (child) => child === node,
    get nextElementSibling() {
      return this.parent?.children[this.parent.children.indexOf(node) + 1] || null;
    },
    remove() {
      this.removals++;
      if (document.activeElement === node) document.activeElement = null;
      if (this.parent) this.parent.children.splice(this.parent.children.indexOf(node), 1);
      this.parent = null;
    },
    setAttribute() {},
    querySelector: (selector) =>
      selector === '.cover-shell'
        ? shell
        : selector === '.card-info'
          ? info
          : selector === 'img' && id
            ? image
            : null
  };
  return node;
}
async function fixture(folders, media, width = 1180, density = 222, dpr = 1, key = null) {
  const viewportStyle = new Map();
  const viewport = {
    scrollTop: 0,
    clientHeight: 800,
    style: {
      getPropertyValue: (name) => viewportStyle.get(name) || '',
      setProperty: (name, value) => viewportStyle.set(name, String(value))
    },
    getBoundingClientRect: () => ({ top: 0 })
  };
  const document = { activeElement: null, createElement: () => element(null, document) };
  const wall = {
    clientWidth: width,
    style: {},
    children: [],
    moves: [],
    replaceChildren() {
      for (const b of [...this.children]) b.remove();
    },
    append(b) {
      place(b, null, false, 'append');
    },
    moveBefore(b, before) {
      place(b, before, true, 'moveBefore');
    },
    insertBefore(b, before) {
      place(b, before, false, 'insertBefore');
    },
    getBoundingClientRect: () => ({ top: -viewport.scrollTop })
  };
  function place(b, before, preserveFocus, method) {
    assert.ok(before === null || wall.children.includes(before));
    if (b.parent) {
      b.parent.children.splice(b.parent.children.indexOf(b), 1);
      if (!preserveFocus && b.contains(document.activeElement)) document.activeElement = null;
    }
    const index = before === null ? wall.children.length : wall.children.indexOf(before);
    wall.children.splice(index, 0, b);
    b.parent = wall;
    wall.moves.push({ b, method });
  }
  const settings = { density, ratio: 'poster', details: true };
  const calls = [],
    errors = [],
    created = [],
    opened = [],
    nodes = new Map();
  const make = (index) => ({
    ...(nodes.get(index) ||
      (index < folders
        ? { id: 'folder-' + index, kind: 'folder' }
        : {
            id: 'image-' + index,
            kind: 'image',
            width: 300,
            height: (index - folders) % 3 === 0 ? 1800 : (index - folders) % 3 === 1 ? 150 : 650
          }))
  });
  const context = vm.createContext({
    S: { settings, loadVersion: 1, rev: 1 },
    window: { devicePixelRatio: dpr },
    AbortController,
    console,
    $: (selector) => (selector === '#virtual-grid' ? wall : viewport),
    card: (node, index, inline, columnWidth, priority) => {
      const b = element(node.id, document);
      b.dataset.index = String(index);
      b.querySelector('img').src = context.thumb(node, columnWidth, priority);
      b.onclick = () => context.openViewer(node, index);
      created.push(b);
      return b;
    },
    document,
    attempt: (action) => action(),
    openViewer: (node, index) => opened.push({ id: node.id, index }),
    navigate: (args) => opened.push(args),
    toast: (message) => errors.push(message),
    api: async (_, args) => {
      calls.push(args.offset);
      return {
        total: folders + media,
        folders,
        items: Array.from({ length: Math.min(180, folders + media - args.offset) }, (_, i) =>
          make(args.offset + i)
        )
      };
    }
  });
  vm.runInContext(thumbSource, context);
  vm.runInContext(source, context);
  const grid = context.createVirtualGrid();
  await grid.load({}, 1, key);
  async function settle() {
    for (let i = 0; i < 12 && grid.loading.size; i++)
      await Promise.all([...grid.loading.values()].map((request) => request.promise));
    assert.equal(grid.loading.size, 0);
    assert.deepEqual(errors, []);
  }
  await settle();
  return {
    grid,
    viewport,
    wall,
    settings,
    calls,
    errors,
    settle,
    make,
    nodes,
    document,
    created,
    opened,
    context
  };
}
function disjoint(a, b) {
  return (
    a.left + a.width <= b.left + 0.001 ||
    b.left + b.width <= a.left + 0.001 ||
    a.top + a.height <= b.top + 0.001 ||
    b.top + b.height <= a.top + 0.001
  );
}

test('mixed folder/image cards share the final partial row across density and absolute-page boundaries', async () => {
  for (const width of [700, 1180])
    for (const density of [158, 222]) {
      const probe = await fixture(1, 1, width, density);
      const cols = probe.grid.cols;
      probe.grid.reset();
      for (const folders of new Set([0, 1, cols - 1, cols, cols + 1, 179, 180, 181, 360])) {
        const f = await fixture(folders, 220, width, density),
          { grid } = f;
        // This page is deliberately not assumed to be the page containing the
        // last folder: exactly 180 folders places it in the following API page.
        await grid.fetchPage(Math.floor(folders / 180));
        await grid.fetchPage(Math.floor((folders + 199) / 180));
        await f.settle();
        grid.layout(false);
        if (folders % grid.cols) {
          const folder = grid.getPosition(folders - 1),
            image = grid.getPosition(folders);
          assert.equal(
            image.top,
            folder.top,
            `No type break for F=${folders}, W=${width}, w=${density}`
          );
          assert.ok(image.left >= folder.left + folder.width + 7.99);
        }
        const indices = [];
        for (let i = Math.max(0, folders - grid.cols); i < folders + 200; i++) indices.push(i);
        const rectangles = indices.map((i) => grid.getPosition(i));
        for (let i = 0; i < rectangles.length; i++) {
          const r = rectangles[i];
          assert.ok(r.left >= 0 && r.left + r.width <= width + 0.001);
          for (let j = i + 1; j < rectangles.length; j++)
            assert.ok(
              disjoint(r, rectangles[j]),
              `Overlap F=${folders}: ${indices[i]} / ${indices[j]}`
            );
        }
        grid.reset();
      }
    }
});

test('180-item API boundaries follow a single shortest-column stream for mixed folders and images', async () => {
  for (const width of [700, 1180, 3448])
    for (const density of [128, 166, 195])
      for (const folders of [179, 180, 181]) {
        const f = await fixture(folders, 500, width, density),
          { grid } = f;
        f.nodes.set(folders, { ...f.make(folders), width: 1, height: 100000000 });
        await grid.fetchPage(Math.floor(folders / 180), true);
        // Deliver later data first; sorted layout must still use absolute API offsets.
        for (const page of [3, 2, 1]) await grid.fetchPage(page);
        await f.settle();
        grid.layout(false);
        const row = Math.floor(folders / grid.cols) * grid.rowHeight,
          columns = Array.from(
            { length: grid.cols },
            (_, c) => row + (c < folders % grid.cols ? grid.rowHeight : 0)
          );
        const folderHeight = grid.width / (3 / 4.12) + 70;
        for (let index = folders; index < folders + 500; index++) {
          let column = 0;
          for (let c = 1; c < columns.length; c++) if (columns[c] < columns[column]) column = c;
          const node = f.make(index),
            height = Math.min(folderHeight * 2, (grid.width * node.height) / node.width + 48),
            p = grid.getPosition(index);
          assert.ok(
            Math.abs(p.top - columns[column]) < 0.001,
            `F=${folders}, W=${width}, w=${density}, index=${index}: continues its shortest column`
          );
          assert.equal(p.left, grid.offsetX + column * (grid.width + 8));
          assert.ok(Math.abs(p.height - height) < 0.001);
          columns[column] += height + 8;
        }
        assert.ok(Math.abs(parseFloat(f.wall.style.height) - Math.max(...columns) + 8) < 0.001);
        grid.reset();
      }
});

test('a boundary-page tall image stays rendered while the next API page fills shorter columns', async () => {
  const f = await fixture(179, 600, 700, 166),
    { grid, viewport, document } = f;
  f.nodes.set(179, { ...f.make(179), width: 1, height: 100000000 });
  await grid.fetchPage(0, true);
  const tall = grid.getPosition(179),
    folder = grid.getPosition(178);
  assert.equal(tall.top, folder.top);
  grid.restoreAnchor(179, 120);
  await f.settle();
  const next = grid.getPosition(180);
  assert.ok(next.top < tall.top + tall.height, 'Page 1 starts before the tall page-0 image ends');
  assert.ok(grid.cards.has(179) && grid.cards.has(180), 'Overlapping API-page ranges both render');
  const anchor = grid.captureAnchor(),
    focused = grid.cards.get(anchor.index);
  focused.focus();
  await grid.refreshVisible();
  await f.settle();
  assert.equal(grid.cards.get(anchor.index), focused);
  assert.equal(document.activeElement, focused);
  assert.ok(
    Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001
  );
  viewport.scrollTop = tall.top + tall.height - 10;
  grid.render();
  await f.settle();
  assert.ok(grid.cards.has(179), 'Earlier-page tall card stays mounted at its bottom edge');
  grid.reset();
});

test('distant random jumps and return visits retain anchors with bounded API and DOM windows', async () => {
  const f = await fixture(179, 600000, 1180, 166),
    { grid, viewport, settings, wall } = f;
  for (const index of [500000, 3600, 99000, 179, 599999]) {
    const calls = f.calls.length;
    grid.restoreAnchor(index, 96);
    const pending = grid.captureAnchor();
    await f.settle();
    assert.ok(grid.items.has(index));
    assert.ok(grid.items.size <= 180 * 9);
    assert.ok(grid.cards.size < 180);
    assert.ok(f.calls.length - calls < 10, 'A random jump never fetches all predecessors');
    assert.ok(
      Math.abs(grid.getPosition(pending.index).top - viewport.scrollTop - pending.offset) < 0.001,
      `Jump ${index}: the visible placeholder anchor stays at its pixel`
    );
    const anchor = grid.captureAnchor();
    settings.details = !settings.details;
    settings.density = settings.density === 166 ? 128 : 166;
    wall.clientWidth = wall.clientWidth === 1180 ? 980 : 1180;
    grid.layout(false);
    grid.restoreAnchor(anchor.index, anchor.offset);
    await f.settle();
    assert.ok(
      Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001
    );
  }
  grid.reset();
});

test('unvisited pages preserve equal-height column phase through deep gaps without API walks', async () => {
  const f = await fixture(0, 600000, 1180, 166),
    { grid } = f;
  for (let index = 0; index < 180; index++)
    f.nodes.set(index, { ...f.make(index), width: 166, height: 166 });
  await grid.refreshVisible();
  const calls = f.calls.length,
    step = grid.width + 48 + grid.gap;
  for (const index of [180, 181, 359, 360, 500000, 599999]) {
    const p = grid.getPosition(index);
    assert.ok(Math.abs(p.top - Math.floor(index / grid.cols) * step) < 0.001);
    assert.equal(p.left, grid.offsetX + (index % grid.cols) * (grid.width + grid.gap));
    assert.equal(p.height, grid.width + 48);
  }
  assert.equal(f.calls.length, calls, 'Geometry lookup never requests predecessors');
  grid.reset();
});

test('boundary placeholders stay beside folders and media respects folder-height limits across settings', async () => {
  const f = await fixture(181, 500),
    { grid, settings } = f;
  // Page 1 is initially unloaded because the viewport is near folder 0.
  const before = grid.getPosition(181),
    folder = grid.getPosition(180);
  assert.equal(before.top, folder.top);
  assert.ok(disjoint(before, folder));
  await grid.fetchPage(1);
  grid.layout(false);
  const tall = grid.getPosition(181),
    originalFolder = grid.getPosition(180);
  assert.equal(tall.height, originalFolder.height * 2);
  const natural = grid.getPosition(182);
  assert.ok(Math.abs(natural.height - 48 - natural.width / 2) < 0.001);
  settings.ratio = 'square';
  grid.layout(false);
  assert.equal(grid.getPosition(181).height, grid.getPosition(180).height * 2);
  assert.notEqual(grid.getPosition(180).height, originalFolder.height);
  assert.equal(grid.getPosition(182).height, natural.height);
  settings.details = false;
  grid.layout(false);
  assert.equal(grid.getPosition(181).height, grid.getPosition(180).height * 2);
  assert.ok(Math.abs(grid.getPosition(182).height - (natural.height - 48)) < 0.001);
  assert.equal(grid.getPosition(180).height, grid.width + 40);
  grid.reset();
});

test('folder details reclaim each row while retaining titles, cards and scroll anchors', async () => {
  for (const width of [700, 3448])
    for (const density of [158, 222]) {
      const f = await fixture(500, 0, width, density),
        { grid, settings, viewport, wall } = f,
        index = grid.cols * 3;
      grid.restoreAnchor(index, 96);
      await f.settle();
      const anchor = grid.captureAnchor(88),
        before = grid.getPosition(anchor.index),
        b = grid.cards.get(anchor.index),
        info = b.querySelector('.card-info'),
        image = b.querySelector('img'),
        extent = Number.parseFloat(wall.style.height),
        rows = Math.ceil(grid.total / grid.cols);
      for (const details of [false, true, false, true]) {
        settings.details = details;
        grid.layout(false);
        grid.restoreAnchor(anchor.index, anchor.offset);
        await f.settle();
        const current = grid.getPosition(anchor.index);
        assert.equal(current.height, before.height - (details ? 0 : 30));
        assert.equal(grid.rowHeight, current.height + 19);
        assert.ok(
          Math.abs(current.top - viewport.scrollTop - anchor.offset) < 0.001,
          'The visible folder remains at the same viewport pixel'
        );
        assert.ok(
          Math.abs(Number.parseFloat(wall.style.height) - (extent - (details ? 0 : rows * 30))) <
            0.001,
          'Every folder row gives back its hidden subtitle space'
        );
        assert.equal(grid.cards.get(anchor.index), b);
        assert.equal(image.writes.length, 1, 'Details changes retain decoded covers');
        assert.equal(info.hidden, false, 'Folder titles remain visible');
        assert.equal(info.style.display, '');
        assert.equal(info.style.height, details ? '70px' : '40px');
      }
      grid.reset();
    }
});

test('mixed boundary rows reflow without overlap when folder and media details change together', async () => {
  const f = await fixture(181, 360),
    { grid, settings, viewport } = f;
  grid.restoreAnchor(180, 96);
  await f.settle();
  const anchor = grid.captureAnchor(88),
    before = grid.getPosition(180);
  for (const details of [false, true, false]) {
    settings.details = details;
    grid.layout(false);
    grid.restoreAnchor(anchor.index, anchor.offset);
    await f.settle();
    const folder = grid.getPosition(180),
      media = grid.getPosition(181);
    assert.equal(folder.height, before.height - (details ? 0 : 30));
    assert.equal(folder.top, media.top, 'The partial boundary row stays shared');
    assert.equal(
      media.height,
      folder.height * 2,
      'The media cap follows the visible folder height'
    );
    assert.ok(
      Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001
    );
    const rectangles = Array.from({ length: 40 }, (_, i) => grid.getPosition(175 + i));
    for (let i = 0; i < rectangles.length; i++)
      for (let j = i + 1; j < rectangles.length; j++)
        assert.ok(disjoint(rectangles[i], rectangles[j]), `Details=${details}: overlap ${i}/${j}`);
  }
  grid.reset();
});

test('deep jumps keep bounded pages, tall visible cards and pixel anchors through resizing', async () => {
  const f = await fixture(1, 12000),
    { grid, viewport, wall, settings } = f;
  grid.restoreAnchor(1, 0);
  viewport.scrollTop = grid.getPosition(1).top + grid.getPosition(1).height / 2;
  grid.render();
  await f.settle();
  assert.ok(grid.cards.has(1), 'A tall image spanning the viewport remains rendered');
  grid.restoreAnchor(11000, 0);
  await f.settle();
  assert.ok(grid.items.has(11000));
  assert.ok(grid.items.size <= 180 * 9, 'Deep jump does not load predecessors');
  assert.ok(f.calls.length < 15);
  const anchor = grid.captureAnchor();
  settings.density = 158;
  wall.clientWidth = 980;
  grid.render();
  await f.settle();
  assert.ok(
    Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001
  );
  assert.ok(grid.cards.size < 180);
  grid.reset();
});

test('folder-only and empty views keep fixed cards and valid extents', async () => {
  for (const folders of [0, 1, 17]) {
    const f = await fixture(folders, 0),
      { grid, wall } = f;
    grid.layout(false);
    assert.ok(Number.parseFloat(wall.style.height) >= 0);
    if (folders) {
      assert.equal(grid.gap, 19);
      assert.equal(grid.getPosition(0).height, grid.width / (3 / 4.12) + 70);
    }
    grid.reset();
  }
});

test('identical 180-row refreshes retain visible media/folder DOM, decoded sources and focus', async (t) => {
  for (const folders of [0, 2, 180]) {
    const f = await fixture(folders, 180 - folders),
      { grid, document, created, context, wall } = f;
    if (!folders) {
      for (let i = 0; i < 180; i++) f.nodes.set(i, { ...f.make(i), width: 300, height: 450 });
      await grid.refreshVisible();
      assert.equal(
        grid.cards.size,
        grid.cols * Math.ceil(1600 / (grid.width * 1.5 + 48 + 8)),
        '800px viewport plus one 800px screen mounts exactly the intersecting rows'
      );
    }
    const previous = new Map(grid.cards),
      count = created.length,
      focused = previous.values().next().value;
    focused.focus();
    wall.moves.length = 0;
    for (let i = 0; i < 3; i++) {
      context.S.rev++;
      await grid.refreshVisible();
      await f.settle();
      assert.equal(grid.items.size, 180);
      assert.equal(created.length, count, 'No new card for an identical page');
      assert.equal(wall.moves.length, 0, 'Unchanged cards are never moved');
      assert.equal(grid.cards.size, previous.size);
      for (const [index, b] of previous) {
        assert.equal(grid.cards.get(index), b);
        assert.equal(b.removals, 0);
        assert.equal(b.querySelector('img').writes.length, 1, 'S.rev alone never reloads a cover');
      }
      assert.equal(document.activeElement, focused);
    }
    t.diagnostic(
      `folders=${folders}: ${previous.size} visible, ${previous.size} retained, ${created.length - count} new cards`
    );
    grid.reset();
  }
});

test('refreshes retain the toolbar-visible anchor through folder insertion, deletion and in-flight scrolling', async () => {
  const f = await fixture(13, 420, 1320, 196),
    { grid, context, viewport, wall } = f,
    select = context.$,
    shapes = [
      [240, 90],
      [240, 180],
      [240, 320],
      [120, 900],
      [360, 120],
      [180, 480],
      [240, 240]
    ],
    media = Array.from({ length: 420 }, (_, i) => ({
      id: 'media-' + i,
      kind: 'image',
      width: shapes[i % shapes.length][0],
      height: shapes[i % shapes.length][1]
    }));
  let folders = 13,
    scan = 1,
    scroll = 0,
    gate = null;
  // Chromium quantizes this scrollport to the nearest CSS pixel.
  Object.defineProperty(viewport, 'scrollTop', {
    get: () => scroll,
    set: (value) => {
      scroll = Math.round(value);
    }
  });
  wall.getBoundingClientRect = () => ({ top: 219.59375 - viewport.scrollTop });
  context.$ = (selector) =>
    selector === '#toolbar' ? { getBoundingClientRect: () => ({ bottom: 104 }) } : select(selector);
  context.api = async (_, args) => {
    const rows = [
      ...Array.from({ length: folders }, (_, i) => ({ id: 'folder-' + i, kind: 'folder' })),
      ...media
    ];
    if (gate) {
      const pending = gate;
      gate = null;
      await pending;
    }
    return {
      total: rows.length,
      folders,
      items: rows.slice(args.offset, args.offset + 180).map((node) => ({ ...node, indexed: scan }))
    };
  };
  await grid.load({}, 1);
  await grid.fetchPage(1);
  await grid.fetchPage(2);
  await f.settle();
  viewport.scrollTop = 10766;
  grid.render();
  const covered = grid.captureAnchor(0),
    reading = grid.captureAnchor(116);
  assert.notEqual(
    covered.index,
    reading.index,
    'Toolbar clearance selects a distinct reading card'
  );
  for (const [clearance, anchor] of [
    [0, covered],
    [116, reading]
  ]) {
    const position = grid.getPosition(anchor.index),
      screenTop = position.top + 219.59375 - viewport.scrollTop;
    assert.equal(position.width, (wall.clientWidth - (grid.cols - 1) * 8) / grid.cols);
    assert.ok(Math.abs(anchor.offset - screenTop) < 1e-8);
    assert.ok(screenTop + position.height > clearance && screenTop < viewport.clientHeight);
    for (let index = 0; index < grid.total; index++) {
      const p = grid.getPosition(index),
        top = p.top + 219.59375 - viewport.scrollTop;
      if (top + p.height > clearance && top < viewport.clientHeight)
        assert.ok(
          Math.abs(screenTop - clearance) <= Math.abs(top - clearance) + 1e-8,
          'The reading anchor is the nearest intersecting card to its visible line'
        );
    }
  }

  function remember() {
    const anchor = grid.captureAnchor(116),
      node = grid.items.get(anchor.index),
      card = grid.cards.get(anchor.index);
    return {
      ...anchor,
      id: node.id,
      card,
      image: card.querySelector('img'),
      src: card.querySelector('img').src
    };
  }
  function retained(before) {
    const [index] = [...grid.items].find(([, node]) => node.id === before.id),
      card = grid.cards.get(index);
    assert.equal(card, before.card);
    assert.equal(card.querySelector('img'), before.image);
    assert.equal(card.querySelector('img').src, before.src);
    assert.ok(
      Math.abs(grid.getPosition(index).top + 219.59375 - viewport.scrollTop - before.offset) <= 0.5,
      'Restore the same visible ID within native scroll quantization'
    );
  }
  for (const next of [14, 13]) {
    const before = remember();
    folders = next;
    scan++;
    await grid.refreshGrowing();
    await f.settle();
    retained(before);
    assert.equal(grid.total, folders + media.length);
  }
  const beforePageRefresh = remember();
  media[176] = { ...media[176], height: media[176].height + 73 };
  await grid.refreshVisible();
  await f.settle();
  retained(beforePageRefresh);

  let release;
  gate = new Promise((resolve) => {
    release = resolve;
  });
  folders = 14;
  scan++;
  const pending = grid.refreshGrowing();
  viewport.scrollTop += 400;
  grid.render();
  const afterUserScroll = remember();
  release();
  await pending;
  await f.settle();
  retained(afterUserScroll);
  grid.reset();
});

test('scan stamps and newly learned filesystem identity retain media cards across both refresh paths', async () => {
  for (const refresh of ['refreshVisible', 'refreshGrowing']) {
    const f = await fixture(0, 360),
      { grid, nodes, document, viewport, context, created } = f;
    for (let i = 0; i < 360; i++)
      nodes.set(i, {
        ...f.make(i),
        kind: i % 2 ? 'video' : 'image',
        width: 300,
        height: 450,
        indexed: 100,
        fs_identity: null,
        mtime: 10,
        bytes: 1000
      });
    await grid.refreshVisible();
    grid.restoreAnchor(178, 0);
    await f.settle();
    const anchor = grid.captureAnchor(),
      focused = grid.cards.get(anchor.index),
      items = grid.items,
      count = created.length,
      before = new Map(
        [...grid.cards].map(([index, card]) => [
          index,
          { card, image: card.querySelector('img'), src: card.querySelector('img').src }
        ])
      );
    focused.focus();
    for (let scan = 2; scan <= 4; scan++) {
      for (let i = 0; i < 360; i++)
        nodes.set(i, {
          ...f.make(i),
          indexed: scan * 100,
          fs_identity: 'v1:f:1:' + (i + 1) + ':1'
        });
      context.S.rev++;
      await grid[refresh]();
      await f.settle();
      assert.equal(grid.items, items, refresh + ': item cache remains attached');
      assert.equal(created.length, count, refresh + ': no unchanged card is recreated');
      assert.equal(grid.cards.size, before.size);
      for (const [index, previous] of before) {
        const card = grid.cards.get(index),
          image = card.querySelector('img');
        assert.equal(card, previous.card, refresh + ': retain actual card object');
        assert.equal(image, previous.image, refresh + ': retain decoded image object');
        assert.equal(image.src, previous.src);
        assert.equal(image.writes.length, 1, 'Scan bookkeeping never restarts thumbnail loading');
        assert.equal(card.removals, 0);
      }
      assert.equal(document.activeElement, focused);
      assert.equal(
        grid.items.get(anchor.index).indexed,
        scan * 100,
        'Cache receives the latest scan'
      );
      assert.equal(grid.items.get(anchor.index).fs_identity, 'v1:f:1:' + (anchor.index + 1) + ':1');
      assert.ok(
        Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001,
        refresh + ': retain the pixel scroll anchor'
      );
    }
    grid.reset();
  }
});

test('content changes and unknown fields still invalidate media cards during either refresh', async () => {
  const changes = {
    mtime: 20,
    bytes: 2000,
    path: 'changed-file.png',
    name: 'changed-name.png',
    crop_x: 25,
    crop_y: 75,
    crop_zoom: 2,
    favorite: 1,
    cover_revision: 'changed-cover',
    width: 301,
    height: 451,
    seen: 1,
    unknown_display_field: 'changed'
  };
  for (const refresh of ['refreshVisible', 'refreshGrowing']) {
    const f = await fixture(0, 180),
      { grid, nodes } = f;
    for (let i = 0; i < 180; i++)
      nodes.set(i, { ...f.make(i), width: 300, height: 450, indexed: 100, fs_identity: null });
    await grid.refreshVisible();
    for (const [key, value] of Object.entries(changes)) {
      const before = grid.cards.get(0),
        image = before.querySelector('img');
      nodes.set(0, { ...f.make(0), [key]: value, indexed: 200, fs_identity: 'v1:f:1:1:1' });
      await grid[refresh]();
      await f.settle();
      assert.notEqual(grid.cards.get(0), before, refresh + ': ' + key + ' invalidates the card');
      assert.notEqual(grid.cards.get(0).querySelector('img'), image);
      assert.equal(before.removals, 1);
    }
    grid.reset();
  }
});

test('changed cards alone are replaced and dimensions rebuild non-overlapping geometry', async () => {
  const f = await fixture(0, 180),
    { grid, nodes, created, wall } = f,
    oldCards = new Map(grid.cards),
    unchanged = oldCards.get(1),
    original = grid.getPosition(0);
  nodes.set(0, { ...f.make(0), height: 150 });
  nodes.set(2, { ...f.make(2), favorite: true });
  await grid.refreshVisible();
  await f.settle();
  assert.notEqual(grid.cards.get(0), oldCards.get(0));
  assert.notEqual(grid.cards.get(2), oldCards.get(2));
  assert.equal(oldCards.get(0).removals, 1);
  assert.equal(oldCards.get(2).removals, 1);
  assert.equal(grid.cards.get(1), unchanged);
  const current = grid.getPosition(0);
  assert.equal(current.height, (grid.width * 150) / 300 + 48);
  assert.notEqual(current.height, original.height);
  assert.equal(Number.parseFloat(grid.cards.get(0).style.height), current.height);
  const rectangles = Array.from({ length: 180 }, (_, index) => grid.getPosition(index));
  for (let i = 0; i < rectangles.length; i++) {
    const a = rectangles[i];
    assert.ok(a.left >= 0 && a.left + a.width <= wall.clientWidth);
    for (let j = i + 1; j < rectangles.length; j++)
      assert.ok(disjoint(a, rectangles[j]), `Refreshed rectangles overlap: ${i}/${j}`);
  }
  assert.ok(
    Number.parseFloat(wall.style.height) >= Math.max(...rectangles.map((p) => p.top + p.height))
  );
  for (const [index, b] of oldCards)
    if (index !== 0 && index !== 2 && grid.cards.has(index)) assert.equal(grid.cards.get(index), b);
  assert.equal(
    created.filter((b) => ![...oldCards.values()].includes(b)).length,
    [...grid.cards.values()].filter((b) => ![...oldCards.values()].includes(b)).length,
    'Only changed/newly visible cards are created'
  );
  grid.reset();
});

test('reordered IDs keep DOM reading order, focus and anchors with moveBefore and insertBefore fallback', async () => {
  for (const nativeMove of [true, false]) {
    const f = await fixture(0, 180),
      { grid, nodes, document, viewport, opened, wall } = f;
    if (!nativeMove) wall.moveBefore = undefined;
    for (let i = 0; i < 180; i++) nodes.set(i, { ...f.make(i), width: 300, height: 300 });
    await grid.refreshVisible();
    const anchor = grid.captureAnchor(),
      first = f.make(0),
      shifted = f.make(5),
      focused = grid.cards.get(0);
    assert.equal(anchor.index, 0);
    focused.focus();
    wall.moves.length = 0;
    nodes.set(0, shifted);
    nodes.set(5, first);
    await grid.refreshVisible();
    assert.equal(grid.cards.get(5), focused);
    assert.equal(document.activeElement, focused);
    assert.equal(focused.removals, 0);
    assert.equal(focused.dataset.index, '5');
    assert.equal(focused.dataset.gridIndex, '5');
    focused.onclick();
    assert.deepEqual(opened, [{ id: first.id, index: 5 }]);
    assert.equal(grid.getPosition(5).top - viewport.scrollTop, anchor.offset);
    assert.equal(grid.items.get(0).id, shifted.id);
    assert.deepEqual(
      wall.children.map((b) => Number(b.dataset.gridIndex)),
      [...grid.cards.keys()].sort((a, b) => a - b),
      'Tab/reading order follows the visual item order'
    );
    const moves = wall.moves.filter(({ method }) => method !== 'append');
    assert.deepEqual(
      moves.map(({ b }) => Number(b.dataset.gridIndex)).sort((a, b) => a - b),
      [0, 5]
    );
    assert.ok(moves.every(({ method }) => method === (nativeMove ? 'moveBefore' : 'insertBefore')));
    assert.equal(focused.focusCalls.length, nativeMove ? 1 : 2);
    if (!nativeMove) assert.equal(focused.focusCalls.at(-1).preventScroll, true);
    grid.reset();
  }
});

test('IDs moving across the 180-row refresh boundary preserve their cards and focus', async () => {
  const f = await fixture(0, 360),
    { grid, nodes, document, opened } = f;
  for (let i = 0; i < 360; i++) nodes.set(i, { ...f.make(i), width: 300, height: 300 });
  await grid.refreshVisible();
  grid.restoreAnchor(178, 0);
  await f.settle();
  const before = grid.cards.get(179),
    after = grid.cards.get(180),
    first = f.make(179),
    second = f.make(180);
  assert.ok(before && after);
  before.focus();
  nodes.set(179, second);
  nodes.set(180, first);
  await grid.refreshVisible();
  assert.equal(grid.cards.get(180), before);
  assert.equal(grid.cards.get(179), after);
  assert.equal(before.removals, 0);
  assert.equal(after.removals, 0);
  assert.equal(document.activeElement, before);
  before.onclick();
  assert.deepEqual(opened, [{ id: first.id, index: 180 }]);
  grid.reset();
});

test('a failed page keeps the entire two-page refresh unchanged and a retry commits unique IDs', async () => {
  const f = await fixture(0, 360),
    { grid, context, nodes, document, wall, errors } = f;
  for (let i = 0; i < 360; i++) nodes.set(i, { ...f.make(i), width: 300, height: 300 });
  await grid.refreshVisible();
  grid.restoreAnchor(178, 0);
  await f.settle();
  assert.equal(grid.items.size, 360);
  const oldItems = new Map(grid.items),
    oldCards = new Map(grid.cards),
    oldOrder = [...wall.children],
    before = grid.cards.get(179),
    after = grid.cards.get(180),
    first = f.make(179),
    second = f.make(180),
    api = context.api;
  before.focus();
  nodes.set(179, second);
  nodes.set(180, first);
  context.api = async (method, args) => {
    if (args.offset === 180) throw new Error('page 1 failed');
    return api(method, args);
  };
  wall.moves.length = 0;
  await grid.refreshVisible();
  assert.deepEqual(errors.splice(0), ['page 1 failed']);
  assert.equal(grid.items.size, 360);
  assert.equal(new Set([...grid.items.values()].map((n) => n.id)).size, 360);
  for (const [index, n] of oldItems) assert.equal(grid.items.get(index), n);
  for (const [index, b] of oldCards) {
    assert.equal(grid.cards.get(index), b);
    assert.equal(b.removals, 0);
  }
  assert.deepEqual(wall.children, oldOrder);
  assert.equal(wall.moves.length, 0);
  assert.equal(document.activeElement, before);
  context.api = api;
  await grid.refreshVisible();
  await f.settle();
  assert.equal(grid.items.get(179).id, second.id);
  assert.equal(grid.items.get(180).id, first.id);
  assert.equal(grid.items.size, 360);
  assert.equal(new Set([...grid.items.values()].map((n) => n.id)).size, 360);
  assert.equal(grid.cards.get(179), after);
  assert.equal(grid.cards.get(180), before);
  assert.equal(document.activeElement, before);
  assert.deepEqual(
    wall.children.map((b) => Number(b.dataset.gridIndex)),
    [...grid.cards.keys()].sort((a, b) => a - b)
  );
  grid.reset();
});

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('a newer refresh supersedes partially received pages without applying stale data', async () => {
  const f = await fixture(0, 360),
    { grid, context, nodes } = f;
  for (let i = 0; i < 360; i++) nodes.set(i, { ...f.make(i), width: 300, height: 300 });
  await grid.refreshVisible();
  grid.restoreAnchor(178, 0);
  await f.settle();
  const requests = [],
    original = grid.cards.get(179),
    page = (offset, name) => ({
      total: 360,
      folders: 0,
      items: Array.from({ length: 180 }, (_, i) => ({ ...f.make(offset + i), name }))
    });
  context.api = (_, args) => {
    const request = { ...deferred(), offset: args.offset };
    requests.push(request);
    return request.promise;
  };
  const older = grid.refreshVisible(),
    firstPage = grid.loading.get(0).promise;
  assert.equal(requests.length, 2);
  requests[0].resolve(page(0, 'stale'));
  await firstPage;
  assert.equal(grid.cards.get(179), original, 'A partial batch does not touch the DOM');
  const newer = grid.refreshVisible();
  await older;
  assert.equal(
    grid.cards.get(179),
    original,
    'The superseded batch cannot apply its completed page'
  );
  assert.equal(requests.length, 4);
  requests[2].resolve(page(0, 'fresh'));
  requests[3].resolve(page(180, 'fresh'));
  await newer;
  requests[1].resolve(page(180, 'stale'));
  await requests[1].promise;
  await f.settle();
  assert.equal(grid.items.get(179).name, 'fresh');
  assert.equal(grid.items.get(180).name, 'fresh');
  grid.reset();
});

test('refresh responses after navigation cannot mutate the new page or clear its pending request', async () => {
  const f = await fixture(0, 180),
    { grid, context } = f,
    old = deferred(),
    fresh = deferred();
  context.api = (_, args) => (args.parent === 'new' ? fresh.promise : old.promise);
  const refresh = grid.refreshVisible();
  context.S.loadVersion = 2;
  const navigation = grid.load({ parent: 'new' }, 2),
    newRequest = grid.loading.get(0);
  await refresh;
  assert.equal(grid.loading.get(0), newRequest);
  fresh.resolve({
    total: 1,
    folders: 0,
    items: [{ id: 'new-page', kind: 'image', width: 400, height: 200 }]
  });
  await navigation;
  const current = grid.cards.get(0);
  old.resolve({
    total: 180,
    folders: 0,
    items: [{ id: 'old-page', kind: 'image', width: 1, height: 999 }]
  });
  await old.promise;
  await f.settle();
  assert.equal(grid.items.get(0).id, 'new-page');
  assert.equal(grid.cards.get(0), current);
  assert.equal(grid.total, 1);
  assert.equal(grid.items.size, 1);
  assert.equal(grid.cards.size, 1);
  grid.reset();
});

test('existing thumbnails change size tiers at DPR 1/2 thresholds without replacing DOM or losing anchors', async () => {
  for (const [folders, dpr] of [
    [0, 1],
    [0, 2],
    [180, 1],
    [180, 2]
  ]) {
    const f = await fixture(folders, 180 - folders, 1400, 158, dpr),
      { grid, settings, context, viewport, wall } = f,
      b = grid.cards.get(0),
      img = b.querySelector('img'),
      anchor = grid.captureAnchor();
    let writes = 1,
      tier = 512;
    for (const [density, expected] of [
      [222, dpr === 2 ? 768 : 512],
      [512 / (dpr * 1.3), 512],
      [512 / (dpr * 1.3) + 0.01, 768],
      [768 / (dpr * 1.3), 768],
      [768 / (dpr * 1.3) + 0.01, 1024],
      [158, 512]
    ]) {
      settings.density = density;
      // Exact fitted widths isolate the tier thresholds from remainder sharing.
      const gap = folders ? 19 : 8;
      wall.clientWidth = density * 5 + gap * 4;
      context.S.rev++;
      grid.render();
      if (expected !== tier) writes++;
      tier = expected;
      assert.equal(grid.cards.get(0), b);
      assert.equal(img.writes.length, writes);
      assert.match(img.src, new RegExp('[?&]size=' + expected + '(?:&|$)'));
      assert.equal(grid.getPosition(anchor.index).top - viewport.scrollTop, anchor.offset);
      context.S.rev++;
      settings.ratio = settings.ratio === 'poster' ? 'square' : 'poster';
      settings.details = !settings.details;
      grid.render();
      assert.equal(grid.cards.get(0), b);
      assert.equal(
        img.writes.length,
        writes,
        'Details, ratio and revision do not restart requests'
      );
      assert.equal(grid.getPosition(anchor.index).top - viewport.scrollTop, anchor.offset);
    }
    grid.reset();
  }
});

test('initial image requests use the fitted DPR tier once and prioritize the viewport over overscan', async () => {
  const f = await fixture(0, 180, 1400, 222, 2);
  for (const [index, card] of f.grid.cards) {
    const image = card.querySelector('img'),
      position = f.grid.getPosition(index),
      inViewport = position.top + position.height > 0 && position.top < f.viewport.clientHeight;
    assert.equal(image.writes.length, 1, 'No initial default-tier request before fitted tier');
    assert.equal(new URL(image.src).searchParams.get('size'), '768');
    assert.equal(new URL(image.src).searchParams.get('p') === '1', inViewport);
  }
  f.grid.reset();
});

test('an empty resize before an asynchronous list response selects the final layout gap', async (t) => {
  for (const [folders, media] of [
    [0, 80],
    [80, 0],
    [1, 80]
  ]) {
    const f = await fixture(folders, media, 1752, 186),
      { grid, context, wall } = f,
      originalApi = context.api;
    let release;
    const responseReady = new Promise((resolve) => {
      release = resolve;
    });
    context.api = async (...args) => {
      await responseReady;
      return originalApi(...args);
    };
    const loading = grid.load({}, 1);
    // The host ResizeObserver can run after active=true but before list() returns.
    grid.layout();
    assert.equal(grid.total, 0);
    assert.equal(grid.gap, 19);
    assert.equal(grid.cols, Math.round((wall.clientWidth + 19) / (186 + 19)));
    release();
    await loading;
    await f.settle();
    const gap = media ? 8 : 19,
      expectedColumns = Math.round((wall.clientWidth + gap) / (186 + gap)),
      modelRight = Math.max(
        ...Array.from({ length: grid.total }, (_, i) => {
          const p = grid.getPosition(i);
          return p.left + p.width;
        })
      ),
      domRight = Math.max(
        ...[...grid.cards.values()].map(
          (card) => parseFloat(card.style.left) + parseFloat(card.style.width)
        )
      );
    t.diagnostic(
      JSON.stringify({
        folders,
        media,
        columns: grid.cols,
        gap: grid.gap,
        rightError: wall.clientWidth - domRight
      })
    );
    assert.equal(grid.gap, gap);
    assert.equal(grid.cols, expectedColumns);
    const expectedRight = wall.clientWidth;
    assert.equal(grid.width, (wall.clientWidth - (expectedColumns - 1) * gap) / expectedColumns);
    assert.ok(Math.abs(modelRight - expectedRight) < 0.001);
    assert.ok(Math.abs(domRight - expectedRight) < 0.001);
    assert.ok(expectedRight <= wall.clientWidth);
    grid.reset();
  }
});

test('loaded cards and unvisited placeholders fit resized columns and retain pixel anchors', async () => {
  for (const dpr of [1, 1.25, 1.5, 2]) {
    const f = await fixture(179, 900, 970, 166, dpr),
      { grid, wall, viewport } = f;
    grid.restoreAnchor(200, 120);
    await f.settle();
    const anchor = grid.captureAnchor(),
      card = grid.cards.get(anchor.index),
      image = card.querySelector('img'),
      source = image.src,
      writes = image.writes.length,
      before = [179, 180, 359, 1000].map((index) => grid.getPosition(index)),
      oldColumns = grid.cols,
      oldWidth = grid.width;
    wall.clientWidth += 13;
    grid.render();
    await f.settle();
    assert.equal(grid.cols, oldColumns);
    assert.equal(grid.offsetX, 0);
    for (const [i, index] of [179, 180, 359, 1000].entries()) {
      const after = grid.getPosition(index);
      assert.equal(after.width, oldWidth + 13 / oldColumns);
      assert.ok(after.top > before[i].top, 'Resized widths reflow loaded and estimated rows');
      assert.ok(after.height > before[i].height);
      const column = Math.round(before[i].left / (oldWidth + grid.gap));
      assert.ok(Math.abs(after.left - column * (grid.width + grid.gap)) < 1e-8);
    }
    assert.equal(grid.cards.get(anchor.index), card);
    assert.equal(card.querySelector('img'), image);
    assert.equal(image.src, source);
    assert.equal(image.writes.length, writes);
    assert.ok(
      Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001
    );
    const reflowAnchor = grid.captureAnchor();
    wall.clientWidth = 800;
    grid.render();
    await f.settle();
    assert.ok(grid.cols < oldColumns);
    assert.equal(grid.width, (wall.clientWidth - (grid.cols - 1) * grid.gap) / grid.cols);
    assert.ok(
      Math.abs(
        grid.getPosition(reflowAnchor.index).top - viewport.scrollTop - reflowAnchor.offset
      ) < 0.001
    );
    assert.ok(grid.items.size <= 180 * 9);
    grid.reset();
  }
});

test('fitted card widths fill the canvas with exact gaps and clamp to narrow widths', async () => {
  for (const width of [96, 120, 700, 1180, 3448, 3840])
    for (const density of [120, 124, 135, 150, 155, 165, 188, 191, 192, 222, 297, 360])
      for (const [folders, media] of [
        [90, 0],
        [0, 90],
        [1, 90]
      ]) {
        const f = await fixture(folders, media, width, density),
          { grid } = f,
          gap = media ? 8 : 19,
          columns = Math.max(1, Math.round((width + gap) / (density + gap)));
        assert.equal(grid.cols, columns);
        assert.equal(grid.gap, gap);
        const fittedWidth = (width - (columns - 1) * gap) / columns;
        assert.equal(grid.width, fittedWidth);
        assert.equal(grid.offsetX, 0);
        assert.ok(grid.width >= 1);
        for (let column = 0; column < columns; column++) {
          const p = grid.getPosition(column);
          assert.ok(Math.abs(p.width - fittedWidth) < 0.001);
          assert.ok(Math.abs(p.left - column * (grid.width + gap)) < 0.001);
          assert.ok(p.left + p.width <= width + 0.001);
          if (column === columns - 1) {
            assert.ok(
              Math.abs(width - p.left - p.width) < 0.001,
              'The final column fills the right edge'
            );
            assert.ok(
              Math.abs((width + gap) / (density + gap) - columns) <= 0.5 || columns === 1,
              'Column count is nearest the requested density'
            );
          }
        }
        grid.reset();
      }
});

test('extreme images and videos cap total height at twice a same-width folder for every ratio and detail mode', async () => {
  const mediaStyles = fs.readFileSync(path.join(__dirname, '../src/ui/media.css'), 'utf8');
  assert.match(
    mediaStyles,
    /\.media-card\[data-media-clamped='true'\] \.cover-shell img:not\(\.icon-cover\)\s*\{\s*object-fit: cover;\s*object-position: top !important;/,
    'Clamped media must override the inline centered position written by applyCoverCrop'
  );
  for (const width of [700, 3448])
    for (const density of [158, 222]) {
      const f = await fixture(1, 360, width, density),
        { grid, nodes, settings, wall } = f;
      nodes.set(1, { ...f.make(1), width: 1, height: 100000000 });
      nodes.set(2, { ...f.make(2), kind: 'video', width: 200, height: 1000000 });
      nodes.set(3, { ...f.make(3), width: 0, height: 0 });
      await grid.refreshVisible();
      for (const ratio of ['poster', 'tall', 'square'])
        for (const details of [true, false]) {
          settings.ratio = ratio;
          settings.details = details;
          grid.render();
          await f.settle();
          const folder = grid.getPosition(0);
          for (const index of [1, 2]) {
            const p = grid.getPosition(index);
            assert.equal(p.width, folder.width);
            assert.equal(p.height, folder.height * 2);
            const b = grid.cards.get(index);
            assert.equal(b.dataset.mediaClamped, 'true');
            assert.equal(Number.parseFloat(b.style.height), p.height);
            assert.equal(
              Number.parseFloat(b.querySelector('.cover-shell').style.height) + (details ? 48 : 0),
              p.height
            );
          }
          assert.equal(grid.cards.get(0).dataset.mediaClamped, 'false');
          assert.equal(grid.cards.get(3).dataset.mediaClamped, 'false');
          assert.equal(grid.cards.get(5).dataset.mediaClamped, 'false');
          const missing = grid.getPosition(3);
          assert.ok(Number.isFinite(missing.height) && missing.height <= folder.height * 2);
          assert.ok(Number.parseFloat(wall.style.height) >= grid.getPosition(1).height);
        }
      grid.reset();
    }
});

test('window resize fits card width while preserving DOM and thumbnail tier', async () => {
  const f = await fixture(0, 180, 1180, 158, 2),
    { grid, wall, viewport } = f,
    b = grid.cards.get(0),
    image = b.querySelector('img'),
    anchor = grid.captureAnchor();
  assert.match(image.src, /size=512/);
  wall.clientWidth = 820;
  grid.render();
  await f.settle();
  assert.equal(grid.cols, 5);
  assert.equal(grid.width, (820 - 4 * 8) / 5);
  assert.equal(grid.cards.get(0), b);
  assert.match(image.src, /size=512/);
  assert.equal(image.writes.length, 1);
  assert.equal(grid.getPosition(anchor.index).top - viewport.scrollTop, anchor.offset);
  grid.render();
  assert.equal(image.writes.length, 1);
  grid.reset();
});

test('a DPR change alone upgrades the retained thumbnail and video fallback URLs do not restart repeatedly', async () => {
  const f = await fixture(0, 180, 1180, 222, 1),
    { grid, context } = f,
    b = grid.cards.get(0),
    img = b.querySelector('img');
  assert.match(img.src, /size=512/);
  context.window.devicePixelRatio = 2;
  grid.render();
  assert.equal(grid.cards.get(0), b);
  assert.match(img.src, /size=768/);
  assert.equal(img.writes.length, 2);
  img.src = 'blob:generated-video-thumbnail';
  context.S.rev++;
  grid.render();
  grid.render();
  assert.equal(img.writes.length, 3);
  context.window.devicePixelRatio = 1;
  grid.render();
  assert.equal(img.writes.length, 4);
  assert.match(img.src, /size=512/);
  grid.reset();
});

test('an immersive scroll viewport renders above the floating header without changing first-screen card coordinates', async () => {
  for (const width of [760, 3400]) {
    const old = await fixture(180, 0, width, 222, 2);
    const immersive = await fixture(180, 0, width, 222, 2);
    const oldOrigin = 180,
      newOrigin = oldOrigin + 72;
    old.viewport.getBoundingClientRect = () => ({ top: 100 });
    old.wall.getBoundingClientRect = () => ({ top: 100 + oldOrigin - old.viewport.scrollTop });
    immersive.viewport.getBoundingClientRect = () => ({ top: 28 });
    immersive.viewport.clientHeight = old.viewport.clientHeight + 72;
    immersive.wall.getBoundingClientRect = () => ({
      top: 28 + newOrigin - immersive.viewport.scrollTop
    });
    old.grid.render();
    immersive.grid.render();
    assert.equal(
      100 + oldOrigin + old.grid.getPosition(0).top,
      28 + newOrigin + immersive.grid.getPosition(0).top
    );
    assert.equal(old.grid.width, immersive.grid.width);
    assert.equal(old.wall.style.height, immersive.wall.style.height);
    const index = immersive.grid.cols;
    const position = immersive.grid.getPosition(index);
    immersive.viewport.scrollTop = newOrigin + position.top - 10;
    immersive.grid.render();
    await immersive.settle();
    assert.ok(immersive.grid.cards.has(index));
    assert.equal(
      28 + newOrigin + position.top - immersive.viewport.scrollTop,
      38,
      'card reaches the header top instead of clipping at y100'
    );
    const anchor = immersive.grid.captureAnchor(84);
    const before = immersive.grid.cards.get(anchor.index);
    const srcWrites = before.querySelector('img').writes.length;
    immersive.grid.render();
    assert.equal(immersive.grid.cards.get(anchor.index), before);
    assert.equal(before.querySelector('img').writes.length, srcWrites);
    immersive.settings.density = 158;
    immersive.grid.layout(false);
    immersive.grid.restoreAnchor(anchor.index, anchor.offset);
    assert.equal(
      newOrigin + immersive.grid.getPosition(anchor.index).top - immersive.viewport.scrollTop,
      anchor.offset
    );
    old.grid.reset();
    immersive.grid.reset();
  }
});

test('a bottom-edge probe re-aligns its unloaded target after real page dimensions replace estimates', async () => {
  const f = await fixture(0, 280, 824, 186, 1);
  const { grid, viewport, wall } = f;
  const origin = 218,
    index = grid.total - grid.cols,
    sampleY = 998;
  viewport.clientHeight = 1000;
  wall.getBoundingClientRect = () => ({ top: origin - viewport.scrollTop });
  assert.equal(grid.items.has(index), false);
  const estimate = grid.getPosition(index).top;
  viewport.scrollTop = origin + estimate - sampleY + 20;
  grid.render();
  await f.settle();
  assert.equal(grid.items.has(index), true);
  assert.notEqual(
    grid.getPosition(index).top,
    estimate,
    'real dimensions change the unseen-page estimate'
  );
  // The GUI probe must follow the target instead of waiting at the obsolete jump.
  for (let attempt = 0; attempt < 4; attempt++) {
    viewport.scrollTop = origin + grid.getPosition(index).top - sampleY + 20;
    grid.render();
    await f.settle();
    if (grid.cards.has(index)) break;
  }
  assert.ok(grid.cards.has(index));
  assert.equal(origin + grid.getPosition(index).top - viewport.scrollTop, sampleY - 20);
  assert.ok(grid.cards.size < grid.total);
  assert.deepEqual(f.errors, []);
  grid.reset();
});

test('window-edge viewport keeps absolute first-screen positions and virtualizes both physical edges', async () => {
  for (const width of [760, 3400])
    for (const dpr of [1, 2]) {
      const old = await fixture(180, 0, width, 186, dpr);
      const edge = await fixture(180, 0, width, 186, dpr);
      const oldOrigin = 252,
        edgeOrigin = oldOrigin + 28;
      old.viewport.getBoundingClientRect = () => ({ top: 28 });
      old.wall.getBoundingClientRect = () => ({ top: 28 + oldOrigin - old.viewport.scrollTop });
      edge.viewport.getBoundingClientRect = () => ({ top: 0 });
      edge.viewport.clientHeight = old.viewport.clientHeight + 56;
      edge.wall.getBoundingClientRect = () => ({ top: edgeOrigin - edge.viewport.scrollTop });
      old.grid.render();
      edge.grid.render();
      assert.equal(
        28 + oldOrigin + old.grid.getPosition(0).top,
        edgeOrigin + edge.grid.getPosition(0).top
      );
      assert.equal(edge.grid.width, old.grid.width);
      assert.equal(edge.wall.style.height, old.wall.style.height);
      assert.equal(
        oldOrigin + parseFloat(old.wall.style.height) - old.viewport.clientHeight,
        edgeOrigin + parseFloat(edge.wall.style.height) + 28 - edge.viewport.clientHeight,
        'new internal bottom padding preserves the previous maximum scroll'
      );
      const topIndex = edge.grid.cols * 2;
      const top = edge.grid.getPosition(topIndex);
      edge.viewport.scrollTop = edgeOrigin + top.top + 16;
      edge.grid.render();
      await edge.settle();
      assert.ok(edge.grid.cards.has(topIndex));
      assert.equal(edgeOrigin + top.top - edge.viewport.scrollTop, -16);
      assert.ok(edgeOrigin + top.top + top.height - edge.viewport.scrollTop > 1);
      const bottomIndex = edge.grid.cols * 8;
      const bottom = edge.grid.getPosition(bottomIndex);
      edge.viewport.scrollTop = edgeOrigin + bottom.top - edge.viewport.clientHeight + 16;
      edge.grid.render();
      await edge.settle();
      assert.ok(edge.grid.cards.has(bottomIndex));
      assert.equal(
        edgeOrigin + bottom.top - edge.viewport.scrollTop,
        edge.viewport.clientHeight - 16
      );
      assert.ok(
        edgeOrigin + bottom.top + bottom.height - edge.viewport.scrollTop >
          edge.viewport.clientHeight
      );
      const anchor = edge.grid.captureAnchor(112);
      const retained = edge.grid.cards.get(anchor.index),
        writes = retained.querySelector('img').writes.length;
      edge.grid.render();
      assert.equal(edge.grid.cards.get(anchor.index), retained);
      assert.equal(retained.querySelector('img').writes.length, writes);
      edge.settings.density = 222;
      edge.grid.layout(false);
      edge.grid.restoreAnchor(anchor.index, anchor.offset);
      assert.ok(
        Math.abs(
          edgeOrigin +
            edge.grid.getPosition(anchor.index).top -
            edge.viewport.scrollTop -
            anchor.offset
        ) < 1e-8
      );
      assert.ok(edge.grid.cards.size < edge.grid.total);
      assert.deepEqual(edge.errors, []);
      old.grid.reset();
      edge.grid.reset();
    }
});

test('navigation restores real deep-page folder and media DOM synchronously without src writes', async () => {
  for (const folders of [1800, 0]) {
    const f = await fixture(folders, folders ? 0 : 1800, 1180, 222, 1, 'parent'),
      { grid, viewport, context } = f;
    viewport.scrollTop = grid.getPosition(990).top + 17;
    grid.render();
    await f.settle();
    const scroll = viewport.scrollTop,
      parent = new Map(grid.cards),
      sources = new Map([...parent].map(([i, b]) => [i, b.querySelector('img').writes.length]));
    for (const b of parent.values()) b.loadedMarker = true;
    assert.ok([...parent.keys()].every((index) => index >= 180));
    context.S.loadVersion = 2;
    await grid.load({ parent: 'child' }, 2, 'child');
    viewport.scrollTop = 0;
    grid.render();
    await f.settle();
    const calls = f.calls.length,
      created = f.created.length;
    context.S.loadVersion = 3;
    assert.equal(grid.restore('parent', 3), scroll);
    assert.equal(viewport.scrollTop, scroll);
    assert.equal(grid.args.parent, undefined);
    assert.equal(f.calls.length, calls, 'Restoration must not wait for another list request');
    assert.equal(f.created.length, created, 'No replacement image/card is created');
    for (const [index, b] of parent) {
      assert.equal(grid.cards.get(index), b);
      assert.ok(f.wall.children.includes(b));
      assert.equal(b.loadedMarker, true);
      assert.equal(b.querySelector('img').writes.length, sources.get(index));
    }
    await grid.refreshGrowing();
    await f.settle();
    for (const [index, b] of parent) assert.equal(grid.cards.get(index), b);
    grid.reset();
  }
});

test('navigation retains the deep visible media window after many historical page metrics', async () => {
  const f = await fixture(0, 9000, 1180, 222, 1, 'parent'),
    { grid, viewport, context } = f;
  context.api = async (_, args) => ({
    total: 9000,
    folders: 0,
    items: Array.from({ length: 180 }, (_, i) => ({
      id: 'image-' + (args.offset + i),
      kind: 'image',
      width: 1000,
      height: 100
    }))
  });
  await grid.refreshGrowing();
  for (let page = 1; page < 25; page++) {
    viewport.scrollTop = grid.getPosition(page * 180).top + 17;
    grid.render();
    await f.settle();
  }
  const scroll = viewport.scrollTop,
    parent = new Map(grid.cards);
  assert.ok(parent.size > 0);
  context.S.loadVersion = 2;
  await grid.load({ parent: 'child' }, 2, 'child');
  viewport.scrollTop = 0;
  grid.render();
  await f.settle();
  context.S.loadVersion = 3;
  assert.equal(grid.restore('parent', 3), scroll);
  for (const [index, b] of parent) assert.equal(grid.cards.get(index), b);
  assert.ok(grid.cards.size <= 180);
  grid.render();
  for (const [index, b] of parent) assert.equal(grid.cards.get(index), b);
  await f.settle();
  const anchor = grid.captureAnchor(),
    card = grid.cards.get(anchor.index);
  await grid.refreshGrowing();
  await f.settle();
  assert.equal(grid.cards.get(anchor.index), card);
  assert.equal(grid.getPosition(anchor.index).top - viewport.scrollTop, anchor.offset);
  grid.reset();
});

test('navigation restore remeasures density, width and DPR while preserving the saved reading anchor', async () => {
  const f = await fixture(1800, 0, 1180, 222, 1, 'parent'),
    { grid, viewport, context } = f;
  viewport.scrollTop = grid.getPosition(990).top + 17;
  grid.render();
  await f.settle();
  const anchor = grid.captureAnchor(),
    b = grid.cards.get(anchor.index),
    image = b.querySelector('img'),
    writes = image.writes.length;
  assert.equal(grid.retain('wrong-route', viewport.scrollTop), false);
  assert.equal(grid.retain('parent', viewport.scrollTop), true);
  context.S.loadVersion = 2;
  await grid.load({ parent: 'child' }, 2, 'child');
  await f.settle();
  f.wall.clientWidth = 900;
  f.settings.density = 300;
  context.window.devicePixelRatio = 2;
  context.S.loadVersion = 3;
  assert.notEqual(grid.restore('parent', 3), null);
  assert.equal(grid.cols, 3);
  assert.equal(grid.width, (900 - 2 * 19) / 3);
  assert.equal(grid.cards.get(anchor.index), b);
  assert.equal(grid.getPosition(anchor.index).top - viewport.scrollTop, anchor.offset);
  assert.ok(grid.width * 2 * 1.3 > 512 && grid.width * 2 * 1.3 <= 768);
  assert.match(image.src, /size=768/);
  assert.equal(
    image.writes.length,
    writes + 1,
    'Only the changed thumbnail size tier is requested'
  );
  await f.settle();
  grid.reset();
});

test('navigation generations reject aborted page replies and old refreshes after a restore', async () => {
  const f = await fixture(600, 0, 1180, 222, 1, 'parent'),
    { grid, context } = f,
    api = context.api,
    parent = new Map(grid.cards);
  let resolvePage, resolveRefresh;
  context.api = () => new Promise((resolve) => (resolvePage = resolve));
  const pendingPage = grid.fetchPage(0, true);
  context.api = () => new Promise((resolve) => (resolveRefresh = resolve));
  const pendingRefresh = grid.refreshGrowing();
  context.S.loadVersion = 2;
  context.api = api;
  await grid.load({ parent: 'child' }, 2, 'child');
  await f.settle();
  context.S.loadVersion = 3;
  assert.notEqual(grid.restore('parent', 3), null);
  resolvePage({ total: 1, folders: 1, items: [{ id: 'obsolete-page', kind: 'folder' }] });
  resolveRefresh({ total: 1, folders: 1, items: [{ id: 'obsolete-refresh', kind: 'folder' }] });
  await Promise.all([pendingPage, pendingRefresh]);
  assert.equal(grid.total, 600);
  for (const [index, b] of parent) assert.equal(grid.cards.get(index), b);
  assert.equal(grid.items.get(0).id, 'folder-0');
  assert.equal(
    grid.commitNavigationKey('parent', 3),
    false,
    'An old-route refresh cannot validate the restored route'
  );
  const calls = f.calls.length;
  await grid.fetchPage(0, true);
  assert.equal(
    f.calls.length,
    calls + 1,
    'Restored pageVersion admits current-generation requests'
  );
  grid.reset();
});

test('navigation snapshots evict beyond two inactive views and invalidation disables stale retention', async () => {
  const f = await fixture(6000, 0, 1180, 222, 1, 'A'),
    { grid, context, viewport } = f;
  for (const [i, key] of ['B', 'C', 'D'].entries()) {
    context.S.loadVersion = i + 2;
    await grid.load({ parent: key }, i + 2, key);
    viewport.scrollTop = grid.getPosition(1800 + i * 720).top;
    grid.render();
    await f.settle();
  }
  context.S.loadVersion = 5;
  assert.equal(grid.restore('A', 5), null, 'Least recent third inactive view was evicted');
  assert.notEqual(grid.restore('B', 5), null);
  assert.ok(grid.items.size <= 7 * 180);
  assert.ok(grid.cards.size <= 180);
  assert.equal(grid.restore('C', 4), null, 'Stale navigation version cannot consume a snapshot');
  grid.invalidateNavigationCache();
  assert.equal(
    grid.retain('B'),
    false,
    'Invalidated active data cannot be saved under its old key'
  );
  assert.equal(grid.restore('C', 5), null);
  context.S.loadVersion = 6;
  await grid.load({ parent: 'new' }, 6, 'new');
  assert.equal(grid.restore('B', 6), null);
  grid.reset();
});

test('a successful real refresh can recommit an invalidated view and restore its original DOM on first back', async () => {
  const f = await fixture(600, 0, 1180, 222, 1, 'parent'),
    { grid, context, viewport } = f;
  viewport.scrollTop = 2600;
  grid.render();
  await f.settle();
  const originals = new Map(grid.cards),
    scroll = viewport.scrollTop,
    writes = new Map(
      [...originals].map(([index, b]) => [index, b.querySelector('img').writes.length])
    );
  grid.invalidateNavigationCache();
  assert.equal(grid.retain('parent'), false);
  assert.equal(
    grid.commitNavigationKey('parent', 1),
    false,
    'Unvalidated active data stays uncacheable'
  );
  const calls = f.calls.length;
  await grid.refreshGrowing();
  assert.ok(f.calls.length > calls, 'Even unchanged list data requires real successful validation');
  assert.equal(grid.commitNavigationKey(null, 1), false);
  assert.equal(grid.commitNavigationKey('parent', 0), false);
  context.S.loadVersion = 2;
  assert.equal(
    grid.commitNavigationKey('parent', 1),
    false,
    'Current route generation is required'
  );
  context.S.loadVersion = 1;
  assert.equal(grid.commitNavigationKey('parent', 1), true);
  assert.equal(grid.retain('parent'), true);
  assert.equal(grid.commitNavigationKey('parent', 1), false, 'Retaining deactivates the old view');
  context.S.loadVersion = 2;
  await grid.load({ parent: 'child' }, 2, 'child');
  await f.settle();
  assert.equal(
    grid.commitNavigationKey('child', 2),
    false,
    'A new cold page cannot inherit the old validation stamp'
  );
  context.S.loadVersion = 3;
  assert.equal(grid.restore('parent', 3), scroll);
  for (const [index, b] of originals) {
    assert.equal(grid.cards.get(index), b);
    assert.equal(b.querySelector('img').writes.length, writes.get(index));
  }
  grid.reset();
});

test('invalidation during refresh and failed refresh cannot validate a key, while a later fresh pass can', async () => {
  const f = await fixture(600, 0, 1180, 222, 1, 'parent'),
    { grid, context } = f,
    api = context.api;
  grid.invalidateNavigationCache();
  let resolve;
  context.api = () => new Promise((done) => (resolve = done));
  const pending = grid.refreshGrowing();
  assert.equal(typeof resolve, 'function');
  grid.invalidateNavigationCache();
  context.api = api;
  resolve(await api('list', { offset: 0, limit: 180 }));
  await pending;
  assert.equal(
    grid.commitNavigationKey('parent', 1),
    false,
    'A newer changed event invalidates in-flight validation'
  );
  assert.equal(grid.retain('parent'), false);
  await grid.refreshGrowing();
  assert.equal(
    grid.commitNavigationKey('parent', 1),
    true,
    'The next uninterrupted real refresh recovers retention'
  );
  grid.invalidateNavigationCache();
  context.api = async () => {
    throw Error('fixture list validation failed');
  };
  await assert.rejects(grid.refreshGrowing(), /fixture list validation failed/);
  assert.equal(
    grid.commitNavigationKey('parent', 1),
    false,
    'Failed IO cannot validate the active view'
  );
  assert.equal(grid.retain('parent'), false);
  context.api = api;
  await grid.refreshGrowing();
  assert.equal(grid.commitNavigationKey('parent', 1), true);
  assert.equal(grid.retain('parent'), true);
  grid.reset();
});

test('responsive medium reflows an unchanged canvas while saved numeric densities keep their geometry', async () => {
  const spec = require('../src/appearance-settings.cjs'),
    displaySource = fs.readFileSync(path.join(__dirname, '../src/ui/display.js'), 'utf8');
  for (const saved of [null, 191, 267.5]) {
    const initial = saved ?? spec.cardPresets(1920)[1],
      f = await fixture(0, 180, 1760, initial),
      listeners = new Map(),
      styles = new Map(),
      root = {
        clientWidth: 1920,
        dataset: {},
        style: { setProperty: (key, value) => styles.set(key, value) }
      },
      control = {
        addEventListener() {},
        setAttribute() {},
        classList: { toggle() {} }
      },
      elements = {
        '#virtual-grid': f.wall,
        '#viewport': f.viewport,
        '#details-toggle': control,
        '#card-size-controls': control,
        '#back-to-top': control
      };
    f.settings.densityConfigured = saved !== null;
    f.document.documentElement = root;
    f.viewport.addEventListener = () => {};
    Object.assign(f.context, {
      grid: f.grid,
      $: (selector) => elements[selector] || null,
      $$: () => []
    });
    Object.assign(f.context.window, {
      albumAppearanceSpec: spec,
      innerWidth: 1920,
      addEventListener: (name, callback) => listeners.set(name, callback)
    });
    vm.runInContext(displaySource, f.context);
    f.context.applyDisplaySettings();
    f.context.initializeDisplayControls();
    const first = f.grid.cards.get(0),
      image = first.querySelector('img'),
      requests = f.calls.length,
      writes = image.writes.length;
    // Density follows the window; canvas changes are independently observed by
    // the host. A density-only transition must not wait for that width observer.
    root.clientWidth = 2560;
    listeners.get('resize')();
    const expected = saved ?? spec.cardPresets(2560)[1];
    assert.equal(f.settings.density, expected);
    assert.equal(f.grid.cols, Math.round((f.wall.clientWidth + 8) / (expected + 8)));
    assert.equal(f.grid.width, (f.wall.clientWidth - (f.grid.cols - 1) * 8) / f.grid.cols);
    assert.equal(f.grid.getPosition(0).width, f.grid.width);
    assert.equal(f.grid.getPosition(0).left, 0);
    assert.equal(f.grid.cards.get(0), first, 'Reflow preserves the decoded card');
    assert.equal(image.writes.length, writes, 'Same thumbnail tier keeps its source');
    assert.equal(f.calls.length, requests, 'Reflow does not reload pagination');
    assert.equal(f.settings.densityConfigured, saved !== null);
    if (saved === null) assert.equal(styles.get('--card-width'), expected + 'px');
  }
});

test('navigation enforces a shared 180-card budget and falls back for oversized windows', async () => {
  const f = await fixture(1000, 0, 2200, 100, 1, 'A'),
    { grid, context } = f,
    count = grid.cards.size;
  assert.ok(count > 90 && count <= 180, `fixture has ${count} cards`);
  context.S.loadVersion = 2;
  await grid.load({ parent: 'B' }, 2, 'B');
  await f.settle();
  context.S.loadVersion = 3;
  await grid.load({ parent: 'C' }, 3, 'C');
  await f.settle();
  assert.equal(grid.restore('A', 3), null, 'Two large inactive windows exceed the shared budget');
  assert.notEqual(grid.restore('B', 3), null);
  grid.invalidateNavigationCache();
  context.S.loadVersion = 4;
  f.viewport.clientHeight = 2400;
  await grid.load({}, 4, 'large');
  await f.settle();
  assert.ok(grid.cards.size > 180);
  assert.equal(grid.retain('large'), false);
  assert.equal(grid.restore('large', 4), null);
  grid.reset();
});

test('fitted columns retain two-pixel resize hysteresis and reset it for density changes', async () => {
  const f = await fixture(0, 180, 1140, 200),
    { grid, wall, settings } = f;
  assert.equal(grid.cols, 6);
  // For gap=8, the 5/6-column midpoint is 1136px; retain history through ±2px.
  for (const [width, columns] of [
    [1135, 6],
    [1134, 6],
    [1133, 5],
    [1137, 5],
    [1138, 5],
    [1139, 6]
  ]) {
    wall.clientWidth = width;
    grid.render();
    await f.settle();
    assert.equal(grid.cols, columns);
    assert.equal(grid.getPosition(columns - 1).width, grid.width);
    const last = grid.getPosition(columns - 1);
    assert.ok(Math.abs(last.left + last.width - width) < 1e-8);
  }
  settings.density = 201;
  grid.render();
  assert.equal(grid.cols, 5, 'A density change discards resize history');
  grid.reset();
});

test('user scrolling between adjacent page replies supersedes the pending placeholder anchor', async () => {
  const f = await fixture(0, 6000, 1180, 166),
    { grid, context, viewport } = f,
    pending = new Map(),
    api = context.api;
  context.api = (command, args) =>
    new Promise((resolve) => {
      pending.set(args.offset / 180, async () => resolve(await api(command, args)));
    });
  grid.restoreAnchor(5579, 96);
  assert.ok(pending.size >= 2, 'Deep jump requests adjacent pages concurrently');
  const [page, release] = pending.entries().next().value,
    first = grid.loading.get(page).promise;
  pending.delete(page);
  await release();
  await first;
  viewport.scrollTop += 137;
  grid.render();
  const anchor = grid.captureAnchor();
  for (let batch = 0; batch < 12 && pending.size; batch++) {
    const releases = [...pending.values()],
      requests = [...grid.loading.values()].map((r) => r.promise);
    pending.clear();
    await Promise.all(releases.map((reply) => reply()));
    await Promise.all(requests);
  }
  await f.settle();
  assert.ok(
    Math.abs(grid.getPosition(anchor.index).top - viewport.scrollTop - anchor.offset) < 0.001,
    'Later replies retain the new user-selected pixel anchor'
  );
  grid.reset();
});
