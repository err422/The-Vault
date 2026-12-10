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

  window.addEventListener('message', (event) => {
    if (event.source !== parentWindow || event.origin !== parentOrigin) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || data.channel !== channel) return;
    if (data.step === 'go' && typeof data.url === 'string') {
      navigateTo(data.url);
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
      }

      frame = scramjet.createFrame();
      frame.frame.id = 'reader-canvas';
      frame.frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#ffffff;';
      frame.frame.allow = 'autoplay; fullscreen; clipboard-write; encrypted-media; picture-in-picture';
      frame.frame.allowFullscreen = true;
      document.body.appendChild(frame.frame);

      frame.addEventListener('urlchange', (e) => {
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
