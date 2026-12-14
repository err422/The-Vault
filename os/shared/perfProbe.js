/**
 * @fileoverview Opt-in performance probe. Enable with `?perf=1` in the URL
 * (or `localStorage.vault_perf = '1'`). Tracks live listeners, intervals,
 * timeouts and rAF loops, and exposes `window.__vaultPerf()` for a snapshot.
 * Zero cost when disabled.
 * @module os/shared/perfProbe
 */

function isEnabled() {
  try {
    return new URLSearchParams(location.search).has('perf') || localStorage.getItem('vault_perf') === '1';
  } catch {
    return false;
  }
}

if (isEnabled()) {
  const intervals = new Set();
  let listeners = 0;
  let listenersAdded = 0;
  let globalListeners = 0;
  const globalByType = new Map();
  const isGlobal = (t) => t === window || t === document || t === document.documentElement || t === document.body;
  let rafCalls = 0;
  let rafWindowStart = performance.now();

  const origSetInterval = window.setInterval.bind(window);
  const origClearInterval = window.clearInterval.bind(window);
  window.setInterval = (fn, ms, ...rest) => {
    const id = origSetInterval(fn, ms, ...rest);
    intervals.add(id);
    return id;
  };
  window.clearInterval = (id) => {
    intervals.delete(id);
    origClearInterval(id);
  };

  const origRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) => {
    rafCalls += 1;
    return origRaf(cb);
  };

  const proto = EventTarget.prototype;
  const origAdd = proto.addEventListener;
  const origRemove = proto.removeEventListener;
  proto.addEventListener = function add(type, fn, opts) {
    listeners += 1;
    listenersAdded += 1;
    const global = isGlobal(this);
    if (global) {
      globalListeners += 1;
      globalByType.set(type, (globalByType.get(type) || 0) + 1);
    }
    const signal = opts && typeof opts === 'object' ? opts.signal : null;
    signal?.addEventListener?.('abort', () => {
      listeners -= 1;
      if (global) {
        globalListeners -= 1;
        globalByType.set(type, (globalByType.get(type) || 0) - 1);
      }
    }, { once: true });
    return origAdd.call(this, type, fn, opts);
  };
  proto.removeEventListener = function remove(type, fn, opts) {
    listeners -= 1;
    if (isGlobal(this)) {
      globalListeners -= 1;
      globalByType.set(type, (globalByType.get(type) || 0) - 1);
    }
    return origRemove.call(this, type, fn, opts);
  };

  window.__vaultPerf = () => {
    const now = performance.now();
    const rafPerSec = rafCalls / ((now - rafWindowStart) / 1000);
    rafCalls = 0;
    rafWindowStart = now;
    const mem = performance.memory;
    return {
      heapMB: mem ? +(mem.usedJSHeapSize / 1048576).toFixed(1) : null,
      domNodes: document.getElementsByTagName('*').length,
      liveListenersApprox: listeners,
      globalListeners,
      topGlobalTypes: [...globalByType].filter(([, n]) => n > 2).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t, n]) => `${t}:${n}`).join(' '),
      listenersAddedTotal: listenersAdded,
      activeIntervals: intervals.size,
      rafPerSec: +rafPerSec.toFixed(1),
      openWindows: document.querySelectorAll('.vault-window').length,
    };
  };
  console.info('[perfProbe] enabled — call window.__vaultPerf()');

  // Visible readout so tools without JS access can read the numbers.
  const nav = performance.getEntriesByType('navigation')[0];
  const overlay = document.createElement('pre');
  overlay.id = 'vault-perf-overlay';
  overlay.setAttribute('style', 'position:fixed;right:6px;bottom:6px;z-index:2147483647;margin:0;padding:6px 8px;font:11px/1.35 monospace;color:#0f0;background:rgba(0,0,0,.85);pointer-events:none;white-space:pre');
  const render = () => {
    if (!overlay.isConnected && document.body) document.body.appendChild(overlay);
    const s = window.__vaultPerf();
    const res = performance.getEntriesByType('resource');
    const sum = (ext) => res.filter((r) => r.name.split('?')[0].endsWith(ext)).reduce((a, r) => a + (r.decodedBodySize || 0), 0);
    const jsCount = res.filter((r) => r.name.split('?')[0].endsWith('.js')).length;
    overlay.textContent = [
      `heapMB ${s.heapMB}  dom ${s.domNodes}`,
      `listeners live ${s.liveListenersApprox} / added ${s.listenersAddedTotal}  global ${s.globalListeners}`,
      `top global: ${s.topGlobalTypes}`,
      `intervals ${s.activeIntervals}  raf/s ${s.rafPerSec}  windows ${s.openWindows}`,
      `js ${(sum('.js') / 1024).toFixed(0)}kB (${jsCount} files)  css ${(sum('.css') / 1024).toFixed(0)}kB`,
      `domContentLoaded ${nav ? nav.domContentLoadedEventEnd.toFixed(0) : '?'}ms  load ${nav ? nav.loadEventEnd.toFixed(0) : '?'}ms`,
    ].join('\n');
  };
  origSetInterval(render, 2000);
}
