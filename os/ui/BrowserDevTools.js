/**
 * @fileoverview Chrome-Modeled Vault Browser DevTools Drawer.
 *
 * Dockable to Bottom or Right with a draggable resize splitter, 5 inspector tabs
 * (Elements, Console with guarded live eval, Network, Application, Sources & Info),
 * per-tab buffered state, and strict textContent rendering for all untrusted page data.
 *
 * @module os/ui/BrowserDevTools
 */

import soundEngine from '../core/SoundEngine.js';
import { getUiIconSvg } from './IconRegistry.js';
import './BrowserDevTools.css';

const MAX_CONSOLE_ENTRIES = 300;
const MAX_NETWORK_ENTRIES = 250;

function _injectStyles() {
  /* Styles imported statically via CSS module */
}

export function ensureTabDevToolsState(tab) {
  if (!tab.devTools) {
    tab.devTools = {
      consoleLogs: [],
      networkLogs: [],
      domTree: null,
      storage: null,
      pageInfo: null,
      cmdHistory: [],
      cmdHistIdx: -1
    };
  }
  return tab.devTools;
}

export function mountBrowserDevTools({ workspaceEl, getActiveTab, isHomeUrl, onOpenChange = null }) {
  _injectStyles();

  let isOpen = false;
  let dockSide = 'bottom'; // 'bottom' | 'right'
  let activeTabName = 'console'; // 'elements' | 'console' | 'network' | 'application' | 'sources'
  let consoleLevelFilter = 'all';
  let consoleTextFilter = '';
  let networkTextFilter = '';
  let appStorageSubTab = 'localStorage'; // 'cookies' | 'localStorage' | 'sessionStorage'
  let drawerSizePx = 250;
  let evalSeq = 1;
  const collapsedPaths = new Set();

  const splitter = document.createElement('div');
  splitter.className = 'vdt-splitter';
  splitter.setAttribute('aria-label', 'Resize DevTools');

  const drawer = document.createElement('aside');
  drawer.className = 'vdt-drawer';
  drawer.setAttribute('aria-label', 'Vault Browser DevTools');

  const header = document.createElement('div');
  header.className = 'vdt-header';

  const tabBar = document.createElement('div');
  tabBar.className = 'vdt-tabs';

  const headerActions = document.createElement('div');
  headerActions.className = 'vdt-header-actions';

  const dockToggleBtn = document.createElement('button');
  dockToggleBtn.type = 'button';
  dockToggleBtn.className = 'vdt-icon-btn';
  dockToggleBtn.title = 'Toggle Bottom / Right dock';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'vdt-icon-btn';
  closeBtn.title = 'Close DevTools (Alt+Shift+I)';
  closeBtn.innerHTML = getUiIconSvg('x', { size: 13 });

  headerActions.append(dockToggleBtn, closeBtn);
  header.append(tabBar, headerActions);

  const content = document.createElement('div');
  content.className = 'vdt-content';

  drawer.append(header, content);
  workspaceEl.append(splitter, drawer);

  const applyDrawerSize = () => {
    if (dockSide === 'right') {
      drawer.style.height = '';
      drawer.style.width = `${drawerSizePx}px`;
      dockToggleBtn.textContent = 'Dock Bottom';
    } else {
      drawer.style.width = '';
      drawer.style.height = `${drawerSizePx}px`;
      dockToggleBtn.textContent = 'Dock Right';
    }
    workspaceEl.classList.toggle('dock-right', dockSide === 'right');
  };

  // Drag-resize splitter
  const onSplitterDown = (e) => {
    e.preventDefault();
    splitter.classList.add('is-dragging');
    const startX = e.clientX;
    const startY = e.clientY;
    const startSize = dockSide === 'right' ? drawer.offsetWidth : drawer.offsetHeight;
    const maxW = Math.max(280, workspaceEl.clientWidth - 220);
    const maxH = Math.max(160, workspaceEl.clientHeight - 140);

    const onMove = (ev) => {
      if (dockSide === 'right') {
        drawerSizePx = Math.max(260, Math.min(maxW, startSize + (startX - ev.clientX)));
      } else {
        drawerSizePx = Math.max(150, Math.min(maxH, startSize + (startY - ev.clientY)));
      }
      applyDrawerSize();
    };
    const onUp = () => {
      splitter.classList.remove('is-dragging');
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };
  splitter.addEventListener('pointerdown', onSplitterDown);

  const TAB_LIST = [
    { id: 'elements', label: 'Elements' },
    { id: 'console', label: 'Console' },
    { id: 'network', label: 'Network' },
    { id: 'application', label: 'Application' },
    { id: 'sources', label: 'Sources & Info' }
  ];

  const renderTabBar = () => {
    tabBar.replaceChildren();
    for (const t of TAB_LIST) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `vdt-tab ${activeTabName === t.id ? 'active' : ''}`.trim();
      b.textContent = t.label;
      b.addEventListener('click', () => {
        soundEngine.playClick();
        activeTabName = t.id;
        renderTabBar();
        requestActiveSnapshotIfNeeded();
        renderContent();
      });
      tabBar.appendChild(b);
    }
  };

  const canInspectTab = (tab) => {
    if (!tab || isHomeUrl(tab.url)) return { ok: false, reason: 'Navigate to a website to inspect it with Vault Browser DevTools.' };
    if (!tab.useCompatRenderer) return { ok: false, reason: 'Switch this tab to Compatibility View (via the browser menu) for full DOM, Console, Network, and Storage inspection.' };
    if (!tab.bridge || !tab.bridge.isReady()) return { ok: false, reason: 'Waiting for the Compatibility View bridge to finish loading this page...' };
    return { ok: true, reason: '' };
  };

  const requestActiveSnapshotIfNeeded = () => {
    if (!isOpen) return;
    const tab = getActiveTab();
    const check = canInspectTab(tab);
    if (!check.ok) return;
    if (activeTabName === 'elements') tab.bridge.sendDevTools('devtools:dom');
    else if (activeTabName === 'application') tab.bridge.sendDevTools('devtools:storage');
    else if (activeTabName === 'sources') tab.bridge.sendDevTools('devtools:info');
  };

  const renderUnavailable = (reason) => {
    const n = document.createElement('div');
    n.className = 'vdt-notice';
    n.textContent = reason;
    content.appendChild(n);
  };

  const renderElementsPanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = 'vdt-subbar';
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = 'vdt-filter-btn';
    refBtn.textContent = 'Refresh DOM';
    refBtn.addEventListener('click', () => {
      tab.bridge?.sendDevTools('devtools:dom');
    });
    const hint = document.createElement('span');
    hint.className = 'vdt-guard-hint';
    hint.textContent = 'Hover any element to highlight it live in the page';
    sub.append(refBtn, hint);

    const scroll = document.createElement('div');
    scroll.className = 'vdt-scroll';
    scroll.style.padding = '6px 4px';
    scroll.addEventListener('mouseleave', () => {
      tab.bridge?.sendDevTools('devtools:highlight', { path: null });
    });

    if (!state.domTree) {
      const wait = document.createElement('div');
      wait.className = 'vdt-notice';
      wait.textContent = 'Loading DOM snapshot... (Click Refresh DOM if the page just loaded.)';
      scroll.appendChild(wait);
    } else {
      const renderNode = (node, depth) => {
        const pathKey = (node.path || []).join('.');
        const hasKids = Array.isArray(node.children) && node.children.length > 0;
        const collapsed = collapsedPaths.has(pathKey);

        const row = document.createElement('div');
        row.className = 'vdt-dom-node';
        row.style.paddingLeft = `${8 + depth * 14}px`;

        const tog = document.createElement('span');
        tog.className = 'vdt-dom-toggle';
        tog.textContent = hasKids ? (collapsed ? '▸' : '▾') : '';
        if (hasKids) {
          tog.addEventListener('click', (e) => {
            e.stopPropagation();
            if (collapsedPaths.has(pathKey)) collapsedPaths.delete(pathKey);
            else collapsedPaths.add(pathKey);
            renderContent();
          });
        }

        const openTag = document.createElement('span');
        openTag.className = 'vdt-dom-tag';
        openTag.textContent = `<${node.tag}`;
        row.append(tog, openTag);

        if (node.id) {
          const idSpan = document.createElement('span');
          idSpan.className = 'vdt-dom-id';
          idSpan.textContent = ` #${node.id}`;
          row.appendChild(idSpan);
        }
        if (node.cls) {
          const clsSpan = document.createElement('span');
          clsSpan.className = 'vdt-dom-cls';
          clsSpan.textContent = ` .${node.cls.replace(/\s+/g, '.')}`;
          row.appendChild(clsSpan);
        }
        const closeBracket = document.createElement('span');
        closeBracket.className = 'vdt-dom-tag';
        closeBracket.textContent = '>';
        row.appendChild(closeBracket);

        if (node.text) {
          const txtSpan = document.createElement('span');
          txtSpan.className = 'vdt-dom-txt';
          txtSpan.textContent = ` ${node.text}`;
          row.appendChild(txtSpan);
        } else if (hasKids && collapsed) {
          const ell = document.createElement('span');
          ell.className = 'vdt-dom-txt';
          ell.textContent = ` … (${node.childCount})`;
          row.appendChild(ell);
        }

        row.addEventListener('mouseenter', () => {
          tab.bridge?.sendDevTools('devtools:highlight', { path: node.path });
        });
        scroll.appendChild(row);

        if (hasKids && !collapsed) {
          for (const child of node.children) {
            renderNode(child, depth + 1);
          }
        }
      };
      renderNode(state.domTree, 0);
    }
    content.append(sub, scroll);
  };

  const renderConsolePanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = 'vdt-subbar';

    for (const lv of ['all', 'log', 'warn', 'error']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `vdt-filter-btn ${consoleLevelFilter === lv ? 'active' : ''}`.trim();
      b.textContent = lv === 'all' ? 'All' : lv.charAt(0).toUpperCase() + lv.slice(1);
      b.addEventListener('click', () => {
        consoleLevelFilter = lv;
        renderContent();
      });
      sub.appendChild(b);
    }

    const search = document.createElement('input');
    search.className = 'vdt-search';
    search.placeholder = 'Filter console...';
    search.value = consoleTextFilter;
    search.addEventListener('input', () => {
      consoleTextFilter = search.value;
      populateLogs();
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'vdt-filter-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      state.consoleLogs = [];
      populateLogs();
    });

    const guardNote = document.createElement('span');
    guardNote.className = 'vdt-guard-hint';
    guardNote.textContent = 'Client-only guarded eval';

    sub.append(search, clearBtn, guardNote);

    const scroll = document.createElement('div');
    scroll.className = 'vdt-scroll';

    const populateLogs = () => {
      scroll.replaceChildren();
      const q = consoleTextFilter.trim().toLowerCase();
      const list = state.consoleLogs.filter((entry) => {
        if (consoleLevelFilter !== 'all') {
          if (consoleLevelFilter === 'log' && !['log', 'info', 'debug', 'input', 'result'].includes(entry.level)) return false;
          if (consoleLevelFilter === 'warn' && entry.level !== 'warn') return false;
          if (consoleLevelFilter === 'error' && entry.level !== 'error') return false;
        }
        if (q && !String(entry.text || '').toLowerCase().includes(q)) return false;
        return true;
      });
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'vdt-notice';
        empty.textContent = 'Console is empty. Type a JavaScript expression below (e.g. document.title) and press Enter.';
        scroll.appendChild(empty);
        return;
      }
      for (const entry of list) {
        const row = document.createElement('div');
        row.className = `vdt-console-row lvl-${entry.level}`;
        const tag = document.createElement('span');
        tag.className = 'vdt-console-tag';
        tag.textContent = entry.level === 'input' ? '>' : entry.level === 'result' ? '<' : entry.level === 'warn' ? '!' : entry.level === 'error' ? 'x' : '·';
        const txt = document.createElement('span');
        txt.style.flex = '1';
        txt.textContent = entry.text;
        row.append(tag, txt);
        scroll.appendChild(row);
      }
      scroll.scrollTop = scroll.scrollHeight;
    };
    populateLogs();

    const promptBar = document.createElement('div');
    promptBar.className = 'vdt-console-prompt';
    const chev = document.createElement('span');
    chev.className = 'vdt-prompt-chev';
    chev.textContent = '>';
    const input = document.createElement('input');
    input.className = 'vdt-prompt-input';
    input.placeholder = 'Evaluate JS inside active page (Enter to run, Up/Down for history)...';
    input.autocomplete = 'off';
    input.spellcheck = false;

    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp') {
        if (!state.cmdHistory.length) return;
        e.preventDefault();
        state.cmdHistIdx = Math.min(state.cmdHistory.length - 1, state.cmdHistIdx + 1);
        input.value = state.cmdHistory[state.cmdHistIdx] || '';
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        state.cmdHistIdx = Math.max(-1, state.cmdHistIdx - 1);
        input.value = state.cmdHistIdx >= 0 ? (state.cmdHistory[state.cmdHistIdx] || '') : '';
        return;
      }
      if (e.key === 'Enter') {
        const code = input.value.trim();
        if (!code) return;
        e.preventDefault();
        input.value = '';
        state.cmdHistory.unshift(code);
        if (state.cmdHistory.length > 50) state.cmdHistory.length = 50;
        state.cmdHistIdx = -1;

        state.consoleLogs.push({ level: 'input', text: code, ts: Date.now() });
        if (state.consoleLogs.length > MAX_CONSOLE_ENTRIES) state.consoleLogs.shift();
        populateLogs();

        const sent = tab.bridge?.sendDevTools('devtools:eval', { id: ++evalSeq, code });
        if (!sent) {
          state.consoleLogs.push({
            level: 'error',
            text: 'Bridge is not ready yet for evaluation.',
            ts: Date.now()
          });
          populateLogs();
        }
      }
    });

    promptBar.append(chev, input);
    content.append(sub, scroll, promptBar);
  };

  const renderNetworkPanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = 'vdt-subbar';
    const search = document.createElement('input');
    search.className = 'vdt-search';
    search.placeholder = 'Filter requests...';
    search.value = networkTextFilter;
    search.addEventListener('input', () => {
      networkTextFilter = search.value;
      populateTable();
    });
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'vdt-filter-btn';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      state.networkLogs = [];
      populateTable();
    });
    sub.append(search, clearBtn);

    const scroll = document.createElement('div');
    scroll.className = 'vdt-scroll';

    const populateTable = () => {
      scroll.replaceChildren();
      const q = networkTextFilter.trim().toLowerCase();
      const list = state.networkLogs.filter((r) =>
        !q || String(r.url || '').toLowerCase().includes(q) || String(r.method || '').toLowerCase().includes(q)
      );
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = 'vdt-notice';
        empty.textContent = 'No fetch or XHR requests captured for this tab yet.';
        scroll.appendChild(empty);
        return;
      }
      const table = document.createElement('table');
      table.className = 'vdt-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Name / URL</th><th>Status</th><th>Method</th><th>Type</th><th>Time</th></tr>';
      const tbody = document.createElement('tbody');
      for (const req of list) {
        const tr = document.createElement('tr');
        const tdUrl = document.createElement('td');
        tdUrl.title = req.url || '';
        tdUrl.textContent = req.url || '(unknown)';
        const tdSt = document.createElement('td');
        const st = Number(req.status || 0);
        tdSt.textContent = st ? String(st) : (req.error ? 'ERR' : '0');
        tdSt.className = st >= 200 && st < 300 ? 'vdt-st-ok' : st >= 300 && st < 400 ? 'vdt-st-redir' : 'vdt-st-err';
        const tdM = document.createElement('td');
        tdM.textContent = req.method || 'GET';
        const tdT = document.createElement('td');
        tdT.textContent = req.type || 'fetch';
        const tdMs = document.createElement('td');
        tdMs.textContent = `${Number(req.durationMs || 0)} ms`;
        tr.append(tdUrl, tdSt, tdM, tdT, tdMs);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      scroll.appendChild(table);
    };
    populateTable();
    content.append(sub, scroll);
  };

  const renderApplicationPanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = 'vdt-subbar';
    const subTabs = [
      { id: 'localStorage', label: 'Local Storage' },
      { id: 'sessionStorage', label: 'Session Storage' },
      { id: 'cookies', label: 'Cookies' }
    ];
    for (const st of subTabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `vdt-filter-btn ${appStorageSubTab === st.id ? 'active' : ''}`.trim();
      b.textContent = st.label;
      b.addEventListener('click', () => {
        appStorageSubTab = st.id;
        renderContent();
      });
      sub.appendChild(b);
    }
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = 'vdt-filter-btn';
    refBtn.textContent = 'Refresh';
    refBtn.addEventListener('click', () => tab.bridge?.sendDevTools('devtools:storage'));
    sub.appendChild(refBtn);

    const scroll = document.createElement('div');
    scroll.className = 'vdt-scroll';
    const data = state.storage ? state.storage[appStorageSubTab] : null;
    if (!state.storage) {
      const n = document.createElement('div');
      n.className = 'vdt-notice';
      n.textContent = 'Fetching page storage snapshot...';
      scroll.appendChild(n);
    } else if (!Array.isArray(data) || !data.length) {
      const n = document.createElement('div');
      n.className = 'vdt-notice';
      n.textContent = `No ${appStorageSubTab} entries found on this page.`;
      scroll.appendChild(n);
    } else {
      const table = document.createElement('table');
      table.className = 'vdt-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Key</th><th>Value</th></tr>';
      const tbody = document.createElement('tbody');
      for (const item of data) {
        const tr = document.createElement('tr');
        const tdK = document.createElement('td');
        tdK.textContent = item.key;
        const tdV = document.createElement('td');
        tdV.title = item.value;
        tdV.textContent = item.value;
        tr.append(tdK, tdV);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      scroll.appendChild(table);
    }
    content.append(sub, scroll);
  };

  const renderSourcesPanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = 'vdt-subbar';
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = 'vdt-filter-btn';
    refBtn.textContent = 'Refresh Page Info';
    refBtn.addEventListener('click', () => tab.bridge?.sendDevTools('devtools:info'));
    sub.appendChild(refBtn);

    const scroll = document.createElement('div');
    scroll.className = 'vdt-scroll';
    const info = state.pageInfo;
    if (!info) {
      const n = document.createElement('div');
      n.className = 'vdt-notice';
      n.textContent = 'Loading page sources & metadata...';
      scroll.appendChild(n);
    } else {
      const block = document.createElement('div');
      block.className = 'vdt-info-block';

      const addGroup = (title, pairs) => {
        const wrap = document.createElement('div');
        const h = document.createElement('div');
        h.className = 'vdt-info-head';
        h.textContent = title;
        wrap.appendChild(h);
        if (!pairs.length) {
          const e = document.createElement('div');
          e.style.color = '#6f748f';
          e.textContent = 'None';
          wrap.appendChild(e);
        } else {
          for (const [k, v] of pairs) {
            const row = document.createElement('div');
            row.className = 'vdt-info-row';
            const kEl = document.createElement('span');
            kEl.className = 'vdt-info-k';
            kEl.textContent = k;
            const vEl = document.createElement('span');
            vEl.className = 'vdt-info-v';
            vEl.textContent = String(v ?? '');
            row.append(kEl, vEl);
            wrap.appendChild(row);
          }
        }
        block.appendChild(wrap);
      };

      addGroup('Document Summary', [
        ['Title', info.title || '(untitled)'],
        ['Ready State', info.readyState || 'unknown'],
        ['Viewport', `${info.viewport?.w || 0} x ${info.viewport?.h || 0}`],
        ['DOM Elements', String(info.nodeCount || 0)]
      ]);
      addGroup(`Meta Tags (${info.metas?.length || 0})`, (info.metas || []).map((m) => [m.name, m.content]));
      addGroup(`Scripts (${info.scripts?.length || 0})`, (info.scripts || []).map((u, i) => [`#${i + 1}`, u]));
      addGroup(`Stylesheets (${info.styles?.length || 0})`, (info.styles || []).map((u, i) => [`#${i + 1}`, u]));
      scroll.appendChild(block);
    }
    content.append(sub, scroll);
  };

  const renderContent = () => {
    if (!isOpen) return;
    content.replaceChildren();
    const tab = getActiveTab();
    const check = canInspectTab(tab);
    if (!check.ok) {
      renderUnavailable(check.reason);
      return;
    }
    const state = ensureTabDevToolsState(tab);
    if (activeTabName === 'elements') renderElementsPanel(tab, state);
    else if (activeTabName === 'console') renderConsolePanel(tab, state);
    else if (activeTabName === 'network') renderNetworkPanel(tab, state);
    else if (activeTabName === 'application') renderApplicationPanel(tab, state);
    else if (activeTabName === 'sources') renderSourcesPanel(tab, state);
  };

  const open = (preferredTab = null) => {
    if (preferredTab) activeTabName = preferredTab;
    isOpen = true;
    workspaceEl.classList.add('is-open');
    applyDrawerSize();
    renderTabBar();
    requestActiveSnapshotIfNeeded();
    renderContent();
    if (typeof onOpenChange === 'function') onOpenChange(true);
  };

  const close = () => {
    isOpen = false;
    workspaceEl.classList.remove('is-open');
    const tab = getActiveTab();
    tab?.bridge?.sendDevTools('devtools:highlight', { path: null });
    if (typeof onOpenChange === 'function') onOpenChange(false);
  };

  const toggle = () => {
    if (isOpen) close();
    else open();
  };

  dockToggleBtn.addEventListener('click', () => {
    soundEngine.playClick();
    dockSide = dockSide === 'bottom' ? 'right' : 'bottom';
    drawerSizePx = dockSide === 'right' ? 360 : 250;
    applyDrawerSize();
  });

  closeBtn.addEventListener('click', () => {
    soundEngine.playClick();
    close();
  });

  const handleBridgeMessage = (tab, msg) => {
    if (!tab || !msg) return;
    const state = ensureTabDevToolsState(tab);
    const isActive = getActiveTab() === tab;

    if (msg.step === 'devtools:console') {
      if (msg.level === 'clear') {
        state.consoleLogs = [];
      } else {
        state.consoleLogs.push({
          level: msg.level || 'log',
          text: String(msg.text || ''),
          ts: msg.ts || Date.now()
        });
        if (state.consoleLogs.length > MAX_CONSOLE_ENTRIES) state.consoleLogs.shift();
      }
      if (isOpen && isActive && activeTabName === 'console') renderContent();
    } else if (msg.step === 'devtools:eval-result') {
      state.consoleLogs.push({
        level: msg.ok ? 'result' : 'error',
        text: String(msg.output ?? 'undefined'),
        ts: Date.now()
      });
      if (state.consoleLogs.length > MAX_CONSOLE_ENTRIES) state.consoleLogs.shift();
      if (isOpen && isActive && activeTabName === 'console') renderContent();
    } else if (msg.step === 'devtools:network') {
      state.networkLogs.unshift({
        id: msg.id,
        url: msg.url,
        method: msg.method,
        status: msg.status,
        type: msg.type,
        error: msg.error,
        durationMs: msg.durationMs,
        ts: msg.ts || Date.now()
      });
      if (state.networkLogs.length > MAX_NETWORK_ENTRIES) state.networkLogs.length = MAX_NETWORK_ENTRIES;
      if (isOpen && isActive && activeTabName === 'network') renderContent();
    } else if (msg.step === 'devtools:dom') {
      state.domTree = msg.tree || null;
      if (isOpen && isActive && activeTabName === 'elements') renderContent();
    } else if (msg.step === 'devtools:storage') {
      state.storage = msg.storage || null;
      if (isOpen && isActive && activeTabName === 'application') renderContent();
    } else if (msg.step === 'devtools:info') {
      state.pageInfo = msg.info || null;
      if (isOpen && isActive && activeTabName === 'sources') renderContent();
    }
  };

  const onTabChanged = () => {
    if (!isOpen) return;
    requestActiveSnapshotIfNeeded();
    renderContent();
  };

  const destroy = () => {
    splitter.removeEventListener('pointerdown', onSplitterDown);
    splitter.remove();
    drawer.remove();
  };

  renderTabBar();
  applyDrawerSize();

  return {
    open,
    close,
    toggle,
    isOpen: () => isOpen,
    handleBridgeMessage,
    onTabChanged,
    destroy
  };
}

export default mountBrowserDevTools;
