'use strict';
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const icons = {
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  heart:
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  'check-circle': '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  collapse: '<path d="m8 7 4 4 4-4m-8 10 4-4 4 4"/>',
  settings: window.albumSidebarIcons.settings,
  pin: window.albumSidebarIcons.pin,
  'arrow-left': '<path d="m12 5-7 7 7 7M5 12h14"/>',
  home: '<path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  moon: '<path d="M20.5 13A8.5 8.5 0 0 1 11 3.5 8.5 8.5 0 1 0 20.5 13Z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.7M20 4v7h-7"/>',
  sort: '<path d="M4 6h16M4 12h11M4 18h6"/>',
  'arrow-down': '<path d="M12 4v16m-6-6 6 6 6-6"/>',
  sliders: '<path d="M5 3v5m0 4v9M12 3v10m0 4v4M19 3v2m0 4v12"/><path d="M2 8h6m1 9h6m1-12h6"/>',
  shield: '<path d="M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6l-8-3Z"/><path d="m8 12 3 3 5-6"/>',
  x: '<path d="m6 6 12 12M6 18 18 6"/>',
  copy: '<rect x="8" y="8" width="12" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',
  maximize: '<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
  'chevron-left': '<path d="m15 5-7 7 7 7"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  'chevron-down': '<path d="m5 9 7 7 7-7"/>',
  folder:
    '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
  image:
    '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1.5"/><path d="m21 16-6-6L3 21"/>',
  crop: '<path d="M6 3v15h15M3 6h15v15"/>',
  edit: '<path d="m16 3 5 5-12 12-6 1 1-6L16 3Z"/><path d="m13 6 5 5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>',
  link: '<path d="m9 15 6-6M8 16l-1 1a4 4 0 0 1-6-6l4-4a4 4 0 0 1 6 0M13 17a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-1 1" transform="translate(1 -1) scale(.9)"/>',
  external: '<path d="M14 3h7v7m0-7L10 14M10 3H4v17h17v-6"/>',
  trash: '<path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  alert: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3v.1"/>',
  sparkles:
    '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/><path d="m20 2 1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2Z"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>'
};
icons.clock = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
icons.video = '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 8 6 4-6 4V8Z"/>';
const svg = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[name] || icons.folder}</svg>`;
function hydrateIcons(root = document) {
  root.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = svg(el.dataset.icon);
    el.removeAttribute('data-icon');
  });
}
hydrateIcons();
const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const api = (method, args = {}) => window.album.call(method, args);
const fmt = (n) => new Intl.NumberFormat('zh-CN').format(n || 0);
const bytes = (n) => {
  if (!n) return '0 B';
  const unit = Math.min(Math.floor(Math.log(n) / Math.log(1024)), 4);
  return (n / 1024 ** unit).toFixed(unit ? 1 : 0) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit];
};
const date = (t) => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '—');
const S = {
  view: 'library',
  parent: null,
  current: null,
  roots: [],
  settings: {
    ...window.albumAppearanceSpec.defaults,
    ...window.albumWallpaperSpec.defaults,
    ratio: 'poster',
    theme: 'light',
    autoMatch: true
  },
  filter: 'all',
  sort: 'name',
  direction: 'asc',
  search: '',
  history: [],
  rev: Date.now(),
  scrolls: new Map(),
  overviewExpanded: new Set(),
  loadVersion: 0
};
let toastTimer,
  searchTimer,
  changedTimer,
  progressHideTimer,
  onlineToast = 0,
  modalReturnFocus = null,
  modalGeneration = 0;
function toast(text, error = false) {
  clearTimeout(toastTimer);
  const host = $('#modal').open ? $('#modal') : $('#viewer').open ? $('#viewer') : document.body;
  host.append($('#toast-region'));
  $('#toast-region').innerHTML =
    `<div class="toast ${error ? 'error' : ''}">${svg(error ? 'alert' : 'check-circle')}<span>${esc(text)}</span></div>`;
  toastTimer = setTimeout(() => $('#toast-region').replaceChildren(), error ? 6500 : 3500);
}
async function attempt(action) {
  try {
    return await action();
  } catch (e) {
    toast(e.message || String(e), true);
    return null;
  }
}
function thumb(n, width = Number(S.settings.density || 166), priority = false) {
  const desired = width * (window.devicePixelRatio || 1) * 1.3;
  const size = desired <= 512 ? 512 : desired <= 768 ? 768 : 1024;
  const source = n.kind === 'folder' && /^[a-f0-9]{24}$/.test(n.cover) ? n.cover : n.id;
  return `acg-image://thumb/${source}?v=${S.rev}&size=${size}${priority || n.manual_cover ? '&p=1' : ''}${n.cover_revision ? '&r=' + encodeURIComponent(n.cover_revision) : ''}`;
}
function applySettings() {
  document.documentElement.dataset.theme = S.settings.theme;
  document.documentElement.style.setProperty('--card-width', S.settings.density + 'px');
  document.documentElement.style.setProperty(
    '--poster-ratio',
    S.settings.ratio === 'tall' ? 9 / 16 : S.settings.ratio === 'square' ? 1 : 3 / 4.12
  );
  $('#theme-button').innerHTML = svg(S.settings.theme === 'dark' ? 'sun' : 'moon');
  const themeAction = S.settings.theme === 'dark' ? '切换到月之亮面' : '切换到月之暗面';
  $('#theme-button').title = themeAction;
  $('#theme-button').setAttribute('aria-label', themeAction);
  if ($('#theme-select')) $('#theme-select').value = S.settings.theme;
  window.applyNavigationSettings?.();
  window.albumEffects?.apply(S.settings);
  if ($('#liquid-glass')) $('#liquid-glass').checked = S.settings.liquidGlass !== false;
  if ($('#motion-level')) $('#motion-level').value = S.settings.motionLevel || 'high';
  window.albumTypography?.apply(S.settings);
  applyDisplaySettings();
  window.albumAppearance.apply(S.settings);
  window.albumAppearanceControls?.sync();
  window.albumWallpaper?.apply(S.settings);
}
window.albumAppearanceControls = window.albumAppearance.createController({
  settings: () => S.settings,
  save: (key, value) => api('settings', { key, value }),
  onDensity: (value) => rememberBrowseDensity(value),
  flushDensity: () => flushBrowseDensity(),
  previewDensity: previewDisplayDensity,
  finishDensity: finishDisplayDensity,
  notify: toast
});
async function saveSetting(key, value) {
  await api('settings', { key, value });
  S.settings[key] = value;
  applySettings();
}
window.albumWallpaper.configure({
  getSettings: () => S.settings,
  save: saveSetting,
  call: api,
  notify: toast
});
window.albumHomeCopy?.mount({ settings: () => S.settings, save: saveSetting, notify: toast });
if (!window.albumBrowseSort?.create) throw new Error('排序偏好模块未加载，请重新启动应用');
const browseSortMemory = window.albumBrowseSort.create({
  requireHydration: true,
  save: (value) => api('settings', { key: 'browseSortPreferences', value }),
  onError: (error) => toast(`排序偏好暂未保存：${error.message || error}`, true)
});
// Reuse the sort store's canonical scopes, rename replay, hydration and serial writes.
const browseDensityMemory = window.albumBrowseSort.create({
  requireHydration: true,
  validValue: (value) => value && Object.keys(value).length === 1 &&
    window.albumAppearanceSpec.valid('density', value.density),
  defaultValue: () => ({}),
  save: (value) => api('settings', { key: 'browseDensityPreferences', value }),
  onError: (error) => toast(`卡片尺寸暂未保存：${error.message || error}`, true)
});
let legacyBrowseDensity = null, restoredDensityRoute = null;
const pendingBrowseDensities = new Map(), densityPathWrites = new Set();
function densityRoute(view = browseSortView(), parent = S.parent) {
  return JSON.stringify([view, parent]);
}
function rememberBrowseDensity(value) {
  const view = browseSortView(), parent = S.parent, route = densityRoute(view, parent);
  const path = browseSortPath();
  pendingBrowseDensities.set(route, value);
  const record = (path) => {
    if (parent && !path) throw new Error('目录路径尚未就绪，请重试');
    browseDensityMemory.set(view, path, { density: value });
    S.settings.browseDensityPreferences = browseDensityMemory.snapshot();
    if (pendingBrowseDensities.get(route) === value) pendingBrowseDensities.delete(route);
  };
  if (!parent || path) record(path ?? null);
  else {
    const task = Promise.resolve(api('get', { id: parent })).then((node) => {
      if (pendingBrowseDensities.get(route) === value) record(node?.path);
    });
    densityPathWrites.add(task);
    void task.catch((error) => toast(error.message || String(error), true))
      .finally(() => densityPathWrites.delete(task));
  }
}
async function flushBrowseDensity() {
  await Promise.all([...densityPathWrites]);
  await browseDensityMemory.flush();
}
function restoreBrowseDensity() {
  // A summary/metadata read on the same route must not cancel an active drag.
  const route = densityRoute();
  if (route !== restoredDensityRoute) {
    window.albumAppearanceControls.resetDensityPreview();
    restoredDensityRoute = route;
  }
  const path = browseSortPath(), view = browseSortView();
  const saved = pendingBrowseDensities.get(densityRoute()) ??
    (S.parent && !path ? undefined : browseDensityMemory.get(view, path).density) ??
    (!S.parent ? legacyBrowseDensity : undefined);
  S.settings.densityConfigured = saved !== undefined && saved !== null;
  S.settings.density = S.settings.densityConfigured ? saved : cardPresets()[1];
  document.documentElement.style.setProperty('--card-width', S.settings.density + 'px');
  applyDisplaySettings();
  window.albumAppearanceControls.sync();
}
function browseSortView(view = S.view, parent = S.parent, filter = S.filter) {
  return view === 'library' && !parent && filter === 'images' ? 'library-media' : view;
}
function browseSortPath() {
  if (!S.parent) return null;
  if (S.current?.id === S.parent) return S.current.path;
  const known =
    S.roots.find((node) => node.id === S.parent) ||
    (typeof grid !== 'undefined' ? grid.items.get(S.parent) : null) ||
    (typeof folderTree !== 'undefined' ? folderTree.openNodes.get(S.parent) : null);
  return known?.path;
}
function rememberBrowseSortRenames(renames) {
  browseDensityMemory.rename(renames);
  S.settings.browseDensityPreferences = browseDensityMemory.snapshot();
  if (typeof browseSortMemory !== 'undefined' && browseSortMemory) {
    browseSortMemory.rename(renames);
    S.settings.browseSortPreferences = browseSortMemory.snapshot();
  }
}
function restoreBrowseSort() {
  if (!browseSortMemory) return;
  const path = browseSortPath();
  const context = {
    insideAlbum: !!S.parent,
    importedRoot: S.roots.some((root) => root.id === S.parent)
  };
  const view = browseSortView();
  Object.assign(
    S,
    S.parent && !path
      ? window.albumBrowseSort.defaults(view, context)
      : browseSortMemory.get(view, path, context)
  );
}
let browseSortChangeVersion = 0;
async function changeBrowseSort(sort = S.sort, direction = S.direction) {
  const pair = { sort, direction },
    changeVersion = ++browseSortChangeVersion;
  if (window.albumBrowseSort && !window.albumBrowseSort.validPair(pair)) return;
  const parent = S.parent,
    view = S.view,
    version = S.loadVersion;
  let path = browseSortPath();
  if (parent && !path) {
    const node = await api('get', { id: parent });
    if (
      changeVersion !== browseSortChangeVersion ||
      parent !== S.parent ||
      view !== S.view ||
      version !== S.loadVersion
    )
      return;
    path = node?.path;
    if (!path || node.missing) return;
  }
  Object.assign(S, pair);
  if (browseSortMemory) {
    browseSortMemory.set(browseSortView(view, parent, S.filter), path, pair);
    S.settings.browseSortPreferences = browseSortMemory.snapshot();
  }
  await loadPage();
}
function queryArgs() {
  return {
    parent: S.parent,
    search: S.search,
    sort: S.sort,
    direction: S.direction,
    filter: S.filter,
    ...(S.view === 'timeline'
      ? {
          timeline: true,
          month: S.timelineMonth || '',
          place: S.timelinePlace || ''
        }
      : {}),
    ...(S.view === 'favorites' ? { favorites: true } : {}),
    ...(S.view === 'pending' ? { filter: 'pending' } : {})
  };
}
function isOverview() {
  return !S.parent && !S.search && S.view === 'library' && S.filter !== 'images';
}
function viewKey() {
  return JSON.stringify([
    S.view,
    S.parent,
    S.search,
    S.filter,
    S.sort,
    S.direction,
    S.view === 'timeline' ? S.timelineMonth || '' : '',
    S.view === 'timeline' ? S.timelinePlace || '' : ''
  ]);
}
function snapshot() {
  return {
    view: S.view,
    parent: S.parent,
    parentPath: S.current?.path || null,
    search: S.search,
    filter: S.filter,
    sort: S.sort,
    direction: S.direction,
    scroll: $('#viewport').scrollTop
  };
}
async function navigate(
  { view = 'library', parent = null, search = '', filter = 'all' } = {},
  push = true
) {
  if (push) {
    S.history.push(snapshot());
    S.scrolls.set(viewKey(), $('#viewport').scrollTop);
  }
  grid.retain?.(viewKey(), $('#viewport').scrollTop);
  Object.assign(S, { view, parent, search, filter });
  $('#search').value = search;
  const version = S.loadVersion + 1;
  await loadPage();
  if (
    version !== S.loadVersion ||
    S.view !== view ||
    S.parent !== parent ||
    S.search !== search ||
    S.filter !== filter
  )
    return;
  const key = viewKey();
  requestBrowseFilesystemSync(version, key);
  $('#viewport').scrollTop = S.scrolls.get(viewKey()) || 0;
  $('#viewport').focus({ preventScroll: true });
}
function requestBrowseFilesystemSync(version, key) {
  if (version !== S.loadVersion || key !== viewKey() || !S.parent) return;
  void probeBrowseSource(version, key);
  if (S.current?.missing || sourceIsOffline(S.current)) return;
  void api('filesystemSync', { reason: 'browse', id: S.parent }).catch(() => {});
}
async function back() {
  const previous = S.history.pop();
  if (!previous) {
    if (S.current?.parent) return navigate({ parent: S.current.parent }, false);
    if (S.parent) return navigate({}, false);
    return;
  }
  grid.retain?.(viewKey(), $('#viewport').scrollTop);
  Object.assign(S, previous);
  $('#search').value = S.search;
  const version = S.loadVersion + 1;
  await loadPage();
  if (
    version !== S.loadVersion ||
    S.view !== previous.view ||
    S.parent !== previous.parent ||
    S.search !== previous.search ||
    S.filter !== previous.filter
  )
    return;
  $('#viewport').scrollTop =
    S.sort === previous.sort && S.direction === previous.direction
      ? previous.scroll || 0
      : S.scrolls.get(viewKey()) || 0;
}
const rootProbeRequests = new Set();
const rootRecoveryRequests = new Set();
function sourceRoot(node = S.current) {
  return S.roots.find((root) => root.id === (node?.root || node?.id)) || null;
}
function sourceIsOffline(node) {
  return (sourceRoot(node)?.rootStatus || node?.rootStatus)?.status === 'offline';
}
function applyRootStatus(status) {
  if (!status?.id) return;
  const root = S.roots.find((node) => node.id === status.id);
  if (!root) return;
  root.rootStatus = status;
  if (S.current && (S.current.root || S.current.id) === root.id) S.current.rootStatus = status;
  updateSidebar();
  renderSourceStatus();
}
function renderSourceStatus() {
  const panel = $('#source-status');
  if (!panel) return;
  const root = sourceRoot(),
    offline = S.roots.filter(sourceIsOffline),
    missing = S.current?.missing;
  // Summary refreshes run during scanning. Reassigning hidden even to the same
  // value invalidates all glass surfaces and makes the Import button repaint.
  const hidden = !(sourceIsOffline(root) || missing || (!S.parent && offline.length));
  if (panel.hidden !== hidden) panel.hidden = hidden;
  if (panel.hidden) return;
  const detached = sourceIsOffline(root);
  $('#source-status-title').textContent = detached
    ? '来源目录已离线'
    : missing
      ? '文件夹已不可用'
      : `${offline.length} 个分类已离线`;
  $('#source-status-detail').textContent = detached
    ? '缓存、作品关联与手动设置已保留。接回设备后重新连接，或重新匹配文件夹；其他分类可继续使用。'
    : missing
      ? '目录可能已删除或改名。可以重新匹配文件夹，或返回其他分类。'
      : '已暂停这些分类的后台访问。可在左侧右键重新连接或重新匹配文件夹，也可继续导入新目录。';
  const target = missing ? S.current : root;
  for (const [id, fn] of [
    ['#source-retry', () => retrySource(root)],
    ['#source-relink', () => relinkSource(target)]
  ]) {
    const button = $(id);
    const hidden = !target || (id === '#source-retry' && !root),
      disabled = !!target && (rootRecoveryRequests.has(target.id) || rootRecoveryRequests.has(root?.id));
    if (button.hidden !== hidden) button.hidden = hidden;
    if (button.disabled !== disabled) button.disabled = disabled;
    button.onclick = () => attempt(fn);
  }
}
async function probeBrowseSource(version, key) {
  const root = sourceRoot();
  if (!root || sourceIsOffline(root) || rootProbeRequests.has(root.id)) return;
  const checkedAt = root.rootStatus?.checkedAt;
  if (Date.now() - (typeof checkedAt === 'number' ? checkedAt : Date.parse(checkedAt) || 0) < 10000)
    return;
  rootProbeRequests.add(root.id);
  try {
    const result = await api('rootStatus', { id: root.id, probe: true });
    for (const status of result.roots || []) applyRootStatus(status);
    if (version === S.loadVersion && key === viewKey()) renderSourceStatus();
  } catch {
    // The read-only RPC has a deadline. A failed check must not hold navigation or import.
  } finally {
    rootProbeRequests.delete(root.id);
  }
}
async function retrySource(root) {
  if (!root || rootRecoveryRequests.has(root.id)) return;
  rootRecoveryRequests.add(root.id);
  renderSourceStatus();
  try {
    const result = await api('retryRoot', { id: root.id });
    if (result.root) applyRootStatus(result.root);
    if (result.taskSnapshot) applyTaskSnapshot(result.taskSnapshot);
    await loadSummary();
    renderSourceStatus();
    toast(
      result.accepted
        ? '目录已重新连接，正在更新索引'
        : '目录仍不可用；已保留缓存，可重新匹配文件夹',
      !result.accepted
    );
  } finally {
    rootRecoveryRequests.delete(root.id);
    renderSourceStatus();
  }
}
async function relinkSource(node) {
  if (!node || rootRecoveryRequests.has(node.id) || renamingNodes.size) return;
  const saved = captureRenameNavigation(node);
  rootRecoveryRequests.add(node.id);
  renderSourceStatus();
  try {
    const result = await api(node.parent ? 'relinkFolder' : 'relinkRoot', { id: node.id });
    if (!result) return;
    const mapped = { ...result, renamed: true };
    if (typeof rememberBrowseSortRenames === 'function') rememberBrowseSortRenames([mapped]);
    grid.invalidateNavigationCache?.();
    await applyRenameNavigation(mapped, saved);
    renderSourceStatus();
    toast('文件夹已重新匹配，关联与手动设置已保留');
  } finally {
    rootRecoveryRequests.delete(node.id);
    renderSourceStatus();
  }
}
function updateSidebar() {
  $('#root-count').textContent = S.roots.length;
  window.renderFolderTree?.();
}
let startupTaskSnapshot = { known: false, busy: true },
  startupTaskVersion = 0,
  startupResumeScheduled = false,
  startupResumeAttempted = false,
  startupResumeFinished = false,
  startupResumeError = '';
function hasStartupTaskWork() {
  return !startupTaskSnapshot.known || !!startupTaskSnapshot.busy;
}
function hasStartupScanWork() {
  return !!(
    startupTaskSnapshot.known &&
    ['queued', 'running', 'paused', 'blocked'].includes(startupTaskSnapshot.scan?.status)
  );
}
function hasStartupCancelableWork() {
  return (
    hasStartupScanWork() || !!(startupTaskSnapshot.known && startupTaskSnapshot.matching?.hasWork)
  );
}
function renderStartupStatus() {
  const status = $('#startup-status'),
    retry = $('#startup-retry'),
    cancel = $('#startup-cancel');
  if (!status) return;
  const task = startupTaskSnapshot;
  const scan = task.scan?.status;
  let text = '';
  if (startupResumeError) text = '后台任务未能恢复；已缓存相册仍可浏览。';
  else if (!task.known) text = '正在读取已保存的后台任务状态…';
  else if (scan === 'queued') text = '发现未完成的索引任务，将在后台继续。';
  else if (scan === 'running') text = '正在后台继续索引，已缓存相册可浏览。';
  else if (scan === 'paused') text = '索引任务已暂停，进度已保留。';
  else if (scan === 'blocked') text = '索引任务暂不能继续，请检查原目录是否可用。';
  else if (task.matching?.hasWork && task.matching.pausedReason)
    text = '作品资料补全已暂停，任务已保留。';
  else if (task.matching?.hasWork) text = '正在后台继续补全作品资料。';
  else if (task.maintenance?.state === 'error') text = '后台整理未完成；已缓存相册仍可浏览。';
  else if (['pending', 'running'].includes(task.maintenance?.state))
    text = '正在后台整理资料，已缓存相册可浏览。';
  if (status.textContent !== text) status.textContent = text;
  // Reflected boolean setters emit mutations even when the value is unchanged.
  // The glass observer watches hidden: avoid invalidating every surface per progress event.
  if (status.hidden !== !text) status.hidden = !text;
  const title = [
    ...new Set(
      [
        startupResumeError,
        task.maintenance?.error,
        task.scan?.reason,
        task.matching?.pausedReason
      ].filter(Boolean)
    )
  ].join('\n');
  if (status.title !== title) status.title = title;
  const cancelling = typeof cancelImportRequested === 'boolean' && cancelImportRequested;
  if (retry) {
    const retryHidden = !(
      startupResumeError ||
      task.maintenance?.state === 'error' ||
      ['paused', 'blocked'].includes(scan)
    );
    if (retry.hidden !== retryHidden) retry.hidden = retryHidden;
    const retryDisabled =
      cancelling || startupResumeScheduled || (startupResumeAttempted && !startupResumeFinished);
    if (retry.disabled !== retryDisabled) retry.disabled = retryDisabled;
    retry.onclick = () => {
      startupResumeAttempted = false;
      startupResumeFinished = false;
      startupResumeError = '';
      renderStartupStatus();
      scheduleStartupResume();
    };
  }
  if (cancel) {
    const hidden = !hasStartupCancelableWork(),
      label = cancelling ? '正在取消…' : '取消后台任务';
    if (cancel.hidden !== hidden) cancel.hidden = hidden;
    if (cancel.textContent !== label) cancel.textContent = label;
    const busy = String(cancelling);
    if (cancel.getAttribute('aria-busy') !== busy) cancel.setAttribute('aria-busy', busy);
    cancel.onclick = () => attempt(cancelImport);
  }
}
function applyTaskSnapshot(snapshot) {
  if (!snapshot || typeof snapshot.known !== 'boolean') return;
  startupTaskSnapshot = snapshot;
  startupTaskVersion++;
  renderStartupStatus();
  updateImportBusy();
}
function scheduleStartupResume() {
  if (startupResumeScheduled || startupResumeAttempted) return;
  startupResumeScheduled = true;
  renderStartupStatus();
  // Cached cards and their click handlers already exist; give the browser a paint before resuming work.
  requestAnimationFrame(() =>
    setTimeout(async () => {
      startupResumeScheduled = false;
      startupResumeAttempted = true;
      const version = startupTaskVersion;
      try {
        const result = await api('startupResume', {});
        startupResumeError = '';
        if (version === startupTaskVersion) applyTaskSnapshot(result.taskSnapshot);
      } catch (error) {
        startupResumeError = error.message || String(error);
      } finally {
        startupResumeFinished = true;
        renderStartupStatus();
        scheduleSummaryDetails();
      }
    }, 0)
  );
}
let summarySettingsApplied = false,
  summaryDetailsDirty = false,
  summaryDetailsScheduled = false,
  summaryDetailsVersion = 0,
  localIndexStatusRequested = false;
function renderSummaryStats(stats) {
  if (!stats) return;
  $('#index-count').textContent = stats.images
    ? fmt(stats.images) + ' 个媒体项目已索引'
    : '本地资料库';
  $('#index-status').textContent = stats.images
    ? `${fmt(stats.folders)} 个文件夹 · 索引已保存`
    : '原图留在原处，热爱随时可见';
}
function scheduleSummaryDetails() {
  if (typeof scheduleStartupResume === 'function' && !startupResumeFinished) {
    scheduleStartupResume();
    return;
  }
  if (!summaryDetailsDirty || summaryDetailsScheduled) return;
  summaryDetailsScheduled = true;
  // Let the cached library paint before submitting optional database/index work.
  requestAnimationFrame(() => {
    const loadDetails = () => {
      summaryDetailsScheduled = false;
      if (!summaryDetailsDirty) return;
      summaryDetailsDirty = false;
      const version = summaryDetailsVersion;
      void api('statistics')
        .then((stats) => {
          if (version === summaryDetailsVersion) renderSummaryStats(stats);
        })
        .catch(() => {});
      if (!localIndexStatusRequested) {
        localIndexStatusRequested = true;
        void api('localIndexStatus')
          .then((status) => {
            window.albumLocalSearch?.setStatus(status);
          })
          .catch(() => {
            localIndexStatusRequested = false;
          });
      }
    };
    if (typeof requestIdleCallback === 'function')
      requestIdleCallback(loadDetails, { timeout: 1500 });
    else setTimeout(loadDetails, 180);
  });
}
async function loadSummary() {
  const appearanceRevision = window.albumAppearanceControls.snapshot();
  const wallpaperRevision = window.albumWallpaper.snapshot();
  const taskVersion = typeof startupTaskVersion === 'number' ? startupTaskVersion : null;
  const sortRead = typeof browseSortMemory !== 'undefined' ? browseSortMemory?.beginRead() : null;
  const densityRead = browseDensityMemory.beginRead();
  let init;
  try {
    init = await api('init', { lightweight: true });
  } catch (error) {
    if (typeof browseSortMemory !== 'undefined') browseSortMemory?.cancelRead(sortRead);
    browseDensityMemory.cancelRead(densityRead);
    throw error;
  }
  browseDensityMemory.hydrate(init.settings.browseDensityPreferences, densityRead);
  init.settings.browseDensityPreferences = browseDensityMemory.snapshot();
  if (legacyBrowseDensity === null) legacyBrowseDensity =
    init.settings.densityConfigured ? init.settings.density : undefined;
  if (typeof browseSortMemory !== 'undefined' && browseSortMemory) {
    browseSortMemory.hydrate(init.settings.browseSortPreferences, sortRead);
    init.settings.browseSortPreferences = browseSortMemory.snapshot();
  }
  if (typeof applyTaskSnapshot === 'function' && taskVersion === startupTaskVersion)
    applyTaskSnapshot(init.taskSnapshot);
  S.dataDir = init.dataDir;
  summaryDetailsDirty = true;
  summaryDetailsVersion++;
  if (init.settings.densityConfigured === false) {
    init.settings.density = cardPresets(
      document.documentElement.clientWidth || window.innerWidth
    )[1];
  }
  init.settings = window.albumAppearanceControls.mergeSummary(init.settings, appearanceRevision);
  init.settings = window.albumWallpaper.mergeSummary(init.settings, wallpaperRevision);
  if (init.localIndex) window.albumLocalSearch?.setStatus(init.localIndex);
  S.roots = init.roots;
  const settingsChanged = Object.entries(init.settings).some(
    ([key, value]) =>
      !['browseSortPreferences', 'browseDensityPreferences'].includes(key) &&
      JSON.stringify(S.settings[key]) !== JSON.stringify(value)
  );
  S.settings = { ...S.settings, ...init.settings };
  restoreBrowseDensity();
  if (!summarySettingsApplied || settingsChanged) {
    applySettings();
    summarySettingsApplied = true;
  }
  renderSummaryStats(init.stats);
  updateSidebar();
  renderSourceStatus();
  if (init.dateMigration && typeof showDateMigration === 'function')
    showDateMigration(init.dateMigration);
  return init;
}
async function loadPage(keepScroll = false) {
  const version = ++S.loadVersion,
    scroll = $('#viewport').scrollTop,
    previousCurrent = S.current;
  $('#back-button').disabled = !S.history.length && !S.parent;
  // A database read can queue behind background work. Enter using the node
  // already attached to the clicked card, then validate without holding paint.
  const nodes = (S.browseNodes ||= new Map());
  const remember = (node) => {
    if (!node?.id) return;
    nodes.delete(node.id);
    nodes.set(node.id, node);
    if (nodes.size > 256) nodes.delete(nodes.keys().next().value);
  };
  remember(previousCurrent);
  const known = S.parent
    ? S.roots.find((node) => node.id === S.parent) ||
      [...grid.items.values()].find((node) => node.id === S.parent) ||
      (typeof folderTree !== 'undefined' ? folderTree.openNodes.get(S.parent) : null) ||
      nodes.get(S.parent) ||
      null
    : null;
  S.current = known;
  if (typeof restoreBrowseSort === 'function') restoreBrowseSort();
  restoreBrowseDensity();
  const initialKey = viewKey(),
    nodeRead = S.parent ? api('get', { id: S.parent }) : Promise.resolve(null),
    ancestorRead = S.parent
      ? Promise.resolve(api('ancestors', { id: S.parent })).then(
          (value) => ({ value }),
          (error) => ({ error })
        )
      : Promise.resolve({ value: [] });
  const earlyScroll = isOverview() ? null : (grid.restore?.(initialKey, version) ?? null);
  $('#category-overview').replaceChildren();
  $('#empty-state').replaceChildren();
  $('#intro-area').replaceChildren();
  $('#page-title').textContent = S.search
    ? `搜索“${S.search}”`
    : known?.name || (S.parent ? '本地相册' : '我的相册');
  $('#page-description').textContent = known
    ? `${fmt(known.folders)} 个子相册 · ${fmt(known.files)} 个媒体项目 · ${bytes(known.total_bytes)}`
    : S.parent
      ? '本地相册'
      : '';
  $('#footer-location').textContent = known?.path || 'ACG-album · 本地相册';
  $('#footer-location').title = known?.path || '';
  renderBreadcrumbs([]);
  renderSourceStatus();
  updateSidebar();
  // A refresh of the current route keeps its cards until missing/offline
  // recovery has validated the node; switching routes can start a cold list now.
  const earlyList =
    !isOverview() && earlyScroll === null && !(previousCurrent?.id === S.parent && grid.active)
      ? Promise.resolve(grid.load(queryArgs(), version, initialKey)).then(
          (value) => ({ value }),
          (error) => ({ error })
        )
      : null;
  const loadedCurrent = await nodeRead;
  if (version !== S.loadVersion || initialKey !== viewKey()) return;
  S.current = loadedCurrent;
  remember(loadedCurrent);
  if (S.parent && (!S.current || S.current.missing) && typeof recoverMissingBrowse === 'function') {
    const key = viewKey(),
      recovery = await recoverMissingBrowse(S.current, version, key, previousCurrent);
    if (!recovery || version !== S.loadVersion || key !== viewKey()) return;
    S.current = recovery.node;
    if (recovery.unavailable && previousCurrent?.id === S.parent && grid.active) {
      $('#footer-status').textContent = '来源目录暂时不可用，已保留关联与缓存资料';
      renderSourceStatus();
      return;
    }
    if (!recovery.unavailable) S.parent = recovery.node?.id || null;
  }
  if (S.parent && !S.current) S.parent = null;
  renderSourceStatus();
  if (typeof restoreBrowseSort === 'function') restoreBrowseSort();
  restoreBrowseDensity();
  // Restore the already decoded cards synchronously, before breadcrumbs or any
  // background list validation can finish. A cold load owns its single reset.
  const sameInitialView = initialKey === viewKey(),
    restoredScroll = sameInitialView
      ? earlyScroll
      : isOverview()
        ? null
        : (grid.restore?.(viewKey(), version) ?? null);
  // A real path may resolve a saved sort. Reset the old query immediately,
  // rather than let its default-order reply race the canonical breadcrumb IO.
  const pageList =
    !isOverview() && restoredScroll === null
      ? sameInitialView && earlyList
        ? earlyList
        : Promise.resolve(grid.load(queryArgs(), version, viewKey())).then(
            (value) => ({ value }),
            (error) => ({ error })
          )
      : null;
  $('#category-overview').replaceChildren();
  $('#empty-state').replaceChildren();
  $('#intro-area').replaceChildren();
  $$('.main-nav .nav-item').forEach((b) =>
    b.classList.toggle('active', b.dataset.view === S.view && !S.parent)
  );
  updateSidebar();
  const title = S.search
    ? `搜索“${S.search}”`
    : S.current?.name ||
      { library: '我的相册', favorites: '特别收藏', pending: '待确认项目' }[S.view];
  $('#page-title').textContent = title;
  $('#page-title').insertAdjacentHTML('beforeend', '<span class="heading-dot">.</span>');
  $('#eyebrow').textContent = S.search
    ? 'FIND YOUR FAVORITES'
    : S.current
      ? 'A WORLD WORTH KEEPING'
      : {
          library: '',
          favorites: 'CLOSE TO YOUR HEART',
          pending: 'A LITTLE ATTENTION NEEDED'
        }[S.view];
  $('#page-description').textContent = S.search
    ? '搜索本地索引中的文件夹与媒体名称。'
    : S.current
      ? `${fmt(S.current.folders)} 个子相册 · ${fmt(S.current.files)} 个媒体项目 · ${bytes(S.current.total_bytes)}`
      : {
          library: '把散落的画面，整理成喜欢的世界。',
          favorites: '为喜欢的相册与画面，留一个特别的位置。',
          pending: '在这里核对未满分的作品匹配和自动生成的封面，右键可更改关联或确认。'
        }[S.view];
  $('#footer-location').textContent = S.current?.path || 'ACG-album · 本地相册';
  $('#footer-location').title = S.current?.path || '';
  updateRefreshBusy();
  $$('.filter-tabs button').forEach((b) => {
    const active = b.dataset.filter === S.filter;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', String(active));
  });
  updateFilterIndicator();
  $('#sort').value = S.sort;
  $('#sort-direction').style.transform = S.direction === 'desc' ? 'rotate(180deg)' : '';
  updateMediaView();
  window.albumHomeCopy?.render(S.view === 'library' && !S.parent && !S.search);
  $('#eyebrow').hidden =
    S.view !== 'timeline' &&
    (!$('#eyebrow').textContent.trim() ||
      $('#eyebrow').textContent.trim() === 'YOUR PERSONAL COLLECTION');
  const ancestry = sameInitialView
    ? await ancestorRead
    : { value: S.current ? await api('ancestors', { id: S.current.id }) : [] };
  if (version !== S.loadVersion) return;
  if (ancestry.error) throw ancestry.error;
  renderBreadcrumbs(ancestry.value);
  if (S.current && !S.search) renderIntro(S.current);
  if (isOverview()) {
    grid.retain?.();
    grid.reset();
    grid.hide();
    setResultCount(`${fmt(S.roots.length)} 个分类`);
    if (!S.roots.length) renderEmpty();
    else await renderOverview(version);
  } else {
    const listed = pageList ? await pageList : null;
    if (version !== S.loadVersion) return;
    if (listed?.error) throw listed.error;
    const total = listed ? listed.value : grid.total;
    setResultCount(`${fmt(total)} 项`);
    if (!total) renderEmpty(false);
  }
  $('#viewport').scrollTop = restoredScroll ?? (keepScroll ? scroll : 0);
  updateScrollActions();
  scheduleSummaryDetails();
  if (restoredScroll !== null && typeof scheduleGrowingRefresh === 'function')
    scheduleGrowingRefresh();
}
let filterResizeObserver;
function updateFilterIndicator() {
  const tabs = $('.navigation .filter-tabs'),
    active = tabs?.querySelector('button.active');
  if (!active) return;
  if (!filterResizeObserver) {
    filterResizeObserver = new ResizeObserver(updateFilterIndicator);
    filterResizeObserver.observe(tabs);
  }
  for (const [name, value] of Object.entries({
    '--filter-x': active.offsetLeft + 'px',
    '--filter-y': active.offsetTop + 'px',
    '--filter-width': active.offsetWidth + 'px',
    '--filter-height': active.offsetHeight + 'px'
  })) {
    if (tabs.style.getPropertyValue(name) !== value) tabs.style.setProperty(name, value);
  }
  if (!tabs.hasAttribute('data-indicator-ready'))
    requestAnimationFrame(() => tabs.setAttribute('data-indicator-ready', ''));
}
function renderBreadcrumbs(ancestors) {
  const crumbs = $('#breadcrumbs');
  const key = JSON.stringify(ancestors.map(({ id, name, path }) => [id, name, path]));
  if (crumbs.dataset.routeKey === key) return;
  const fragment = document.createDocumentFragment();
  const home = document.createElement('button');
  home.dataset.home = '';
  home.textContent = '资料库';
  home.onclick = () => attempt(() => navigate({}));
  fragment.append(home);
  for (const node of ancestors) {
    const separator = document.createElement('span');
    separator.innerHTML = svg('chevron-right');
    separator.setAttribute('aria-hidden', 'true');
    const button = document.createElement('button');
    button.textContent = node.name;
    button.title = node.path;
    button.onclick = () => attempt(() => navigate({ parent: node.id }));
    fragment.append(separator, button);
  }
  crumbs.replaceChildren(fragment);
  crumbs.dataset.routeKey = key;
}
function setResultCount(text) {
  const count = $('#result-count');
  if (count.textContent !== text) count.textContent = text;
}
function renderEmpty(first = true) {
  const firstRun = first && !S.roots.length;
  $('#empty-state').innerHTML = firstRun
    ? `<div class="empty-panel"><div class="empty-art" aria-hidden="true"><span class="art-spark">✧</span><div class="art-photo one"></div><div class="art-photo two"></div></div><h2>你的热爱，值得好好收藏</h2><p>选择一个文件夹，把游戏、动画与漫画的画面收入相册。<br>目录会成为分类，子文件夹会成为一张张封面卡片。</p><div class="empty-actions"><button class="primary" id="empty-import">${svg('plus')}导入第一个文件夹</button><button class="subtle-button" id="demo-import">${svg('sparkles')}体验示例图库</button></div><p class="empty-helper">原图留在原处 · 本地索引与缩略图 · 支持多层目录</p></div>`
    : `<div class="empty-panel empty-search">${svg(S.view === 'favorites' ? 'heart' : S.view === 'pending' ? 'check-circle' : 'search')}<h2>${S.view === 'favorites' ? '特别的画面，留给特别收藏' : S.view === 'pending' ? '需要核对的项目都已确认' : '这里暂时没有内容'}</h2><p>${S.view === 'favorites' ? '右键相册或图片，选择「加入特别收藏」。' : S.view === 'pending' ? '之后需要核对的作品匹配和封面，会在这里显示。' : '换个搜索词或筛选条件，或更新文件夹索引。'}</p></div>`;
  $('#empty-import')?.addEventListener('click', importFolder);
  $('#demo-import')?.addEventListener('click', () => attempt(startDemoImport));
  updateImportBusy();
}
function cardCountText(value, abbreviated = true) {
  const count = Math.max(0, Math.floor(Number(value) || 0));
  if (!Number.isFinite(count)) return '0 张';
  if (abbreviated && count > 10000000000) return (count / 100000000).toFixed(1) + '亿张';
  if (abbreviated && count > 1000000) return (count / 10000).toFixed(1) + '万张';
  return fmt(count) + ' 张';
}
function cardCountMarkup(n) {
  if (n.kind !== 'folder') return `<span class="card-count">${esc(pathExt(n.name))}</span>`;
  const full = cardCountText(n.files, false);
  const label = cardCountText(n.files),
    unit = label.endsWith('万张') ? '万张' : label.endsWith('亿张') ? '亿张' : ' 张',
    value = label.slice(0, -unit.length);
  return `<span class="card-count" title="${esc(full)}" aria-label="${esc(full)}"><span class="card-count-value">${esc(value)}</span><span class="card-count-unit">${unit}</span></span>`;
}
function cardRatingData(n) {
  const custom = typeof n.user_rating === 'number' && Number.isFinite(n.user_rating) &&
    n.user_rating >= 0 && n.user_rating <= 10;
  const score = custom ? n.user_rating : Number(n.metadata?.rating?.score);
  if (!Number.isFinite(score) || score < 0 || score > 10 || (!custom && !score)) return null;
  const value = score.toFixed(1);
  return { value, label: `${custom ? '自定义' : 'Bangumi'}评分 ${value}` };
}
function cardRatingMarkup(n) {
  const rating = cardRatingData(n);
  if (!rating) return '';
  return `<span class="card-rating" role="img" aria-label="${rating.label}" title="${rating.label}"><span class="card-rating-content"><svg class="card-rating-star" viewBox="1 1 14 13.32" aria-hidden="true" focusable="false"><path d="M8 1 10.16 5.38 15 6.09 11.5 9.5 12.33 14.32 8 12.04 3.67 14.32 4.5 9.5 1 6.09 5.84 5.38Z"/></svg><span class="card-rating-value">${rating.value}</span></span></span>`;
}
function cardReviewMessage(n) {
  if (n.review_eligible === false) return '';
  // Persisted manual confirmation wins over legacy review flags. A Bangumi
  // association is a successful match at any confidence; only local fallback
  // covers without an associated entry need review.
  if (n.kind !== 'folder' || n.confirmed || n.subject_id > 0 || n.character_id > 0) return '';
  return n.cover_source === 'fallback' ? '本地封面待确认；右键可更改封面或关联条目' : '';
}
function cardReviewBadge(n) {
  const message = cardReviewMessage(n);
  if (!message) return '';
  return `<span class="card-review" title="${esc(message)}"></span>`;
}
function card(
  n,
  index = 0,
  inline = false,
  width = Number(S.settings.density || 166),
  priority = false
) {
  const b = document.createElement('button');
  b.className = 'album-card' + (n.kind !== 'folder' ? ' image-card media-card' : '');
  b.dataset.index = index;
  b.dataset.id = n.id;
  b.title = n.name;
  b.setAttribute(
    'aria-label',
    (n.kind === 'folder' ? '打开相册：' : '查看图片：') +
      n.name +
      (n.kind === 'folder' ? '，' + cardCountText(n.files, false) : '') +
      (cardReviewMessage(n) ? '，' + cardReviewMessage(n) : '') +
      (cardRatingData(n) ? '，' + cardRatingData(n).label : '')
  );
  const icon =
    n.cover_source === 'folder-icon' ||
    n.cover_source === 'local-icon' ||
    (n.kind === 'folder' && !n.cover);
  b.innerHTML = `<div class="cover-shell"><span class="cover-placeholder">${svg(n.kind === 'folder' ? 'folder' : 'image')}</span><img crossorigin="anonymous" alt="" draggable="false" class="${icon ? 'icon-cover' : ''}" style="object-position:${n.crop_x ?? 50}% ${n.crop_y ?? 50}%"><span class="cover-gradient"></span>${cardReviewBadge(n)}${n.favorite ? `<span class="card-favorite">${svg('heart')}</span>` : ''}<div class="card-bottom-overlay">${svg(n.kind === 'folder' ? 'folder' : 'image')}${cardCountMarkup(n)}${cardRatingMarkup(n)}</div></div><div class="card-info"><span class="card-title">${esc(n.name)}</span><span class="card-subtitle"><span>${n.kind === 'folder' ? (n.folders ? fmt(n.folders) + ' 个子相册' : '本地相册') : bytes(n.bytes)}</span><span>${n.kind === 'folder' ? (n.manual_cover ? '自选封面' : n.cover_source === 'bangumi' ? 'Bangumi' : '本地') : new Date(n.mtime).toLocaleDateString('zh-CN')}</span></span></div>`;
  const img = b.querySelector('img');
  applyCoverCrop(img, n);
  let thumbnailRetries = 0,
    thumbnailRetryTimer;
  img.onload = () => {
    clearTimeout(thumbnailRetryTimer);
    img.style.display = '';
    img.classList.add('loaded');
    b.querySelector('.cover-placeholder')?.remove();
  };
  img.onerror = () => {
    clearTimeout(thumbnailRetryTimer);
    img.classList.remove('loaded');
    img.style.display = 'none';
    if (n.kind === 'video') {
      window.queueVideoThumbnail?.(n, img);
      return;
    }
    if (thumbnailRetries >= 2) return;
    const failedSource = img.getAttribute('src'),
      retry = ++thumbnailRetries;
    thumbnailRetryTimer = setTimeout(
      () => {
        if (!img.isConnected || img.getAttribute('src') !== failedSource) return;
        // A new URL bypasses a cached error; stale cards must never restart requests.
        img.style.display = '';
        img.src = failedSource.replace(/&retry=\d+/g, '') + '&retry=' + retry;
      },
      retry === 1 ? 300 : 1200
    );
  };
  // Request the final column/DPR tier once, with viewport work ahead of overscan.
  img.decoding = 'async';
  if (priority && index < 2) img.fetchPriority = 'high';
  else if (priority) img.removeAttribute('fetchpriority');
  else img.fetchPriority = 'low';
  img.src = thumb(n, width, priority);
  if (n.kind !== 'folder') window.decorateMediaCard?.(b, n);
  b.onclick = () =>
    attempt(() =>
      n.kind === 'folder' ? navigate({ parent: n.id }) : openViewer(n, index, inline)
    );
  b.oncontextmenu = (e) => showContext(e, n);
  return b;
}
// Import checkpoints update folder data without replacing the loaded cover or keyboard focus.
function updateFolderCard(
  b,
  n,
  index = Number(b.dataset.index) || 0,
  width = Number(S.settings.density || 166)
) {
  b.dataset.index = index;
  b.title = n.name;
  b.setAttribute(
    'aria-label',
    '打开相册：' +
      n.name +
      '，' +
      cardCountText(n.files, false) +
      (cardReviewMessage(n) ? '，' + cardReviewMessage(n) : '') +
      (cardRatingData(n) ? '，' + cardRatingData(n).label : '')
  );
  const img = b.querySelector('img');
  img.style.display = '';
  img.classList.toggle(
    'icon-cover',
    ['folder-icon', 'local-icon'].includes(n.cover_source) || !n.cover
  );
  applyCoverCrop(img, n);
  const src = thumb(n, width);
  // Queue priority is a hint, not image identity. Keep a decoded cover when
  // only that hint differs between initial rendering and data reconciliation.
  if (img.getAttribute('src')?.replace(/&p=1(?=&|$)/g, '') !== src.replace(/&p=1(?=&|$)/g, ''))
    img.src = src;
  b.querySelector('.card-title').textContent = n.name;
  const subtitle = b.querySelector('.card-subtitle');
  subtitle.firstElementChild.textContent = n.folders ? fmt(n.folders) + ' 个子相册' : '本地相册';
  subtitle.lastElementChild.textContent = n.manual_cover
    ? '自选封面'
    : n.cover_source === 'bangumi'
      ? 'Bangumi'
      : '本地';
  b.querySelector('.card-bottom-overlay').innerHTML =
    `${svg('folder')}${cardCountMarkup(n)}${cardRatingMarkup(n)}`;
  b.querySelector('.card-review')?.remove();
  b.querySelector('.cover-shell').insertAdjacentHTML('beforeend', cardReviewBadge(n));
  if (!n.favorite) b.querySelector('.card-favorite')?.remove();
  else if (!b.querySelector('.card-favorite'))
    b.querySelector('.cover-shell').insertAdjacentHTML(
      'beforeend',
      `<span class="card-favorite">${svg('heart')}</span>`
    );
  b.onclick = () => attempt(() => navigate({ parent: n.id }));
  b.oncontextmenu = (e) => showContext(e, n);
  return b;
}
function pathExt(name) {
  return name.split('.').pop().toUpperCase();
}
async function renderOverview(version) {
  $('#viewport').style.setProperty('--browse-edge-space', '23px');
  const target = $('#category-overview');
  target.className = 'category-overview';
  let roots = [...S.roots];
  const k = {
    name: 'name',
    date: 'birth',
    modified: 'mtime',
    size: 'total_bytes',
    contentDate: 'content_date'
  }[S.sort];
  const compareName = (a, b) => {
    if (typeof a.sortkey === 'string' && typeof b.sortkey === 'string')
      return a.sortkey < b.sortkey ? -1 : a.sortkey > b.sortkey ? 1 : 0;
    return a.name.localeCompare(b.name, 'zh-CN', { numeric: true, sensitivity: 'base' });
  };
  const contentDate = (node) => {
    if (node.content_date != null) return Number(node.content_date) || 0;
    const birth = Number(node.birth),
      mtime = Number(node.mtime);
    if (node.kind === 'folder') {
      if (Number.isFinite(birth) && birth > 0) return birth;
      return Number.isFinite(mtime) && mtime > 0 ? mtime : 0;
    }
    const dates = [birth, mtime].filter((date) => Number.isFinite(date) && date > 0);
    return dates.length ? Math.min(...dates) : 0;
  };
  const value = (n) =>
    k === 'content_date'
      ? contentDate(n)
      : k === 'birth'
        ? Number(n.birth) > 0
          ? Number(n.birth)
          : Number(n.mtime) || 0
        : Number(n[k]) || 0;
  roots.sort(
    (a, b) =>
      ((k === 'name' ? compareName(a, b) : value(a) - value(b)) ||
        compareName(a, b) ||
        String(a.id).localeCompare(String(b.id))) * (S.direction === 'desc' ? -1 : 1)
  );
  const existing = new Map([...target.children].map((tile) => [tile.dataset.id, tile]));
  let cursor = target.firstElementChild;
  for (const n of roots) {
    if (version !== S.loadVersion) return;
    const retained = existing.get(String(n.id));
    const tile = retained || document.createElement('section'),
      expanded = S.overviewExpanded.has(n.id);
    tile.dataset.id = n.id;
    tile.className = 'collection-tile' + (expanded ? ' expanded' : '');
    if (!retained)
      tile.innerHTML = `<div class="collection-image"><img crossorigin="anonymous" alt="" class="${n.cover_source === 'folder-icon' || !n.cover ? 'folder-icon' : ''}"><button class="collection-open" aria-label="打开分类 ${esc(n.name)}${cardReviewMessage(n) ? '，' + esc(cardReviewMessage(n)) : ''}"></button>${cardReviewBadge(n)}<span class="collection-path">本地分类</span></div><div class="collection-details"><div><h3>${esc(n.name)}</h3><p>${fmt(n.folders)} 个相册 · ${fmt(n.files)} 个媒体项目</p></div><button class="category-expand" aria-label="${expanded ? '收起' : '展开'}分类" title="${expanded ? '收起' : '展开'}分类" aria-expanded="${expanded}">${svg(expanded ? 'collapse' : 'chevron-down')}</button></div>`;
    tile.querySelector('h3').textContent = n.name;
    tile.querySelector('.collection-details p').textContent =
      `${fmt(n.folders)} 个相册 · ${fmt(n.files)} 个媒体项目`;
    tile
      .querySelector('.collection-open')
      .setAttribute(
        'aria-label',
        `打开分类 ${n.name}${cardReviewMessage(n) ? '，' + cardReviewMessage(n) : ''}`
      );
    tile.querySelector('.card-review')?.remove();
    tile.querySelector('.collection-image').insertAdjacentHTML('beforeend', cardReviewBadge(n));
    const cover = tile.querySelector('img');
    applyCoverCrop(cover, n);
    cover.classList.toggle('folder-icon', n.cover_source === 'folder-icon' || !n.cover);
    const src = thumb(n);
    if (cover.getAttribute('src') !== src) {
      cover.style.opacity = '';
      cover.src = src;
    }
    tile.querySelector('img').onerror = (e) => (e.target.style.opacity = '0');
    tile.querySelector('.category-enter')?.remove();
    const summary = tile.querySelector('.collection-details > div');
    summary.classList.add('collection-summary');
    summary.setAttribute('role', 'button');
    summary.tabIndex = 0;
    summary.setAttribute('aria-label', `打开分类 ${n.name}`);
    summary.onkeydown = (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      attempt(() => navigate({ parent: n.id }));
    };
    tile.querySelector('.collection-open').onclick = () =>
      attempt(() => navigate({ parent: n.id }));
    tile.onclick = (event) => {
      if (
        event.defaultPrevented ||
        event.target.closest('button,a,input,select,.collection-preview')
      )
        return;
      attempt(() => navigate({ parent: n.id }));
    };
    tile.querySelector('.category-expand').onclick = () => {
      if (expanded) S.overviewExpanded.delete(n.id);
      else S.overviewExpanded.add(n.id);
      attempt(() => loadPage(true));
    };
    tile.oncontextmenu = (e) => showContext(e, n);
    if (tile !== cursor) target.insertBefore(tile, cursor);
    cursor = tile.nextElementSibling;
    existing.delete(String(n.id));
    if (expanded) {
      const preview = tile.querySelector('.collection-preview') || document.createElement('div');
      preview.className = 'collection-preview';
      if (!preview.isConnected) tile.append(preview);
      await renderOverviewPreview(preview, n, version);
      if (version !== S.loadVersion) return;
    } else tile.querySelector('.collection-preview')?.remove();
  }
  for (const tile of existing.values()) tile.remove();
}
const grid = createVirtualGrid();
// Typography captures/restores its anchor around this synchronous metrics update.
window.addEventListener('album:font-loaded', () => {
  grid.layout();
  updateFilterIndicator();
});
let renderFrame = 0;
$('#viewport').addEventListener(
  'scroll',
  () => {
    if (!renderFrame)
      renderFrame = requestAnimationFrame(() => {
        renderFrame = 0;
        grid.render();
      });
  },
  { passive: true }
);
let observedGridWidth = 0;
new ResizeObserver(([entry]) => {
  if (entry.contentRect.width === observedGridWidth) return;
  observedGridWidth = entry.contentRect.width;
  requestAnimationFrame(() => grid.layout());
}).observe($('#virtual-grid'));
function shouldIntro(n) {
  if (S.view === 'timeline' || n.effective_album_kind === 'photo') return false;
  return (
    n.intro === 1 ||
    (n.intro !== 0 && n.depth >= 1 && n.depth <= Number(S.settings.subjectDepth || 1))
  );
}
function renderIntro(n) {
  if (n.effective_album_kind === 'character') return renderCharacterIntro(n);
  const area = $('#intro-area');
  area.replaceChildren();
  if (!shouldIntro(n)) return;
  const m = n.metadata;
  if (!m) {
    area.innerHTML = `<div class="intro-unbound"><span>${svg('sparkles')}</span><div><strong>为这个相册，补上作品的故事</strong><p>${n.subject_id ? '作品关联已保留，简介缓存已清除，可重新同步。' : '可自动匹配 Bangumi，也可以直接粘贴作品条目网址。'}</p></div><button class="subtle-button" id="intro-bind">${svg('link')}关联作品</button></div>`;
    $('#intro-bind').onclick = () => bindModal(n);
    return;
  }
  const staff = (m.staff || [])
    .slice(0, 4)
    .map((p) => p.name + (p.relation ? ' · ' + p.relation : ''))
    .join(' / ');
  area.innerHTML = `<section class="intro-panel"><div class="intro-art"><img crossorigin="anonymous" class="intro-cover" alt="${esc(m.name_cn || m.name)}"></div><div class="intro-content"><div class="intro-labels"><span class="chip accent">${{ 1: '书籍', 2: '动画', 3: '音乐', 4: '游戏', 6: '影视' }[m.type] || '作品'}</span>${m.date ? `<span class="chip">${esc(m.date)}</span>` : ''}<span class="chip">${n.manual_subject ? '手动关联' : '自动匹配'} · 本地缓存</span></div><h2>${esc(m.name_cn || m.name)}</h2><div class="intro-original">${esc(m.name || '')}</div><p class="intro-summary">${esc(m.summary || '暂无简介')}</p>${staff ? `<div class="intro-staff">${esc(staff)}</div>` : ''}<div class="intro-actions"><button id="intro-details" class="text-button">查看完整简介 ${svg('chevron-right')}</button><button id="intro-edit" class="text-button">${svg('link')}更改关联</button><button id="intro-refresh" class="text-button">${svg('refresh')}更新评分与简介</button></div></div><div class="intro-score"><strong>${m.rating?.score ? Number(m.rating.score).toFixed(1) : '—'}</strong><small>Bangumi 评分</small><small>${fmt(m.rating?.total)} 人评价</small></div></section>`;
  if (n.association_type_mismatch) {
    const types = (n.effective_subject_types || [])
      .map((t) => ({ 1: '书籍', 2: '动画', 3: '音乐', 4: '游戏', 6: '三次元' })[t])
      .join(' / ');
    area.insertAdjacentHTML(
      'afterbegin',
      `<p class="inline-error" role="status">当前关联不符合本相册的${esc(types)}筛选。${n.manual_subject ? '这是之前手动保存的关联，已保留供你核对。' : '重新检索会按当前类型更新关联。'} <button id="intro-type-recheck" class="text-button">重新选择作品</button></p>`
    );
    $('#intro-type-recheck').onclick = () => bindModal(n);
  }
  const img = area.querySelector('img');
  applyCoverCrop(img, n);
  img.src = thumb(n);
  img.onerror = () => (img.style.display = 'none');
  $('#intro-details').onclick = () => detailModal(n);
  $('#intro-edit').onclick = () => bindModal(n);
  $('#intro-refresh').onclick = (e) =>
    attempt(async () => {
      const button = e.currentTarget;
      button.disabled = true;
      try {
        const updated = await api('refreshMetadata', { id: n.id });
        S.current = updated;
        renderIntro(updated);
        toast('简介、Staff 与评分已更新');
      } catch (err) {
        if (button.isConnected) button.disabled = false;
        throw err;
      }
    });
}
function renderCharacterIntro(n) {
  const area = $('#intro-area');
  area.replaceChildren();
  if (!shouldIntro(n)) return;
  const m = n.metadata;
  if (!m) {
    area.innerHTML = `<div class="intro-unbound"><span>${svg('sparkles')}</span><div><strong>为这个相册，补上角色的故事</strong><p>${n.character_id ? '角色关联已保留，可重新同步简介。' : '仅唯一精确名称会自动关联；可手动选角色或填写自定义简介。'}</p></div><button class="subtle-button" id="intro-bind">${svg('link')}关联角色</button></div>`;
    $('#intro-bind').onclick = () => characterBindModal(n);
    return;
  }
  area.innerHTML = `<section class="intro-panel"><div class="intro-art"><img crossorigin="anonymous" class="intro-cover" alt="${esc(m.name_cn || m.name)}"></div><div class="intro-content"><div class="intro-labels"><span class="chip accent">角色</span><span class="chip">${m.source === 'custom' ? '自定义资料' : n.manual_character ? '手动关联' : '精确匹配'} · 本地保存</span></div><h2>${esc(m.name_cn || m.name)}</h2><div class="intro-original">${esc(m.name || '')}</div><p class="intro-summary">${esc(m.summary || '暂无简介')}</p><div class="intro-actions"><button id="intro-details" class="text-button">查看完整简介 ${svg('chevron-right')}</button><button id="intro-edit" class="text-button">${svg('link')}更改角色资料</button>${m.source !== 'custom' ? `<button id="intro-refresh" class="text-button">${svg('refresh')}更新角色简介</button>` : ''}</div></div></section>`;
  const image = area.querySelector('img');
  applyCoverCrop(image, n);
  image.src = thumb(n);
  image.onerror = () => (image.style.display = 'none');
  $('#intro-details').onclick = () => detailModal(n);
  $('#intro-edit').onclick = () => characterBindModal(n);
  if ($('#intro-refresh'))
    $('#intro-refresh').onclick = (event) =>
      attempt(async () => {
        const button = event.currentTarget;
        button.disabled = true;
        try {
          S.current = await api('refreshMetadata', { id: n.id });
          renderIntro(S.current);
          toast('角色简介已更新');
        } finally {
          if (button.isConnected) button.disabled = false;
        }
      });
}
function characterBindModal(n) {
  const custom = n.metadata?.source === 'custom';
  openModal(
    '关联角色简介',
    `<div class="binding-scroll"><p>为「${esc(n.name)}」选择角色资料。手动保存后，自动检索与重扫会保留你的选择。</p><label for="character-mode">资料来源</label><select id="character-mode" class="field-input"><option value="bangumi">Bangumi 角色条目</option><option value="custom">自定义名称与简介</option></select><div id="character-online-fields"><label for="character-keyword">角色名称</label><input id="character-keyword" class="field-input" maxlength="240" value="${esc(n.name)}"><p class="field-help">自动匹配仅接受唯一精确名称；同名角色、模糊与不完整结果需手动核对。联网检索受 API 权限与 Access Token 影响。</p><label for="character-url">角色网址或 ID</label><input id="character-url" class="field-input" placeholder="https://bgm.tv/character/123" value="${n.character_id ? 'https://bgm.tv/character/' + n.character_id : ''}"><p class="field-help">支持 bgm.tv、bangumi.tv、chii.in 的角色网址。本地封面优先与角色简介关联可独立使用。</p><p id="character-status" class="field-help" role="status" aria-live="polite"></p><div id="character-candidates" class="candidate-list" aria-label="角色候选"></div></div><div id="character-custom-fields" hidden><label for="character-name">角色名称</label><input id="character-name" class="field-input" maxlength="240" value="${esc(custom ? n.metadata.name : n.name)}"><label for="character-summary">角色简介</label><textarea id="character-summary" class="field-input" rows="8" maxlength="30000">${esc(custom ? n.metadata.summary : '')}</textarea><p class="field-help">自定义资料保存在资料库，封面可继续使用本地首图或手动指定。</p></div><p id="character-error" class="inline-error" role="alert"></p></div><div class="modal-actions binding-actions"><button id="character-search" class="subtle-button">${svg('sparkles')}检索角色候选</button><button id="character-save" class="primary">保存角色资料</button></div>`
  ).classList.add('binding-modal');
  const generation = modalGeneration,
    mode = $('#character-mode'),
    search = $('#character-search'),
    save = $('#character-save');
  const keyword = $('#character-keyword'),
    url = $('#character-url'),
    list = $('#character-candidates'),
    status = $('#character-status'),
    error = $('#character-error');
  let request = 0;
  const connected = () => generation === modalGeneration && save.isConnected;
  const updateMode = () => {
    request++;
    $('#character-online-fields').hidden = mode.value !== 'bangumi';
    $('#character-custom-fields').hidden = mode.value !== 'custom';
    search.hidden = mode.value !== 'bangumi';
    error.textContent = '';
  };
  mode.value = custom ? 'custom' : 'bangumi';
  mode.onchange = updateMode;
  updateMode();
  keyword.oninput = () => {
    request++;
    list.replaceChildren();
    url.value = '';
    status.textContent = '名称已改变，请重新检索。';
  };
  search.onclick = async () => {
    const ticket = ++request;
    search.disabled = save.disabled = true;
    error.textContent = '';
    list.replaceChildren();
    status.textContent = '正在检索角色名称，选择候选并保存后才会更改关联…';
    try {
      const result = await api('match', { id: n.id, kind: 'character', keyword: keyword.value });
      if (!connected() || ticket !== request) return;
      list.innerHTML = (result?.candidates || [])
        .map(
          (candidate) =>
            `<button class="candidate" data-character="${candidate.id}" aria-pressed="false"><span><strong>${esc(candidate.name_cn || candidate.name)}</strong><small>${esc(candidate.name)} · 角色 #${candidate.id}</small></span><span class="chip">${candidate.exact ? '名称精确' : '需核对'}</span></button>`
        )
        .join('');
      status.textContent = result?.candidates?.length
        ? '请核对同名角色，选中后点击「保存角色资料」。'
        : '没有找到角色，可换用原名、粘贴角色链接或填写自定义资料。';
      list.querySelectorAll('.candidate').forEach(
        (button) =>
          (button.onclick = () => {
            list
              .querySelectorAll('.candidate')
              .forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
            url.value = 'https://bgm.tv/character/' + button.dataset.character;
            status.textContent = '角色已选中，点击「保存角色资料」确认。';
          })
      );
    } catch (exception) {
      if (connected() && ticket === request) error.textContent = exception.message;
    } finally {
      if (connected()) search.disabled = save.disabled = false;
    }
  };
  save.onclick = async () => {
    if (save.disabled) return;
    request++;
    save.disabled = search.disabled = mode.disabled = true;
    error.textContent = '';
    try {
      const args = { id: n.id, kind: 'character' };
      if (mode.value === 'custom')
        args.custom = { name: $('#character-name').value, summary: $('#character-summary').value };
      else args.url = url.value;
      const result = await api('bind', args);
      if (!connected()) return;
      closeModal();
      updateCoverNode(result);
      if (result && S.current?.id === result.id && !S.search) renderIntro(S.current);
      toast(result?.enrichment_pending ? '关联已保存，封面和详情在后台补全' : '角色资料已保存');
    } catch (exception) {
      if (connected()) error.textContent = exception.message;
    } finally {
      if (connected()) save.disabled = search.disabled = mode.disabled = false;
    }
  };
  (custom ? $('#character-name') : keyword).focus();
}
function openModal(title, html, width = 610) {
  void window.albumAppearanceControls.flush();
  void window.albumWallpaper.flush();
  modalGeneration++;
  if (!$('#modal').open)
    modalReturnFocus = window.albumDialogInteraction.rememberFocus(document.activeElement);
  const d = $('#modal');
  d.classList.remove('binding-modal', 'display-dialog', 'rename-dialog', 'rating-dialog');
  $('#modal-title').textContent = title;
  $('#modal-heading-actions').replaceChildren();
  $('#modal-content').innerHTML = html;
  d.style.width = width + 'px';
  if (!d.open) d.showModal();
  hydrateIcons(d);
  return d;
}
function closeModal() {
  void window.albumAppearanceControls.flush();
  void window.albumWallpaper.flush();
  $('#modal').close();
  window.albumDialogInteraction.restoreFocus(modalReturnFocus);
}
$('#modal-close').onclick = closeModal;
$('#modal').addEventListener('cancel', (event) => {
  event.preventDefault();
  closeModal();
});
function detailModal(n) {
  const m = n.metadata;
  if (!m) return bindModal(n);
  if (n.effective_album_kind === 'character') {
    openModal(
      m.name_cn || m.name,
      `<p class="muted">${m.source === 'custom' ? '自定义角色资料' : 'https://bgm.tv/character/' + m.id}</p><div class="long-summary">${esc(m.summary || '暂无简介')}</div><h3>角色信息</h3><dl class="property-grid">${(
        m.infobox || []
      )
        .slice(0, 40)
        .map(
          (item) =>
            `<dt>${esc(item.key)}</dt><dd>${esc(typeof item.value === 'string' ? item.value : JSON.stringify(item.value))}</dd>`
        )
        .join(
          ''
        )}</dl>${m.source !== 'custom' ? `<div class="modal-actions"><button id="detail-character-external" class="subtle-button">${svg('external')}打开 Bangumi 角色</button></div>` : ''}`
    );
    if ($('#detail-character-external'))
      $('#detail-character-external').onclick = () =>
        attempt(() => api('external', { url: 'https://bgm.tv/character/' + m.id }));
    return;
  }
  openModal(
    m.name_cn || m.name,
    `<p class="muted">${esc(m.name)} · https://bgm.tv/subject/${m.id}</p><div class="long-summary">${esc(m.summary || '暂无简介')}</div><h3>Staff</h3><div class="long-summary">${esc((m.staff || []).map((p) => p.name + ' · ' + (p.relation || '')).join('\n') || '暂无 Staff 信息')}</div><h3>作品信息</h3><dl class="property-grid">${(
      m.infobox || []
    )
      .slice(0, 25)
      .map(
        (i) =>
          `<dt>${esc(i.key)}</dt><dd>${esc(typeof i.value === 'string' ? i.value : JSON.stringify(i.value))}</dd>`
      )
      .join(
        ''
      )}</dl><div class="modal-actions"><button id="detail-external" class="subtle-button">${svg('external')}打开 Bangumi 条目</button></div>`
  );
  $('#detail-external').onclick = () =>
    attempt(() => api('external', { url: 'https://bgm.tv/subject/' + m.id }));
}
function bindModal(n) {
  if (n.effective_album_kind === 'character') return characterBindModal(n);
  openModal(
    '关联作品简介',
    `<div class="binding-scroll"><p>为「${esc(n.name)}」指定 Bangumi 作品条目。手动关联后，自动匹配会保留你的选择。</p><label for="subject-type">检索类型</label><select class="field-input" id="subject-type"><option value="-1">继承上级分类与全局偏好</option><option value="0">全部类型</option><option value="2">动画</option><option value="1">书籍</option><option value="4">游戏</option><option value="3">音乐</option><option value="6">三次元 / 特摄</option></select><label for="subject-keyword">作品名称</label><input class="field-input" id="subject-keyword" value="${esc(n.name)}" placeholder="可输入具体番剧标题，例如黄金庭院"><p class="field-help">检索类型会保存到本相册，下级相册默认继承；不确定的候选需要你核对。</p><label for="subject-url">条目网址或 ID</label><input class="field-input" id="subject-url" placeholder="https://bgm.tv/subject/123" value="${n.subject_id ? 'https://bgm.tv/subject/' + n.subject_id : ''}"><p class="field-help">支持 bgm.tv、bangumi.tv、chii.in 的条目网址。简介、封面、评分和 Staff 会缓存在本地。</p><p id="bind-error" class="inline-error" role="alert"></p><p id="candidate-access" class="field-help" role="status" aria-live="polite">正在读取检索权限设置…</p><p id="candidate-status" class="field-help" role="status" aria-live="polite"></p><div id="candidate-list" class="candidate-list" aria-label="作品候选"></div></div><div class="modal-actions binding-actions"><button id="auto-match" class="subtle-button">${svg('sparkles')}检索候选作品</button><button id="bind-save" class="primary">保存关联</button></div>`
  ).classList.add('binding-modal');
  const typeSelect = $('#subject-type');
  const typeNames = { 1: '书籍', 2: '动画', 3: '音乐', 4: '游戏', 6: '三次元' };
  const inherited = (n.effective_subject_types || [])
    .map((t) => typeNames[t])
    .filter(Boolean)
    .join(' / ');
  if (n.search_type < 0 && inherited) typeSelect.options[0].textContent = `继承：${inherited}`;
  const errorArea = $('#bind-error');
  const accessArea = $('#candidate-access');
  const candidateStatus = $('#candidate-status');
  const candidateList = $('#candidate-list');
  const keywordInput = $('#subject-keyword');
  const urlInput = $('#subject-url');
  const bindGeneration = modalGeneration;
  let candidateRequest = 0;
  let searchAccessKnown = false;
  const showSearchAccess = (tokenPresent) => {
    accessArea.textContent = `${tokenPresent ? '已配置 Access Token；是否生效及可访问范围以 Bangumi 返回为准。' : '当前未使用 Access Token。'}本地索引可离线查名称；在线候选、详情和封面仍受 Bangumi API 权限影响。部分条目（如 R18）的在线内容可能不可用。可在偏好设置「作品简介」配置有相应权限的 Access Token 后重试；网页登录状态不会自动用于 API 请求，无需粘贴 Cookie。`;
  };
  api('tokenStatus')
    .then((status) => {
      if (bindGeneration === modalGeneration && accessArea.isConnected && !searchAccessKnown)
        showSearchAccess(status.saved && status.encrypted);
    })
    .catch(() => {
      if (accessArea.isConnected && !searchAccessKnown)
        accessArea.textContent =
          '本地索引可离线查名称；在线候选、详情和封面仍受 Bangumi API 权限影响。可在偏好设置「作品简介」配置 Access Token 后重试；网页登录状态不会自动用于 API 请求。';
    });
  const invalidateCandidates = () => {
    candidateRequest++;
    candidateList.replaceChildren();
    urlInput.value = '';
    candidateStatus.textContent = '检索条件已改变，请重新检索候选作品。';
  };
  keywordInput.oninput = invalidateCandidates;
  if (n.association_type_mismatch)
    errorArea.textContent = '当前关联不符合本相册的类型筛选，请重新检索并选择对应类型的作品。';
  let typeChange = Promise.resolve();
  typeSelect.value = n.search_type ?? -1;
  typeSelect.onchange = (e) => {
    invalidateCandidates();
    urlInput.value = '';
    const value = Number(e.target.value);
    typeChange = typeChange
      .catch(() => {})
      .then(async () => {
        await api('patch', { id: n.id, changes: { search_type: value } });
        n.search_type = value;
      });
    typeChange.catch((error) => {
      if (errorArea.isConnected) errorArea.textContent = error.message;
    });
  };
  async function waitForTypeChange() {
    while (true) {
      const pending = typeChange;
      try {
        await pending;
      } catch (error) {
        if (pending === typeChange) throw error;
      }
      if (pending === typeChange) return;
    }
  }
  async function bind(url) {
    const b = $('#bind-save'),
      a = $('#auto-match');
    if (b.disabled) return;
    const generation = modalGeneration;
    b.disabled =
      a.disabled =
      typeSelect.disabled =
      keywordInput.disabled =
      urlInput.disabled =
        true;
    b.textContent = '正在保存…';
    candidateList.querySelectorAll('.candidate').forEach((el) => (el.disabled = true));
    $('#bind-error').textContent = '';
    try {
      await waitForTypeChange();
      if (generation !== modalGeneration || !b.isConnected) return;
      const result = await api('bind', { id: n.id, url });
      if (generation !== modalGeneration || !b.isConnected) return;
      closeModal();
      updateCoverNode(result);
      if (result && S.current?.id === result.id && !S.search) renderIntro(S.current);
      toast('关联已保存，封面和详情在后台补全');
    } catch (e) {
      if (errorArea.isConnected) errorArea.textContent = e.message;
    } finally {
      if (b.isConnected) {
        b.disabled =
          a.disabled =
          typeSelect.disabled =
          keywordInput.disabled =
          urlInput.disabled =
            false;
        b.textContent = '保存关联';
        candidateList.querySelectorAll('.candidate').forEach((el) => (el.disabled = false));
      }
    }
  }
  $('#bind-save').onclick = () => bind($('#subject-url').value);
  $('#subject-url').onkeydown = (e) => {
    if (e.key === 'Enter') bind(e.target.value);
  };
  $('#auto-match').onclick = async () => {
    const b = $('#auto-match');
    const save = $('#bind-save');
    const request = ++candidateRequest;
    b.disabled = save.disabled = true;
    b.textContent = '正在检索多个名称…';
    errorArea.textContent = '';
    candidateStatus.textContent =
      '正在检索候选；当前关联会保留，选择作品后点击「保存关联」才会更改。';
    candidateList.replaceChildren();
    urlInput.value = '';
    try {
      const generation = modalGeneration;
      const keyword = keywordInput.value;
      await waitForTypeChange();
      if (generation !== modalGeneration || !b.isConnected || request !== candidateRequest) return;
      const requestType = typeSelect.value;
      const result = await api('match', { id: n.id, keyword });
      if (
        generation !== modalGeneration ||
        !candidateList.isConnected ||
        request !== candidateRequest ||
        typeSelect.value !== requestType
      )
        return;
      if (result?.needs_selection) {
        if (result.searchAccess) {
          searchAccessKnown = true;
          showSearchAccess(result.searchAccess.tokenPresent);
        }
        candidateList.innerHTML = (result.candidates || [])
          .map(
            (c) =>
              `<button class="candidate" data-subject="${c.id}" aria-pressed="false"><span><strong>${esc(c.name_cn || c.name)}</strong><small>${esc(c.name)} · ${esc(typeNames[c.type] || '作品')} · ${esc(c.date || '日期未知')}</small></span><span class="chip" title="名称相关度，不代表已关联；同名作品或类型歧义仍需手动核对并保存。">${Math.round(c.match * 100)}% 相关</span></button>`
          )
          .join('');
        candidateStatus.textContent = result.candidates?.length
          ? '请核对名称、类型和年份，选择候选后点击「保存关联」。本次检索尚未更改当前关联。'
          : '没有找到候选。请核对类型或换用原名检索，也可粘贴条目网址；受限条目请参阅上方权限提示。';
        candidateList.querySelectorAll('.candidate').forEach((el) => {
          el.onclick = () => {
            candidateList
              .querySelectorAll('.candidate')
              .forEach((button) => button.setAttribute('aria-pressed', String(button === el)));
            urlInput.value = 'https://bgm.tv/subject/' + el.dataset.subject;
            candidateStatus.textContent = `已选择「${el.querySelector('strong').textContent}」，点击「保存关联」确认。`;
          };
        });
      } else {
        candidateStatus.textContent = '检索条件已改变或任务已取消，请重新检索。';
      }
    } catch (e) {
      if (errorArea.isConnected && request === candidateRequest) {
        errorArea.textContent = e.message;
        candidateStatus.textContent = '本次检索未完成，当前关联保持不变。';
      }
    } finally {
      if (b.isConnected) {
        b.disabled = save.disabled = false;
        b.innerHTML = svg('sparkles') + '检索候选作品';
      }
    }
  };
}
async function properties(n) {
  if (n.kind !== 'folder') return mediaProperties(n);
  n = await api('get', { id: n.id });
  const dims = n.kind === 'image' ? await api('dimensions', { id: n.id }) : null;
  openModal(
    '属性',
    `<dl class="property-grid"><dt>名称</dt><dd>${esc(n.name)}</dd><dt>类型</dt><dd>${n.kind === 'folder' ? '相册文件夹' : esc(pathExt(n.name)) + ' 图片'}</dd><dt>文件地址</dt><dd>${esc(n.path)}</dd><div class="wide-rule"></div><dt>大小</dt><dd>${bytes(n.kind === 'folder' ? n.total_bytes : n.bytes)}${n.kind === 'folder' ? '（已索引媒体合计）' : ''}</dd>${n.kind === 'folder' ? `<dt>包含</dt><dd>${fmt(n.folders)} 个子文件夹，${fmt(n.files)} 个媒体项目</dd>` : `<dt>分辨率</dt><dd>${dims.width ? dims.width + ' × ' + dims.height : '暂不支持读取'}</dd>`}<dt>创建时间</dt><dd>${date(n.birth)}</dd><dt>修改时间</dt><dd>${date(n.mtime)}</dd><dt>索引时间</dt><dd>${date(n.indexed)}</dd>${n.kind === 'folder' ? `<div class="wide-rule"></div><dt>封面来源</dt><dd>${{ manual: '手动指定', 'local-icon': '本地 ICO 图标', 'local-name': '与文件夹同名的图片', fallback: '自动选择相册内图片', bangumi: 'Bangumi 作品封面', 'bangumi-character': 'Bangumi 角色立绘', 'folder-icon': 'Windows 自定义文件夹图标' }[n.cover_source] || 'Windows 文件夹图标'}${n.confirmed ? ' · 已确认' : ' · 待确认'}</dd><dt>${n.effective_album_kind === 'character' ? '角色条目' : '作品条目'}</dt><dd>${n.effective_album_kind === 'character' ? (n.character_id ? 'https://bgm.tv/character/' + n.character_id : n.custom_character ? '自定义角色资料' : '未关联') : n.subject_id ? 'https://bgm.tv/subject/' + n.subject_id : '未关联'}</dd><dt>简介缓存</dt><dd>${n.metadata_updated ? date(n.metadata_updated) : '未缓存'}</dd>` : ''}${n.scan_error ? `<dt>扫描提示</dt><dd>${esc(n.scan_error)}</dd>` : ''}</dl><div class="modal-actions"><button id="prop-copy" class="subtle-button">${svg('copy')}复制地址</button><button id="prop-reveal" class="primary">${svg('folder')}${window.albumPlatform?.revealLabel || '在资源管理器中定位'}</button></div>`
  );
  $('#prop-copy').onclick = () =>
    attempt(async () => {
      await api('copyPath', { id: n.id });
      toast('文件地址已复制');
    });
  $('#prop-reveal').onclick = () => attempt(() => api('reveal', { id: n.id }));
}
function confirmModal(title, message, onConfirm, label = '确认') {
  openModal(
    title,
    `<p>${esc(message)}</p><div class="modal-actions"><button id="confirm-cancel" class="subtle-button">取消</button><button id="confirm-ok" class="primary">${esc(label)}</button></div>`
  );
  const generation = modalGeneration;
  $('#confirm-cancel').onclick = closeModal;
  $('#confirm-ok').onclick = () =>
    attempt(async () => {
      const b = $('#confirm-ok');
      b.disabled = true;
      try {
        await onConfirm();
        if (generation === modalGeneration) closeModal();
      } catch (e) {
        b.disabled = false;
        throw e;
      }
    });
}
function renameParts(n) {
  const name = String(
    window.albumPlatform?.pathName(n.path) ||
      n.path?.split(/[\\/]/).filter(Boolean).at(-1) ||
      n.name ||
      ''
  );
  const dot = name.lastIndexOf('.');
  return n.kind !== 'folder' && dot > 0
    ? { basename: name.slice(0, dot), extension: name.slice(dot) }
    : { basename: name, extension: '' };
}
function renameNameError(name) {
  if (!name || name === '.' || name === '..') return '请输入有效名称。';
  if (window.albumPlatform?.isMac) {
    if (/[\/\u0000-\u001f\u007f]/.test(name)) return '名称不能包含 / 或控制字符。';
    if (new TextEncoder().encode(name).byteLength > 255)
      return '名称过长，请缩短到 UTF-8 编码的 255 字节以内。';
    return '';
  }
  if (/[<>:"/\\|?*\u0000-\u001f]/.test(name)) return '名称不能包含 \\ / : * ? " < > | 或控制字符。';
  if (/[.\s]$/.test(name)) return '名称不能以句点或空格结尾。';
  if (/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(name))
    return '该名称是 Windows 保留名称，请换一个。';
  if (name.length > 255) return '名称过长，请缩短到 255 个字符以内。';
  return '';
}
function renamedPath(path, oldPath, newPath) {
  if (typeof path !== 'string') return path;
  const fold =
    window.albumPlatform?.pathKey ||
    ((value) => value.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase());
  const old = fold(oldPath),
    current = fold(path);
  if (current === old) return newPath;
  return current.startsWith(old + '/') ? newPath + path.slice(oldPath.length) : path;
}
function captureRenameNavigation(n) {
  const nodes = new Map([[n.id, n]]);
  const remember = (node) => {
    if (node?.id && node.path) nodes.set(node.id, { ...node });
  };
  S.roots.forEach(remember);
  remember(S.current);
  remember(V.node);
  for (const entry of S.history)
    if (entry.parent && entry.parentPath) remember({ id: entry.parent, path: entry.parentPath });
  for (const node of grid.items.values()) remember(node);
  if (typeof folderTree !== 'undefined') {
    for (const node of folderTree.openNodes.values()) remember(node);
    for (const page of folderTree.pages.values()) page.items.forEach(remember);
  }
  return { key: viewKey(), version: S.loadVersion, scroll: $('#viewport').scrollTop, nodes };
}
async function applyRenameNavigation(result, saved, options = {}) {
  if (!result?.renamed) return;
  const renames = options.renames || [result];
  const remapPath = (path) =>
    renames.reduce((value, rename) => renamedPath(value, rename.oldPath, rename.path), path);
  if (S.current?.path) saved.nodes.set(S.current.id, { ...S.current });
  const mappings = new Map();
  for (const rename of renames) {
    if (rename.node && remapPath(rename.node.path) === rename.node.path)
      mappings.set(rename.oldId, rename.node);
  }
  const needed = new Set([S.parent, ...S.history.map((entry) => entry.parent), V.node?.id]);
  for (const key of S.scrolls.keys()) {
    try {
      needed.add(JSON.parse(key)[1]);
    } catch {
      /* Ignore non-view keys. */
    }
  }
  if (typeof folderTree !== 'undefined') {
    for (const id of folderTree.open) needed.add(id);
    for (const id of folderTree.openNodes.keys()) needed.add(id);
  }
  for (const [id, node] of saved.nodes) {
    const path = remapPath(node.path);
    if (needed.has(id) && path !== node.path && !mappings.has(id)) {
      const known = [...renames].reverse().find((rename) => rename.node?.path === path)?.node;
      const current = known || (await api('get', { path }));
      if (current && !current.missing) mappings.set(id, current);
    }
  }
  if (
    options.external &&
    (saved.version !== S.loadVersion ||
      saved.key !== viewKey() ||
      $('#viewer').open ||
      renamingNodes.size ||
      (options.valid && !options.valid()))
  )
    return false;
  const remapId = (id) => {
    if (mappings.has(id)) return mappings.get(id).id;
    return renames.reduce((value, rename) => (value === rename.oldId ? rename.id : value), id);
  };
  for (const entry of S.history) {
    entry.parent = remapId(entry.parent);
    entry.parentPath = remapPath(entry.parentPath);
  }
  const scrolls = new Map();
  for (const [key, scroll] of S.scrolls) {
    try {
      const parts = JSON.parse(key);
      parts[1] = remapId(parts[1]);
      scrolls.set(JSON.stringify(parts), scroll);
    } catch {
      scrolls.set(key, scroll);
    }
  }
  S.scrolls = scrolls;
  if (typeof folderTree !== 'undefined') {
    folderTree.open = new Set([...folderTree.open].map(remapId));
    folderTree.openNodes = new Map(
      [...folderTree.openNodes].map(([id, node]) => {
        const updated = mappings.get(id) || node;
        return [updated.id, updated];
      })
    );
  }
  const sameBrowse = saved.version === S.loadVersion && saved.key === viewKey();
  S.parent = remapId(S.parent);
  if (mappings.has(S.current?.id)) S.current = mappings.get(S.current.id);
  if (V.node && mappings.has(V.node.id)) V.node = mappings.get(V.node.id);
  if (options.external) return true;
  const restoredKey = viewKey(),
    restoredVersion = S.loadVersion;
  await loadSummary();
  if (typeof structuralDirty === 'undefined' || !structuralDirty) window.invalidateFolderTree?.();
  if (sameBrowse && restoredKey === viewKey() && restoredVersion === S.loadVersion) {
    await loadPage(true);
    if (restoredKey === viewKey() && S.loadVersion === restoredVersion + 1)
      $('#viewport').scrollTop = saved.scroll;
  } else await refreshGrowingView(result);
}
const renamingNodes = new Set();
let renameDeferredChanged = false;
function renameModal(n) {
  if (renamingNodes.size) return toast('正在完成重命名，请稍后。');
  const { basename, extension } = renameParts(n);
  const dialog = openModal(
    '重命名' + (n.kind === 'folder' ? '文件夹' : '文件'),
    `<form id="rename-form" class="rename-form" novalidate><p id="rename-help" class="field-help">将直接重命名磁盘上的${n.kind === 'folder' ? '文件夹及其路径' : '文件'}。作品关联、手动封面与已缓存资料会保留。</p><p class="rename-path" id="rename-original-path"></p><label for="rename-name">${extension ? '文件名称（保留扩展名）' : '新名称'}</label><div class="rename-input-row"><input id="rename-name" class="field-input" type="text" autocomplete="off" spellcheck="false" maxlength="255" aria-describedby="rename-help rename-error"${extension ? ' aria-details="rename-extension"' : ''}>${extension ? '<span id="rename-extension" class="rename-extension"></span>' : ''}</div><p id="rename-error" class="inline-error" role="alert" aria-atomic="true"></p><div class="modal-actions"><button id="rename-cancel" class="subtle-button" type="button">取消</button><button id="rename-save" class="primary" type="submit">重命名</button></div></form>`,
    560
  );
  dialog.classList.add('rename-dialog');
  const generation = modalGeneration,
    form = $('#rename-form'),
    input = $('#rename-name'),
    save = $('#rename-save'),
    error = $('#rename-error');
  const connected = () => generation === modalGeneration && form.isConnected && dialog.open;
  $('#rename-original-path').textContent = n.path || n.name;
  input.value = basename;
  if (extension) $('#rename-extension').textContent = extension;
  $('#rename-cancel').onclick = closeModal;
  input.oninput = () => {
    error.textContent = '';
    input.removeAttribute('aria-invalid');
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    if (!connected() || save.disabled || renamingNodes.size) return;
    const name = input.value + extension;
    const validation = renameNameError(input.value) || renameNameError(name);
    if (validation) {
      error.textContent = validation;
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    const saved = captureRenameNavigation(n);
    renamingNodes.add(n.id);
    if (typeof rememberStructuralChange === 'function') rememberStructuralChange();
    save.disabled = true;
    input.disabled = true;
    save.setAttribute('aria-busy', 'true');
    save.textContent = '正在重命名…';
    error.textContent = '';
    let result;
    try {
      result = await api('rename', { id: n.id, name });
      if (result?.renamed && typeof rememberBrowseSortRenames === 'function')
        rememberBrowseSortRenames([result]);
      if (connected()) closeModal();
      await applyRenameNavigation(result, saved);
      toast(result?.renamed ? '名称已更新，关联与缓存已保留' : '名称未改变');
    } catch (failure) {
      if (result?.renamed) {
        toast(
          `磁盘名称已更新，页面刷新失败：${failure.message || String(failure)}。请刷新当前页面。`,
          true
        );
      } else if (connected()) {
        error.textContent = failure.message || String(failure);
        input.setAttribute('aria-invalid', 'true');
      } else toast(failure.message || String(failure), true);
    } finally {
      renamingNodes.delete(n.id);
      if (renameDeferredChanged) {
        renameDeferredChanged = false;
        if (!result?.renamed) scheduleGrowingRefresh();
      }
      if (typeof flushStructuralChanges === 'function') void attempt(flushStructuralChanges);
      if (connected()) {
        save.disabled = false;
        input.disabled = false;
        save.removeAttribute('aria-busy');
        save.textContent = '重命名';
        input.focus({ preventScroll: true });
      }
    }
  };
  input.focus({ preventScroll: true });
  input.select();
}
function ratingModal(n) {
  const rating = cardRatingData(n);
  const automatic = cardRatingData({ ...n, user_rating: null });
  const dialog = openModal(
    '更改自定义评分',
    `<form id="rating-form" class="rating-form" aria-labelledby="modal-title" novalidate><p id="rating-item" class="rating-item"></p><p id="rating-source" class="field-help"></p><label for="rating-value">自定义评分（0.0–10.0）</label><input id="rating-value" name="rating" class="field-input" type="number" min="0" max="10" step="0.1" required inputmode="decimal" autocomplete="off" enterkeyhint="done" aria-describedby="rating-help rating-error"><p id="rating-help" class="field-help">最多一位小数。只影响这张卡片；恢复自动后继续显示 Bangumi 评分。</p><p id="rating-error" class="inline-error" role="alert" aria-atomic="true"></p><div class="modal-actions"><button id="rating-reset" class="subtle-button" type="button">恢复 Bangumi 评分</button><button id="rating-cancel" class="subtle-button" type="button">取消</button><button id="rating-save" class="primary" type="submit">保存评分</button></div></form>`,
    480
  );
  dialog.classList.add('rating-dialog');
  const generation = modalGeneration,
    form = $('#rating-form'), input = $('#rating-value'), error = $('#rating-error'),
    save = $('#rating-save'), reset = $('#rating-reset');
  const connected = () => generation === modalGeneration && form.isConnected && dialog.open;
  let pending = false;
  $('#rating-item').textContent = n.name;
  $('#rating-source').textContent = `${n.user_rating != null ? '当前使用自定义评分' : '当前使用自动评分'} · ${automatic ? 'Bangumi ' + automatic.value : '暂无 Bangumi 评分'}`;
  input.value = rating?.value || '';
  reset.disabled = n.user_rating == null;
  $('#rating-cancel').onclick = closeModal;
  input.oninput = () => {
    error.textContent = '';
    input.removeAttribute('aria-invalid');
    input.setCustomValidity('');
  };
  const submit = async (value) => {
    if (!connected() || pending) return;
    pending = true;
    input.disabled = save.disabled = reset.disabled = true;
    form.setAttribute('aria-busy', 'true');
    error.textContent = '';
    let saved = false;
    try {
      const result = await api('patch', { id: n.id, changes: { user_rating: value } });
      saved = true;
      Object.assign(n, result);
      updateCoverNode(n, { ratingOnly: true });
      if (connected()) closeModal();
      toast(value == null ? '已恢复 Bangumi 自动评分' : '自定义评分已保存');
    } catch (failure) {
      const message = saved ? '评分已保存，页面刷新失败，请刷新当前页面。' : failure.message || String(failure);
      if (connected()) error.textContent = message;
      else toast(message, true);
    } finally {
      pending = false;
      if (connected()) {
        input.disabled = save.disabled = false;
        reset.disabled = n.user_rating == null;
        form.removeAttribute('aria-busy');
      }
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (!connected() || pending) return;
    const raw = input.value.trim(), value = Number(raw);
    if (!/^(?:\d+(?:\.\d)?|\.\d)$/.test(raw) || !input.validity.valid || !Number.isFinite(value) || value < 0 || value > 10) {
      const message = '请输入 0.0–10.0 之间的评分，最多一位小数。';
      error.textContent = message;
      input.setCustomValidity(message);
      input.setAttribute('aria-invalid', 'true');
      input.focus({ preventScroll: true });
      return;
    }
    void submit(value);
  };
  reset.onclick = () => { void submit(null); };
  input.focus({ preventScroll: true });
  input.select();
}
function showContext(e, n) {
  e.preventDefault();
  e.stopPropagation();
  const actions = [];
  const action = (label, icon, fn, extra = {}) => actions.push({ label, icon, fn, ...extra });
  if (n.kind === 'folder') {
    const root = sourceRoot(n);
    if (root && (sourceIsOffline(n) || n.missing))
      action('重新连接来源目录', 'refresh', () => retrySource(root), {
        disabled: rootRecoveryRequests.has(root.id)
      });
    action('重新匹配文件夹…', 'link', () => relinkSource(n), {
      disabled: rootRecoveryRequests.has(n.id) || !!renamingNodes.size
    });
    if (!n.parent) action('分类绑定设置…', 'sliders', () => rootBindingModal(n));
    action('相册类型…', 'folder', () => albumKindModal(n));
    action('按时间浏览此相册', 'clock', () =>
      navigate({ view: 'timeline', parent: n.id, filter: 'images' })
    );
    action('打开相册', 'folder', () => navigate({ parent: n.id }));
    action('更换封面…', 'image', async () => {
      const result = await api('chooseCover', { id: n.id });
      if (result) {
        updateCoverNode(result);
        toast('封面已保存，手动选择将始终优先。');
      }
    });
    action('调整封面位置…', 'crop', () => cropModal(n));
    if (n.match_review)
      action('确认当前作品匹配', 'check-circle', async () => {
        updateCoverNode(
          await api('patch', { id: n.id, changes: { match_review: 0, confirmed: 1 } })
        );
        toast('当前作品匹配已确认');
      });
    else if (!n.confirmed)
      action('确认当前封面', 'check-circle', async () => {
        updateCoverNode(await api('patch', { id: n.id, changes: { confirmed: 1 } }));
        toast('当前封面已确认');
      });
    action('恢复自动封面', 'refresh', async () => {
      updateCoverNode(await api('resetCover', { id: n.id }));
      toast('已恢复自动封面规则');
    });
    actions.push({ rule: true });
    action(
      n.effective_album_kind === 'character'
        ? n.character_id || n.custom_character
          ? '更改角色资料…'
          : '关联角色简介…'
        : n.subject_id
          ? '更改作品关联…'
          : '关联作品简介…',
      'link',
      () => bindModal(n)
    );
    action(shouldIntro(n) ? '隐藏顶部简介' : '显示顶部简介', 'info', async () => {
      await api('patch', { id: n.id, changes: { intro: shouldIntro(n) ? 0 : 1 } });
      await loadPage(true);
    });
  } else {
    action(
      n.kind === 'video' ? '播放视频' : '打开图片',
      n.kind === 'video' ? 'video' : 'image',
      () => openViewer(n, [...grid.items.entries()].find(([, v]) => v.id === n.id)?.[0] || 0)
    );
    action('拍摄信息与地点…', 'info', () => mediaProperties(n));
    if (n.kind === 'image') {
      action('编辑副本…', 'crop', () => openEditor(n));
      action('复制图片', 'copy', async () => {
        await api('copyImage', { id: n.id });
        toast('图片已复制，可以粘贴到 QQ 等聊天窗口。');
      });
    } else action('用系统播放器打开', 'external', () => api('openMedia', { id: n.id }));
  }
  actions.push({ rule: true });
  action(n.favorite ? '移出特别收藏' : '加入特别收藏', 'heart', async () => {
    await api('patch', { id: n.id, changes: { favorite: n.favorite ? 0 : 1 } });
    await loadPage(true);
    toast(n.favorite ? '已移出特别收藏' : '已加入特别收藏');
  });
  if (['folder', 'image', 'video'].includes(n.kind))
    action('重命名', 'edit', () => renameModal(n), { disabled: !!renamingNodes.size });
  if (['folder', 'image', 'video'].includes(n.kind))
    action('更改自定义评分', 'edit', () => ratingModal(n), { disabled: !!renamingNodes.size });
  action(window.albumPlatform?.revealLabel || '在资源管理器中定位', 'external', () =>
    api('reveal', { id: n.id })
  );
  action('复制文件地址', 'copy', async () => {
    await api('copyPath', { id: n.id });
    toast('文件地址已复制');
  });
  action('属性…', 'info', () => properties(n));
  if (n.kind === 'folder' && !n.parent) {
    actions.push({ rule: true });
    action(
      '从资料库移除分类…',
      'trash',
      () =>
        confirmModal(
          '移除分类',
          `将「${n.name}」从相册索引移除。该目录中的原始文件会保留。`,
          async () => {
            await api('removeRoot', { id: n.id });
            await loadSummary();
            await navigate({}, false);
            toast('分类已从资料库移除');
          },
          '移除分类'
        ),
      { danger: true }
    );
  }
  showActionMenu(e, actions, '项目操作');
}
let contextReturnFocus = null;
function showActionMenu(e, actions, label) {
  e.preventDefault();
  const menu = $('#context-menu');
  const host = $('#modal').open ? $('#modal') : $('#viewer').open ? $('#viewer') : document.body;
  host.append(menu);
  menu.replaceChildren();
  menu.setAttribute('aria-label', label);
  contextReturnFocus =
    e.target?.closest?.('[tabindex],button,a,input,select') || document.activeElement;
  for (const a of actions) {
    if (a.rule) {
      const hr = document.createElement('div');
      hr.className = 'menu-rule';
      hr.setAttribute('role', 'separator');
      menu.append(hr);
      continue;
    }
    const b = document.createElement('button');
    b.setAttribute('role', a.checked == null ? 'menuitem' : 'menuitemradio');
    if (a.checked != null) b.setAttribute('aria-checked', String(a.checked));
    b.disabled = !!a.disabled;
    if (a.danger) b.className = 'danger';
    b.innerHTML =
      svg(a.icon) +
      '<span>' +
      esc(String(a.label).replace(/(?:…|\.{3})+\s*$/u, '')) +
      '</span>' +
      (a.checked ? '<span class="menu-check">' + svg('check') + '</span>' : '');
    b.onclick = () => {
      hideContext();
      attempt(a.fn);
    };
    menu.append(b);
  }
  menu.hidden = false;
  const r = menu.getBoundingClientRect();
  menu.style.left = Math.max(8, Math.min(e.clientX, innerWidth - r.width - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(e.clientY, innerHeight - r.height - 8)) + 'px';
  menu.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
}
function hideContext() {
  const menu = $('#context-menu'),
    restore = !menu.hidden && menu.contains(document.activeElement);
  menu.hidden = true;
  if (restore && contextReturnFocus?.isConnected) contextReturnFocus.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', (e) => {
  if (!$('#context-menu').contains(e.target)) hideContext();
});
document.addEventListener('keydown', (e) => {
  if (!$('#context-menu').hidden) {
    const bs = [...$('#context-menu').querySelectorAll('button:not(:disabled)')],
      i = bs.indexOf(document.activeElement);
    if (e.key === 'Escape') {
      hideContext();
      e.preventDefault();
      e.stopImmediatePropagation();
    }
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const index =
        e.key === 'Home'
          ? 0
          : e.key === 'End'
            ? bs.length - 1
            : (i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length;
      bs[index]?.focus();
    }
    if (e.key === 'Tab') hideContext();
  }
});
let pendingImport = null,
  scanActive = false,
  growingTimer = null,
  growingTask = null,
  growingDirty = false,
  growingLast = 0,
  overviewLast = 0;
// Subject/cover changes do not invalidate directory structure or open tree pages.
const matchRefreshBatch = createMatchRefreshBatch(scheduleGrowingRefresh);
window.addEventListener('pagehide', () => matchRefreshBatch.dispose(), { once: true });
const scanRefreshNeeded = createScanRefreshGate();
let importBusyHeld = false,
  importBusyTimer = null,
  importCancelVisible = false,
  cancelImportRequested = false,
  cancelImportInFlight = false;
function hasBatchOnlineWork(data) {
  // A saved pause reason without any queued work must not lock importing forever.
  return !!(
    data &&
    (data.hasWork ||
      data.active ||
      Number(data.remaining ?? data.pending) > 0 ||
      data.discovering ||
      Number(data.buffered) > 0)
  );
}
function hasImportWork() {
  return (
    !!pendingImport ||
    (typeof hasStartupTaskWork === 'function' && hasStartupTaskWork()) ||
    !!(latestScanProgress?.busy ?? scanActive) ||
    !!latestScanProgress?.cancelling ||
    hasBatchOnlineWork(latestOnlineProgress) ||
    cancelImportInFlight
  );
}
function isImportBusy() {
  return importBusyHeld || hasImportWork();
}
function renderImportControls() {
  const busy = isImportBusy();
  for (const button of $$('#import-sidebar,#empty-import,#demo-import')) {
    if (button.disabled !== busy) button.disabled = busy;
    setProgressAttribute(button, 'aria-busy', String(busy));
  }
  const cancel = $('#cancel-import');
  if (cancel) {
    if (cancel.hidden !== !importCancelVisible) cancel.hidden = !importCancelVisible;
    // Cancellation remains a stable escape route while the worker drains; repeated clicks are single-flight.
    if (cancel.disabled) cancel.disabled = false;
    setProgressAttribute(cancel, 'aria-busy', String(cancelImportRequested));
    setProgressText(cancel, cancelImportRequested ? '正在取消…' : '取消');
  }
  if (typeof renderStartupStatus === 'function') renderStartupStatus();
  updateRefreshBusy();
}
function updateImportBusy() {
  if (hasImportWork()) {
    clearTimeout(importBusyTimer);
    importBusyTimer = null;
    importBusyHeld = true;
    if (
      scanActive ||
      (typeof hasStartupCancelableWork === 'function' && hasStartupCancelableWork()) ||
      latestScanProgress?.busy ||
      latestScanProgress?.cancelling ||
      pendingImport?.sawProgress ||
      hasBatchOnlineWork(latestOnlineProgress)
    )
      importCancelVisible = true;
    if (latestScanProgress?.cancelling) cancelImportRequested = true;
  } else if (importBusyHeld && importBusyTimer == null) {
    // Scanner hand-off and queue refill can publish idle between adjacent pieces of one batch.
    importBusyTimer = setTimeout(() => {
      importBusyTimer = null;
      if (hasImportWork()) return updateImportBusy();
      importBusyHeld = false;
      importCancelVisible = false;
      cancelImportRequested = false;
      renderImportControls();
    }, 300);
  }
  renderImportControls();
}
async function cancelImport() {
  if (!importCancelVisible || cancelImportRequested || cancelImportInFlight) return;
  cancelImportRequested = true;
  cancelImportInFlight = true;
  updateImportBusy();
  try {
    await api('cancel');
  } catch (error) {
    cancelImportRequested = false;
    throw error;
  } finally {
    cancelImportInFlight = false;
    updateImportBusy();
  }
}
async function enterPendingImport(p) {
  const token = pendingImport;
  if (!token || !p.active || !p.root || token.entered || token.entering) return;
  token.sawProgress = true;
  if (token.version !== S.loadVersion || token.key !== viewKey() || $('#viewer').open) {
    token.entered = true;
    return;
  }
  token.entering = true;
  try {
    // The first checkpoint may precede the root upsert; retry at the next one.
    const root = await api('get', { id: p.root });
    if (!root || pendingImport !== token) return;
    if (token.version !== S.loadVersion || token.key !== viewKey() || $('#viewer').open) {
      token.entered = true;
      return;
    }
    token.entered = true;
    await navigate({ parent: root.id });
  } finally {
    token.entering = false;
  }
}
async function refreshGrowingView(renameResult = null, structuralPass = false) {
  if ($('#viewer').open) {
    if (typeof structuralDirty !== 'undefined') structuralDirty = true;
    return;
  }
  if (!structuralPass && typeof structuralDirty !== 'undefined' && structuralDirty)
    return flushStructuralChanges();
  const version = S.loadVersion,
    key = viewKey();
  await loadSummary();
  updateImportBusy();
  if (renamingNodes.size && !renameResult?.renamed) {
    renameDeferredChanged = true;
    return;
  }
  if (version !== S.loadVersion || key !== viewKey()) return;
  if (isOverview()) {
    if ($('#viewer').open) return;
    if (scanActive && Date.now() - overviewLast < 1500) {
      growingDirty = true;
      return;
    }
    overviewLast = Date.now();
    const scroll = $('#viewport').scrollTop;
    if (S.roots.length) $('#empty-state').replaceChildren();
    setResultCount(`${fmt(S.roots.length)} 个分类`);
    await renderOverview(version);
    if (version === S.loadVersion) $('#viewport').scrollTop = scroll;
  } else if (grid.active) {
    let current = S.parent ? await api('get', { id: S.parent }) : null;
    if (version !== S.loadVersion || key !== viewKey() || $('#viewer').open) return;
    if (S.parent && (!current || current.missing)) {
      const recovery = await recoverMissingBrowse(current, version, key);
      if (!recovery || version !== S.loadVersion || key !== viewKey() || $('#viewer').open) return;
      if (recovery.unavailable) {
        $('#footer-status').textContent = '来源目录暂时不可用，已保留关联与缓存资料';
        return;
      }
      S.parent = recovery.node?.id || null;
      S.current = recovery.node;
      return loadPage(true);
    }
    const args = JSON.stringify(grid.args),
      total = await grid.refreshGrowing();
    if (
      version !== S.loadVersion ||
      key !== viewKey() ||
      args !== JSON.stringify(grid.args) ||
      $('#viewer').open
    )
      return;
    grid.commitNavigationKey?.(key, version);
    setResultCount(`${fmt(total)} 项`);
    if (total) $('#empty-state').replaceChildren();
    else renderEmpty(false);
    if (S.parent && current) {
      const identityChanged = S.current?.name !== current.name || S.current?.path !== current.path;
      if (!S.search && JSON.stringify(S.current?.metadata) !== JSON.stringify(current.metadata))
        renderIntro(current);
      S.current = current;
      if (!S.search) {
        if (identityChanged) {
          $('#page-title').textContent = current.name;
          $('#page-title').insertAdjacentHTML('beforeend', '<span class="heading-dot">.</span>');
          const ancestors = await api('ancestors', { id: current.id });
          if (version !== S.loadVersion || key !== viewKey()) return;
          renderBreadcrumbs(ancestors);
        }
        $('#page-description').textContent =
          `${fmt(current.folders)} 个子相册 · ${fmt(current.files)} 个媒体项目 · ${bytes(current.total_bytes)}`;
      }
      $('#footer-location').textContent = current.path;
      $('#footer-location').title = current.path;
    }
  }
  updateScrollActions();
  scheduleSummaryDetails();
}
function scheduleGrowingRefresh() {
  if (renamingNodes.size) {
    renameDeferredChanged = true;
    return;
  }
  growingDirty = true;
  if (growingTimer !== null || growingTask) return;
  growingTimer = setTimeout(
    () => {
      growingTimer = null;
      if (renamingNodes.size) {
        renameDeferredChanged = true;
        growingDirty = false;
        return;
      }
      growingDirty = false;
      growingLast = Date.now();
      growingTask = attempt(refreshGrowingView).finally(() => {
        growingTask = null;
        if (growingDirty) scheduleGrowingRefresh();
      });
    },
    Math.max(0, 1200 - (Date.now() - growingLast))
  );
}
let structuralDirty = false,
  structuralRevision = 0,
  structuralTask = null;
const externalRenameQueue = [];
function rememberStructuralChange(data) {
  if (typeof grid !== 'undefined') grid.invalidateNavigationCache?.();
  structuralDirty = true;
  structuralRevision++;
  if (typeof folderTree !== 'undefined') {
    // Old directory IDs can disappear before this batch is remapped. Retire its
    // asynchronous validation now, keeping the visible branches and cached rows.
    folderTree.generation = (folderTree.generation || 0) + 1;
    folderTree.requests?.clear();
    folderTree.loading?.clear();
  }
  const renames = (data?.renames || []).filter(
    (rename) => rename?.renamed && rename.external && rename.oldId && rename.oldPath && rename.path
  );
  if (renames.length && typeof rememberBrowseSortRenames === 'function')
    rememberBrowseSortRenames(renames);
  externalRenameQueue.push(...renames);
}
function flushStructuralChanges() {
  if (structuralTask) return structuralTask;
  if (!structuralDirty || $('#viewer').open || renamingNodes.size) return Promise.resolve();
  structuralTask = (async () => {
    while (structuralDirty && !$('#viewer').open && !renamingNodes.size) {
      const revision = structuralRevision,
        renames = externalRenameQueue.slice(),
        key = viewKey(),
        scroll = $('#viewport').scrollTop;
      if (renames.length) {
        const saved = captureRenameNavigation(renames[0].node || { id: renames[0].oldId });
        const applied = await applyRenameNavigation(renames[0], saved, {
          external: true,
          renames,
          valid: () => revision === structuralRevision
        });
        if (!applied) continue;
        externalRenameQueue.splice(0, renames.length);
      }
      if ($('#viewer').open || renamingNodes.size) return;
      if (key !== viewKey()) {
        const restoredKey = viewKey(),
          version = S.loadVersion;
        await loadSummary();
        if (
          restoredKey !== viewKey() ||
          version !== S.loadVersion ||
          $('#viewer').open ||
          revision !== structuralRevision ||
          externalRenameQueue.length
        )
          continue;
        await loadPage(true);
        if (restoredKey === viewKey() && S.loadVersion === version + 1)
          $('#viewport').scrollTop = scroll;
      } else await refreshGrowingView(null, true);
      if (
        !$('#viewer').open &&
        !renamingNodes.size &&
        revision === structuralRevision &&
        !externalRenameQueue.length
      ) {
        structuralDirty = false;
        window.invalidateFolderTree?.();
      }
    }
  })().finally(() => {
    structuralTask = null;
  });
  return structuralTask;
}
async function recoverMissingBrowse(current, version, key, previous = S.current) {
  const valid = () =>
    version === S.loadVersion &&
    key === viewKey() &&
    !$('#viewer').open &&
    !renamingNodes.size &&
    !externalRenameQueue.length;
  const cached = current ||
    (previous?.id === S.parent ? previous : null) || {
      id: S.parent,
      path: S.history.findLast((entry) => entry.parent === S.parent)?.parentPath
    };
  const path = cached.path;
  const fold =
    window.albumPlatform?.pathKey ||
    ((value) => value?.replace(/\\/g, '/').replace(/\/$/, '').toLowerCase());
  const root =
    S.roots.find((node) => node.id === cached?.root || node.id === cached?.id) ||
    S.roots.find(
      (node) =>
        path &&
        (window.albumPlatform?.descendant
          ? window.albumPlatform.descendant(path, node.path)
          : fold(path) === fold(node.path) || fold(path).startsWith(fold(node.path) + '/'))
    );
  const rootNode = root && (root.id === current?.id ? current : await api('get', { id: root.id }));
  if (!valid()) return null;
  // Keep an indexed missing folder addressable so the user can repair its mapping.
  // No scan/retry is scheduled here; cached browsing must settle after one pass.
  if (current?.missing || rootNode?.missing || sourceIsOffline(rootNode))
    return { node: cached || rootNode, unavailable: true };
  const candidates = [];
  if (path) {
    let parent = path;
    while (parent && (!root || fold(parent) !== fold(root.path))) {
      const separator = window.albumPlatform?.isMac
        ? parent.lastIndexOf('/')
        : Math.max(parent.lastIndexOf('\\'), parent.lastIndexOf('/'));
      if (separator < 0 || parent === '/') break;
      parent = parent.slice(0, separator) || (window.albumPlatform?.isMac ? '/' : '');
      if (
        root &&
        !(window.albumPlatform?.descendant
          ? window.albumPlatform.descendant(parent, root.path)
          : fold(parent) === fold(root.path) || fold(parent).startsWith(fold(root.path) + '/'))
      )
        break;
      if (parent) candidates.push(parent);
    }
  }
  for (const path of candidates) {
    const node = rootNode?.path === path ? rootNode : await api('get', { path });
    if (!valid()) return null;
    if (node && !node.missing) {
      pruneMissingNavigation(cached, node);
      return { node, unavailable: false };
    }
    pruneMissingNavigation({ id: node?.id, path }, null);
  }
  if (rootNode && !rootNode.missing) {
    pruneMissingNavigation(cached, rootNode);
    return { node: rootNode, unavailable: false };
  }
  pruneMissingNavigation(cached, null);
  return { node: null, unavailable: false };
}
function pruneMissingNavigation(missing, ancestor) {
  if (!missing?.id && !missing?.path) return;
  const affected = (id, path) =>
    (missing.id && id === missing.id) ||
    (path && missing.path && renamedPath(path, missing.path, '') !== path);
  const removed = new Set(missing.id ? [missing.id] : []);
  S.history = S.history.filter((entry) => {
    if (!affected(entry.parent, entry.parentPath)) return true;
    removed.add(entry.parent);
    return false;
  });
  if (typeof folderTree !== 'undefined') {
    for (const [id, node] of folderTree.openNodes) {
      if (affected(id, node.path)) {
        removed.add(id);
        folderTree.openNodes.delete(id);
      }
    }
    for (const id of removed) folderTree.open.delete(id);
    if (!structuralDirty && !renamingNodes.size) window.invalidateFolderTree?.();
  }
  for (const key of S.scrolls.keys()) {
    try {
      if (removed.has(JSON.parse(key)[1])) S.scrolls.delete(key);
    } catch {}
  }
  if (ancestor) $('#footer-status').textContent = '原目录已不可用，已返回最近的可用上级目录';
}
const importChoices = {
  onlineMatch: false,
  subjectTypes: [1, 2, 4, 6],
  directoryKind: 'work',
  characterCover: 'local-first',
  matchDepth: 1
};
function importFolder() {
  if (isImportBusy()) return;
  showImportOptions();
}
async function rootBindingModal(n) {
  const version = S.loadVersion,
    generation = modalGeneration;
  const policy = await api('getRootMatchPolicy', { id: n.id });
  if (version !== S.loadVersion || generation !== modalGeneration) return;
  showImportOptions({ node: n, policy });
}
function showImportOptions(editing = null) {
  if (!editing && isImportBusy()) return;
  const choices = editing
    ? {
        onlineMatch: editing.policy.onlineMatch,
        subjectTypes: [...editing.policy.subjectTypes],
        directoryKind: editing.policy.directoryKind,
        characterCover: editing.policy.characterCover,
        matchDepth: editing.policy.matchDepth
      }
    : importChoices;
  const existing = $('#import-options');
  if (existing?.isConnected && $('#modal').open) {
    $('#import-directory-kind').focus({ preventScroll: true });
    return;
  }
  const categories = [
    { label: '动画', type: 2 },
    { label: '漫画', type: 1 },
    { label: '游戏', type: 4 },
    { label: '三次元', type: 6 }
  ];
  const dialog = openModal(
    editing ? `绑定设置 · ${editing.node.name}` : '导入文件夹',
    `<div id="import-options" class="import-options"><p class="import-options-intro">${editing ? '调整当前分类的绑定方式，增量更新时继续使用。移除分类会清除这些设置；手动关联和封面会保留。' : '保留文件夹层级，原始文件留在原处。本次选择应用到整个导入目录，重扫时继续使用。'}</p><div class="import-select-row"><label for="import-directory-kind">文件夹按什么命名</label><select id="import-directory-kind"><option value="work">作品名称</option><option value="character">角色名称</option><option value="photo">普通图片 / 相册</option></select></div><div class="import-select-row"><label for="import-match-depth">自动关联到几级文件夹</label><select id="import-match-depth" aria-describedby="import-depth-help">${Array.from({ length: 8 }, (_, i) => `<option value="${i + 1}">${i + 1 === 1 ? '一级 · 默认，仅当前分类的直接子文件夹' : `包含 ${i + 1} 级文件夹`}</option>`).join('')}</select><p id="import-depth-help">更深层的图片仍会显示，子文件夹使用本地封面，不自动绑定，也不进入待确认项目。</p></div><div id="import-character-options" class="import-select-row" hidden><label for="import-character-cover">角色封面来源</label><select id="import-character-cover" aria-describedby="import-character-help"><option value="local-first">本地图片 · 自然名称顺序第一张</option><option value="bangumi">Bangumi 角色立绘 · 找不到用本地首图</option></select><p id="import-character-help">仅唯一精确名称自动关联；同名角色请右键手动绑定。封面选择不影响角色简介；立绘下载需要开启联网匹配。</p></div><label class="import-match-row" for="import-online-match"><span><strong id="import-match-label">联网匹配 Bangumi 作品</strong><span id="import-match-help">优先按文件夹原名检索作品，忽略末尾括号附注与「系列」；无高匹配时再尝试分词和少量直接子目录名称。</span></span><input id="import-online-match" class="switch" type="checkbox" aria-expanded="false" aria-controls="import-subject-types" aria-describedby="import-match-help"></label><fieldset id="import-subject-types" class="import-subject-types" aria-describedby="import-category-help import-options-error" hidden disabled><legend>检索哪些作品</legend><div class="import-category-chips">${categories.map(({ label, type }) => `<button type="button" class="import-category-chip" data-import-subject-type="${type}" aria-pressed="true"><span class="import-category-check" aria-hidden="true">${svg('check-circle')}</span>${label}</button>`).join('')}</div><p id="import-category-help">可多选。匹配度超过 85% 时自动关联；分数接近时优先热门作品，人数接近时优先最新发行的作品。仅自动关联导入分类下的一级作品文件夹，未匹配时使用本地首图。</p></fieldset><p id="import-options-error" class="inline-error" role="alert" hidden></p><p id="import-options-note" class="import-options-note">手动关联、封面和裁切会保留。</p><div class="modal-actions"><button id="import-options-cancel" type="button" class="subtle-button">取消</button><button id="import-options-confirm" type="button" class="primary">${svg('folder')}选择文件夹</button></div></div>`,
    560
  );
  dialog.setAttribute('aria-labelledby', 'modal-title');
  const root = $('#import-options'),
    toggle = $('#import-online-match'),
    fieldset = $('#import-subject-types'),
    error = $('#import-options-error'),
    chips = [...root.querySelectorAll('[data-import-subject-type]')];
  let submitted = false;
  const kindSelect = $('#import-directory-kind'),
    coverSelect = $('#import-character-cover'),
    depthSelect = $('#import-match-depth');
  depthSelect.value = choices.matchDepth || 1;
  depthSelect.onchange = () => {
    choices.matchDepth = Number(depthSelect.value);
    updateChoices();
  };
  $('#import-options-confirm').textContent = editing ? '保存绑定设置' : '选择文件夹并导入';
  kindSelect.onchange = () => {
    choices.directoryKind = kindSelect.value;
    updateChoices();
  };
  coverSelect.onchange = () => {
    choices.characterCover = coverSelect.value;
    updateChoices();
  };
  function updateChoices() {
    const kind = choices.directoryKind;
    kindSelect.value = kind;
    depthSelect.disabled = kind === 'photo';
    $('#import-category-help').textContent =
      `可多选。匹配度超过 85% 时自动关联；分数接近时优先热门作品，人数接近时优先最新发行。仅在所选 ${choices.matchDepth || 1} 级范围内自动关联，其余子目录使用本地封面。`;
    coverSelect.value = choices.characterCover;
    $('#import-character-options').hidden = kind !== 'character';
    toggle.closest('label').hidden = kind === 'photo';
    $('#import-match-label').textContent =
      kind === 'character' ? '联网匹配 Bangumi 角色简介与立绘' : '联网匹配 Bangumi 作品';
    $('#import-match-help').textContent =
      kind === 'character'
        ? '先查本地角色索引；开启后可联网补全角色简介和所选立绘。'
        : '优先按文件夹原名检索作品，忽略末尾括号附注与「系列」；无高匹配时再尝试分词和少量直接子目录名称。';
    $('#import-options-note').textContent =
      kind === 'character'
        ? '角色只按唯一精确名称自动关联，同名或未找到时保留本地首图，可右键手动绑定。自然顺序如 1、2、10；手动关联、封面和裁切会保留。'
        : kind === 'photo'
          ? '不匹配 Bangumi 条目，使用本地图片封面。手动封面和裁切会保留。'
          : '成功关联会自动确认；没有合适条目时使用本地图片。更深层的子文件夹仅展示本地封面，不进入待确认。手动关联、封面和裁切会保留。';
    const enabled = kind === 'work' && choices.onlineMatch;
    toggle.checked = choices.onlineMatch;
    toggle.setAttribute('aria-expanded', String(enabled));
    fieldset.hidden = !enabled;
    fieldset.disabled = !enabled;
    for (const chip of chips) {
      chip.disabled = !enabled;
      chip.setAttribute(
        'aria-pressed',
        String(choices.subjectTypes.includes(Number(chip.dataset.importSubjectType)))
      );
    }
    if (!enabled || choices.subjectTypes.length) {
      error.hidden = true;
      error.textContent = '';
      fieldset.removeAttribute('aria-invalid');
    }
  }
  toggle.onchange = () => {
    choices.onlineMatch = toggle.checked;
    updateChoices();
  };
  for (const chip of chips) {
    chip.onclick = () => {
      const type = Number(chip.dataset.importSubjectType);
      choices.subjectTypes = choices.subjectTypes.includes(type)
        ? choices.subjectTypes.filter((value) => value !== type)
        : [...choices.subjectTypes, type].sort((a, b) => a - b);
      updateChoices();
    };
  }
  root.addEventListener('keydown', (event) => {
    if (event.repeat && ['Enter', ' '].includes(event.key)) event.preventDefault();
  });
  $('#import-options-cancel').onclick = closeModal;
  $('#import-options-confirm').onclick = async () => {
    if (submitted || (!editing && isImportBusy()) || !root.isConnected || !dialog.open) return;
    if (choices.directoryKind === 'work' && choices.onlineMatch && !choices.subjectTypes.length) {
      error.textContent = '请至少选择一种作品类型，或关闭联网匹配。';
      error.hidden = false;
      fieldset.setAttribute('aria-invalid', 'true');
      chips[0].focus({ preventScroll: true });
      return;
    }
    submitted = true;
    const options = {
      onlineMatch: choices.directoryKind === 'photo' ? false : choices.onlineMatch,
      subjectTypes: [...choices.subjectTypes],
      directoryKind: choices.directoryKind,
      matchDepth: choices.matchDepth || 1,
      ...(choices.directoryKind === 'character' ? { characterCover: choices.characterCover } : {})
    };
    if (!editing) {
      closeModal();
      void startFolderImport(options);
      return;
    }
    const patch = { id: editing.node.id };
    for (const key of ['subjectTypes', 'directoryKind', 'characterCover', 'matchDepth']) {
      if (
        options[key] !== undefined &&
        JSON.stringify(options[key]) !== JSON.stringify(editing.policy[key])
      )
        patch[key] = options[key];
    }
    if (options.onlineMatch !== editing.policy.onlineMatch) {
      patch.onlineMatch = options.onlineMatch;
    }
    const controls = [...root.querySelectorAll('button,input,select')];
    controls.forEach((control) => {
      control.disabled = true;
    });
    error.hidden = true;
    try {
      if (Object.keys(patch).length > 1) await api('setRootMatchPolicy', patch);
      if (root.isConnected && dialog.open) closeModal();
      await loadSummary();
      await loadPage(true);
      toast('分类绑定设置已保存，自动检索会按新设置继续。');
    } catch (exception) {
      if (root.isConnected && dialog.open) {
        controls.forEach((control) => {
          control.disabled = false;
        });
        updateChoices();
        error.textContent = exception.message || String(exception);
        error.hidden = false;
        submitted = false;
      }
    }
  };
  updateChoices();
  kindSelect.focus({ preventScroll: true });
}
async function startDemoImport() {
  if (isImportBusy()) return;
  const token = { sawProgress: false, entered: true };
  pendingImport = token;
  updateImportBusy();
  try {
    const result = await api('demo');
    if (result) {
      await loadSummary();
      await navigate({ parent: result.root });
      toast('示例图库已导入，其中图片为程序生成的演示素材。');
    }
  } finally {
    if (pendingImport === token) pendingImport = null;
    updateImportBusy();
  }
}
async function startFolderImport(options) {
  if (isImportBusy()) return;
  const token = { key: viewKey(), version: S.loadVersion, sawProgress: false, entered: false };
  pendingImport = token;
  updateImportBusy();
  await attempt(async () => {
    try {
      const result = await api('import', options);
      if (result) {
        await loadSummary();
        if (!token.sawProgress) await navigate({ parent: result.root });
        else scheduleGrowingRefresh();
        toast(
          result.cancelled
            ? '导入已取消，已索引内容保留'
            : `${options.onlineMatch ? `文件导入完成，${options.directoryKind === 'character' ? '角色' : '作品'}资料在后台检索` : '导入完成'}${result.errors ? '，有 ' + result.errors + ' 个资源无法访问，请查看属性或日志' : ''}`
        );
      }
    } finally {
      if (pendingImport === token) pendingImport = null;
      updateImportBusy();
    }
  });
}
let libraryRefreshBusy = false;
function updateRefreshBusy() {
  for (const button of $$('#refresh-button,#display-refresh-button')) {
    const disabled = libraryRefreshBusy || isImportBusy() || !S.roots.length;
    if (button.disabled !== disabled) button.disabled = disabled;
    setProgressAttribute(button, 'aria-busy', String(libraryRefreshBusy));
  }
}
async function refreshLibrary() {
  if (libraryRefreshBusy || isImportBusy() || !S.roots.length) return;
  libraryRefreshBusy = true;
  updateRefreshBusy();
  try {
    const failures = [];
    const targets = S.parent
      ? [{ id: S.parent, name: S.current?.name || '当前文件夹' }]
      : [...S.roots];
    for (const node of targets) {
      try {
        await api('refresh', { id: node.id });
      } catch (error) {
        failures.push(`${node.name}：${error.message || String(error)}`);
      }
    }
    await refreshGrowingView();
    if (failures.length)
      toast(`刷新完成，${failures.length} 个目录未能更新。${failures.join('；')}`, true);
    else toast('索引已更新，未改变的缩略图已复用');
  } catch (e) {
    toast(e.message, true);
  } finally {
    libraryRefreshBusy = false;
    updateRefreshBusy();
  }
}
function densityModal() {
  const help = S.parent
    ? `确认当前目录“${esc(S.current?.name || '已打开目录')}”下全部文件夹封面，清除当前页面红点；包含尚未滚动加载的项目，不受搜索或显示筛选限制。`
    : '确认当前页面全部文件夹封面，清除当前页面红点；包含尚未滚动加载的项目，首页同时包含已展开的相册预览。';
  const dialog = openModal(
    '查看设置',
    `<div class="density-popup" role="group" aria-label="卡片尺寸">${cardDisplayPresets.map(({ width, name, count }) => `<button class="density-choice" data-density="${width}" aria-pressed="false"><span class="density-icon" aria-hidden="true">${'<i></i>'.repeat(count)}</span>${name}卡片</button>`).join('')}</div>${window.albumAppearance.rangeMarkup('density', 'display')}<section class="page-review-setting" aria-labelledby="page-review-title"><div><strong id="page-review-title">批量确认封面</strong><p id="page-review-help">${help}</p></div><button id="clear-page-review" class="subtle-button" aria-describedby="page-review-help">${svg('check-circle')}批量确认封面</button><p id="page-review-status" class="display-help page-review-status" role="status" aria-live="polite" aria-atomic="true"></p></section><div class="setting-row"><div><strong>封面比例</strong><p>相册与图片共用；支持右键调整封面位置和缩放</p></div><select id="ratio-select" aria-label="封面比例"><option value="poster">海报 · 3:4.12</option><option value="tall">竖卡 · 9:16</option><option value="square">方形 · 1:1</option></select></div><p class="display-help">工具栏或 ${window.albumPlatform?.modifier || 'Ctrl'} + 鼠标滚轮可调整卡片大小，重启后保留选择。分类封面保留横向概览，切换尺寸时保留正在浏览的卡片。</p>`
  );
  dialog.classList.add('display-dialog');
  window.albumAppearanceControls.mount(dialog);
  const refreshButton = document.createElement('button');
  refreshButton.id = 'display-refresh-button';
  refreshButton.className = 'subtle-button display-refresh';
  refreshButton.innerHTML = `${svg('refresh')}<span>批量增量更新</span>`;
  refreshButton.title = S.parent ? '增量更新当前目录及其子文件夹' : '增量更新全部已导入分类';
  refreshButton.onclick = () => attempt(refreshLibrary);
  $('#modal-heading-actions').append(refreshButton);
  updateRefreshBusy();
  applyDisplaySettings();
  $$('#modal [data-density]').forEach(
    (b) =>
      (b.onclick = () => attempt(() => changeDisplaySetting('density', Number(b.dataset.density))))
  );
  $('#ratio-select').onchange = (e) => attempt(() => changeDisplaySetting('ratio', e.target.value));
  $('#clear-page-review').onclick = () => attempt(clearPageReview);
}
async function clearPageReview() {
  const button = $('#clear-page-review'),
    status = $('#page-review-status'),
    generation = modalGeneration,
    key = viewKey(),
    version = S.loadVersion,
    query = { ...queryArgs() },
    queryKey = JSON.stringify(query),
    scope = S.parent ? '当前目录' : '当前页面',
    previewIds = isOverview()
      ? $$('#category-overview .collection-preview .album-card').map((card) => card.dataset.id)
      : [];
  const sameBrowse = () => key === viewKey() && queryKey === JSON.stringify(queryArgs());
  if (!button || button.disabled) return;
  button.disabled = true;
  button.setAttribute('aria-busy', 'true');
  button.innerHTML = `${svg('refresh')}正在批量确认…`;
  status.dataset.state = 'busy';
  status.textContent = `正在确认${scope}全部文件夹封面，包含未加载项目…`;
  let completionVersion = version,
    confirmed = false;
  try {
    const result = await api('confirmReview', {
      query,
      ...(previewIds.length ? { previewIds } : {})
    });
    confirmed = true;
    if (sameBrowse() && version === S.loadVersion) {
      clearTimeout(changedTimer);
      await loadSummary();
      if (sameBrowse() && version === S.loadVersion) {
        const refresh = loadPage(true);
        completionVersion = S.loadVersion;
        await refresh;
      }
    }
    if (generation === modalGeneration && status.isConnected) {
      status.dataset.state = 'success';
      status.textContent =
        sameBrowse() && completionVersion === S.loadVersion
          ? result.updated
            ? `已确认 ${fmt(result.updated)} 个文件夹封面，已清除当前页面红点。`
            : `${scope}全部文件夹封面均已确认，没有需要清除的红点。`
          : '';
    }
  } catch (error) {
    if (generation === modalGeneration && status.isConnected) {
      status.dataset.state = 'error';
      status.textContent =
        sameBrowse() && completionVersion === S.loadVersion
          ? `${confirmed ? '封面已确认，但页面刷新失败' : '批量确认失败'}：${error.message || String(error)}。请再次点击“批量确认封面”重试。`
          : '';
    }
  } finally {
    if (generation === modalGeneration && button.isConnected) {
      button.disabled = false;
      button.removeAttribute('aria-busy');
      button.innerHTML = `${svg('check-circle')}批量确认封面`;
    }
  }
}
async function settingsModal(tab = 'appearance') {
  const names = ['profile', 'appearance', 'metadata', 'cache', 'application'];
  if (!names.includes(tab)) tab = 'appearance';
  // One shell per opening. Panels stay connected so drafts and enhanced controls survive tabs.
  const existing = $('#modal').open && $('#settings-shell');
  if (existing?.switchTab) return existing.switchTab(tab);
  const dialog = openModal(
    '偏好设置',
    `<div id="settings-shell"><div class="settings-tabs" role="tablist" aria-label="偏好设置分类"><span class="settings-tab-indicator" aria-hidden="true"></span>${names.map((name, i) => `<button id="settings-tab-${name}" role="tab" aria-controls="settings-panel-${name}" aria-selected="false" tabindex="-1" data-tab="${name}">${['个人资料', '外观', '作品简介', '缓存与资料库', '应用'][i]}</button>`).join('')}</div><div id="settings-content" class="settings-viewport"><p class="settings-initial">正在准备设置…</p></div><p class="settings-status" role="status" aria-live="polite" aria-atomic="true"></p></div>`,
    680
  );
  dialog.classList.add('settings-dialog');
  const shell = $('#settings-shell'),
    viewport = shell.querySelector('#settings-content'),
    status = shell.querySelector('.settings-status'),
    tabs = [...shell.querySelectorAll('[data-tab]')],
    topRail = shell.querySelector('.settings-tabs'),
    generation = modalGeneration,
    panels = new Map(),
    motion = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0,
    current = null,
    disposed = false;
  const alive = () =>
    !disposed && dialog.open && shell.isConnected && generation === modalGeneration;
  async function persistEffectSetting(key, value, control) {
    control.disabled = true;
    try {
      await saveSetting(key, value);
      if (alive()) status.textContent = '外观设置已保存';
    } catch (error) {
      applySettings();
      if (alive()) status.textContent = `保存失败：${error.message || String(error)}`;
      toast(error.message || '外观设置保存失败，请重试。', true);
    } finally {
      if (control.isConnected) control.disabled = false;
    }
  }
  const animate = (element, frames, duration) => {
    if (motion.matches || S.settings.motionLevel === 'low') return null;
    return element.animate(frames, { duration, easing: 'cubic-bezier(.2,.7,.2,1)' });
  };
  const settle = () => {
    for (const panel of viewport.querySelectorAll('.settings-panel')) {
      panel.getAnimations().forEach((animation) => animation.cancel());
      panel.hidden = panel !== current;
      panel.inert = panel !== current;
      panel.setAttribute('aria-hidden', String(panel !== current));
    }
  };
  const placeIndicator = (rail = topRail, moving = true) => {
    if (!alive()) return;
    const button = rail.querySelector('button[aria-selected="true"]');
    const indicator = rail.querySelector('.settings-tab-indicator');
    // Hidden retained panels have no geometry; align them when shown again.
    if (!button?.offsetWidth || !indicator) return;
    const before = getComputedStyle(indicator).transform;
    indicator.getAnimations().forEach((animation) => animation.cancel());
    indicator.style.width = button.offsetWidth + 'px';
    indicator.style.height = button.offsetHeight + 'px';
    const transform = `translate(${button.offsetLeft}px, ${button.offsetTop}px)`;
    indicator.style.transform = transform;
    if (moving && indicator.dataset.ready && !motion.matches && S.settings.motionLevel !== 'low') {
      // Read the painted position before cancelling, so rapid changes retarget smoothly.
      indicator.animate([{ transform: before }, { transform }], {
        duration: 200,
        easing: 'cubic-bezier(.45,0,.25,1)'
      });
    }
    indicator.dataset.ready = 'true';
  };
  const dispose = () => {
    if (disposed) return;
    void window.albumAppearanceControls.flush();
    void window.albumWallpaper.flush();
    disposed = true;
    serial++;
    observer.disconnect();
    resize.disconnect();
    motion.removeEventListener('change', reduceMotion);
    window.removeEventListener('album-effects-change', reduceMotion);
    dialog.removeEventListener('close', closed);
    dialog.removeEventListener('cancel', cancel);
    shell.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    if (
      !dialog.querySelector('#settings-shell') ||
      dialog.querySelector('#settings-shell') === shell
    )
      dialog.classList.remove('settings-dialog');
    shell.remove();
    panels.clear();
  };
  const closed = () => {
    if (!dialog.open) dispose();
  };
  const cancel = (event) => {
    // Preferences close explicitly with X. A control popover or info child
    // handles its own Escape without disposing the retained settings shell.
    event.preventDefault();
  };
  const reduceMotion = () => {
    if (motion.matches || S.settings.motionLevel === 'low') {
      shell.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
      settle();
    }
  };
  const observer = new MutationObserver(() => {
    if (!alive()) dispose();
  });
  observer.observe($('#modal-content'), { childList: true });
  const resize = new ResizeObserver((entries) => {
    const rails = new Set(entries.map(({ target }) => target.closest('[role="tablist"]')));
    rails.forEach((rail) => {
      if (rail) placeIndicator(rail, false);
    });
  });
  const observeRail = (rail) => {
    resize.observe(rail);
    rail.querySelectorAll('button').forEach((button) => resize.observe(button));
  };
  observeRail(topRail);
  motion.addEventListener('change', reduceMotion);
  window.addEventListener('album-effects-change', reduceMotion);
  dialog.addEventListener('close', closed);
  dialog.addEventListener('cancel', cancel);
  async function prepare(name) {
    const content = document.createElement('section');
    content.id = `settings-panel-${name}`;
    content.className = 'settings-panel';
    content.setAttribute('role', 'tabpanel');
    content.setAttribute('aria-labelledby', `settings-tab-${name}`);
    content.setAttribute('aria-hidden', 'true');
    content.tabIndex = 0;
    content.hidden = true;
    content.inert = true;
    viewport.append(content);
    // Existing handlers deliberately scope their selectors to their persistent panel.
    const $ = (selector) => content.querySelector(selector);
    const tab = name;
    try {
      await render();
      if (!alive()) return null;
      hydrateIcons(content);
      window.albumControls?.refresh();
      return content;
    } catch (error) {
      if (!alive()) return null;
      content.innerHTML = `<div class="settings-error" role="alert"><h3>暂时无法读取设置</h3><p>${esc(error.message || '请稍后重试。')}</p><button class="subtle-button" data-settings-retry>重试</button></div>`;
      content.querySelector('[data-settings-retry]').onclick = async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        button.textContent = '正在重试…';
        try {
          await render();
          if (alive()) {
            hydrateIcons(content);
            window.albumControls?.refresh();
          }
        } catch (retryError) {
          if (alive())
            content.querySelector('.settings-error p').textContent =
              retryError.message || '请稍后重试。';
        } finally {
          if (button.isConnected) {
            button.disabled = false;
            button.textContent = '重试';
          }
        }
      };
      return content;
    }
    async function render() {
      if (tab === 'application') {
        content.innerHTML = `<div class="application-summary"><img src="../assets/app.png" alt=""><div><h3>ACG-album</h3><p id="settings-app-version">正在读取版本…</p></div></div><div class="setting-row"><div><strong>关于 ACG-album</strong><p>认识作者，查看开源致谢与项目信息。</p></div><button id="settings-about" class="subtle-button">${svg('info')}关于</button></div><div class="setting-row"><div><strong>应用更新</strong><p>手动检查新版本，按当前环境完成更新。</p></div><button id="settings-updates" class="subtle-button">${svg('refresh')}检查更新</button></div><div class="setting-row"><div><strong>补全离线资源包</strong><p>按需下载并校验离线资源，放入当前应用的 resources 目录。</p></div><button id="settings-offline-resources" class="subtle-button">${svg('download')}补全离线资源包</button></div><div class="setting-row"><div><strong>退出应用</strong><p>结束 ACG-album 的运行。</p></div><button id="settings-quit" class="text-button danger">退出应用</button></div><p class="field-help">资料库使用 SQLite 保存；原始文件保留在导入目录。</p>`;
        $('#settings-about').onclick = () => attempt(() => window.showAbout());
        $('#settings-updates').onclick = () => attempt(() => window.showUpdates());
        $('#settings-offline-resources').onclick = () =>
          attempt(() => window.showOfflineResources());
        $('#settings-quit').onclick = () => attempt(() => api('quit'));
        try {
          const info = await api('appInfo');
          if (content.isConnected)
            content.querySelector('#settings-app-version').textContent = info?.version
              ? `版本 ${info.version}`
              : '未提供版本信息';
        } catch {
          if (content.isConnected)
            content.querySelector('#settings-app-version').textContent = '版本信息暂不可用';
        }
      }
      if (tab === 'profile') renderIdentitySettings(content);
      if (tab === 'appearance') {
        content.innerHTML = `<div class="appearance-subtabs" role="tablist" aria-label="外观分类"><span class="settings-tab-indicator" aria-hidden="true"></span>${['theme', 'glass', 'wallpaper'].map((name, i) => `<button type="button" id="appearance-tab-${name}" role="tab" data-appearance-page="${name}" aria-controls="appearance-page-${name}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${['主题', '玻璃', '壁纸'][i]}</button>`).join('')}</div>
<section id="appearance-page-theme" class="appearance-page" role="tabpanel" aria-labelledby="appearance-tab-theme" tabindex="0">
<div class="setting-row"><div><strong>主题</strong><p>樱粉强调色与柔和的玻璃面板</p></div><select id="theme-select"><option value="light">月之亮面</option><option value="dark">月之暗面</option></select></div>
<div class="setting-row"><div><strong>侧栏</strong><p>自动模式在悬停时展开，固定后为主内容留出空间。</p></div><select id="sidebar-mode"><option value="auto">悬停自动展开</option><option value="expanded">始终展开</option><option value="compact">点击展开</option></select></div>
<div class="setting-row"><div><strong>全局字体</strong><p>当前：<span id="font-current">思源黑体（内置）</span>。本机已安装兰亭圆时默认使用它，否则使用内置思源黑体；保留你的字体选择。</p></div><button id="font-choose" class="subtle-button">选择字体</button></div>
${window.albumAppearance.markup('theme')}
<div class="setting-row"><div><label for="motion-level"><strong>动效强度</strong></label><p id="motion-level-help">低：简单缩放；中：平滑聚焦；高：轻微 3D 跟随。遵循系统的「减少动态效果」偏好。</p></div><select id="motion-level" aria-describedby="motion-level-help"><option value="low">关闭过渡 · 简单缩放</option><option value="medium">中 · 平滑聚焦</option><option value="high">高 · 3D 跟随</option></select></div>
<div class="setting-row"><div><strong>封面比例与更多显示设置</strong><p>卡片尺寸也可在相册工具栏中随时调整</p></div><button id="settings-density" class="subtle-button">调整显示</button></div>
<p class="muted"><span id="settings-appearance-version">ACG-album · 正在读取版本…</span><br>资料库使用 SQLite 保存；你的原始文件始终留在导入目录。</p></section>
<section id="appearance-page-glass" class="appearance-page" role="tabpanel" aria-labelledby="appearance-tab-glass" tabindex="0" hidden inert>
<div class="setting-row"><div><label for="liquid-glass"><strong>液态玻璃</strong></label><p id="liquid-glass-help">开启使用液态玻璃，关闭使用磨砂玻璃；悬浮组件与各种弹窗统一切换，两种材质分别记住透明度。</p></div><input id="liquid-glass" type="checkbox" class="switch" aria-describedby="liquid-glass-help"></div>${window.albumAppearance.markup('glass')}</section>
<section id="appearance-page-wallpaper" class="appearance-page" role="tabpanel" aria-labelledby="appearance-tab-wallpaper" tabindex="0" hidden inert>${window.albumWallpaper?.markup?.() || ''}</section>`;
        const appearanceRail = content.querySelector('.appearance-subtabs');
        observeRail(appearanceRail);
        const appearanceTabs = [...content.querySelectorAll('[data-appearance-page]')];
        const chooseAppearancePage = (name, focus = false) => {
          for (const button of appearanceTabs) {
            const active = button.dataset.appearancePage === name;
            button.setAttribute('aria-selected', String(active));
            button.tabIndex = active ? 0 : -1;
            const panel = content.querySelector(
              '#appearance-page-' + button.dataset.appearancePage
            );
            panel.hidden = !active;
            panel.inert = !active;
            if (active && focus) button.focus();
          }
          placeIndicator(appearanceRail);
          content.scrollTop = 0;
          window.albumLiquidGlass?.refresh?.();
        };
        for (const button of appearanceTabs) {
          button.onclick = () => chooseAppearancePage(button.dataset.appearancePage);
          button.addEventListener('keydown', (event) => {
            const index = appearanceTabs.indexOf(button);
            let next;
            if (event.key === 'ArrowRight') next = (index + 1) % 3;
            if (event.key === 'ArrowLeft') next = (index + 2) % 3;
            if (event.key === 'Home') next = 0;
            if (event.key === 'End') next = 2;
            if (next !== undefined) {
              event.preventDefault();
              event.stopPropagation();
              chooseAppearancePage(appearanceTabs[next].dataset.appearancePage, true);
            }
          });
        }
        $('#sidebar-mode').value = S.settings.sidebarMode || 'auto';
        $('#sidebar-mode').onchange = (e) =>
          attempt(() => saveSetting('sidebarMode', e.target.value));
        $('#theme-select').value = S.settings.theme;
        $('#theme-select').onchange = (e) => attempt(() => changeTheme(e.target.value));
        window.albumAppearanceControls.mount(content);
        window.albumWallpaper?.mount(content);
        $('#settings-density').onclick = densityModal;
        $('#liquid-glass').checked = S.settings.liquidGlass !== false;
        $('#liquid-glass').onchange = (event) =>
          persistEffectSetting('liquidGlass', event.target.checked, event.target);
        $('#motion-level').value = S.settings.motionLevel || 'high';
        window.albumTypography?.mount(content, {
          settings: () => S.settings,
          save: saveSetting
        });
        $('#motion-level').onchange = (event) =>
          persistEffectSetting('motionLevel', event.target.value, event.target);
        try {
          const info = await api('appInfo');
          if (content.isConnected)
            content.querySelector('#settings-appearance-version').textContent = info?.version
              ? `ACG-album · 版本 ${info.version}`
              : 'ACG-album · 未提供版本信息';
        } catch {
          if (content.isConnected)
            content.querySelector('#settings-appearance-version').textContent =
              'ACG-album · 版本信息暂不可用';
        }
      }
      if (tab === 'metadata') {
        const status = await api('tokenStatus');
        if (!content.isConnected) return;
        content.innerHTML = `<div class="setting-row local-index-setting"><div><strong>本地资料检索</strong><p id="settings-local-index-status" data-local-index-status role="status" aria-live="polite">正在读取随安装包附带的索引状态…</p><p>精简与完整名称检索覆盖相同，完整检索附带更多资料。</p></div><button id="settings-local-search" class="subtle-button">${svg('search')}打开检索</button></div><div class="setting-row"><div><strong>默认自动检索作品</strong><p>仅用于未单独选择匹配方式的文件夹。导入时的选择优先；公共条目通常无需 Token，受限条目取决于 API 权限。</p></div><input id="auto-match-toggle" class="switch" type="checkbox" aria-label="默认自动检索作品"></div><div class="setting-row"><div><strong>默认显示简介的深度</strong><p>可右键任意相册，单独开启或关闭简介</p></div><select id="intro-depth"><option value="1">一级作品目录</option><option value="2">包含二级作品目录</option></select></div><div class="setting-row"><div><strong>检索的作品类型</strong><p>混合图库可选择全部类型</p></div><select id="category-type"><option value="0">全部类型</option><option value="4">游戏</option><option value="2">动画</option><option value="1">书籍 / 漫画</option><option value="6">影视 / 三次元</option></select></div><h3>Bangumi Access Token <span class="chip">${status.saved ? '已加密保存' : '未设置'}</span></h3><label for="token-input">替换 Token</label><input class="field-input" id="token-input" type="password" autocomplete="off" placeholder="留空并保存可移除已有 Token"><p class="field-help">Token 通过 Windows 加密服务保存，只发送给 api.bgm.tv。部分条目（如 R18）需要具有相应访问权限的 Access Token 才可能出现在候选或允许读取详情；是否生效以 Bangumi 返回为准。网页登录状态不会自动用于 API 请求，无需粘贴 Cookie。</p><div class="modal-actions"><button id="token-link" class="text-button">获取个人 Token ${svg('external')}</button><button id="token-save" class="subtle-button">保存 Token</button><button id="sync-all" class="primary">${svg('refresh')}补全未关联简介</button></div>`;
        window.albumLocalSearch?.mountSettings(content);
        $('#auto-match-toggle').checked = !!S.settings.autoMatch;
        $('#auto-match-toggle').onchange = (e) =>
          attempt(() => saveSetting('autoMatch', e.target.checked));
        $('#intro-depth').value = S.settings.subjectDepth || 1;
        $('#intro-depth').onchange = (e) =>
          attempt(async () => {
            await saveSetting('subjectDepth', Number(e.target.value));
            window.updateMediaView?.();
            if (S.current) renderIntro(S.current);
          });
        $('#category-type').value = S.settings.categoryType || 0;
        $('#category-type').onchange = (e) =>
          attempt(() => saveSetting('categoryType', Number(e.target.value)));
        $('#token-link').onclick = () =>
          attempt(() => api('external', { url: 'https://next.bgm.tv/demo/access-token' }));
        $('#token-save').onclick = () =>
          attempt(async () => {
            const button = $('#token-save'),
              input = $('#token-input'),
              value = input.value;
            button.disabled = true;
            try {
              await api('saveToken', { value });
              // Do not erase a newer draft typed while encryption was in progress.
              if (alive()) {
                if (input.value === value) input.value = '';
                content.querySelector('h3 .chip').textContent = value.trim()
                  ? '已加密保存'
                  : '未设置';
              }
              toast('Token 设置已保存');
            } finally {
              if (button.isConnected) button.disabled = false;
            }
          });
        $('#sync-all').onclick = () =>
          attempt(async () => {
            await saveSetting('autoMatch', true);
            const r = await api('sync');
            toast(`已加入后台检索队列，共 ${r.queued} 个相册`);
            if (alive() && current === content) closeModal();
          });
      }
      if (tab === 'cache') {
        await prepareCacheSettings(content, { alive, dialog });
        if (alive() && S.dataDir) {
          const location = document.createElement('p');
          location.className = 'cache-path';
          location.textContent = '当前资料目录：' + S.dataDir;
          content.querySelector('#open-data')?.before(location);
        }
      }
    }
  }
  async function switchTab(name) {
    if (!alive()) return;
    void window.albumAppearanceControls.flush();
    void window.albumWallpaper.flush();
    const ticket = ++serial;
    settle();
    tabs.forEach((button) => {
      const selected = button.dataset.tab === name;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    });
    placeIndicator();
    viewport.setAttribute('aria-busy', 'true');
    status.textContent =
      '正在准备' + tabs.find((button) => button.dataset.tab === name).textContent + '…';
    if (!panels.has(name)) panels.set(name, prepare(name));
    const incoming = await panels.get(name);
    if (!alive() || ticket !== serial || !incoming) return;
    const outgoing = current;
    current = incoming;
    viewport.querySelector('.settings-initial')?.remove();
    incoming.hidden = false;
    incoming.inert = false;
    incoming.setAttribute('aria-hidden', 'false');
    const childRail = incoming.querySelector('.appearance-subtabs');
    if (childRail) placeIndicator(childRail, false);
    viewport.setAttribute('aria-busy', 'false');
    status.textContent = '';
    if (outgoing && outgoing !== incoming) {
      const direction =
        names.indexOf(name) > names.indexOf(outgoing.id.replace('settings-panel-', '')) ? 1 : -1;
      outgoing.inert = true;
      outgoing.setAttribute('aria-hidden', 'true');
      // Keep focus out of an outgoing panel, including switches requested by async actions.
      if (outgoing.contains(document.activeElement))
        tabs.find((button) => button.dataset.tab === name).focus({ preventScroll: true });
      // The shell and its glass stay painted; never fade an entire panel through zero.
      outgoing.hidden = true;
      animate(
        incoming,
        [
          { opacity: 0.94, transform: `translateX(${direction * 8}px)` },
          { opacity: 1, transform: 'translateX(0)' }
        ],
        180
      );
    }
  }
  shell.switchTab = switchTab;
  tabs.forEach((button, index) => {
    button.onclick = () => {
      void switchTab(button.dataset.tab);
    };
    button.onkeydown = (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? tabs.length - 1
            : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus({ preventScroll: true });
      void switchTab(tabs[next].dataset.tab);
    };
  });
  animate(
    shell,
    [
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'translateY(0)' }
    ],
    180
  );
  return switchTab(tab);
}
async function showMetadataOnboarding() {
  if (S.settings.metadataOnboardingSeen) return false;
  // Existing libraries and saved credentials already have an established setup.
  const configured = S.roots.length > 0 || (await api('tokenStatus')).saved;
  await api('settings', { key: 'metadataOnboardingSeen', value: true });
  S.settings.metadataOnboardingSeen = true;
  if (configured || $('#modal').open) return false;
  await settingsModal('metadata');
  const panel = $('#settings-panel-metadata'),
    input = $('#token-input');
  if (!$('#modal').open || !panel || panel.hidden || !input) return false;
  input.focus({ preventScroll: true });
  panel.scrollTop = panel.scrollHeight;
  return true;
}
const V = { args: null, index: 0, total: 0, node: null, serial: 0, scale: 1, native: false };
async function openViewer(n, index = 0, inline = false) {
  V.args = { ...queryArgs(), filter: 'images' };
  if (inline || isOverview()) {
    V.args = { parent: n.parent, filter: 'images', sort: S.sort, direction: S.direction };
    V.index = 0;
  } else V.index = Math.max(0, index - grid.folders);
  const result = await api('list', { ...V.args, offset: V.index, limit: 1 });
  V.total = result.total;
  if (result.items[0]?.id !== n.id) {
    let found = -1;
    for (let offset = 0; offset < result.total; offset += 500) {
      const batch = await api('list', { ...V.args, offset, limit: 500 });
      const i = batch.items.findIndex((x) => x.id === n.id);
      if (i >= 0) {
        found = offset + i;
        break;
      }
    }
    V.index = Math.max(0, found);
  }
  if (!$('#viewer').open) $('#viewer').showModal();
  await displayImage(n);
}
async function displayOriginalImage(n, onError = null) {
  V.node = n;
  V.scale = 1;
  V.native = false;
  const serial = ++V.serial;
  const image = $('#viewer-image');
  image.style.width = '';
  image.style.height = '';
  image.style.transform = '';
  $('#viewer-stage').classList.remove('zoomed');
  image.hidden = true;
  $('#viewer-loading').hidden = false;
  $('#viewer-loading').textContent = '正在打开原图…';
  $('#viewer-name').textContent = n.name;
  $('#viewer-position').textContent = `${fmt(V.index + 1)} / ${fmt(V.total)}`;
  $('#viewer-path').textContent = n.path;
  $('#viewer-zoom').textContent = '适应';
  $('#viewer-prev').disabled = V.index <= 0;
  $('#viewer-next').disabled = V.index >= V.total - 1;
  image.alt = n.name;
  image.onload = () => {
    if (serial !== V.serial) return;
    image.hidden = false;
    $('#viewer-loading').hidden = true;
  };
  image.onerror = () => {
    if (serial !== V.serial) return;
    if (onError) void onError(serial);
    else
      $('#viewer-loading').textContent = window.albumPlatform?.isMac
        ? '原图读取失败，可用系统应用打开或在 Finder 中显示。'
        : '原图读取失败，可用系统应用打开或在资源管理器中定位。';
  };
  image.src = `acg-image://original/${n.id}`;
  image.oncontextmenu = (e) => showContext(e, n);
}
async function viewerStep(delta) {
  const index = V.index + delta;
  if (index < 0 || index >= V.total) return;
  const serial = ++V.serial;
  const result = await api('list', { ...V.args, offset: index, limit: 1 });
  if (serial !== V.serial || !$('#viewer').open) return;
  if (result.items.length) {
    V.index = index;
    await displayImage(result.items[0]);
  }
}
function viewerZoom(scale, native = false) {
  if (V.node?.kind === 'video') return;
  const stage = $('#viewer-stage'),
    image = $('#viewer-image');
  V.scale = Math.max(0.1, Math.min(8, scale));
  V.native = native || V.scale > 1.01;
  if (V.native) {
    stage.classList.add('zoomed');
    const available = Math.min(
      stage.clientWidth / image.naturalWidth,
      stage.clientHeight / image.naturalHeight,
      1
    );
    const ratio = native ? V.scale : available * V.scale;
    image.style.width = image.naturalWidth * ratio + 'px';
    image.style.height = image.naturalHeight * ratio + 'px';
    $('#viewer-zoom').textContent = Math.round(ratio * 100) + '%';
  } else {
    stage.classList.remove('zoomed');
    image.style.width = image.style.height = '';
    $('#viewer-zoom').textContent = '适应';
  }
}
$('#viewer-close').onclick = () => {
  $('#viewer').close();
  hideContext();
  V.serial++;
};
$('#viewer-prev').onclick = () => attempt(() => viewerStep(-1));
$('#viewer-next').onclick = () => attempt(() => viewerStep(1));
$('#viewer-copy').onclick = () =>
  attempt(async () => {
    await api('copyImage', { id: V.node.id });
    toast('图片已复制，可以粘贴到聊天窗口');
  });
$('#viewer-fit').onclick = () => viewerZoom(V.native ? 1 : 1, !V.native);
$('#viewer-image').ondblclick = () => viewerZoom(1, !V.native);
$('#viewer-stage').addEventListener(
  'wheel',
  (e) => {
    if (V.node?.kind === 'video') return;
    e.preventDefault();
    viewerZoom(V.scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), V.native);
  },
  { passive: false }
);
let pan = null;
$('#viewer-stage').onpointerdown = (e) => {
  if (!V.native || e.button !== 0) return;
  pan = {
    x: e.clientX,
    y: e.clientY,
    left: $('#viewer-stage').scrollLeft,
    top: $('#viewer-stage').scrollTop
  };
  $('#viewer-stage').setPointerCapture(e.pointerId);
};
$('#viewer-stage').onpointermove = (e) => {
  if (pan) {
    $('#viewer-stage').scrollLeft = pan.left - e.clientX + pan.x;
    $('#viewer-stage').scrollTop = pan.top - e.clientY + pan.y;
  }
};
$('#viewer-stage').onpointerup = $('#viewer-stage').onpointercancel = () => (pan = null);
let latestOnlineProgress = null,
  latestScanProgress = null,
  preferScanSummary = false,
  onlineProgressDirectory = '',
  onlineProgressDirectoryId = '',
  progressCompletionTimer = null,
  progressCompletionData = null;
function setProgressText(element, value) {
  const text = String(value ?? '');
  if (element.textContent !== text) element.textContent = text;
}
function setProgressAttribute(element, name, value) {
  if (value == null) {
    if (element.getAttribute(name) != null) element.removeAttribute(name);
  } else if (element.getAttribute(name) !== String(value))
    element.setAttribute(name, String(value));
}
function hasOnlineWork(data) {
  return !!(
    data &&
    (data.hasWork ||
      data.active ||
      (data.remaining ?? data.pending) > 0 ||
      data.discovering ||
      data.paused)
  );
}
function paintProgress({
  title,
  detail,
  current = '',
  directory = '',
  active,
  paused = false,
  percent = null,
  label,
  scan = false
}) {
  const panel = $('#progress-panel'),
    bar = $('#progress-bar'),
    track = bar.parentElement,
    state = paused ? 'paused' : active ? 'active' : 'complete',
    wasComplete = panel.dataset.state === 'complete';
  if (active || paused) {
    clearTimeout(progressHideTimer);
    progressHideTimer = null;
    if (panel.hidden) panel.hidden = false;
  } else if (!wasComplete) {
    panel.hidden = false;
    clearTimeout(progressHideTimer);
    progressHideTimer = setTimeout(() => {
      panel.hidden = true;
      progressHideTimer = null;
    }, 6000);
  }
  if (panel.dataset.state !== state) panel.dataset.state = state;
  setProgressAttribute(panel, 'aria-busy', String(active && !paused));
  setProgressText($('#progress-title'), title);
  let directoryLabel = $('#progress-directory');
  if (!directoryLabel) {
    directoryLabel = document.createElement('span');
    directoryLabel.id = 'progress-directory';
    $('.progress-details').after(directoryLabel);
  }
  if (directoryLabel.hidden !== !directory) directoryLabel.hidden = !directory;
  setProgressText(
    directoryLabel,
    window.albumPlatform?.pathName(directory) ||
      directory.split(/[\\/]/).filter(Boolean).at(-1) ||
      directory
  );
  if (directoryLabel.title !== directory) directoryLabel.title = directory;
  setProgressAttribute(directoryLabel, 'aria-label', directory ? `当前目录：${directory}` : '');
  setProgressText($('#progress-detail'), detail);
  setProgressText($('#progress-path'), current);
  if ($('#progress-path').title !== current) $('#progress-path').title = current;
  setProgressText($('#progress-percent'), label);
  const spinner = $('.progress-spinner');
  renderImportControls();
  if (spinner.hidden !== (!active || paused)) spinner.hidden = !active || paused;
  const width = percent == null ? '35%' : `${percent}%`;
  if (bar.style.width !== width) bar.style.width = width;
  setProgressAttribute(track, 'role', 'progressbar');
  setProgressAttribute(track, 'aria-label', title);
  setProgressAttribute(track, 'aria-valuemin', '0');
  setProgressAttribute(track, 'aria-valuemax', '100');
  setProgressAttribute(track, 'aria-valuetext', `${label}，${detail}`);
  setProgressAttribute(track, 'aria-valuenow', percent);
  const moving =
    active && !paused && percent == null && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (moving && !bar.scanMotion && bar.animate)
    bar.scanMotion = bar.animate(
      [{ transform: 'translateX(-100%)' }, { transform: 'translateX(290%)' }],
      { duration: 1600, iterations: Infinity }
    );
  if (bar.scanMotion && !moving) {
    bar.scanMotion.cancel();
    bar.scanMotion = null;
  }
}
let latestDateMigration = null;
function renderDateMigration() {
  const p = latestDateMigration;
  if (!p) return;
  const backfill = p.stage === 'backfill',
    total = Number.isFinite(p.total) ? p.total : null,
    processed = Math.max(0, Number(p.processed) || 0),
    indexing = p.stage === 'index',
    active = !!p.active,
    error = p.error || '',
    label = p.ready
      ? '完成'
      : error
        ? '未完成'
        : indexing
          ? `索引 ${p.indexesCompleted || 0}/${p.indexesTotal || 2}`
          : backfill && total !== null
            ? `${fmt(processed)}/${fmt(total)}`
            : '准备中…';
  paintProgress({
    title: p.ready ? '日期缓存已准备好' : error ? '日期缓存暂未完成' : '正在准备日期排序',
    detail: p.ready
      ? '已启用缓存日期排序'
      : error
        ? String(error)
        : indexing
          ? '正在建立日期索引，此阶段无法显示准确百分比'
          : backfill
            ? `已缓存 ${fmt(processed)} 项${total === null ? '' : ` · 共 ${fmt(total)} 项`}`
            : '正在读取日期缓存状态',
    current: p.ready
      ? '保留已加载封面与滚动位置。'
      : '日期尚未准备的相册先按名称显示，完成后使用日期排序。',
    active,
    paused: !active && !p.ready,
    percent: p.ready ? 100 : backfill && total > 0 ? Math.floor((processed / total) * 100) : null,
    label
  });
}
function showDateMigration(data) {
  if (!data || typeof data !== 'object') return;
  if (
    Number.isFinite(data.revision) &&
    Number.isFinite(latestDateMigration?.revision) &&
    data.revision < latestDateMigration.revision
  )
    return;
  const wasActive = !!latestDateMigration?.active;
  latestDateMigration = data;
  if (
    (data.active || wasActive || data.error) &&
    !scanActive &&
    !hasOnlineWork(latestOnlineProgress)
  )
    renderDateMigration();
  if (data.ready && wasActive) {
    grid.invalidateNavigationCache?.();
    if (S.sort === 'contentDate') scheduleGrowingRefresh();
  }
}
function showProgress(p) {
  // An idle worker snapshot can still contain the previous batch's totals.
  // Keep this import's summary until actual online work joins the new scan.
  if (p.active && !scanActive) preferScanSummary = !hasOnlineWork(latestOnlineProgress);
  latestScanProgress = p;
  scanActive = !!p.active;
  if ((p.active || p.busy) && pendingImport) pendingImport.sawProgress = true;
  updateImportBusy();
  renderOnlineProgress(latestOnlineProgress || {});
}
function renderOnlineProgress(data, settled = false) {
  if (latestDateMigration?.active && !scanActive && !hasOnlineWork(data)) {
    renderDateMigration();
    return;
  }
  // Adjacent queue snapshots can briefly report idle between two pieces of work.
  // Keep the live panel steady until the idle state survives one short settling window.
  const resumedScan = typeof hasStartupScanWork === 'function' && hasStartupScanWork();
  const scanning =
    !!(latestScanProgress?.busy ?? scanActive) || !!latestScanProgress?.cancelling || resumedScan;
  if (!scanning && !hasOnlineWork(data) && !settled) {
    progressCompletionData = data;
    if (progressCompletionTimer == null)
      progressCompletionTimer = setTimeout(() => {
        progressCompletionTimer = null;
        const completed = progressCompletionData;
        progressCompletionData = null;
        renderOnlineProgress(completed || {}, true);
      }, 300);
    return;
  }
  clearTimeout(progressCompletionTimer);
  progressCompletionTimer = null;
  progressCompletionData = null;
  if (preferScanSummary && !hasOnlineWork(data)) data = {};
  const countsKnown = data.countsKnown !== false;
  const remaining = Math.max(0, Number(data.remaining ?? data.pending) || 0),
    completed = Math.max(0, Number(data.completed) || 0),
    // The worker reports the known workload even while discovery is still growing it.
    total = completed + remaining,
    active = scanning || hasOnlineWork(data),
    paused = !scanning && !!data.paused && !cancelImportRequested,
    cancelled = !active && latestScanProgress?.phase?.startsWith('已取消');
  const cleaning = scanning && latestScanProgress?.phase === '正在清理旧分类';
  const title =
    cancelImportRequested && active
      ? '正在取消导入'
      : scanning
        ? cleaning
          ? '正在清理旧分类'
          : '正在检索作品简介'
        : data.paused === 'access'
          ? '作品检索已暂停'
          : paused
            ? '作品检索等待重试'
            : active
              ? '正在检索作品简介'
              : cancelled
                ? '导入已取消'
                : total
                  ? '作品检索完成'
                  : '导入完成';
  const detail = countsKnown
    ? `已处理 ${fmt(completed)} 项 | 待处理 ${fmt(remaining)} 项`
    : '已保存待续任务，正在读取后台进度…';
  const percent =
    !countsKnown && active
      ? null
      : total
        ? Math.floor((completed / total) * 100)
        : active
          ? null
          : 100;
  const current =
    cancelImportRequested && active
      ? '正在停止批量任务，已索引内容保留；可继续浏览相册'
      : data.paused === 'access'
        ? '请在偏好设置更新 Access Token，任务进度已保留'
        : paused
          ? `任务进度已保留，将于 ${new Date(data.retryAt).toLocaleTimeString([], { hour12: false })} 后重试`
          : active
            ? cleaning
              ? '正在分批清理旧索引，完成后继续导入；可继续浏览相册'
              : '作品简介在后台检索，可继续浏览相册'
            : latestScanProgress?.errors
              ? `导入跳过 ${fmt(latestScanProgress.errors)} 项，可查看属性或日志；可在「待确认项目」中核对匹配`
              : '可在「待确认项目」中核对未满分匹配';
  paintProgress({
    title,
    detail,
    current,
    directory: scanning
      ? latestScanProgress?.current || latestScanProgress?.name || ''
      : hasOnlineWork(data)
        ? onlineProgressDirectory || latestScanProgress?.current || latestScanProgress?.name || ''
        : '',
    active,
    scan: scanActive,
    paused,
    percent,
    label:
      cancelImportRequested && active
        ? '正在取消…'
        : paused
          ? '已暂停'
          : cancelled
            ? '已取消'
            : percent == null
              ? '整理中…'
              : `${percent}%`
  });
  setProgressText(
    $('#footer-status'),
    active
      ? countsKnown
        ? `${title} · 待处理 ${fmt(remaining)} 项${data.discovering ? '以上' : ''}`
        : `${title} · 正在读取进度`
      : '就绪'
  );
}
function showOnlineStatus(data) {
  if (hasOnlineWork(data)) preferScanSummary = false;
  const wasWorking = hasOnlineWork(latestOnlineProgress);
  latestOnlineProgress = data;
  updateImportBusy();
  const directoryId = hasOnlineWork(data) ? data.id || onlineProgressDirectoryId : '';
  if (directoryId !== onlineProgressDirectoryId) {
    onlineProgressDirectoryId = directoryId;
    // Retain the last resolved label while the next folder lookup is in flight.
    if (directoryId)
      void api('get', { id: directoryId })
        .then((node) => {
          if (onlineProgressDirectoryId !== directoryId || !hasOnlineWork(latestOnlineProgress))
            return;
          onlineProgressDirectory = node?.path || node?.name || '';
          if (!scanActive) renderOnlineProgress(latestOnlineProgress);
        })
        .catch(() => {});
  }
  const { paused } = data;
  const status = $('#footer-status');
  const statusTitle =
    paused === 'access'
      ? '任务进度已保存。请在偏好设置「作品简介」更新有相应访问权限的 Access Token，保存后继续。'
      : paused
        ? '任务进度已保存，等待网络恢复或服务端限流结束后自动重试。重启软件也会继续未完成的任务。'
        : '';
  if (status.title !== statusTitle) status.title = statusTitle;
  setProgressAttribute(status, 'aria-live', paused ? 'polite' : 'off');
  if (scanActive || hasOnlineWork(data) || wasWorking || progressCompletionTimer != null)
    renderOnlineProgress(data);
  else setProgressText(status, '就绪');
}
window.album.onEvent((event) => {
  if (event.type === 'changed') grid.invalidateNavigationCache?.();
  if (
    event.type === 'changed' &&
    !event.data.cover &&
    !event.data.matching &&
    typeof rememberStructuralChange === 'function'
  )
    rememberStructuralChange(event.data);
  if (event.type === 'root-status') {
    applyRootStatus(event.data);
    updateImportBusy();
  }
  if (event.type === 'tasks') {
    const hadScanWork = hasStartupScanWork();
    applyTaskSnapshot(event.data);
    if (hadScanWork || hasStartupScanWork() || hasOnlineWork(latestOnlineProgress))
      renderOnlineProgress(latestOnlineProgress || {});
  }
  if (event.type === 'summary') {
    attempt(async () => {
      await loadSummary();
      if (startupResumeFinished) scheduleSummaryDetails();
    });
  }
  if (event.type === 'changed' && !event.data.cover && !event.data.matching && renamingNodes.size) {
    renameDeferredChanged = true;
    return;
  }
  if (event.type === 'dateMigration') showDateMigration(event.data);
  if (event.type === 'sortMigration') {
    const active = event.data.active !== false;
    paintProgress({
      title: active ? '正在整理文件名称排序' : '文件名称排序已更新',
      detail: `已整理 ${fmt(event.data.processed)} 项 · 本次升级仅需处理一次`,
      current: '保留作品关联、手动封面与个人资料；已缓存相册可继续浏览。',
      active,
      label: active ? '整理中…' : '完成'
    });
    $('#footer-status').textContent = active
      ? '后台正在整理名称排序，可继续浏览相册'
      : '名称排序已更新';
  }
  if (event.type === 'progress') {
    showProgress(event.data);
    attempt(() => enterPendingImport(event.data));
    if (scanRefreshNeeded(event.data)) {
      clearTimeout(changedTimer);
      scheduleGrowingRefresh();
    }
  }
  if (event.type === 'changed' && event.data.matching) {
    matchRefreshBatch.changed(event.data.id);
  } else if (event.type === 'changed' && event.data.cover) {
    attempt(async () => {
      const node = await api('get', { id: event.data.id });
      updateCoverNode(node);
      if (node && event.data.association && S.current?.id === node.id && !S.search)
        renderIntro(S.current);
    });
  } else if (event.type === 'changed') {
    if (
      scanActive ||
      hasOnlineWork(latestOnlineProgress) ||
      pendingImport?.sawProgress ||
      (event.data.root && event.data.revision != null)
    ) {
      clearTimeout(changedTimer);
      scheduleGrowingRefresh();
    } else {
      clearTimeout(changedTimer);
      changedTimer = setTimeout(
        () =>
          attempt(async () => {
            if (renamingNodes.size) {
              renameDeferredChanged = true;
              return;
            }
            if (!$('#viewer').open) await refreshGrowingView();
            else {
              await loadSummary();
              scheduleSummaryDetails();
            }
          }),
        380
      );
    }
  }
  if (event.type === 'online') {
    showOnlineStatus(event.data);
    if (!hasOnlineWork(event.data) || event.data.paused) matchRefreshBatch.flush();
    if (event.data.error && Date.now() - onlineToast > 30000) {
      onlineToast = Date.now();
      toast('简介检索暂未完成：' + event.data.error, true);
    }
  }
});
initializeDisplayControls();
// Preview each wheel tick through the slider controller; flush a burst once.
let densityWheelTimer = null;
const densityWheelEditing = (element) =>
  element instanceof Element &&
  !!element.closest(
    'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="combobox"],[role="slider"],[role="spinbutton"]'
  );
function densityWheelBlocked() {
  return (
    !!document.querySelector('dialog[open]') ||
    !$('#context-menu').hidden ||
    densityWheelEditing(document.activeElement)
  );
}
$('#viewport').addEventListener(
  'wheel',
  (event) => {
    if (
      !(window.albumPlatform?.primaryModifier
        ? window.albumPlatform.primaryModifier(event)
        : event.ctrlKey && !event.metaKey) ||
      event.altKey ||
      event.shiftKey ||
      !event.deltaY ||
      event.defaultPrevented ||
      densityWheelBlocked() ||
      densityWheelEditing(event.target)
    )
      return;
    event.preventDefault();
    // set() records each tick synchronously; route restoration and slider edits
    // can replace it before this burst ends, so read their current value too.
    const current = Number(S.settings.density),
      range = window.albumAppearanceSpec.ranges.density,
      // Normalize pixel, line and page wheels, including fine trackpad deltas.
      pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? $('#viewport').clientHeight : 1),
      step = Math.sign(pixels) * Math.max(1, Math.min(12, Math.round(Math.abs(pixels) / 12))),
      next = Math.max(range.min, Math.min(range.max, Math.round(current - step)));
    if (next === current) return;
    window.albumAppearanceControls.set('density', next);
    clearTimeout(densityWheelTimer);
    densityWheelTimer = setTimeout(() => {
      densityWheelTimer = null;
      // Input was already scoped at set(); always finish its preview after navigation.
      void attempt(() => window.albumAppearanceControls.flush());
    }, 90);
  },
  { passive: false }
);
$$('[data-window]').forEach((b) => (b.onclick = () => window.album.window(b.dataset.window)));
$('#brand-home').onclick = $('#home-button').onclick = () => attempt(() => navigate({}));
$('#back-button').onclick = () => attempt(back);
$('#import-sidebar').onclick = importFolder;
$('#settings-button').onclick = () => attempt(() => settingsModal());
$('#density-button').title = '查看设置：卡片尺寸、封面比例与批量确认封面';
$('#density-button').setAttribute('aria-label', $('#density-button').title);
$('#density-button').setAttribute('aria-haspopup', 'dialog');
$('#density-button').onclick = densityModal;
$('#refresh-button').onclick = () => attempt(refreshLibrary);
$('#theme-button').onclick = () => attempt(toggleTheme);
$('#cancel-import').onclick = () => attempt(cancelImport);
$('#collapse-all').onclick = () => {
  S.overviewExpanded.clear();
  attempt(() => navigate({}));
};
$$('[data-view]').forEach(
  (b) => (b.onclick = () => attempt(() => navigate({ view: b.dataset.view })))
);
$$('[data-filter]').forEach(
  (b) =>
    (b.onclick = () => {
      S.filter = b.dataset.filter;
      attempt(() => loadPage());
    })
);
$('#sort').onchange = (e) => attempt(() => changeBrowseSort(e.target.value));
$('#sort-direction').onclick = () =>
  attempt(() => changeBrowseSort(S.sort, S.direction === 'asc' ? 'desc' : 'asc'));
$('#search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  const search = e.target.value.trim();
  searchTimer = setTimeout(() => {
    S.search = search;
    attempt(() => loadPage());
  }, 220);
});
document.addEventListener('keydown', (e) => {
  const editing = densityWheelEditing(document.activeElement) || densityWheelEditing(e.target);
  if (document.querySelector('dialog[open]:not(#viewer)')) return;
  if ($('#viewer').open) {
    if (e.key === 'Escape') {
      hideContext();
      V.serial++;
    }
    if (!editing && e.key === 'ArrowRight') {
      e.preventDefault();
      attempt(() => viewerStep(1));
    }
    if (!editing && e.key === 'ArrowLeft') {
      e.preventDefault();
      attempt(() => viewerStep(-1));
    }
    if (V.node?.kind === 'image' && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      attempt(async () => {
        await api('copyImage', { id: V.node.id });
        toast('图片已复制');
      });
    }
    return;
  }
  if ($('#modal').open) return;
  if (
    !editing &&
    !e.altKey &&
    !e.shiftKey &&
    !e.defaultPrevented &&
    (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r'))
  ) {
    e.preventDefault();
    attempt(refreshLibrary);
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#search').focus();
    $('#search').select();
  }
  if (e.altKey && e.key === 'ArrowLeft') {
    e.preventDefault();
    attempt(back);
  }
  if (e.key === 'Escape' && S.search) {
    $('#search').value = '';
    S.search = '';
    attempt(() => loadPage());
  }
});
window.addEventListener('error', (e) => toast(e.message, true));
window.addEventListener('unhandledrejection', (e) => {
  toast(e.reason?.message || String(e.reason), true);
  e.preventDefault();
});
document.addEventListener(
  'DOMContentLoaded',
  () =>
    attempt(async () => {
      const init = await loadSummary();
      if (init.progress.active || init.progress.busy) showProgress(init.progress);
      if (init.online) showOnlineStatus(init.online);
      const version = S.loadVersion + 1;
      await loadPage();
      const key = viewKey();
      requestBrowseFilesystemSync(version, key);
      if (!scanActive && !hasOnlineWork(latestOnlineProgress))
        $('#footer-status').textContent = '就绪';
      await showMetadataOnboarding();
    }),
  { once: true }
);
