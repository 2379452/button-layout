/**
 * 按钮排版台 · Button Layout Bench v1.3.2
 *
 * 入口在「魔术棒 / 扩展菜单」里。管三样东西：
 *   1) 快捷回复栏 (#qr--bar)  —— 分行、排序、收纳隐藏、悬停显示
 *   2) 魔杖菜单   (#extensionsMenu) —— 分行、排序、收纳隐藏
 *   3) 悬浮球     —— 自动发现页面上固定悬浮的小球/小窗，逐个收纳或放回
 *
 * 原则：只移动节点、只加一个 class，不改任何扩展的逻辑；容器被重建后自动按规则重放。
 * 收纳只针对选中的那部分，没选中的按钮/悬浮球原样保留。
 * 依赖：无。
 */
(function () {
  'use strict';

  const EXT_ID = 'button-layout';
  const VERSION = '1.3.2';
  const LS_KEY = 'button-layout:config';
  const MENU_ENTRY_ID = 'bl-ext-menu-item';
  const HIDDEN_CLS = 'bl-hidden';
  const BALL_HIDDEN_CLS = 'bl-ball-hidden';
  const QR_HOVER_CLASS = 'bl-qr-hover-show';
  const QR_HEIGHT_AUTO_CLASS = 'bl-qr-height-auto';

  const log = (...args) => console.debug('[按钮排版台]', ...args);
  const warn = (...args) => console.warn('[按钮排版台]', ...args);

  /* ============================== 排版容器 ============================== */

  const TARGETS = {
    qr: {
      id: 'qr',
      label: '快捷回复栏',
      layout: true,
      hint: '输入框上方那排快捷回复按钮（含酒馆助手脚本按钮）；勾掉哪个就收纳哪个',
      root: () => document.querySelector('#qr--bar'),
      items(root) {
        return Array.from(root.querySelectorAll('.qr--button'));
      },
    },
    menu: {
      id: 'menu',
      label: '魔杖菜单',
      layout: false,
      hint: '魔杖菜单保持原生的一列，只做「保留 / 收纳」',
      root: () => document.querySelector('#extensionsMenu'),
      items(root) {
        const out = [];
        for (const child of Array.from(root.children)) {
          if (child.classList.contains('bl-row')) {
            out.push(...Array.from(child.children));
            continue;
          }
          if (child.id === MENU_ENTRY_ID) continue;
          if (child.classList.contains('extension_container')) {
            out.push(...Array.from(child.children));
            continue;
          }
          out.push(child);
        }
        return out;
      },
    },
  };

  const TABS = [
    { id: 'qr', label: '快捷回复栏' },
    { id: 'menu', label: '魔杖菜单' },
    { id: 'balls', label: '悬浮球' },
  ];

  /* ============================== 指纹 ============================== */

  function textOf(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function keyOf(el) {
    if (!el || el.nodeType !== 1) return '';
    if (el.id) return 'id:' + el.id;
    const i18n = el.getAttribute('data-i18n');
    if (i18n) return 'i18n:' + i18n;
    const text = textOf(el);
    if (text) return 'text:' + text;
    const title = el.getAttribute('title');
    if (title) return 'title:' + title;
    const cls = String(el.className || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .join('.');
    return 'class:' + cls;
  }

  function labelOf(key) {
    const idx = key.indexOf(':');
    return idx >= 0 ? key.slice(idx + 1) : key;
  }

  /* ============================== 配置 ============================== */

  function defaults() {
    return {
      version: VERSION,
      enabled: true,
      containers: {
        qr: { rows: [], hidden: [] },
        menu: { rows: [], hidden: [] },
      },
      balls: { hidden: [] },
      qrHoverShow: false,
      qrHeightEnabled: false,
      qrHeight: 30,
      qrHeightAuto: false,
      panel: { tab: 'qr' },
    };
  }

  function getCtx() {
    try {
      return window.SillyTavern?.getContext?.() ?? null;
    } catch {
      return null;
    }
  }

  function store() {
    const ctx = getCtx();
    if (ctx?.extension_settings) return ctx.extension_settings;
    if (window.extension_settings) return window.extension_settings;
    window.__BL_LOCAL__ = window.__BL_LOCAL__ || {};
    return window.__BL_LOCAL__;
  }

  function sanitizeRows(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(Array.isArray)
      .map((row) => row.filter((key) => typeof key === 'string' && key).map(String))
      .filter((row) => row.length);
  }

  function stringList(raw) {
    return Array.isArray(raw) ? raw.filter((k) => typeof k === 'string' && k).map(String) : [];
  }

  function qrHeightValue(value) {
    if (value === null || value === undefined || value === '') return 30;
    const number = Number(value);
    if (!Number.isFinite(number)) return 30;
    return Math.min(60, Math.max(20, Math.round(number)));
  }

  function loadCfg() {
    const base = defaults();
    let saved = null;
    // 本地存档优先：extension_settings 不一定有人帮我们触发保存，
    // 但 localStorage 一定能活过刷新（这正是「每次打开都要重收一遍」的根因）。
    try {
      saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    } catch {
      saved = null;
    }
    if (!saved) {
      try {
        saved = store()[EXT_ID] ?? null;
      } catch {
        saved = null;
      }
    }
    if (saved && typeof saved === 'object') {
      base.enabled = saved.enabled !== false;
      for (const id of Object.keys(base.containers)) {
        const src = saved.containers?.[id];
        if (!src) continue;
        base.containers[id].rows = sanitizeRows(src.rows);
        base.containers[id].hidden = stringList(src.hidden);
      }
      if (saved.balls) base.balls.hidden = stringList(saved.balls.hidden);
      base.qrHoverShow = saved.qrHoverShow === true;
      base.qrHeightEnabled = saved.qrHeightEnabled === true;
      base.qrHeight = qrHeightValue(saved.qrHeight);
      base.qrHeightAuto = saved.qrHeightAuto === true;
      if (base.qrHeightAuto) base.qrHeightEnabled = false;
      if (saved.panel?.tab === 'menu' || saved.panel?.tab === 'qr' || saved.panel?.tab === 'balls') {
        base.panel.tab = saved.panel.tab;
      }
    }
    // 魔杖菜单不参与分行：历史规则直接丢掉
    for (const target of Object.values(TARGETS)) {
      if (!target.layout) base.containers[target.id].rows = [];
    }
    store()[EXT_ID] = base;
    return base;
  }

  let stSave = null;

  /** 酒馆的设置保存函数藏在模块里，用动态 import 拿一次；拿不到就只靠本地存档 */
  function resolveStSave() {
    if (stSave) return;
    import('/scripts/extensions.js')
      .then((mod) => {
        if (typeof mod?.saveSettingsDebounced === 'function') stSave = mod.saveSettingsDebounced;
      })
      .catch(() => {
        /* 标准酒馆以外（比如测试页）拿不到，忽略 */
      });
  }

  function save() {
    store()[EXT_ID] = cfg;
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(cfg));
    } catch (err) {
      warn('写本地存档失败：', err);
    }
    try {
      if (typeof stSave === 'function') {
        stSave();
        return;
      }
      const ctx = getCtx();
      if (typeof ctx?.saveSettingsDebounced === 'function') ctx.saveSettingsDebounced();
      else if (typeof window.saveSettingsDebounced === 'function') window.saveSettingsDebounced();
      else if (typeof ctx?.saveSettings === 'function') ctx.saveSettings();
    } catch (err) {
      warn('写酒馆设置失败：', err);
    }
  }

  /* ============================== 状态 ============================== */

  let cfg = null;
  let panel = null;
  let backdrop = null;
  let listEl = null;
  let activeTab = 'qr';
  let applying = false;
  let scheduled = false;
  let ballCache = [];
  const ballEls = new Map(); // key -> 最近一次见到的元素（藏起来之后就扫不到了，得靠它记住）

  /* ============================== 收集 / 规划 ============================== */

  function collect(target) {
    const root = target.root();
    if (!root) return null;
    const seen = new Set();
    const items = [];
    for (const el of target.items(root)) {
      if (!(el instanceof HTMLElement) || seen.has(el)) continue;
      seen.add(el);
      items.push(el);
    }
    return { root, items };
  }

  function buildRows(items, conf) {
    const queues = new Map();
    for (const el of items) {
      const key = keyOf(el);
      if (!queues.has(key)) queues.set(key, []);
      queues.get(key).push(el);
    }
    const rows = [];
    const taken = new Set();
    for (const row of conf.rows) {
      const out = [];
      for (const key of row) {
        const queue = queues.get(key);
        const el = queue && queue.length ? queue.shift() : null;
        if (el && !taken.has(el)) {
          out.push(el);
          taken.add(el);
        }
      }
      if (out.length) rows.push(out);
    }
    const rest = items.filter((el) => !taken.has(el));
    if (rest.length) rows.push(rest);
    return rows;
  }

  /* ============================== 渲染 ============================== */

  function applyHidden(items, hidden, cls) {
    const set = new Set(hidden || []);
    for (const el of items) el.classList.toggle(cls, set.has(keyOf(el)));
  }

  function applyQrOrder(root, items, conf) {
    const oldBreaks = Array.from(root.querySelectorAll(':scope > .bl-break'));

    if (!conf.rows.length) {
      // 只在确实有排布痕迹时才动 DOM，避免无意义的 childList 变化
      for (const el of oldBreaks) el.remove();
      root.classList.remove('bl-qr-layout');
      for (const el of items) el.style.removeProperty('order');
      return;
    }

    const rows = buildRows(items, conf);
    root.classList.add('bl-qr-layout');

    // 只改 flex order + 断行占位，绝不把按钮搬出它自己的容器：
    // 酒馆助手按"清空自己的子容器"来销毁按钮，节点被搬走就会变成关不掉的幽灵按钮。
    // 断行占位要复用它已有的节点，只增删差额：以前每次先全删再重加，
    // MutationObserver 会因此反复收到 childList 变化，导致每帧 applyAll + renderPanel，
    // 面板里的勾选框每帧都被替换，鼠标按下和抬起落在不同节点上，点击就全没反应了。
    let seq = 0;
    let breakIdx = 0;
    rows.forEach((row, r) => {
      for (const el of row) {
        const order = String(seq++);
        if (el.style.order !== order) el.style.order = order;
      }
      if (r === rows.length - 1) return;
      let br = oldBreaks[breakIdx++];
      if (!br) {
        br = document.createElement('div');
        br.className = 'bl-break';
        root.append(br);
      }
      const order = String(seq++);
      if (br.style.order !== order) br.style.order = order;
    });
    for (let i = breakIdx; i < oldBreaks.length; i++) oldBreaks[i].remove();
  }

  function applyTarget(target) {
    const got = collect(target);
    if (!got) return;
    const { root, items } = got;
    const conf = cfg.containers[target.id];
    applyHidden(items, conf.hidden, HIDDEN_CLS);
    if (target.id === 'qr') applyQrOrder(root, items, conf);
  }

  /* ============================== 悬浮球 ============================== */

  const BALL_EXCLUDE_SEL = [
    '#bl-panel',
    '.bl-panel',
    '#chat',
    '#send_form',
    '#form_sheld',
    '#top-bar',
    '#top-settings-holder',
    '#extensionsMenu',
    '#qr--bar',
    '#character_popup',
    '#dialogue_popup',
    '#right-nav-panel',
    '#left-nav-panel',
    '#user-settings-block',
    '#extensions_settings',
    '#extensions_settings2',
    '#world_popup',
    '#options',
    '.drawer-content',
    '.mes',
    '.toast',
    '.toast-container',
  ].join(',');

  function isExcluded(node) {
    try {
      return Boolean(node.closest(BALL_EXCLUDE_SEL));
    } catch {
      return false;
    }
  }

  function isFloating(node) {
    if (!node || !node.isConnected) return false;
    if (node.closest('#bl-panel')) return false;
    let cs;
    try {
      cs = getComputedStyle(node);
    } catch {
      return false;
    }
    if (!cs) return false;
    if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    if (parseFloat(cs.opacity || '1') < 0.05) return false;
    const pos = cs.position;
    if (pos !== 'fixed' && !(pos === 'absolute' && node.closest('#movingDivs'))) return false;
    const rect = node.getBoundingClientRect();
    if (rect.width < 18 || rect.height < 18) return false;
    if (rect.width > 150 || rect.height > 150) return false;
    if (rect.bottom <= 4 || rect.right <= 4) return false;
    if (rect.top >= window.innerHeight - 4 || rect.left >= window.innerWidth - 4) return false;
    const z = parseInt(cs.zIndex, 10);
    if (Number.isFinite(z) && z < 10) return false;
    return true;
  }

  function walkBalls(root, depth, out, seen) {
    if (!root || root.nodeType !== 1 || depth > 4 || seen.has(root)) return;
    seen.add(root);
    if (isExcluded(root)) return;
    if (isFloating(root)) {
      out.push(root);
      return;
    }
    if (root.children.length > 60) return;
    for (const child of Array.from(root.children)) walkBalls(child, depth + 1, out, seen);
  }

  function ballKey(el) {
    if (el.id) return 'id:' + el.id;
    const title = el.getAttribute('title') || el.getAttribute('aria-label');
    const text = textOf(el);
    const tag = el.tagName.toLowerCase();
    const cls = String(el.className || '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .join('.');
    return 'ball:' + tag + (cls ? '.' + cls : '') + (title ? '|' + title : '') + (text ? '|' + text : '');
  }

  function ballLabel(el) {
    const title = el.getAttribute('title') || el.getAttribute('aria-label');
    const text = textOf(el);
    if (text && text.length <= 16) return text;
    if (title) return title;
    if (el.id) return '#' + el.id;
    const cls = String(el.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
    return cls ? '.' + cls : el.tagName.toLowerCase();
  }

  function scanBalls() {
    const found = [];
    const seen = new Set();
    if (document.body) {
      for (const child of Array.from(document.body.children)) {
        const tag = child.tagName;
        if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'NOSCRIPT') continue;
        walkBalls(child, 0, found, seen);
      }
    }
    const moving = document.getElementById('movingDivs');
    if (moving) {
      for (const child of Array.from(moving.children)) walkBalls(child, 0, found, seen);
    }
    const list = [];
    const keys = new Set();
    for (const el of found) {
      const key = ballKey(el);
      if (keys.has(key)) continue;
      keys.add(key);
      list.push({ el, key, label: ballLabel(el) });
      if (list.length >= 24) break;
    }
    ballCache = list;
    return list;
  }

  function applyBalls() {
    const hidden = new Set(cfg.balls.hidden);
    const list = scanBalls();
    for (const ball of list) ballEls.set(ball.key, ball.el);
    for (const ball of list) ball.el.classList.toggle(BALL_HIDDEN_CLS, hidden.has(ball.key));

    // 已经被藏起来的元素会被 isFloating 跳过，只能靠记住的元素把它放回来
    for (const [key, el] of Array.from(ballEls)) {
      if (!el.isConnected) {
        ballEls.delete(key);
        continue;
      }
      if (hidden.has(key)) el.classList.add(BALL_HIDDEN_CLS);
      else el.classList.remove(BALL_HIDDEN_CLS);
    }
    return { total: new Set([...list.map((b) => b.key), ...cfg.balls.hidden]).size, hidden: cfg.balls.hidden.length };
  }

  function listBalls() {
    const scan = scanBalls();
    const seen = new Set(scan.map((b) => b.key));
    const list = scan.map((b) => ({ ...b, hidden: cfg.balls.hidden.includes(b.key), ghost: false }));
    for (const key of cfg.balls.hidden) {
      if (seen.has(key)) continue;
      const el = ballEls.get(key);
      const alive = Boolean(el && el.isConnected);
      list.push({
        key,
        el: alive ? el : null,
        label: alive ? ballLabel(el) : labelOf(key).replace(/^ball:/, ''),
        hidden: true,
        ghost: !alive,
      });
    }
    return list;
  }

  function toggleBall(key) {
    const i = cfg.balls.hidden.indexOf(key);
    if (i >= 0) cfg.balls.hidden.splice(i, 1);
    else cfg.balls.hidden.push(key);
    save();
    applyAll();
    renderPanel();
  }

  function hideAllBalls() {
    for (const ball of scanBalls()) {
      if (!cfg.balls.hidden.includes(ball.key)) cfg.balls.hidden.push(ball.key);
    }
    save();
    applyAll();
    renderPanel();
    toast('已收纳 ' + cfg.balls.hidden.length + ' 个悬浮球');
  }

  function restoreAllBalls() {
    cfg.balls.hidden = [];
    save();
    applyAll();
    renderPanel();
    toast('已全部放回');
  }

  /* ============================== 应用 ============================== */

  function applyQrHoverShow() {
    const body = document.body;
    if (!body) return;
    const on = !!(cfg && cfg.enabled && cfg.qrHoverShow);
    body.classList.toggle(QR_HOVER_CLASS, on);
    body.classList.toggle(QR_HEIGHT_AUTO_CLASS, !!(on && cfg.qrHeightAuto));
    if (on && cfg.qrHeightEnabled) {
      body.style.setProperty('--bl-qr-height', `${qrHeightValue(cfg.qrHeight)}px`);
    } else {
      body.style.removeProperty('--bl-qr-height');
    }
  }

  function applyAll() {
    if (!cfg) return;
    applyQrHoverShow();
    if (!cfg.enabled || applying) return;
    applying = true;
    try {
      for (const target of Object.values(TARGETS)) applyTarget(target);
      applyBalls();
    } catch (err) {
      warn('排版失败：', err);
    } finally {
      applying = false;
    }
  }

  function schedule() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      applyAll();
      if (panel && !panel.hidden) renderPanel();
    });
  }

  /* ============================== 编辑 ============================== */

  function baselineRows(id) {
    const target = TARGETS[id];
    const got = collect(target);
    if (!got) return [];
    const groups = new Map();
    for (const el of got.items) {
      const host = id === 'qr' ? el.closest('.qr--buttons') || el.parentElement : el.parentElement;
      if (!groups.has(host)) groups.set(host, []);
      groups.get(host).push(keyOf(el));
    }
    return Array.from(groups.values()).filter((row) => row.length);
  }

  function ensureRows(id) {
    const conf = cfg.containers[id];
    if (TARGETS[id].layout && !conf.rows.length) conf.rows = baselineRows(id);
    return conf.rows;
  }

  function itemIndex(id) {
    const got = collect(TARGETS[id]);
    const map = new Map();
    for (const el of got?.items || []) {
      const key = keyOf(el);
      if (!map.has(key)) map.set(key, { text: textOf(el) || labelOf(key), count: 0 });
      map.get(key).count += 1;
    }
    return map;
  }

  function commit() {
    save();
    applyAll();
    renderPanel();
  }

  function moveItem(r, c, dir) {
    const rows = cfg.containers[activeTab].rows;
    const row = rows[r];
    if (!row || row[c] === undefined) return;
    if (dir < 0) {
      if (c > 0) [row[c - 1], row[c]] = [row[c], row[c - 1]];
      else if (r > 0) {
        const prev = rows[r - 1];
        prev.push(row.shift());
        if (!row.length) rows.splice(r, 1);
      }
    } else if (c < row.length - 1) {
      [row[c + 1], row[c]] = [row[c], row[c + 1]];
    } else if (r < rows.length - 1) {
      const next = rows[r + 1];
      next.unshift(row.pop());
      if (!row.length) rows.splice(r, 1);
    }
    commit();
  }

  function toggleBreak(r, c) {
    const rows = cfg.containers[activeTab].rows;
    const row = rows[r];
    if (!row) return;
    if (c >= row.length - 1) {
      if (r >= rows.length - 1) return;
      rows[r] = row.concat(rows[r + 1]);
      rows.splice(r + 1, 1);
    } else {
      rows.splice(r + 1, 0, row.splice(c + 1));
    }
    commit();
  }

  function toggleHidden(key) {
    const conf = cfg.containers[activeTab];
    const i = conf.hidden.indexOf(key);
    if (i >= 0) conf.hidden.splice(i, 1);
    else conf.hidden.push(key);
    commit();
  }

  function dropKey(key) {
    const conf = cfg.containers[activeTab];
    conf.rows = conf.rows.map((row) => row.filter((k) => k !== key)).filter((row) => row.length);
    conf.hidden = conf.hidden.filter((k) => k !== key);
    commit();
  }

  function mergeAll() {
    if (!TARGETS[activeTab]?.layout) return;
    const got = collect(TARGETS[activeTab]);
    const keys = (got?.items || []).map(keyOf);
    cfg.containers[activeTab].rows = keys.length ? [keys] : [];
    commit();
  }

  function resetCurrent() {
    cfg.containers[activeTab].rows = [];
    cfg.containers[activeTab].hidden = [];
    commit();
    toast('已还原「' + TARGETS[activeTab].label + '」');
  }

  function resetAll() {
    for (const id of Object.keys(cfg.containers)) {
      cfg.containers[id].rows = [];
      cfg.containers[id].hidden = [];
    }
    cfg.balls.hidden = [];
    commit();
    toast('已还原全部');
  }

  /* ============================== 面板 ============================== */

  function h(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function toast(message) {
    const el = h('div', 'bl-toast', message);
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('is-out'), 1600);
    setTimeout(() => el.remove(), 2200);
  }

  function closeExtensionMenu() {
    const menu = document.querySelector('#extensionsMenu');
    if (!menu) return;
    // popup-menu.js 判断开/关的唯一依据就是 menu.style.display 是不是 'none'，
    // 所以关菜单只要写成 'none' 就够了——这正好等于它自己的"已关闭"状态，
    // 下次点魔法棒它会读到 none、判定为"要打开"，照常展开。
    // 千万别在这里做"点魔法棒时再恢复 display"的事：那一下会在它的判断之前把状态改掉。
    menu.classList.remove('open', 'show');
    menu.style.display = 'none';
    menu.setAttribute('aria-hidden', 'true');
  }

  function buildPanel() {
    if (panel) return panel;

    backdrop = h('div', 'bl-backdrop');
    backdrop.hidden = true;
    backdrop.dataset.blAct = 'close';
    backdrop.title = '点空白处关闭';
    document.body.append(backdrop);

    panel = h('section', 'bl-panel');
    panel.id = 'bl-panel';
    panel.hidden = true;

    const head = h('header', 'bl-head');
    head.append(h('span', 'bl-title', '🎛 按钮排版台'), h('span', 'bl-ver', 'v' + VERSION));
    const close = h('button', 'bl-icon-btn', '✕');
    close.type = 'button';
    close.title = '关闭';
    close.dataset.blAct = 'close';
    head.append(close);
    panel.append(head);

    const tabs = h('nav', 'bl-tabs');
    for (const tab of TABS) {
      const btn = h('button', 'bl-tab', tab.label);
      btn.type = 'button';
      btn.dataset.blTab = tab.id;
      tabs.append(btn);
    }
    panel.append(tabs);
    panel.append(h('div', 'bl-toolbar'));
    const options = h('div', 'bl-options');
    options.hidden = true;
    panel.append(options);
    listEl = h('div', 'bl-list');
    panel.append(listEl);
    panel.append(h('footer', 'bl-foot'));

    panel.addEventListener('click', onPanelClick);
    panel.addEventListener('input', onPanelInput);
    backdrop.addEventListener('click', () => togglePanel(false));
    document.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape' && panel && !panel.hidden) togglePanel(false);
    });
    document.body.append(panel);
    return panel;
  }

  function opButton(act, text, title, data) {
    const b = h('button', 'bl-op', text);
    b.type = 'button';
    b.dataset.blAct = act;
    b.title = title || text;
    Object.assign(b.dataset, data || {});
    return b;
  }

  function renderToolbar() {
    if (!panel) return;
    const bar = panel.querySelector('.bl-toolbar');
    if (!bar) return;
    bar.replaceChildren();
    const add = (act, text, title) => {
      const b = h('button', 'bl-btn', text);
      b.type = 'button';
      b.dataset.blAct = act;
      b.title = title || '';
      bar.append(b);
      return b;
    };
    if (activeTab === 'balls') {
      add('scan-balls', '↻ 扫描', '重新扫描页面上的悬浮球');
      add('hide-all-balls', '🙈 全部收纳', '把扫到的悬浮球都收纳起来');
      add('restore-all-balls', '👁 全部放回', '清空收纳记录');
      return;
    }
    if (activeTab === 'menu') {
      add('rescan', '↻ 重新扫描', '重新读取菜单条目');
      add('reset', '↺ 还原本栏', '清掉本栏的收纳记录');
      return;
    }
    add('rescan', '↻ 重新扫描', '重新读取当前按钮');
    add('merge', '⇥ 一键并排', '把本栏所有按钮并到一行');
    add('reset', '↺ 还原本栏', '清掉本栏规则');
  }

  function renderPanel() {
    if (!panel || panel.hidden) return;
    for (const tab of panel.querySelectorAll('[data-bl-tab]')) {
      tab.classList.toggle('is-active', tab.dataset.blTab === activeTab);
    }
    renderToolbar();
    renderOptions();
    if (activeTab === 'balls') renderBalls();
    else if (TARGETS[activeTab]?.layout) renderRowsList();
    else renderFlatList(activeTab);
    renderFooter();
  }

  function renderOptions() {
    if (!panel) return;
    const box = panel.querySelector('.bl-options');
    if (!box) return;
    const isQr = activeTab === 'qr';
    box.hidden = !isQr;
    box.replaceChildren();
    if (!isQr) return;

    const label = h('label', 'bl-option');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.dataset.blAct = 'toggle-qr-hover';
    cb.title = '快捷回复栏平时收起，鼠标移到输入区时展开';
    label.append(cb, h('span', '', '快捷回复栏：悬停时显示'));

    const sub = h('div', 'bl-qr-height');
    const toggles = h('div', 'bl-qr-height-toggles');

    const fixedLabel = h('label', 'bl-option');
    const fixedCb = document.createElement('input');
    fixedCb.type = 'checkbox';
    fixedCb.dataset.blAct = 'toggle-qr-height-enabled';
    fixedCb.title = '勾选后可用滑块指定展开高度；不勾选时默认 30px';
    fixedLabel.append(fixedCb, h('span', '', '固定展开高度'));

    const autoLabel = h('label', 'bl-option');
    const autoCb = document.createElement('input');
    autoCb.type = 'checkbox';
    autoCb.dataset.blAct = 'toggle-qr-height-auto';
    autoCb.title = '按快捷回复栏内容自动撑开，适合多行排版';
    autoLabel.append(autoCb, h('span', '', '自动高度'));
    toggles.append(fixedLabel, autoLabel);

    const row = h('div', 'bl-qr-height-row');
    const range = document.createElement('input');
    range.type = 'range';
    range.min = '20';
    range.max = '60';
    range.step = '1';
    range.dataset.blAct = 'qr-height';
    range.title = '快捷回复栏展开高度（20–60px）';
    range.setAttribute('aria-label', '快捷回复栏展开高度');
    const value = h('span', 'bl-qr-height-value', `${qrHeightValue(cfg.qrHeight)}px`);
    row.append(range, value);
    sub.append(toggles, row);

    box.append(
      label,
      h('span', 'bl-option-hint', '平时收起，鼠标移到输入区时展开；默认 30px，多行建议自动高度。和 QR 助手的「按钮自动折叠」二选一。'),
      sub,
    );
    syncOptionControls();
  }

  function syncOptionControls() {
    if (!panel || !cfg) return;
    const box = panel.querySelector('.bl-options');
    if (!box) return;
    const setChecked = (act, value) => {
      const el = box.querySelector(`input[data-bl-act="${act}"]`);
      if (el) el.checked = !!value;
    };
    setChecked('toggle-qr-hover', cfg.qrHoverShow);
    setChecked('toggle-qr-height-enabled', cfg.qrHeightEnabled);
    setChecked('toggle-qr-height-auto', cfg.qrHeightAuto);

    const sub = box.querySelector('.bl-qr-height');
    if (sub) sub.hidden = !cfg.qrHoverShow;
    const row = box.querySelector('.bl-qr-height-row');
    if (row) row.hidden = !cfg.qrHeightEnabled;
    const range = box.querySelector('input[data-bl-act="qr-height"]');
    if (range) {
      range.value = String(qrHeightValue(cfg.qrHeight));
      range.disabled = !cfg.qrHeightEnabled;
    }
    const value = box.querySelector('.bl-qr-height-value');
    if (value) value.textContent = `${qrHeightValue(cfg.qrHeight)}px`;
  }

  /** 不参与分行的容器（魔杖菜单）：只列条目 + 保留/收纳 */
  function renderFlatList(id) {
    const conf = cfg.containers[id];
    const got = collect(TARGETS[id]);
    const entries = got?.items || [];
    listEl.replaceChildren();

    if (!entries.length) {
      listEl.append(h('p', 'bl-empty', '这个容器里现在没有条目。'));
      return;
    }

    const box = h('div', 'bl-rowbox');
    const head = h('div', 'bl-rowhead');
    head.append(h('span', 'bl-rowtag', '条目 ' + entries.length + ' 个'), h('span', 'bl-rowcount', '收纳 ' + conf.hidden.length));
    box.append(head);

    for (const el of entries) {
      const key = keyOf(el);
      const hidden = conf.hidden.includes(key);
      const item = h('div', 'bl-item' + (hidden ? ' is-hidden' : ''));
      item.append(h('span', 'bl-item-label', textOf(el) || labelOf(key)));
      const ops = h('div', 'bl-ops');
      const wrap = h('label', 'bl-check');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !hidden;
      cb.dataset.blAct = 'toggle-hidden';
      cb.dataset.blKey = key;
      cb.title = '勾选=保留；取消=收纳';
      wrap.append(cb, h('span', '', '保留'));
      ops.append(wrap);
      item.append(ops);
      box.append(item);
    }
    listEl.append(box);
  }

  function renderRowsList() {
    const id = activeTab;
    const map = itemIndex(id);
    const rows = ensureRows(id);
    const conf = cfg.containers[id];
    listEl.replaceChildren();

    if (!rows.length) {
      listEl.append(h('p', 'bl-empty', '这个容器里现在没有可排的按钮。'));
      return;
    }

    rows.forEach((row, r) => {
      const box = h('div', 'bl-rowbox');
      const head = h('div', 'bl-rowhead');
      head.append(h('span', 'bl-rowtag', '行 ' + (r + 1)), h('span', 'bl-rowcount', row.length + ' 个'));
      box.append(head);

      row.forEach((key, c) => {
        const info = map.get(key);
        const hidden = conf.hidden.includes(key);
        const item = h('div', 'bl-item' + (info ? '' : ' is-missing') + (hidden ? ' is-hidden' : ''));
        item.append(h('span', 'bl-item-label', info ? info.text : labelOf(key) + '（未找到）'));

        const ops = h('div', 'bl-ops');
        if (info) {
          const box1 = h('label', 'bl-check');
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !hidden;
          cb.dataset.blAct = 'toggle-hidden';
          cb.dataset.blKey = key;
          cb.title = '勾选=保留在页面上；取消=收纳';
          box1.append(cb, h('span', '', '保留'));
          ops.append(box1);
        }
        ops.append(
          opButton('up', '↑', '上移', { blR: String(r), blC: String(c), blKey: key }),
          opButton('down', '↓', '下移', { blR: String(r), blC: String(c), blKey: key }),
          opButton('break', '↵', '在此按钮之后断行 / 或把下一行接回来', { blR: String(r), blC: String(c), blKey: key }),
        );
        if (!info) ops.append(opButton('drop', '✕', '规则里的这个按钮已不存在，清掉它', { blKey: key }));
        item.append(ops);
        box.append(item);
      });

      const tail = h('div', 'bl-rowtail');
      const tailBtn = opButton('break', '在后面断开一行', '', {
        blR: String(r),
        blC: String(row.length - 1),
        blKey: row[row.length - 1],
      });
      tailBtn.classList.add('bl-op-wide');
      tail.append(tailBtn);
      box.append(tail);
      listEl.append(box);
    });
  }

  function renderBalls() {
    const balls = listBalls();
    listEl.replaceChildren();

    if (!balls.length) {
      listEl.append(h('p', 'bl-empty', '没扫到悬浮球。确认它已经显示在页面上，再点「↻ 扫描」。'));
      return;
    }

    const box = h('div', 'bl-rowbox');
    const head = h('div', 'bl-rowhead');
    const hiddenCount = balls.filter((b) => b.hidden).length;
    head.append(h('span', 'bl-rowtag', '悬浮球 ' + balls.length + ' 个'), h('span', 'bl-rowcount', '收纳 ' + hiddenCount));
    box.append(head);

    for (const ball of balls) {
      const item = h('div', 'bl-item' + (ball.hidden ? ' is-hidden' : ''));
      item.append(h('span', 'bl-item-icon', '🎈'), h('span', 'bl-item-label', ball.label || ball.key));
      const ops = h('div', 'bl-ops');
      if (ball.ghost) {
        ops.append(opButton('forget-ball', '✕', '元素已不在页面上，从收纳记录里去掉', { blKey: ball.key }));
      } else {
        const wrap = h('label', 'bl-check');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !ball.hidden;
        cb.dataset.blAct = 'toggle-ball';
        cb.dataset.blKey = ball.key;
        cb.title = '勾选=保留；取消=收纳';
        wrap.append(cb, h('span', '', '保留'));
        ops.append(wrap);
      }
      item.append(ops);
      box.append(item);
    }
    listEl.append(box);
  }

  function renderFooter() {
    if (!panel) return;
    const foot = panel.querySelector('.bl-foot');
    if (!foot) return;
    foot.replaceChildren();
    if (activeTab === 'balls') {
      foot.append(
        h('span', 'bl-hint', '勾掉哪个就收纳哪个；收纳用 visibility 隐藏，不会让悬浮球的面板错位。'),
        h('span', 'bl-stat', '收纳 ' + cfg.balls.hidden.length + ' 个'),
      );
    } else {
      const got = collect(TARGETS[activeTab]);
      const conf = cfg.containers[activeTab];
      foot.append(
        h('span', 'bl-hint', TARGETS[activeTab].hint),
        h('span', 'bl-stat', (got?.items.length ?? 0) + ' 个按钮 · 收纳 ' + conf.hidden.length + ' 个'),
      );
    }
    const saveBtn = h('button', 'bl-btn', '💾 保存');
    saveBtn.type = 'button';
    saveBtn.dataset.blAct = 'save';
    saveBtn.title = '把当前规则存到本设备（改动本来就会自动存，这里是手动兜底）';
    foot.append(saveBtn);

    const resetAllBtn = h('button', 'bl-btn bl-btn-danger', '全部还原');
    resetAllBtn.type = 'button';
    resetAllBtn.dataset.blAct = 'reset-all';
    foot.append(resetAllBtn);
  }

  function onPanelClick(ev) {
    const tab = ev.target.closest('[data-bl-tab]');
    if (tab) {
      activeTab = tab.dataset.blTab;
      cfg.panel.tab = activeTab;
      save();
      if (activeTab !== 'balls') ensureRows(activeTab);
      renderPanel();
      return;
    }

    if (ev.target.matches('input[data-bl-act="toggle-hidden"]')) {
      toggleHidden(ev.target.dataset.blKey);
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-qr-hover"]')) {
      cfg.qrHoverShow = ev.target.checked;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-qr-height-enabled"]')) {
      cfg.qrHeightEnabled = ev.target.checked;
      if (cfg.qrHeightEnabled) cfg.qrHeightAuto = false;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-qr-height-auto"]')) {
      cfg.qrHeightAuto = ev.target.checked;
      if (cfg.qrHeightAuto) cfg.qrHeightEnabled = false;
      save();
      applyQrHoverShow();
      syncOptionControls();
      return;
    }
    if (ev.target.matches('input[data-bl-act="toggle-ball"]')) {
      toggleBall(ev.target.dataset.blKey);
      return;
    }

    const btn = ev.target.closest('[data-bl-act]');
    if (!btn) return;
    const act = btn.dataset.blAct;
    if (act === 'close') return togglePanel(false);
    if (act === 'rescan') {
      ensureRows(activeTab);
      commit();
      return toast('已重新扫描');
    }
    if (act === 'merge') return mergeAll();
    if (act === 'reset') return resetCurrent();
    if (act === 'reset-all') return resetAll();
    if (act === 'save') {
      save();
      toast('已保存到本设备');
      return;
    }
    if (act === 'scan-balls') {
      renderPanel();
      return toast('扫到 ' + ballCache.length + ' 个悬浮球');
    }
    if (act === 'hide-all-balls') return hideAllBalls();
    if (act === 'restore-all-balls') return restoreAllBalls();
    if (act === 'forget-ball') {
      cfg.balls.hidden = cfg.balls.hidden.filter((k) => k !== btn.dataset.blKey);
      save();
      applyAll();
      renderPanel();
      return;
    }

    const r = Number(btn.dataset.blR);
    const c = Number(btn.dataset.blC);
    const key = btn.dataset.blKey || '';
    if (act === 'up') moveItem(r, c, -1);
    else if (act === 'down') moveItem(r, c, 1);
    else if (act === 'break') toggleBreak(r, c);
    else if (act === 'hide') toggleHidden(key);
    else if (act === 'drop') dropKey(key);
  }

  function onPanelInput(ev) {
    if (!ev.target.matches('input[data-bl-act="qr-height"]')) return;
    cfg.qrHeight = qrHeightValue(ev.target.value);
    save();
    applyQrHoverShow();
    if (!panel) return;
    const value = panel.querySelector('.bl-qr-height-value');
    if (value) value.textContent = `${cfg.qrHeight}px`;
  }

  function togglePanel(force) {
    buildPanel();
    const next = force === undefined ? panel.hidden : Boolean(force);
    panel.hidden = !next;
    if (backdrop) backdrop.hidden = !next;
    if (next) {
      closeExtensionMenu();
      activeTab = TABS.some((t) => t.id === cfg.panel.tab) ? cfg.panel.tab : 'qr';
      if (activeTab !== 'balls') ensureRows(activeTab);
      renderPanel();
    }
  }

  /* ============================== 入口 ============================== */

  function ensureMenuEntry() {
    const menu = document.querySelector('#extensionsMenu');
    if (!menu) return false;
    if (document.getElementById(MENU_ENTRY_ID)) return true;
    const item = document.createElement('a');
    item.id = MENU_ENTRY_ID;
    item.className = 'list-group-item';
    item.href = 'javascript:void(0)';
    item.style.cssText = 'display:flex;align-items:center;gap:8px;cursor:pointer;';
    item.innerHTML = '<span style="font-size:15px;line-height:1;">🎛</span><span>按钮排版</span>';
    item.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      closeExtensionMenu();
      togglePanel(true);
    });
    menu.append(item);
    return true;
  }

  /* ============================== 观察器 ============================== */

  function watch() {
    const roots = () =>
      [document.querySelector('#qr--bar'), document.querySelector('#extensionsMenu')].filter(Boolean);

    const observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type !== 'childList') continue;
        // 自己插/删的零高断行占位不算页面变化，否则会触发自我重排
        const changed = [...record.addedNodes, ...record.removedNodes];
        if (changed.length && changed.every((n) => n.nodeType === 1 && n.classList.contains('bl-break'))) continue;
        if (roots().some((root) => root.contains(record.target))) {
          schedule();
          return;
        }
        for (const node of record.addedNodes) {
          if (node.nodeType !== 1) continue;
          if (node.id === 'qr--bar' || node.id === 'extensionsMenu') {
            schedule();
            return;
          }
          if (node.querySelector?.('#qr--bar, #extensionsMenu')) {
            schedule();
            return;
          }
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });

    setInterval(() => {
      if (document.hidden) return;
      ensureMenuEntry();
      if (cfg && cfg.enabled) applyAll();
    }, 2500);
  }

  /* ============================== 启动 ============================== */

  function boot() {
    cfg = loadCfg();
    resolveStSave();
    activeTab = TABS.some((t) => t.id === cfg.panel.tab) ? cfg.panel.tab : 'qr';
    ensureMenuEntry();
    watch();
    applyAll();
    log('v' + VERSION + ' 已就绪');
  }

  window.ButtonLayout = {
    version: VERSION,
    open: () => togglePanel(true),
    close: () => togglePanel(false),
    apply: applyAll,
    save,
    getConfig: () => cfg,
    setQrHoverShow(value) {
      cfg.qrHoverShow = !!value;
      save();
      applyQrHoverShow();
      if (panel && !panel.hidden) renderPanel();
    },
    snapshot(id) {
      const got = collect(TARGETS[id]);
      return (got?.items || []).map((el) => ({ key: keyOf(el), text: textOf(el), hidden: el.classList.contains(HIDDEN_CLS) }));
    },
    setRows(id, rows) {
      if (!TARGETS[id]?.layout) return;
      cfg.containers[id].rows = sanitizeRows(rows);
      save();
      applyAll();
      if (panel && !panel.hidden) renderPanel();
    },
    reset(id) {
      cfg.containers[id] = { rows: [], hidden: [] };
      save();
      applyAll();
    },
    baseline: (id) => baselineRows(id),
    scanBalls() {
      return scanBalls().map((b) => ({ key: b.key, label: b.label }));
    },
    hideBall(key) {
      if (!cfg.balls.hidden.includes(key)) cfg.balls.hidden.push(key);
      save();
      applyAll();
    },
    showBall(key) {
      cfg.balls.hidden = cfg.balls.hidden.filter((k) => k !== key);
      save();
      applyAll();
    },
    hideAllBalls,
    restoreAllBalls,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
