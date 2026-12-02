'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const repository = 'custom-owner/custom-repo';
const release = {
  status: 'available',
  repository,
  latestVersion: '2.0.0',
  url: `https://github.com/${repository}/releases/tag/v2.0.0`,
  assets: ['standard', 'lite', 'full'].map((edition) => ({ edition, verifiable: true }))
};
const ready = (overrides = {}) => ({
  phase: 'ready',
  repository,
  version: '2.0.0',
  edition: 'full',
  mode: 'runtime',
  ...overrides
});
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function harness(options = {}) {
  const calls = [],
    listeners = new Set(),
    panels = [];
  let current;
  function mount(title, html) {
    if (!options.preservePrevious) current?.dispose();
    const nodes = new Map(),
      abort = new AbortController();
    let alive = true;
    function node(selector) {
      if (nodes.has(selector)) return nodes.get(selector);
      const value = {
        value: '',
        disabled: false,
        hidden: false,
        textContent: '',
        innerHTML: '',
        writes: 0,
        attrs: new Map(),
        listeners: {},
        addEventListener(type, handler) {
          this.listeners[type] = handler;
        },
        setAttribute(name, next) {
          this.attrs.set(name, String(next));
        },
        removeAttribute(name) {
          this.attrs.delete(name);
        },
        focus() {},
        replaceChildren() {
          this.innerHTML = '';
        },
        querySelector(key) {
          if (key === 'progress' && !this.innerHTML.includes('<progress')) return null;
          return node(selector + ' ' + key);
        }
      };
      let text = '';
      Object.defineProperty(value, 'textContent', {
        get: () => text,
        set(next) {
          text = next;
          value.writes++;
        }
      });
      nodes.set(selector, value);
      return value;
    }
    const context = {
      title,
      html,
      find: node,
      root: node('root'),
      signal: abort.signal,
      dialog: { querySelector: () => ({ focus() {} }) },
      alive: () => alive,
      dispose() {
        alive = false;
        abort.abort();
      }
    };
    current = context;
    panels.push(context);
    return context;
  }
  const emit = (type, data) => [...listeners].forEach((handler) => handler({ type, data }));
  const invoke = async (method, args) => {
    calls.push([method, args]);
    if (options.api?.[method]) return options.api[method](args, emit);
    if (method === 'appInfo') return { version: '1.2.4', repository };
    if (method === 'updateInfo')
      return {
        currentEdition: 'full',
        platform: options.platform || 'win32',
        canInstall: true,
        canDownload: true,
        ...options.info
      };
    if (method === 'updateStatus') return options.status || { phase: 'idle' };
    if (method === 'checkUpdate') return { ...release, ...options.release };
    if (method === 'downloadUpdate') {
      const state = ready();
      emit('update', state);
      return state;
    }
    if (method === 'installUpdate') return { phase: 'installing' };
    if (method === 'offlineResourceInfo')
      return (
        options.resource || {
          available: false,
          state: { phase: 'idle' },
          destination: 'C:\\Album\\resources\\local-index'
        }
      );
    if (method === 'offlineResourceDownload') return { phase: 'complete' };
  };
  const window = {
    album: {
      platform: options.platform || 'win32',
      onEvent(handler) {
        listeners.add(handler);
        return () => listeners.delete(handler);
      }
    },
    addEventListener() {}
  };
  const filename = path.resolve(__dirname, '../src/ui/about.js');
  const source = fs
    .readFileSync(filename, 'utf8')
    .replace(
      /function mount\(title, html, width = 760\) \{[\s\S]*?\n  function renderCredits/,
      'const mount = testMount;\n  function renderCredits'
    );
  vm.runInNewContext(
    source,
    {
      window,
      URL,
      AbortController,
      testMount: mount,
      document: { activeElement: {} },
      esc: (value) =>
        String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;'),
      svg: () => '',
      api: invoke
    },
    { filename }
  );
  return {
    window,
    calls,
    panels,
    emit,
    get panel() {
      return current;
    },
    node: (selector) => current.find(selector),
    methods: (method) => calls.filter(([name]) => name === method),
    click: async (host, action) =>
      current.find(host).listeners.click?.({
        target: { closest: (selector) => (selector === action ? {} : null) }
      })
  };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test('script registration alone makes no network, download or install calls', () => {
  const h = harness();
  assert.deepEqual(h.calls, []);
});

test('current release displays only the latest notice, no form, selects, links or download/install actions', async () => {
  const h = harness({ release: { status: 'current' } });
  await h.window.showUpdates();
  assert.equal(h.node('[data-update-status]').textContent, '当前已是最新版本');
  assert.equal(h.node('[data-update-detail]').innerHTML, '');
  assert.equal(h.node('[data-update-progress]').innerHTML, '');
  assert.equal(h.node('[data-update-actions]').innerHTML, '');
  assert.doesNotMatch(h.panel.html, /<form|<select|<input|data-update-install/);
  assert.equal(h.methods('checkUpdate').length, 1);
  assert.equal(h.methods('downloadUpdate').length, 0);
  assert.equal(h.methods('installUpdate').length, 0);
});

test('available update uses current edition and auto mode then installs exactly once after download resolves', async () => {
  const job = deferred();
  const h = harness({
    api: {
      downloadUpdate: (_args, emit) => {
        emit('update', ready());
        return job.promise;
      }
    }
  });
  const opening = h.window.showUpdates();
  await tick();
  assert.deepEqual(JSON.parse(JSON.stringify(h.methods('downloadUpdate')[0][1])), {
    edition: 'full',
    mode: 'auto'
  });
  assert.equal(
    h.methods('installUpdate').length,
    0,
    'ready event precedes backend exclusive-lock release'
  );
  job.resolve(ready());
  await opening;
  for (let i = 0; i < 3; i++) h.emit('update', ready());
  assert.equal(h.methods('installUpdate').length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.methods('installUpdate')[0][1])), {
    confirm: true,
    repository,
    version: '2.0.0',
    edition: 'full',
    mode: 'runtime'
  });
  assert.doesNotMatch(
    h.panel.html + h.node('[data-update-actions]').innerHTML,
    /<select|<form|data-update-install/
  );
});

test('capable packaged Mac Full update installs exactly once after verified download resolves', async () => {
  const job = deferred();
  const h = harness({
    platform: 'darwin',
    info: { currentEdition: 'full', canDownload: true, canInstall: true },
    release: { assets: [{ edition: 'full', verifiable: true }] },
    api: {
      downloadUpdate: (_args, emit) => {
        emit('update', ready({ mode: 'full' }));
        return job.promise;
      }
    }
  });
  const opening = h.window.showUpdates();
  await tick();
  assert.equal(h.methods('downloadUpdate').length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.methods('downloadUpdate')[0][1])), {
    edition: 'full',
    mode: 'auto'
  });
  assert.equal(h.methods('installUpdate').length, 0);
  job.resolve(ready({ mode: 'full' }));
  await opening;
  h.emit('update', ready({ mode: 'full' }));
  assert.equal(h.methods('installUpdate').length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(h.methods('installUpdate')[0][1])), {
    confirm: true,
    repository,
    version: '2.0.0',
    edition: 'full',
    mode: 'full'
  });
});

test('successful concrete mode stays bound when ready response omits mode', async () => {
  const h = harness({
    api: {
      downloadUpdate: (_args, emit) => {
        emit('update', ready({ phase: 'downloading', mode: 'full' }));
        return ready({ mode: undefined });
      }
    }
  });
  await h.window.showUpdates();
  assert.equal(h.methods('installUpdate')[0][1].mode, 'full');
});

for (const options of [
  { info: { currentEdition: null } },
  { release: { assets: [{ edition: 'lite', verifiable: true }] } },
  { release: { assets: [{ edition: 'full', verifiable: false }] } },
  { info: { canDownload: false, canInstall: false }, platform: 'darwin' }
])
  test(
    'unknown edition, missing verification or unsupported download never chooses another package ' +
      JSON.stringify(options),
    async () => {
      const h = harness(options);
      await h.window.showUpdates();
      assert.equal(h.methods('downloadUpdate').length, 0);
      assert.equal(h.methods('installUpdate').length, 0);
      assert.match(h.node('[data-update-detail]').innerHTML, /发布页/);
    }
  );

test('download-only environment refuses automatic install and says manual installation', async () => {
  const h = harness({ info: { canInstall: false } });
  await h.window.showUpdates();
  assert.equal(h.methods('downloadUpdate').length, 1);
  assert.equal(h.methods('installUpdate').length, 0);
  assert.match(h.node('[data-update-status]').textContent, /不支持自动安装/);
});

for (const state of [
  ready({ repository: 'other/repo' }),
  ready({ version: '3.0.0' }),
  ready({ edition: 'lite' }),
  ready({ mode: undefined }),
  ready({ errorKind: 'ownership', error: '未知文件 C:\\Apps\\notes.txt' }),
  ready({ phase: 'cancelled' }),
  ready({ phase: 'error', error: '校验失败' })
])
  test('unbound or refused completion never installs ' + JSON.stringify(state), async () => {
    const h = harness({ api: { downloadUpdate: () => state } });
    await h.window.showUpdates();
    assert.equal(h.methods('installUpdate').length, 0);
  });

test('cancel intent blocks a late ready response and leaves a fresh-download retry', async () => {
  const job = deferred();
  const h = harness({
    api: {
      downloadUpdate: (_args, emit) => {
        emit('update', ready({ phase: 'downloading', received: 12, total: 100 }));
        return job.promise;
      }
    }
  });
  const opening = h.window.showUpdates();
  await tick();
  await h.click('[data-update-actions]', '[data-update-cancel]');
  assert.equal(h.methods('cancelUpdate').length, 1);
  h.emit('update', ready());
  job.resolve(ready());
  await opening;
  assert.equal(h.methods('installUpdate').length, 0);
  assert.match(h.node('[data-update-status]').textContent, /已取消/);
  assert.match(h.node('[data-update-actions]').innerHTML, /data-update-retry/);
});

test('failed cancellation reports error and still revokes automatic install', async () => {
  const job = deferred();
  const h = harness({
    api: {
      downloadUpdate: () => job.promise,
      cancelUpdate: () => {
        throw new Error('取消请求失败');
      }
    }
  });
  const opening = h.window.showUpdates();
  await tick();
  await h.click('[data-update-actions]', '[data-update-cancel]');
  assert.match(h.node('[data-update-status]').textContent, /未完成/);
  assert.match(h.node('[data-update-detail]').innerHTML, /取消请求失败/);
  job.resolve(ready());
  await opening;
  assert.equal(h.methods('installUpdate').length, 0);
});

test('terminal error event blocks stale ready even if the download resolves ready', async () => {
  const h = harness({
    api: {
      downloadUpdate: (_args, emit) => {
        emit('update', ready({ phase: 'error', error: '网络中断' }));
        emit('update', ready());
        return ready();
      }
    }
  });
  await h.window.showUpdates();
  assert.equal(h.methods('installUpdate').length, 0);
  assert.match(h.node('[data-update-detail]').innerHTML, /网络中断/);
});

test('closing the panel unsubscribes and never installs after pending download completes', async () => {
  const job = deferred();
  const h = harness({ api: { downloadUpdate: () => job.promise } });
  const opening = h.window.showUpdates();
  await tick();
  const panel = h.panel;
  panel.dispose();
  job.resolve(ready());
  await opening;
  const previous = panel.find('[data-update-status]').textContent;
  h.emit('update', ready());
  assert.equal(panel.find('[data-update-status]').textContent, previous);
  assert.equal(h.methods('installUpdate').length, 0);
});

test('previous ready snapshot neither starts another download nor inherits install permission', async () => {
  const h = harness({ status: ready() });
  await h.window.showUpdates();
  assert.equal(h.methods('downloadUpdate').length, 0);
  assert.equal(h.methods('installUpdate').length, 0);
  h.emit('update', ready());
  assert.equal(h.methods('installUpdate').length, 0);
  assert.match(h.node('[data-update-status]').textContent, /先前更新已下载校验完成/);
  assert.match(h.node('[data-update-actions]').innerHTML, /data-update-retry/);
});

test('installation refusal is clear and duplicate ready events cannot retry installation', async () => {
  const h = harness({
    api: {
      installUpdate: () => {
        throw new Error('未知文件 C:\\Apps\\notes.txt');
      }
    }
  });
  await h.window.showUpdates();
  h.emit('update', ready());
  assert.equal(h.methods('installUpdate').length, 1);
  assert.match(h.node('[data-update-detail]').innerHTML, /notes\.txt/);
  assert.match(h.node('[data-update-actions]').innerHTML, /data-update-retry/);
});

test('metadata failure retries check from button and download rejection gives clear error', async () => {
  let attempts = 0;
  const h = harness({
    api: {
      checkUpdate: () => {
        if (++attempts === 1) throw new Error('offline');
        return release;
      },
      downloadUpdate: () => {
        throw new Error('SHA-256 校验失败');
      }
    }
  });
  await h.window.showUpdates();
  assert.match(h.node('[data-update-detail]').innerHTML, /offline/);
  await h.click('[data-update-actions]', '[data-update-check]');
  assert.equal(h.methods('checkUpdate').length, 2);
  assert.match(h.node('[data-update-detail]').innerHTML, /SHA-256/);
  assert.equal(h.methods('installUpdate').length, 0);
});

test('progress uses a labelled native element outside the polite phase announcer; byte events do not repeat announcements', async () => {
  const job = deferred();
  const h = harness({ api: { downloadUpdate: () => job.promise } });
  const opening = h.window.showUpdates();
  await tick();
  h.emit('update', ready({ phase: 'downloading', received: 10, total: 100 }));
  const writes = h.node('[data-update-status]').writes;
  h.emit('update', ready({ phase: 'downloading', received: 20, total: 100 }));
  assert.equal(h.node('[data-update-status]').writes, writes);
  assert.match(h.node('[data-update-progress]').innerHTML, /<progress[^>]*aria-label=/);
  assert.doesNotMatch(h.node('[data-update-progress]').innerHTML, /aria-live/);
  assert.match(h.panel.html, /data-update-status[^>]*aria-live="polite"/);
  h.panel.dispose();
  job.resolve(ready());
  await opening;
});

test('offline resource panel only reads info until explicit click, then completes with destination', async () => {
  const h = harness();
  await h.window.showOfflineResources();
  assert.equal(h.methods('offlineResourceInfo').length, 1);
  assert.equal(h.methods('offlineResourceDownload').length, 0);
  assert.match(h.node('[data-resource-detail]').innerHTML, /local-index/);
  await h.click('[data-resource-actions]', '[data-resource-download]');
  assert.equal(h.methods('offlineResourceDownload').length, 1);
  assert.match(h.node('[data-resource-status]').textContent, /补全完成/);
  assert.equal(h.node('[data-resource-actions]').innerHTML, '');
});

test('offline complete event remains complete after wrapped download result and updates destination', async () => {
  const job = deferred();
  const h = harness({ api: { offlineResourceDownload: () => job.promise } });
  await h.window.showOfflineResources();
  const download = h.click('[data-resource-actions]', '[data-resource-download]');
  h.emit('offline-resource', { phase: 'complete', received: 100, total: 100 });
  assert.match(h.node('[data-resource-status]').textContent, /补全完成/);
  job.resolve({
    available: true,
    destination: 'C:\\InstalledAlbum\\resources\\local-index',
    state: { phase: 'complete', received: 100, total: 100 }
  });
  await download;
  assert.match(h.node('[data-resource-status]').textContent, /补全完成/);
  assert.match(h.node('[data-resource-detail]').innerHTML, /InstalledAlbum/);
  assert.equal(h.node('[data-resource-actions]').innerHTML, '');
  assert.equal(h.methods('offlineResourceDownload').length, 1);
});

test('existing available resources show complete and never download', async () => {
  const h = harness({
    resource: { available: true, destination: 'C:\\Album\\resources\\local-index' }
  });
  await h.window.showOfflineResources();
  assert.match(h.node('[data-resource-status]').textContent, /已完整/);
  assert.equal(h.node('[data-resource-actions]').innerHTML, '');
  assert.equal(h.methods('offlineResourceDownload').length, 0);
});

test('offline events show progress, cancel, error and completion; disposal removes subscription', async () => {
  const job = deferred();
  const h = harness({ api: { offlineResourceDownload: () => job.promise } });
  await h.window.showOfflineResources();
  const download = h.click('[data-resource-actions]', '[data-resource-download]');
  h.emit('offline-resource', { phase: 'downloading', received: 1, total: 10 });
  assert.match(h.node('[data-resource-progress]').innerHTML, /<progress[^>]*aria-label=/);
  await h.click('[data-resource-actions]', '[data-resource-cancel]');
  assert.equal(h.methods('offlineResourceCancel').length, 1);
  h.emit('offline-resource', { phase: 'cancelled' });
  assert.match(h.node('[data-resource-status]').textContent, /已取消/);
  job.resolve({ phase: 'cancelled' });
  await download;
  h.emit('offline-resource', { phase: 'error', error: '没有写入权限' });
  assert.match(h.node('[data-resource-detail]').innerHTML, /没有写入权限/);
  h.emit('offline-resource', { phase: 'complete' });
  assert.match(h.node('[data-resource-status]').textContent, /补全完成/);
  const status = h.node('[data-resource-status]').textContent;
  h.panel.dispose();
  h.emit('offline-resource', { phase: 'error', error: 'late' });
  assert.equal(h.node('[data-resource-status]').textContent, status);
});

test('new child updater revokes the parent updater install authorization while parent dialog remains alive', async () => {
  const job = deferred();
  let checks = 0;
  const h = harness({
    preservePrevious: true,
    api: {
      checkUpdate: () => (++checks === 1 ? release : { status: 'current' }),
      downloadUpdate: () => job.promise
    }
  });
  const first = h.window.showUpdates();
  await tick();
  const parent = h.panel;
  await h.window.showUpdates();
  assert.equal(parent.alive(), true, 'real child dialogs preserve their parent');
  job.resolve(ready());
  await first;
  assert.equal(h.methods('installUpdate').length, 0);
});

for (const terminal of [
  ready(),
  ready({ phase: 'cancelled' }),
  ready({ phase: 'error', error: '网络连接中断' })
])
  test(`existing transfer ending during slow check shows fresh ${terminal.phase} without download or install`, async () => {
    const check = deferred();
    let state = ready({ phase: 'downloading', received: 10, total: 100 });
    const h = harness({
      api: {
        checkUpdate: () => check.promise,
        updateStatus: () => state
      }
    });
    const opening = h.window.showUpdates();
    await tick();
    state = terminal;
    h.emit('update', terminal);
    check.resolve(release);
    await opening;
    assert.equal(h.methods('downloadUpdate').length, 0);
    assert.equal(h.methods('installUpdate').length, 0);
    assert.equal(h.node('[data-update-progress]').innerHTML, '');
    assert.match(
      h.node('[data-update-status]').textContent,
      terminal.phase === 'ready'
        ? /先前更新已下载校验完成/
        : terminal.phase === 'cancelled'
          ? /已取消/
          : /未完成/
    );
    assert.match(h.node('[data-update-actions]').innerHTML, /data-update-retry/);
    assert.doesNotMatch(
      h.panel.html + h.node('[data-update-actions]').innerHTML,
      /<select|data-update-install/
    );
  });

test('current-only notice stays minimal even if an existing transfer ends during slow check', async () => {
  const check = deferred();
  let state = ready({ phase: 'downloading' });
  const h = harness({ api: { checkUpdate: () => check.promise, updateStatus: () => state } });
  const opening = h.window.showUpdates();
  await tick();
  state = ready();
  h.emit('update', state);
  check.resolve({ ...release, status: 'current' });
  await opening;
  assert.equal(h.node('[data-update-status]').textContent, '当前已是最新版本');
  for (const host of ['[data-update-detail]', '[data-update-progress]', '[data-update-actions]'])
    assert.equal(h.node(host).innerHTML, '');
  assert.equal(h.methods('downloadUpdate').length, 0);
  assert.equal(h.methods('installUpdate').length, 0);
});

test('observed download keeps showing progress and cancellation without inheriting install permission', async () => {
  const h = harness({ status: ready({ phase: 'downloading' }) });
  await h.window.showUpdates();
  assert.equal(h.methods('downloadUpdate').length, 0);
  h.emit('update', ready({ phase: 'verifying' }));
  assert.match(h.node('[data-update-status]').textContent, /校验/);
  await h.click('[data-update-actions]', '[data-update-cancel]');
  assert.equal(h.methods('cancelUpdate').length, 1);
  h.emit('update', ready());
  assert.equal(h.methods('installUpdate').length, 0);
  assert.match(h.node('[data-update-status]').textContent, /已取消/);
});

test('runtime-only release keeps the installed edition and delegates auto choice to backend', async () => {
  const h = harness({ release: { assets: [], runtime: { edition: 'full', verifiable: true } } });
  await h.window.showUpdates();
  assert.equal(h.methods('downloadUpdate')[0][1].mode, 'auto');
  assert.equal(h.methods('installUpdate').length, 1);
});

test('offline progress event is not replaced by stale initial info response', async () => {
  const info = deferred();
  const h = harness({ api: { offlineResourceInfo: () => info.promise } });
  const opening = h.window.showOfflineResources();
  h.emit('offline-resource', { phase: 'complete' });
  info.resolve({ available: false, destination: 'C:\\Album\\resources', state: { phase: 'idle' } });
  await opening;
  assert.match(h.node('[data-resource-status]').textContent, /补全完成/);
  assert.equal(h.node('[data-resource-actions]').innerHTML, '');
});

test('offline download rejection offers a fresh explicit retry and does not auto retry', async () => {
  const h = harness({
    api: {
      offlineResourceDownload: () => {
        throw new Error('校验不匹配');
      }
    }
  });
  await h.window.showOfflineResources();
  await h.click('[data-resource-actions]', '[data-resource-download]');
  assert.equal(h.methods('offlineResourceDownload').length, 1);
  assert.match(h.node('[data-resource-detail]').innerHTML, /校验不匹配/);
  assert.match(h.node('[data-resource-actions]').innerHTML, /data-resource-download/);
});

test('Application settings resource row is ordered between update and quit with explicit click handler', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../src/ui/app.js'), 'utf8');
  const application = source.slice(
    source.indexOf("if (tab === 'application')"),
    source.indexOf("if (tab === 'profile')")
  );
  assert(
    application.indexOf('id="settings-updates"') <
      application.indexOf('id="settings-offline-resources"')
  );
  assert(
    application.indexOf('id="settings-offline-resources"') <
      application.indexOf('id="settings-quit"')
  );
  assert.match(
    application,
    /settings-offline-resources'\)\.onclick = [\s\S]*?window\.showOfflineResources\(\)/
  );
});
