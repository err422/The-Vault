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

const MAX_CONSOLE_ENTRIES = 300;
const MAX_NETWORK_ENTRIES = 250;

const VDT_CLS = {
  splitter: 'vdt-splitter hidden shrink-0 bg-white/[0.08] transition-[background] duration-120 ease-in-out z-20 group-[.is-open]/vdt:block group-[:not(.dock-right)]/vdt:h-[5px] group-[:not(.dock-right)]/vdt:w-full group-[:not(.dock-right)]/vdt:cursor-row-resize group-[.dock-right]/vdt:w-[5px] group-[.dock-right]/vdt:h-full group-[.dock-right]/vdt:cursor-col-resize hover:bg-[var(--vault-accent-primary,#8b5cf6)] [&.is-dragging]:bg-[var(--vault-accent-primary,#8b5cf6)]',
  drawer: 'vdt-drawer hidden flex-col bg-[#0a0b11] text-[#e2e4f0] font-[var(--vault-font-sans,system-ui,sans-serif)] border-t border-solid border-white/10 min-h-[140px] min-w-[260px] shrink-0 overflow-hidden box-border group-[.dock-right]/vdt:border-t-0 group-[.dock-right]/vdt:border-l group-[.is-open]/vdt:flex',
  header: 'vdt-header h-[32px] box-border flex items-center justify-between gap-[8px] px-[8px] bg-[#10121c] border-b border-solid border-white/[0.08] shrink-0 select-none',
  tabs: 'vdt-tabs flex items-center gap-[2px] overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
  tab: 'vdt-tab h-[32px] box-border px-[10px] border-0 border-b-2 border-solid border-transparent bg-transparent text-[#8f93ab] [font-family:inherit] text-[11.5px] font-semibold cursor-pointer whitespace-nowrap transition-[color,border-color] duration-120 ease-in-out hover:text-[#f4f5fa] [&.active]:text-white [&.active]:border-b-[var(--vault-accent-primary,#8b5cf6)]',
  headerActions: 'vdt-header-actions flex items-center gap-[4px] shrink-0',
  iconBtn: 'vdt-icon-btn h-[24px] box-border px-[7px] border border-solid border-transparent rounded-[5px] bg-transparent text-[#9ba0b8] [font-family:inherit] text-[11px] font-semibold cursor-pointer inline-flex items-center gap-[4px] hover:bg-white/[0.08] hover:text-white',
  subbar: 'vdt-subbar flex items-center gap-[6px] py-[5px] px-[8px] bg-[#0d0f18] border-b border-solid border-white/[0.07] shrink-0 flex-wrap',
  filterBtn: 'vdt-filter-btn h-[22px] box-border px-[8px] rounded-[5px] border border-solid border-white/[0.09] bg-transparent text-[#9397b0] text-[11px] font-semibold cursor-pointer [&.active]:bg-[rgba(var(--vault-accent-rgb,139,92,246),0.22)] [&.active]:border-[rgba(var(--vault-accent-rgb,139,92,246),0.45)] [&.active]:text-white',
  search: 'vdt-search h-[22px] box-border flex-1 min-w-[110px] max-w-[240px] px-[8px] rounded-[5px] border border-solid border-white/10 bg-[#07080d] text-[#f4f5fa] font-[var(--vault-font-mono,monospace)] text-[11px] outline-none',
  notice: 'vdt-notice p-[16px] text-[12px] leading-[1.5] text-[#9ba0b8]',
  content: 'vdt-content flex-1 min-h-0 flex flex-col overflow-hidden',
  scroll: 'vdt-scroll flex-1 min-h-0 overflow-auto font-[var(--vault-font-mono,"JetBrains_Mono",monospace)] text-[11.5px] leading-[1.5]',
  consoleRow: 'vdt-console-row flex items-start gap-[8px] py-[4px] px-[10px] border-b border-solid border-white/[0.04] whitespace-pre-wrap break-words [&.lvl-warn]:bg-[rgba(245,158,11,0.09)] [&.lvl-warn]:text-[#fde68a] [&.lvl-error]:bg-[rgba(239,68,68,0.11)] [&.lvl-error]:text-[#fca5a5] [&.lvl-input]:text-[#a78bfa] [&.lvl-result]:text-[#6ee7b7]',
  consoleTag: 'vdt-console-tag w-[16px] shrink-0 opacity-72 text-center select-none',
  consolePrompt: 'vdt-console-prompt flex items-center gap-[6px] py-[6px] px-[10px] border-t border-solid border-white/[0.09] bg-[#07080e] shrink-0',
  promptChev: 'vdt-prompt-chev font-[var(--vault-font-mono,monospace)] text-[12px] font-bold text-[#a78bfa] select-none',
  promptInput: 'vdt-prompt-input flex-1 border-0 bg-transparent text-[#f4f5fa] font-[var(--vault-font-mono,monospace)] text-[12px] outline-none',
  guardHint: 'vdt-guard-hint text-[10.5px] text-[#70758f] ml-auto',
  domNode: 'vdt-dom-node py-[2px] px-[8px] cursor-default whitespace-nowrap rounded-[4px] hover:bg-[rgba(56,189,248,0.14)]',
  domToggle: 'vdt-dom-toggle inline-block w-[14px] text-[#7a7f99] cursor-pointer select-none text-center',
  domTag: 'vdt-dom-tag text-[#7dd3fc]',
  domId: 'vdt-dom-id text-[#fcd34d]',
  domCls: 'vdt-dom-cls text-[#c4b5fd]',
  domTxt: 'vdt-dom-txt text-[#9ca3af]',
  table: 'vdt-table w-full border-collapse text-[11px] [&_th]:sticky [&_th]:top-0 [&_th]:bg-[#0f111b] [&_th]:text-left [&_th]:py-[5px] [&_th]:px-[8px] [&_th]:text-[#8489a3] [&_th]:font-semibold [&_th]:border-b [&_th]:border-solid [&_th]:border-white/[0.08] [&_th]:z-[1] [&_td]:py-[4px] [&_td]:px-[8px] [&_td]:border-b [&_td]:border-solid [&_td]:border-white/[0.04] [&_td]:text-[#d6d9e8] [&_td]:max-w-[320px] [&_td]:overflow-hidden [&_td]:text-ellipsis [&_td]:whitespace-nowrap [&_td]:tabular-nums',
  stOk: 'vdt-st-ok !text-[#6ee7b7]',
  stRedir: 'vdt-st-redir !text-[#93c5fd]',
  stErr: 'vdt-st-err !text-[#fca5a5]',
  infoBlock: 'vdt-info-block py-[10px] px-[12px] flex flex-col gap-[10px]',
  infoHead: 'vdt-info-head font-[var(--vault-font-sans,sans-serif)] text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#7f84a0] mb-[4px]',
  infoRow: 'vdt-info-row flex gap-[10px] py-[3px] border-b border-solid border-white/[0.04] break-all',
  infoK: 'vdt-info-k w-[120px] shrink-0 text-[#8c91ab]',
  infoV: 'vdt-info-v flex-1 text-[#eef0f8]'
};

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
  splitter.className = VDT_CLS.splitter;
  splitter.setAttribute('aria-label', 'Resize DevTools');

  const drawer = document.createElement('aside');
  drawer.className = VDT_CLS.drawer;
  drawer.setAttribute('aria-label', 'Vault Browser DevTools');

  const header = document.createElement('div');
  header.className = VDT_CLS.header;

  const tabBar = document.createElement('div');
  tabBar.className = VDT_CLS.tabs;

  const headerActions = document.createElement('div');
  headerActions.className = VDT_CLS.headerActions;

  const dockToggleBtn = document.createElement('button');
  dockToggleBtn.type = 'button';
  dockToggleBtn.className = VDT_CLS.iconBtn;
  dockToggleBtn.title = 'Toggle Bottom / Right dock';

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = VDT_CLS.iconBtn;
  closeBtn.title = 'Close DevTools (Alt+Shift+I)';
  closeBtn.innerHTML = getUiIconSvg('x', { size: 13 });

  headerActions.append(dockToggleBtn, closeBtn);
  header.append(tabBar, headerActions);

  const content = document.createElement('div');
  content.className = VDT_CLS.content;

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
      b.className = `${VDT_CLS.tab}${activeTabName === t.id ? ' active' : ''}`;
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
    n.className = VDT_CLS.notice;
    n.textContent = reason;
    content.appendChild(n);
  };

  const renderElementsPanel = (tab, state) => {
    const sub = document.createElement('div');
    sub.className = VDT_CLS.subbar;
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = VDT_CLS.filterBtn;
    refBtn.textContent = 'Refresh DOM';
    refBtn.addEventListener('click', () => {
      tab.bridge?.sendDevTools('devtools:dom');
    });
    const hint = document.createElement('span');
    hint.className = VDT_CLS.guardHint;
    hint.textContent = 'Hover any element to highlight it live in the page';
    sub.append(refBtn, hint);

    const scroll = document.createElement('div');
    scroll.className = VDT_CLS.scroll;
    scroll.style.padding = '6px 4px';
    scroll.addEventListener('mouseleave', () => {
      tab.bridge?.sendDevTools('devtools:highlight', { path: null });
    });

    if (!state.domTree) {
      const wait = document.createElement('div');
      wait.className = VDT_CLS.notice;
      wait.textContent = 'Loading DOM snapshot... (Click Refresh DOM if the page just loaded.)';
      scroll.appendChild(wait);
    } else {
      const renderNode = (node, depth) => {
        const pathKey = (node.path || []).join('.');
        const hasKids = Array.isArray(node.children) && node.children.length > 0;
        const collapsed = collapsedPaths.has(pathKey);

        const row = document.createElement('div');
        row.className = VDT_CLS.domNode;
        row.style.paddingLeft = `${8 + depth * 14}px`;

        const tog = document.createElement('span');
        tog.className = VDT_CLS.domToggle;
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
        openTag.className = VDT_CLS.domTag;
        openTag.textContent = `<${node.tag}`;
        row.append(tog, openTag);

        if (node.id) {
          const idSpan = document.createElement('span');
          idSpan.className = VDT_CLS.domId;
          idSpan.textContent = ` #${node.id}`;
          row.appendChild(idSpan);
        }
        if (node.cls) {
          const clsSpan = document.createElement('span');
          clsSpan.className = VDT_CLS.domCls;
          clsSpan.textContent = ` .${node.cls.replace(/\s+/g, '.')}`;
          row.appendChild(clsSpan);
        }
        const closeBracket = document.createElement('span');
        closeBracket.className = VDT_CLS.domTag;
        closeBracket.textContent = '>';
        row.appendChild(closeBracket);

        if (node.text) {
          const txtSpan = document.createElement('span');
          txtSpan.className = VDT_CLS.domTxt;
          txtSpan.textContent = ` ${node.text}`;
          row.appendChild(txtSpan);
        } else if (hasKids && collapsed) {
          const ell = document.createElement('span');
          ell.className = VDT_CLS.domTxt;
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
    sub.className = VDT_CLS.subbar;

    for (const lv of ['all', 'log', 'warn', 'error']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `${VDT_CLS.filterBtn}${consoleLevelFilter === lv ? ' active' : ''}`;
      b.textContent = lv === 'all' ? 'All' : lv.charAt(0).toUpperCase() + lv.slice(1);
      b.addEventListener('click', () => {
        consoleLevelFilter = lv;
        renderContent();
      });
      sub.appendChild(b);
    }

    const search = document.createElement('input');
    search.className = VDT_CLS.search;
    search.placeholder = 'Filter console...';
    search.value = consoleTextFilter;
    search.addEventListener('input', () => {
      consoleTextFilter = search.value;
      populateLogs();
    });

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = VDT_CLS.filterBtn;
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      state.consoleLogs = [];
      populateLogs();
    });

    const guardNote = document.createElement('span');
    guardNote.className = VDT_CLS.guardHint;
    guardNote.textContent = 'Client-only guarded eval';

    sub.append(search, clearBtn, guardNote);

    const scroll = document.createElement('div');
    scroll.className = VDT_CLS.scroll;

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
        empty.className = VDT_CLS.notice;
        empty.textContent = 'Console is empty. Type a JavaScript expression below (e.g. document.title) and press Enter.';
        scroll.appendChild(empty);
        return;
      }
      for (const entry of list) {
        const row = document.createElement('div');
        row.className = `${VDT_CLS.consoleRow} lvl-${entry.level}`;
        const tag = document.createElement('span');
        tag.className = VDT_CLS.consoleTag;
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
    promptBar.className = VDT_CLS.consolePrompt;
    const chev = document.createElement('span');
    chev.className = VDT_CLS.promptChev;
    chev.textContent = '>';
    const input = document.createElement('input');
    input.className = VDT_CLS.promptInput;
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
    sub.className = VDT_CLS.subbar;
    const search = document.createElement('input');
    search.className = VDT_CLS.search;
    search.placeholder = 'Filter requests...';
    search.value = networkTextFilter;
    search.addEventListener('input', () => {
      networkTextFilter = search.value;
      populateTable();
    });
    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = VDT_CLS.filterBtn;
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
      state.networkLogs = [];
      populateTable();
    });
    sub.append(search, clearBtn);

    const scroll = document.createElement('div');
    scroll.className = VDT_CLS.scroll;

    const populateTable = () => {
      scroll.replaceChildren();
      const q = networkTextFilter.trim().toLowerCase();
      const list = state.networkLogs.filter((r) =>
        !q || String(r.url || '').toLowerCase().includes(q) || String(r.method || '').toLowerCase().includes(q)
      );
      if (!list.length) {
        const empty = document.createElement('div');
        empty.className = VDT_CLS.notice;
        empty.textContent = 'No fetch or XHR requests captured for this tab yet.';
        scroll.appendChild(empty);
        return;
      }
      const table = document.createElement('table');
      table.className = VDT_CLS.table;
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
        tdSt.className = st >= 200 && st < 300 ? VDT_CLS.stOk : st >= 300 && st < 400 ? VDT_CLS.stRedir : VDT_CLS.stErr;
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
    sub.className = VDT_CLS.subbar;
    const subTabs = [
      { id: 'localStorage', label: 'Local Storage' },
      { id: 'sessionStorage', label: 'Session Storage' },
      { id: 'cookies', label: 'Cookies' }
    ];
    for (const st of subTabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `${VDT_CLS.filterBtn}${appStorageSubTab === st.id ? ' active' : ''}`;
      b.textContent = st.label;
      b.addEventListener('click', () => {
        appStorageSubTab = st.id;
        renderContent();
      });
      sub.appendChild(b);
    }
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = VDT_CLS.filterBtn;
    refBtn.textContent = 'Refresh';
    refBtn.addEventListener('click', () => tab.bridge?.sendDevTools('devtools:storage'));
    sub.appendChild(refBtn);

    const scroll = document.createElement('div');
    scroll.className = VDT_CLS.scroll;
    const data = state.storage ? state.storage[appStorageSubTab] : null;
    if (!state.storage) {
      const n = document.createElement('div');
      n.className = VDT_CLS.notice;
      n.textContent = 'Fetching page storage snapshot...';
      scroll.appendChild(n);
    } else if (!Array.isArray(data) || !data.length) {
      const n = document.createElement('div');
      n.className = VDT_CLS.notice;
      n.textContent = `No ${appStorageSubTab} entries found on this page.`;
      scroll.appendChild(n);
    } else {
      const table = document.createElement('table');
      table.className = VDT_CLS.table;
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
    sub.className = VDT_CLS.subbar;
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = VDT_CLS.filterBtn;
    refBtn.textContent = 'Refresh Page Info';
    refBtn.addEventListener('click', () => tab.bridge?.sendDevTools('devtools:info'));
    sub.appendChild(refBtn);

    const scroll = document.createElement('div');
    scroll.className = VDT_CLS.scroll;
    const info = state.pageInfo;
    if (!info) {
      const n = document.createElement('div');
      n.className = VDT_CLS.notice;
      n.textContent = 'Loading page sources & metadata...';
      scroll.appendChild(n);
    } else {
      const block = document.createElement('div');
      block.className = VDT_CLS.infoBlock;

      const addGroup = (title, pairs) => {
        const wrap = document.createElement('div');
        const h = document.createElement('div');
        h.className = VDT_CLS.infoHead;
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
            row.className = VDT_CLS.infoRow;
            const kEl = document.createElement('span');
            kEl.className = VDT_CLS.infoK;
            kEl.textContent = k;
            const vEl = document.createElement('span');
            vEl.className = VDT_CLS.infoV;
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
