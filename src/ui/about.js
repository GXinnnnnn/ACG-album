'use strict';

// Classic-script extension: app.js owns modal, settings and IPC primitives.
(() => {
  let activeContext = null;
  const officialRepository = 'GXinnnnnn/ACG-album';
  const authorLinks = {
    github: 'https://github.com/GXinnnnnn',
    bilibili: 'https://space.bilibili.com/396517775',
    bangumi: 'https://bgm.tv'
  };
  const platformIcons = {
    github:
      '<svg viewBox="0 0 24 24" aria-hidden="true" class="about-platform-icon about-github-icon"><path d="M12 .8a11.4 11.4 0 0 0-3.6 22.2c.6.1.8-.3.8-.6v-2.2c-3.3.7-4-1.4-4-1.4-.5-1.4-1.3-1.8-1.3-1.8-1.1-.8.1-.8.1-.8 1.2.1 1.8 1.2 1.8 1.2 1.1 1.9 2.8 1.4 3.5 1.1.1-.8.4-1.4.8-1.7-2.7-.3-5.5-1.4-5.5-6a4.6 4.6 0 0 1 1.2-3.1 4.3 4.3 0 0 1 .1-3.1s1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.4 1 .5 2.1.1 3.1a4.6 4.6 0 0 1 1.2 3.1c0 4.6-2.8 5.7-5.5 6 .4.4.8 1.1.8 2.2v3.4c0 .3.2.7.8.6A11.4 11.4 0 0 0 12 .8Z"/></svg>',
    bilibili:
      '<svg viewBox="0 0 24 24" aria-hidden="true" class="about-platform-icon about-bilibili-icon"><path d="m7 3 3 3m7-3-3 3M5 7h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2Z"/><path d="M8 11v3m8-3v3m-7 3 3 1 3-1"/></svg>'
  };

  function errorText(error) {
    return error?.message || String(error || '操作未完成，请重试。');
  }

  function webUrl(value) {
    try {
      const url = new URL(String(value || ''));
      return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password
        ? url.href
        : '';
    } catch {
      return '';
    }
  }

  function externalLink(url, label, className = 'about-inline-link') {
    const safe = webUrl(url);
    return safe
      ? `<a class="${className}" href="${esc(safe)}" data-about-external="${esc(safe)}">${esc(label)}${svg('external')}</a>`
      : `<span>${esc(label)}</span>`;
  }

  let childSerial = 0;
  function mount(title, html, width = 760) {
    const parent = activeContext?.alive() ? activeContext : null;
    const parentDialog =
      parent?.dialog || ($('#modal').open && $('#settings-shell') ? $('#modal') : null);
    const returnFocus = document.activeElement;
    let dialog;
    if (parentDialog) {
      // Native child dialogs preserve the settings DOM, drafts, scroll and generation.
      dialog = document.createElement('dialog');
      dialog.className = 'modal';
      dialog.dataset.infoChild = 'true';
      const titleId = `info-child-title-${++childSerial}`;
      dialog.setAttribute('aria-labelledby', titleId);
      dialog.style.width = width + 'px';
      dialog.innerHTML = `<div class="modal-top"><div><span class="eyebrow">ACG-album</span><h2 id="${titleId}">${esc(title)}</h2></div><button class="icon-button info-dialog-close" aria-label="关闭并返回上一级" data-icon="x"></button></div><div class="info-dialog-body">${html}</div>`;
      document.body.append(dialog);
      hydrateIcons(dialog);
      dialog.querySelector('.info-dialog-close').onclick = () => dialog.close();
      dialog.addEventListener('click', (event) => {
        if (event.target !== dialog) return;
        const r = dialog.getBoundingClientRect();
        if (
          event.clientX < r.left ||
          event.clientX > r.right ||
          event.clientY < r.top ||
          event.clientY > r.bottom
        )
          dialog.close();
      });
      dialog.showModal();
    } else {
      activeContext?.dispose();
      dialog = openModal(title, html, width);
    }
    const root = dialog.querySelector('[data-album-info]');
    const generation = modalGeneration;
    const controller = new AbortController();
    let disposed = false;
    dialog.classList.add('album-info-dialog');
    if (!parentDialog) dialog.setAttribute('aria-labelledby', 'modal-title');
    const context = {
      root,
      dialog,
      children: new Set(),
      signal: controller.signal,
      alive: () => !disposed && dialog.open && root.isConnected && generation === modalGeneration,
      find: (selector) => root.querySelector(selector),
      dispose() {
        if (disposed) return;
        disposed = true;
        for (const child of context.children) child.dispose();
        controller.abort();
        observer.disconnect();
        parent?.children.delete(context);
        dialog.classList.remove('album-info-dialog');
        if (parentDialog) {
          dialog.close();
          dialog.remove();
          if (parentDialog.open && returnFocus?.isConnected)
            returnFocus.focus({ preventScroll: true });
        }
        if (activeContext === context) activeContext = parent?.alive() ? parent : null;
      }
    };
    parent?.children.add(context);
    const observer = new MutationObserver(() => {
      if (!context.alive()) context.dispose();
    });
    observer.observe(root.parentElement, { childList: true });
    if (parentDialog) {
      observer.observe($('#modal-content'), { childList: true });
      parentDialog.addEventListener('close', () => context.dispose(), {
        signal: controller.signal
      });
    }
    dialog.addEventListener(
      'close',
      () => {
        if (!dialog.open) context.dispose();
      },
      { signal: controller.signal }
    );
    root.addEventListener(
      'click',
      (event) => {
        const link = event.target.closest('[data-about-external]');
        if (!link || !root.contains(link)) return;
        event.preventDefault();
        const url = webUrl(link.dataset.aboutExternal);
        if (url) attempt(() => api('external', { url }));
      },
      { signal: controller.signal }
    );
    activeContext = context;
    return context;
  }

  function renderCredits(credits) {
    const labels = {
      runtime: '运行时依赖',
      development: '开发与构建',
      assets: '素材与服务',
      services: '资料服务'
    };
    const groups = Object.entries(credits || {}).filter(
      ([, entries]) => Array.isArray(entries) && entries.length
    );
    if (!groups.length) return '<p class="about-note">当前安装包未提供依赖清单。</p>';
    return groups
      .map(
        ([key, entries]) =>
          `<section class="about-credit-group"><h3>${esc(labels[key] || key)}</h3><ul class="about-credits-list">${entries
            .map((entry) => {
              const item = entry && typeof entry === 'object' ? entry : { name: String(entry) };
              return `<li><details class="about-credit"><summary class="about-credit-summary"><strong>${esc(item.name || '未命名项目')}</strong><span class="about-credit-version">${esc(item.version || '未标注版本')}</span></summary><div class="about-credit-detail"><span>许可证：${esc(item.license || '见随附声明')}</span><span>用途：${esc(item.purpose || '未提供用途说明')}</span>${externalLink(item.url, '访问项目主页')}</div></details></li>`;
            })
            .join('')}</ul></section>`
      )
      .join('');
  }

  window.showAbout = async function showAbout() {
    const parentId = S.parent;
    const context = mount(
      '关于ACG-album',
      `<div class="album-about" data-album-info>
      <div class="about-identity"><img class="about-app-icon" src="../assets/app.png" alt="" width="64" height="64"><div><span class="about-kicker">把喜欢的世界，留在身边</span><h3 class="about-app-name">ACG-album</h3><span class="about-version" data-about-version>正在读取版本…</span></div></div>
      <div class="about-description"><p>给 ACG 囤囤鼠的现代化本地相册。把游戏 CG、动画截图、角色插画与设定集所在的文件夹变成封面卡片，关联 Bangumi 作品与角色条目，让硬盘里的收藏成为随时想打开的作品陈列。</p><p>图片与视频，连同拍摄时间和回忆，都能在这里慢慢整理。原始媒体留在本地，隐私由自己掌握；作品资料检索与更新检查会连接相应的在线服务。</p></div>
      <details class="about-disclosure about-sponsor"><summary><span>投喂一点快乐</span><span class="about-summary-hint">感谢每一份心意</span></summary><div class="about-disclosure-body"><p class="about-sponsor-message">如果喜欢这个小相册，欢迎投喂一杯快乐水～(｡･ω･｡)ﾉ♡<br>谢谢老板，祝你喜欢的作品永不散场！</p><div class="about-qr-grid"><figure class="about-qr-card"><figcaption>支付宝</figcaption><img src="../assets/sponsor/alipay-qr.png" alt="支付宝赞助收款二维码" loading="lazy"><span>谢谢你的快乐水</span></figure><figure class="about-qr-card"><figcaption>微信支付</figcaption><img src="../assets/sponsor/wechat-qr.png" alt="微信支付赞助收款二维码" loading="lazy"><span>每一份支持都很珍贵</span></figure></div></div></details>
      <div class="about-author-heading">遇见作者<span>愿热爱一直有回响</span></div><div class="about-author-grid"><a class="about-author-card" href="${authorLinks.github}" data-about-external="${authorLinks.github}"><img src="../assets/author/github.webp" alt="" width="42" height="42"><span class="about-author-text"><span class="about-platform">${platformIcons.github}GitHub <span class="about-account">GXinnnnnn</span></span><strong>友利奈绪の胖次</strong></span>${svg('external')}</a><a class="about-author-card" href="${authorLinks.bilibili}" data-about-external="${authorLinks.bilibili}"><img src="../assets/author/bilibili.webp" alt="" width="42" height="42"><span class="about-author-text"><span class="about-platform">${platformIcons.bilibili}Bilibili</span><strong>友利奈绪の胖次</strong></span>${svg('external')}</a></div>
      <details class="about-disclosure about-credits"><summary><span>开源致谢</span><span class="about-summary-hint">感谢让小相册成为可能的项目</span></summary><div class="about-disclosure-body"><div data-about-credits aria-live="polite"><p class="about-note">正在读取项目与许可证信息…</p></div><p class="about-license-note">完整许可证与第三方声明随安装包附带，请参阅随附的开源许可文档。</p></div></details>
      <div class="about-bottom"><div class="about-bangumi"><span class="about-bangumi-label">Bangumi · 作品资料</span>${parentId ? '<button type="button" class="about-inline-link" data-about-bind>为当前相册搜索 / 关联作品' + svg('chevron-right') + '</button>' : '<span class="about-note">先打开相册后可关联</span>'}${externalLink(authorLinks.bangumi, '浏览 Bangumi')}</div><button type="button" class="subtle-button" data-about-updates>${svg('refresh')}检查更新</button></div><p class="about-local-error inline-error" data-about-error role="alert"></p><footer class="about-copyright">© 2026 友利奈绪的胖次 (GXinnnnnn) · MIT License</footer>
    </div>`
    );
    context
      .find('[data-about-updates]')
      .addEventListener('click', () => window.showUpdates(), { signal: context.signal });
    const bindButton = context.find('[data-about-bind]');
    bindButton?.addEventListener(
      'click',
      async () => {
        bindButton.disabled = true;
        context.find('[data-about-error]').textContent = '';
        try {
          const folder = await api('get', { id: parentId });
          if (!context.alive()) return;
          if (!folder || folder.kind !== 'folder')
            throw new Error('当前相册已不可用，请先打开一个相册后重试。');
          closeModal();
          context.dispose();
          bindModal(folder);
        } catch (error) {
          if (context.alive()) context.find('[data-about-error]').textContent = errorText(error);
        } finally {
          if (context.alive()) bindButton.disabled = false;
        }
      },
      { signal: context.signal }
    );
    context.dialog.querySelector('.info-dialog-close, #modal-close').focus({ preventScroll: true });
    try {
      const info = await api('appInfo');
      if (!context.alive()) return;
      context.find('[data-about-version]').textContent = info?.version
        ? `版本 ${info.version}`
        : '未提供版本信息';
      context.find('[data-about-credits]').innerHTML = renderCredits(info?.credits);
    } catch (error) {
      if (!context.alive()) return;
      context.find('[data-about-version]').textContent = '版本信息暂不可用';
      context.find('[data-about-credits]').innerHTML =
        `<p class="inline-error">无法读取致谢信息：${esc(errorText(error))}</p>`;
    }
  };

  const transferPhases = ['downloading', 'verifying', 'installing'];
  const concreteMode = (mode) => ['runtime', 'full'].includes(mode);

  function setStatus(host, text) {
    // Only announce phase changes, never every received-byte event.
    if (host.textContent !== text) host.textContent = text;
  }

  function renderProgress(host, state, label) {
    if (!transferPhases.includes(state?.phase)) {
      host.replaceChildren();
      return;
    }
    if (!host.querySelector('progress'))
      host.innerHTML = `<progress aria-label="${esc(label)}"></progress><p class="field-help" data-transfer-size></p>`;
    const progress = host.querySelector('progress');
    const total = Number(state.total);
    const received = Math.max(0, Number(state.received) || 0);
    if (state.phase === 'downloading' && Number.isFinite(total) && total > 0) {
      progress.max = total;
      progress.value = Math.min(received, total);
    } else {
      progress.removeAttribute('value');
    }
    host.querySelector('[data-transfer-size]').textContent =
      state.phase === 'downloading'
        ? `${(received / 1024 ** 2).toFixed(1)} MB${Number.isFinite(total) && total > 0 ? ` / ${(total / 1024 ** 2).toFixed(1)} MB` : ''}`
        : '';
  }

  let updatePanelSerial = 0;
  window.showUpdates = async function showUpdates() {
    const context = mount(
      '检查更新',
      `<div class="album-updates" data-album-info><p data-update-status role="status" aria-live="polite" aria-atomic="true">正在检查更新…</p><div data-update-detail></div><div data-update-progress></div><div class="updates-form-actions" data-update-actions></div></div>`,
      560
    );
    const serial = ++updatePanelSerial;
    const isCurrent = () => context.alive() && serial === updatePanelSerial;
    const statusHost = context.find('[data-update-status]');
    const detailHost = context.find('[data-update-detail]');
    const progressHost = context.find('[data-update-progress]');
    const actionsHost = context.find('[data-update-actions]');
    let latest = null;
    let info = {};
    let repository = officialRepository;
    let checking = false;
    let transferring = false;
    let attempt = null;
    let observed = null;
    const releaseLink = () =>
      externalLink(
        latest?.url || `https://github.com/${repository}/releases`,
        '前往发布页手动更新'
      );
    function detail(message = '') {
      const edition = { standard: 'Standard', lite: 'Lite', full: 'Full' }[info.currentEdition];
      detailHost.innerHTML = `${latest?.status === 'available' ? `<p>${esc(edition || '未知版型')} · ${esc(latest.latestVersion || '')}</p>` : ''}${message ? `<p class="inline-error">${esc(message)}</p>` : ''}${releaseLink()}`;
    }
    function retryButton() {
      actionsHost.innerHTML =
        '<button type="button" class="subtle-button" data-update-retry>重新下载更新</button>';
    }
    function renderTransfer(state) {
      const labels = {
        downloading: '正在下载更新…',
        verifying: '正在校验更新…',
        ready: '更新校验通过，准备安装…',
        installing: '正在退出相册并安装更新，完成后重新打开…',
        cancelled: '已取消更新，可重新下载。',
        error: '更新未完成，请重试。'
      };
      setStatus(statusHost, labels[state.phase] || '更新状态已变化。');
      renderProgress(progressHost, state, '更新下载进度');
      detail(state.error || '');
      const active = ['downloading', 'verifying'].includes(state.phase);
      const nextActions = active
        ? '<button type="button" class="subtle-button" data-update-cancel>取消下载</button>'
        : '';
      // Retain the focused cancel button while byte events arrive.
      if (actionsHost.innerHTML !== nextActions) actionsHost.innerHTML = nextActions;
      if (['cancelled', 'error'].includes(state.phase)) retryButton();
    }
    const matches = (state, token) =>
      state &&
      token &&
      state.repository === token.repository &&
      state.version === token.version &&
      state.edition === token.edition;
    function receive(state) {
      const token = attempt || observed;
      if (!isCurrent() || !token || token.blocked || !matches(state, token)) return;
      if (concreteMode(state.mode)) token.mode = state.mode;
      token.state = state;
      if (
        state.phase === 'cancelled' ||
        state.phase === 'error' ||
        state.error ||
        state.errorKind
      ) {
        token.blocked = true;
        renderTransfer({ ...state, phase: state.phase === 'cancelled' ? 'cancelled' : 'error' });
        return;
      }
      // A ready event may arrive before the download IPC releases its exclusive lock.
      // Only the awaited download completion below may authorize installation.
      if (!token.installStarted) renderTransfer(state);
      if (!attempt && state.phase === 'ready') {
        token.blocked = true;
        setStatus(statusHost, '先前更新已下载校验完成，请重新下载以继续更新。');
        retryButton();
      }
    }
    const stopUpdates = window.album.onEvent((event) => {
      if (event?.type === 'update') receive(event.data);
    });
    context.signal.addEventListener(
      'abort',
      () => {
        if (attempt) attempt.blocked = true;
        if (typeof stopUpdates === 'function') stopUpdates();
      },
      { once: true }
    );

    async function download() {
      if (!isCurrent() || transferring || latest?.status !== 'available') return;
      transferring = true;
      observed = null;
      const token = (attempt = {
        repository: latest.repository,
        version: latest.latestVersion,
        edition: info.currentEdition,
        mode: null,
        state: null,
        blocked: false,
        installStarted: false
      });
      renderTransfer({ phase: 'downloading' });
      try {
        const result = await api('downloadUpdate', { edition: token.edition, mode: 'auto' });
        if (!isCurrent() || attempt !== token || token.blocked) return;
        if (result) receive(result);
        if (token.blocked) return;
        const state = result || token.state;
        const mode = concreteMode(state?.mode) ? state.mode : token.mode;
        if (!matches(state, token) || state.phase !== 'ready' || !concreteMode(mode)) {
          token.blocked = true;
          renderTransfer({ phase: 'error', error: '下载状态与本次更新不匹配，请重新检查更新。' });
          return;
        }
        if (!info.canInstall) {
          token.blocked = true;
          renderProgress(progressHost, { phase: 'ready' }, '更新下载进度');
          setStatus(statusHost, '下载校验完成；当前环境不支持自动安装，请前往发布页手动更新。');
          actionsHost.replaceChildren();
          detail();
          return;
        }
        // Set before IPC so duplicate ready events and install refusal cannot retry it.
        token.installStarted = true;
        renderTransfer({ phase: 'installing' });
        const installed = await api('installUpdate', {
          confirm: true,
          repository: token.repository,
          version: token.version,
          edition: token.edition,
          mode
        });
        if (!isCurrent() || attempt !== token) return;
        if (installed?.error || installed?.phase === 'error')
          throw new Error(installed.error || '安装未完成，请重新下载后重试。');
      } catch (error) {
        if (!isCurrent() || attempt !== token || token.blocked) return;
        token.blocked = true;
        renderTransfer({ phase: 'error', error: errorText(error) });
      } finally {
        transferring = false;
      }
    }

    async function check() {
      if (!isCurrent() || checking || transferring) return;
      checking = true;
      latest = null;
      attempt = null;
      observed = null;
      setStatus(statusHost, '正在检查更新…');
      detailHost.replaceChildren();
      actionsHost.replaceChildren();
      progressHost.replaceChildren();
      try {
        const [application, installation, result] = await Promise.all([
          api('appInfo'),
          api('updateInfo'),
          api('checkUpdate')
        ]);
        if (!isCurrent()) return;
        info = installation || {};
        latest = result;
        repository = latest?.repository || application?.repository || officialRepository;
        if (latest?.status === 'current') {
          setStatus(statusHost, '当前已是最新版本');
          return;
        }
        if (latest?.status !== 'available') {
          setStatus(statusHost, '暂时无法判断更新，请前往发布页查看。');
          detail();
          actionsHost.innerHTML =
            '<button type="button" class="subtle-button" data-update-check>重新检查</button>';
          return;
        }
        const edition = info.currentEdition;
        const verified =
          ['standard', 'lite', 'full'].includes(edition) &&
          (latest.assets?.some((asset) => asset.edition === edition && asset.verifiable) ||
            (latest.runtime?.edition === edition && latest.runtime.verifiable));
        if (info.canDownload !== true || !verified) {
          setStatus(statusHost, '发现新版本，请前往发布页手动更新。');
          detail(
            info.canDownload !== true
              ? '当前平台不支持应用内自动安装。'
              : '当前版型没有可校验的更新包。'
          );
          return;
        }
        // A transfer may finish while the release check is pending. Read its current
        // state afterwards so a stale downloading snapshot cannot hide completion.
        const state = await api('updateStatus');
        if (!isCurrent()) return;
        if (state?.phase && state.phase !== 'idle') {
          // Existing terminal states also belong to another operation; show them
          // without downloading again or inheriting permission to install.
          observed = { ...state, blocked: false, installStarted: false };
          receive(state);
          if (state.phase === 'installing') observed.installStarted = true;
          return;
        }
        await download();
      } catch (error) {
        if (!isCurrent()) return;
        setStatus(statusHost, '检查更新未完成，请重试。');
        detail(errorText(error));
        actionsHost.innerHTML =
          '<button type="button" class="subtle-button" data-update-check>重新检查</button>';
      } finally {
        checking = false;
      }
    }
    actionsHost.addEventListener(
      'click',
      async (event) => {
        if (!isCurrent()) return;
        if (event.target.closest('[data-update-check]')) return check();
        if (event.target.closest('[data-update-retry]')) return download();
        const token = attempt || observed;
        if (
          !event.target.closest('[data-update-cancel]') ||
          !token ||
          token.blocked ||
          token.installStarted
        )
          return;
        token.blocked = true; // Cancel intent revokes permission even before IPC completes.
        renderTransfer({ phase: 'cancelled' });
        actionsHost.replaceChildren();
        try {
          await api('cancelUpdate');
        } catch (error) {
          if (isCurrent())
            renderTransfer({
              phase: 'error',
              error: `取消未完成，已停止自动安装。${errorText(error)}`
            });
        } finally {
          if (isCurrent()) retryButton();
        }
      },
      { signal: context.signal }
    );
    await check();
  };

  window.showOfflineResources = async function showOfflineResources() {
    const context = mount(
      '补全离线资源包',
      `<div class="album-updates" data-album-info><p data-resource-status role="status" aria-live="polite" aria-atomic="true">正在读取离线资源状态…</p><div data-resource-detail></div><div data-resource-progress></div><div class="updates-form-actions" data-resource-actions></div></div>`,
      560
    );
    const statusHost = context.find('[data-resource-status]');
    const detailHost = context.find('[data-resource-detail]');
    const progressHost = context.find('[data-resource-progress]');
    const actionsHost = context.find('[data-resource-actions]');
    let destination = '';
    let state = { phase: 'idle' };
    let downloading = false;
    let cancelling = false;
    let receivedEvent = false;
    function render(next) {
      if (!context.alive()) return;
      state = next || { phase: 'idle' };
      const labels = {
        idle: '按需下载离线资源包，校验后放入当前应用的 resources 目录。',
        downloading: '正在下载离线资源包…',
        verifying: '正在校验离线资源包…',
        installing: '正在补全离线资源包…',
        complete: '离线资源包补全完成。',
        cancelled: '已取消下载，可重新补全。',
        error: '离线资源包补全未完成，请重试。'
      };
      setStatus(statusHost, labels[state.phase] || labels.idle);
      detailHost.innerHTML = `${destination ? `<p class="field-help" style="overflow-wrap:anywhere">资源目录：${esc(destination)}</p>` : ''}${state.error || state.message ? `<p class="${state.error ? 'inline-error' : 'field-help'}">${esc(state.error || state.message)}</p>` : ''}`;
      renderProgress(progressHost, state, '离线资源包下载进度');
      let actions = '';
      if (['idle', 'cancelled', 'error'].includes(state.phase) && !downloading)
        actions =
          '<button type="button" class="primary" data-resource-download>补全离线资源包</button>';
      if (['downloading', 'verifying'].includes(state.phase) && !cancelling)
        actions =
          '<button type="button" class="subtle-button" data-resource-cancel>取消下载</button>';
      if (actionsHost.innerHTML !== actions) actionsHost.innerHTML = actions;
    }
    const stopResources = window.album.onEvent((event) => {
      if (event?.type !== 'offline-resource') return;
      receivedEvent = true;
      render(event.data);
    });
    context.signal.addEventListener(
      'abort',
      () => {
        if (typeof stopResources === 'function') stopResources();
      },
      { once: true }
    );
    actionsHost.addEventListener(
      'click',
      async (event) => {
        if (!context.alive()) return;
        if (
          event.target.closest('[data-resource-cancel]') &&
          ['downloading', 'verifying'].includes(state.phase) &&
          !cancelling
        ) {
          cancelling = true;
          render(state);
          try {
            const cancelled = await api('offlineResourceCancel');
            if (cancelled) render(cancelled);
          } catch (error) {
            render({ phase: 'error', error: errorText(error) });
          } finally {
            cancelling = false;
            render(state);
          }
          return;
        }
        if (
          !event.target.closest('[data-resource-download]') ||
          downloading ||
          !['idle', 'cancelled', 'error'].includes(state.phase)
        )
          return;
        downloading = true;
        render({ phase: 'downloading' });
        try {
          const result = await api('offlineResourceDownload');
          if (result) {
            if (result.destination) destination = result.destination;
            render(result.state || result);
          }
        } catch (error) {
          render({ phase: 'error', error: errorText(error) });
        } finally {
          downloading = false;
          render(state);
        }
      },
      { signal: context.signal }
    );
    try {
      const info = await api('offlineResourceInfo');
      if (!context.alive()) return;
      destination = info?.destination || '';
      render(receivedEvent ? state : info?.available ? { phase: 'complete' } : info?.state);
      if (info?.available && !receivedEvent) setStatus(statusHost, '离线资源包已完整，无需下载。');
    } catch (error) {
      if (!receivedEvent) render({ phase: 'error', error: errorText(error) });
    }
  };

  const unsubscribe = window.album.onEvent((event) => {
    if (event?.type !== 'application') return;
    if (event.data?.action === 'about') attempt(() => window.showAbout());
    if (event.data?.action === 'updates') attempt(() => window.showUpdates());
  });
  window.addEventListener(
    'pagehide',
    () => {
      activeContext?.dispose();
      if (typeof unsubscribe === 'function') unsubscribe();
    },
    { once: true }
  );
})();
