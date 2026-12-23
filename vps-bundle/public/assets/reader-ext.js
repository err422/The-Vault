(() => {
  'use strict';

  const session = window.__cpSessionInit;
  try {
    delete window.__cpSessionInit;
  } catch {
    window.__cpSessionInit = null;
  }
  if (!session || !session.parentWindow) return;

  const { channel, parentWindow, parentOrigin, replyOrigin } = session;
  let frame = null;
  let pendingUrl = null;
  let activeShortcutSet = new Set([
    'alt+space',
    'f3',
    'alt+m',
    'ctrl+alt+arrowleft',
    'ctrl+alt+arrowright',
    'alt+1', 'alt+2', 'alt+3', 'alt+4', 'alt+5', 'alt+6',
    'alt+`',
    'alt+tab',
    'alt+enter',
    'alt+shift+q',
    'alt+t',
    'alt+w',
    'alt+shift+i',
    'alt+shift+l',
    'alt+shift+s',
    'ctrl+alt+shift+d'
  ]);
  const evalTimestamps = [];
  let highlightEl = null;

  function notify(payload) {
    try {
      parentWindow.postMessage(Object.assign({ channel }, payload), replyOrigin);
    } catch {}
  }

  function validateHttpUrl(raw) {
    let parsed;
    try {
      parsed = new URL(String(raw || ''));
    } catch {
      return null;
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.href;
  }

  function navigateTo(rawUrl) {
    const href = validateHttpUrl(rawUrl);
    if (!href) return;
    if (frame) {
      frame.go(href);
    } else {
      pendingUrl = href;
    }
  }

  // ---- Safe Value Serializer (depth <= 4, <= 8 KB, cycle-safe) -------------
  function safeSerialize(val, depth = 0, seen = null) {
    if (val === null) return 'null';
    if (val === undefined) return 'undefined';
    const t = typeof val;
    if (t === 'string') return val.length > 1000 ? val.slice(0, 1000) + '…' : val;
    if (t === 'number' || t === 'boolean' || t === 'bigint') return String(val);
    if (t === 'symbol') return String(val);
    if (t === 'function') return `[Function ${val.name || 'anonymous'}]`;
    if (val instanceof Error) return `${val.name}: ${val.message}`;
    if (depth >= 4) return Array.isArray(val) ? `[Array(${val.length})]` : '[Object]';

    const visited = seen || new WeakSet();
    if (t === 'object') {
      if (visited.has(val)) return '[Circular]';
      visited.add(val);
      try {
        if (val.nodeType === 1 && val.tagName) {
          const idPart = val.id ? `#${val.id}` : '';
          const clsPart = typeof val.className === 'string' && val.className.trim()
            ? '.' + val.className.trim().split(/\s+/).slice(0, 2).join('.')
            : '';
          return `<${val.tagName.toLowerCase()}${idPart}${clsPart}>`;
        }
        if (Array.isArray(val)) {
          const items = val.slice(0, 30).map((item) => safeSerialize(item, depth + 1, visited));
          const suffix = val.length > 30 ? `, …+${val.length - 30}` : '';
          return `[${items.join(', ')}${suffix}]`;
        }
        const keys = Object.keys(val).slice(0, 30);
        const parts = keys.map((k) => `${k}: ${safeSerialize(val[k], depth + 1, visited)}`);
        return `{${parts.join(', ')}}`;
      } catch {
        return '[Unserializable Object]';
      }
    }
    return String(val);
  }

  function formatArgs(args) {
    const out = [];
    let totalLen = 0;
    for (let i = 0; i < args.length && i < 12; i++) {
      const s = safeSerialize(args[i]);
      totalLen += s.length;
      out.push(s);
      if (totalLen > 6000) {
        out.push('…(truncated)');
        break;
      }
    }
    const joined = out.join(' ');
    return joined.length > 8192 ? joined.slice(0, 8192) + '…' : joined;
  }

  // ---- Cross-Iframe Shortcut Normalization & Relay -------------------------
  const MOD_KEYS = new Set(['Control', 'Alt', 'Shift', 'Meta', 'OS']);
  function eventToCombo(e) {
    let key = typeof e.key === 'string' ? e.key : '';
    const code = typeof e.code === 'string' ? e.code : '';
    if (!key || MOD_KEYS.has(key)) return '';
    if (key === ' ' || code === 'Space') key = 'Space';
    else if (code === 'Backquote' || key === '`') key = '`';
    else if (key.length === 1) key = key.toUpperCase();
    else if (key === 'Esc') key = 'Escape';
    const parts = [];
    if (e.ctrlKey) parts.push('Ctrl');
    if (e.altKey) parts.push('Alt');
    if (e.shiftKey && key !== '`' && key !== '~') parts.push('Shift');
    if (e.metaKey) parts.push('Meta');
    parts.push(key);
    return parts.join('+').toLowerCase();
  }

  function isEditableTarget(target) {
    if (!target || typeof target !== 'object') return false;
    const tag = String(target.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || Boolean(target.isContentEditable);
  }

  function handleRelayedKey(e, type) {
    const combo = eventToCombo(e);
    const isModifierCombo = Boolean(e.altKey || e.ctrlKey || e.metaKey);
    const isSpecialKey = e.key === 'Escape' || /^F\d{1,2}$/.test(String(e.key || ''));
    const isRegistered = combo && activeShortcutSet.has(combo);

    if (!isModifierCombo && !isSpecialKey && !isRegistered) return;

    const inEditable = isEditableTarget(e.target);
    if (type === 'keydown' && isRegistered && (!inEditable || isModifierCombo || isSpecialKey)) {
      try { e.preventDefault(); } catch {}
    }

    notify({
      step: 'keyrelay',
      type,
      key: typeof e.key === 'string' ? e.key : '',
      code: typeof e.code === 'string' ? e.code : '',
      ctrlKey: Boolean(e.ctrlKey),
      altKey: Boolean(e.altKey),
      shiftKey: Boolean(e.shiftKey),
      metaKey: Boolean(e.metaKey),
      repeat: Boolean(e.repeat),
      inEditable
    });
  }

  window.addEventListener('keydown', (e) => handleRelayedKey(e, 'keydown'), true);
  window.addEventListener('keyup', (e) => handleRelayedKey(e, 'keyup'), true);

  // ---- DevTools Hooks Inside Proxied Content Window ------------------------
  const HOOKED_FLAG = '__vaultDevToolsHookedV1';
  let netCounter = 0;

  function attachInnerWindowHooks(win) {
    if (!win) return;
    try {
      if (win[HOOKED_FLAG]) return;
      win[HOOKED_FLAG] = true;

      // 1. Key relay inside the proxied page
      win.addEventListener('keydown', (e) => handleRelayedKey(e, 'keydown'), true);
      win.addEventListener('keyup', (e) => handleRelayedKey(e, 'keyup'), true);

      // 2. Console interception
      const levels = ['log', 'info', 'warn', 'error', 'debug'];
      if (win.console) {
        for (const lvl of levels) {
          const orig = typeof win.console[lvl] === 'function' ? win.console[lvl].bind(win.console) : null;
          win.console[lvl] = function (...args) {
            try {
              notify({
                step: 'devtools:console',
                level: lvl,
                text: formatArgs(args),
                ts: Date.now()
              });
            } catch {}
            if (orig) return orig(...args);
          };
        }
        const origClear = typeof win.console.clear === 'function' ? win.console.clear.bind(win.console) : null;
        win.console.clear = function () {
          notify({ step: 'devtools:console', level: 'clear', text: '', ts: Date.now() });
          if (origClear) return origClear();
        };
      }

      // 3. Uncaught errors & rejections
      win.addEventListener('error', (ev) => {
        notify({
          step: 'devtools:console',
          level: 'error',
          text: `${ev.message || 'Script error'}${ev.filename ? ` (${ev.filename}:${ev.lineno || 0})` : ''}`,
          ts: Date.now()
        });
      });
      win.addEventListener('unhandledrejection', (ev) => {
        notify({
          step: 'devtools:console',
          level: 'error',
          text: `Unhandled Promise Rejection: ${safeSerialize(ev.reason)}`,
          ts: Date.now()
        });
      });

      // 4. Fetch interception
      if (typeof win.fetch === 'function') {
        const origFetch = win.fetch.bind(win);
        win.fetch = function (input, init) {
          const reqId = ++netCounter;
          const started = performance.now();
          let url = '';
          let method = 'GET';
          try {
            url = typeof input === 'string' ? input : (input && input.url ? String(input.url) : String(input));
            method = (init && init.method) || (input && input.method) || 'GET';
          } catch {}
          return origFetch(input, init).then(
            (res) => {
              notify({
                step: 'devtools:network',
                id: reqId,
                url: url.slice(0, 500),
                method: String(method).toUpperCase(),
                status: res.status,
                type: 'fetch',
                durationMs: Math.round(performance.now() - started),
                ts: Date.now()
              });
              return res;
            },
            (err) => {
              notify({
                step: 'devtools:network',
                id: reqId,
                url: url.slice(0, 500),
                method: String(method).toUpperCase(),
                status: 0,
                type: 'fetch',
                error: String(err && err.message ? err.message : 'Failed'),
                durationMs: Math.round(performance.now() - started),
                ts: Date.now()
              });
              throw err;
            }
          );
        };
      }

      // 5. XMLHttpRequest interception
      if (win.XMLHttpRequest && win.XMLHttpRequest.prototype) {
        const origOpen = win.XMLHttpRequest.prototype.open;
        const origSend = win.XMLHttpRequest.prototype.send;
        win.XMLHttpRequest.prototype.open = function (method, url) {
          this.__vdtMethod = String(method || 'GET').toUpperCase();
          this.__vdtUrl = String(url || '').slice(0, 500);
          return origOpen.apply(this, arguments);
        };
        win.XMLHttpRequest.prototype.send = function () {
          const reqId = ++netCounter;
          const started = performance.now();
          const onDone = () => {
            notify({
              step: 'devtools:network',
              id: reqId,
              url: this.__vdtUrl || '',
              method: this.__vdtMethod || 'GET',
              status: this.status || 0,
              type: 'xhr',
              durationMs: Math.round(performance.now() - started),
              ts: Date.now()
            });
          };
          this.addEventListener('loadend', onDone, { once: true });
          return origSend.apply(this, arguments);
        };
      }
    } catch {
      // Inner frame not yet accessible
    }
  }

  // ---- DevTools Inspectors (DOM, Highlight, Storage, Info, Guarded Eval) ---
  function getInnerWin() {
    try { return frame && frame.frame ? frame.frame.contentWindow : null; } catch { return null; }
  }
  function getInnerDoc() {
    try { return frame && frame.frame ? frame.frame.contentDocument : null; } catch { return null; }
  }

  function snapshotDom() {
    const doc = getInnerDoc();
    if (!doc || !doc.documentElement) return null;
    let count = 0;
    const MAX_NODES = 320;
    const MAX_DEPTH = 7;

    function walk(node, depth, path) {
      if (!node || count >= MAX_NODES || depth > MAX_DEPTH) return null;
      if (node.nodeType !== 1) return null;
      count += 1;
      const tag = String(node.tagName || '').toLowerCase();
      if (tag === 'script' || tag === 'style' || tag === 'noscript') {
        return { tag, id: node.id || '', cls: '', text: '', path, childCount: 0, children: [] };
      }
      const cls = typeof node.className === 'string'
        ? node.className.trim().split(/\s+/).slice(0, 3).join(' ')
        : '';
      let text = '';
      if (node.childNodes && node.childNodes.length === 1 && node.childNodes[0].nodeType === 3) {
        text = String(node.childNodes[0].textContent || '').trim().slice(0, 90);
      }
      const children = [];
      const elChildren = node.children || [];
      for (let i = 0; i < elChildren.length && count < MAX_NODES; i++) {
        const child = walk(elChildren[i], depth + 1, path.concat(i));
        if (child) children.push(child);
      }
      return {
        tag,
        id: String(node.id || '').slice(0, 48),
        cls: cls.slice(0, 80),
        text,
        path,
        childCount: elChildren.length,
        children
      };
    }

    return walk(doc.documentElement, 0, []);
  }

  function resolveNodeByPath(doc, path) {
    if (!doc || !doc.documentElement || !Array.isArray(path)) return null;
    let cur = doc.documentElement;
    for (const idx of path) {
      if (!cur || !cur.children || idx < 0 || idx >= cur.children.length) return null;
      cur = cur.children[idx];
    }
    return cur;
  }

  function highlightDomPath(path) {
    const doc = getInnerDoc();
    if (!doc) return;
    if (!path || !Array.isArray(path)) {
      if (highlightEl && highlightEl.parentNode) highlightEl.remove();
      highlightEl = null;
      return;
    }
    const target = resolveNodeByPath(doc, path);
    if (!target || typeof target.getBoundingClientRect !== 'function') return;
    const r = target.getBoundingClientRect();
    if (!highlightEl || highlightEl.ownerDocument !== doc) {
      highlightEl = doc.createElement('div');
      highlightEl.setAttribute('data-vault-devtools-hl', '1');
      highlightEl.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;background:rgba(56,189,248,0.22);border:1.5px solid #38bdf8;box-sizing:border-box;transition:all 80ms ease;';
      (doc.body || doc.documentElement).appendChild(highlightEl);
    }
    highlightEl.style.left = `${Math.round(r.left)}px`;
    highlightEl.style.top = `${Math.round(r.top)}px`;
    highlightEl.style.width = `${Math.max(0, Math.round(r.width))}px`;
    highlightEl.style.height = `${Math.max(0, Math.round(r.height))}px`;
  }

  function snapshotStorage() {
    const win = getInnerWin();
    const doc = getInnerDoc();
    const readStore = (st) => {
      const items = [];
      if (!st) return items;
      try {
        const len = Math.min(st.length || 0, 60);
        for (let i = 0; i < len; i++) {
          const k = st.key(i);
          if (k === null) continue;
          const v = String(st.getItem(k) || '');
          items.push({ key: String(k).slice(0, 120), value: v.slice(0, 300) });
        }
      } catch {}
      return items;
    };
    const cookies = [];
    try {
      const raw = String(doc?.cookie || '').trim();
      if (raw) {
        for (const pair of raw.split(';').slice(0, 60)) {
          const eq = pair.indexOf('=');
          if (eq > 0) {
            cookies.push({
              key: pair.slice(0, eq).trim().slice(0, 120),
              value: pair.slice(eq + 1).trim().slice(0, 300)
            });
          }
        }
      }
    } catch {}
    return {
      cookies,
      localStorage: readStore(win?.localStorage),
      sessionStorage: readStore(win?.sessionStorage)
    };
  }

  function snapshotPageInfo() {
    const win = getInnerWin();
    const doc = getInnerDoc();
    const metas = [];
    const scripts = [];
    const styles = [];
    try {
      doc?.querySelectorAll('meta').forEach((m) => {
        if (metas.length >= 24) return;
        const name = m.getAttribute('name') || m.getAttribute('property') || m.getAttribute('charset');
        const content = m.getAttribute('content') || '';
        if (name) metas.push({ name: name.slice(0, 64), content: content.slice(0, 200) });
      });
      doc?.querySelectorAll('script[src]').forEach((sc) => {
        if (scripts.length < 40) scripts.push(String(sc.getAttribute('src') || '').slice(0, 240));
      });
      doc?.querySelectorAll('link[rel="stylesheet"][href]').forEach((lk) => {
        if (styles.length < 40) styles.push(String(lk.getAttribute('href') || '').slice(0, 240));
      });
    } catch {}
    return {
      title: String(doc?.title || '').slice(0, 180),
      url: String(win?.location?.href || '').slice(0, 500),
      readyState: String(doc?.readyState || 'unknown'),
      viewport: { w: win?.innerWidth || 0, h: win?.innerHeight || 0 },
      nodeCount: doc?.getElementsByTagName('*')?.length || 0,
      metas,
      scripts,
      styles
    };
  }

  // ---- Guarded Client-Only Eval (Strictly Scoped to Inner Page Window) -----
  const EVAL_BLOCKLIST = /\b(serviceWorker|BareMux|\$scramjet|__cpSessionInit|importScripts|frameElement|opener)\b|cp-reader|\/wisp\/|window\s*\.\s*(parent|top)|(?:^|[^\w$])(parent|top)\s*\.\s*postMessage|indexedDB\s*\.\s*deleteDatabase/i;

  function runGuardedEval(exprId, rawCode) {
    const code = String(rawCode || '').trim();
    if (!code) {
      notify({ step: 'devtools:eval-result', id: exprId, ok: true, output: 'undefined' });
      return;
    }
    if (code.length > 4096) {
      notify({ step: 'devtools:eval-result', id: exprId, ok: false, output: 'Blocked: Expression exceeds 4 KB safety limit.' });
      return;
    }
    const now = Date.now();
    while (evalTimestamps.length && now - evalTimestamps[0] > 5000) evalTimestamps.shift();
    if (evalTimestamps.length >= 10) {
      notify({ step: 'devtools:eval-result', id: exprId, ok: false, output: 'Rate limit reached (max 10 console evaluations per 5 seconds).' });
      return;
    }
    evalTimestamps.push(now);

    if (EVAL_BLOCKLIST.test(code)) {
      notify({
        step: 'devtools:eval-result',
        id: exprId,
        ok: false,
        output: 'Blocked by VaultOS DevTools safety guard: access to proxy internals, service workers, or host frame is restricted.'
      });
      return;
    }

    const win = getInnerWin();
    if (!win || typeof win.eval !== 'function') {
      notify({ step: 'devtools:eval-result', id: exprId, ok: false, output: 'No active proxied page available to evaluate against.' });
      return;
    }

    try {
      const result = win.eval(code);
      notify({
        step: 'devtools:eval-result',
        id: exprId,
        ok: true,
        output: safeSerialize(result)
      });
    } catch (err) {
      notify({
        step: 'devtools:eval-result',
        id: exprId,
        ok: false,
        output: `${err && err.name ? err.name : 'Error'}: ${err && err.message ? err.message : String(err)}`
      });
    }
  }

  // ---- Incoming Authenticated Messages From VaultOS Host -------------------
  window.addEventListener('message', (event) => {
    if (event.source !== parentWindow || event.origin !== parentOrigin) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || data.channel !== channel) return;

    if (data.step === 'go' && typeof data.url === 'string') {
      navigateTo(data.url);
    } else if (data.step === 'config-shortcuts' && Array.isArray(data.combos)) {
      activeShortcutSet = new Set(data.combos.map((c) => String(c || '').toLowerCase()).filter(Boolean));
    } else if (data.step === 'devtools:dom') {
      notify({ step: 'devtools:dom', tree: snapshotDom() });
    } else if (data.step === 'devtools:highlight') {
      highlightDomPath(data.path || null);
    } else if (data.step === 'devtools:storage') {
      notify({ step: 'devtools:storage', storage: snapshotStorage() });
    } else if (data.step === 'devtools:info') {
      notify({ step: 'devtools:info', info: snapshotPageInfo() });
    } else if (data.step === 'devtools:eval') {
      runGuardedEval(data.id || Date.now(), data.code);
    }
  });

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Failed to load ' + src));
      document.head.appendChild(s);
    });
  }

  async function resetStorage() {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    if (indexedDB.databases) {
      const dbs = await indexedDB.databases();
      await Promise.all(
        dbs.map(
          (d) =>
            new Promise((resolve) => {
              const req = indexedDB.deleteDatabase(d.name);
              req.onsuccess = req.onerror = req.onblocked = () => resolve();
            })
        )
      );
    }
  }

  function mountViewerShell() {
    const blogRoot = document.getElementById('commonplace-root');
    if (blogRoot) blogRoot.style.display = 'none';

    document.documentElement.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#0b0a10;';
    document.body.style.cssText = 'margin:0;height:100%;overflow:hidden;background:#0b0a10;color:#d8d4e8;font:13px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;';

    const status = document.createElement('div');
    status.id = 'reader-status';
    status.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;text-align:center;padding:20px;z-index:10;background:#0b0a10;color:#d8d4e8;';
    status.textContent = 'Preparing viewer…';
    document.body.appendChild(status);
    return status;
  }

  (async function startViewer() {
    const status = mountViewerShell();
    try {
      await loadScript('/scram/scramjet.all.js');
      await loadScript('/baremux/index.js');

      const { ScramjetController } = window.$scramjetLoadController();
      const scramjet = new ScramjetController({
        files: {
          wasm: '/scram/scramjet.wasm.wasm',
          all: '/scram/scramjet.all.js',
          sync: '/scram/scramjet.sync.js'
        }
      });
      const initDone = scramjet.init();

      await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      await navigator.serviceWorker.ready;
      await initDone;

      const connection = new window.BareMux.BareMuxConnection('/baremux/worker.js');
      const wispUrl = (location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host + '/wisp/';
      if ((await connection.getTransport()) !== '/libcurl/index.mjs') {
        await connection.setTransport('/libcurl/index.mjs', [{ websocket: wispUrl }]);
        await new Promise((r) => setTimeout(r, 350));
      }

      frame = scramjet.createFrame();
      frame.frame.id = 'reader-canvas';
      frame.frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#ffffff;';
      frame.frame.allow = 'autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture';
      frame.frame.allowFullscreen = true;
      frame.frame.addEventListener('load', () => {
        attachInnerWindowHooks(getInnerWin());
      });
      document.body.appendChild(frame.frame);

      frame.addEventListener('urlchange', (e) => {
        attachInnerWindowHooks(getInnerWin());
        if (!e || !e.url) return;
        let title = '';
        try {
          title = frame.frame.contentDocument?.title || '';
        } catch {}
        notify({ step: 'urlchange', url: e.url, title });
      });

      status.remove();
      notify({ step: 'ready' });
      if (pendingUrl) {
        const next = pendingUrl;
        pendingUrl = null;
        frame.go(next);
      }
    } catch (err) {
      let retried = false;
      try {
        retried = sessionStorage.getItem('cp-cache-reset') === '1';
      } catch {}
      if (!retried && err && err.name === 'NotFoundError') {
        try {
          sessionStorage.setItem('cp-cache-reset', '1');
        } catch {}
        status.textContent = 'Repairing local viewer cache…';
        try {
          await resetStorage();
        } catch {}
        location.reload();
        return;
      }
      status.textContent = 'Unable to load content.';
      notify({ step: 'error', message: String(err && err.message ? err.message : err) });
    }
  })();
})();
