const express = require('express');
const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const IS_PROD = process.env.NODE_ENV === 'production';

const BLOCKED_FILES = new Set([
  '/server.js',
  '/vite.config.js',
  '/package.json',
  '/package-lock.json',
  '/database.rules.json',
  '/_headers',
  '/vercel.json'
]);

const STANDALONE_HTML_PAGES = new Set([
  '/404.html',
  '/launcher.html',
  '/ugs.html',
  '/terms.html',
  '/drive.html'
]);

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Block dotfiles, node_modules, and server/config files from static access.
  app.use((req, res, next) => {
    const reqPath = req.path || '/';
    const isViteInternalAsset =
      !IS_PROD &&
      (reqPath.startsWith('/node_modules/vite/') || reqPath.startsWith('/node_modules/.vite/'));
    if (
      BLOCKED_FILES.has(reqPath) ||
      (!isViteInternalAsset && reqPath.startsWith('/node_modules')) ||
      reqPath.startsWith('/vps-bundle') ||
      reqPath.startsWith('/scripts') ||
      reqPath.startsWith('/dist') ||
      reqPath.split('/').some((seg) => seg.startsWith('.') && seg !== '.vite')
    ) {
      return res.status(404).end();
    }
    next();
  });

  // Force immediate revalidation of the self-unregistering Service Worker.
  app.get('/sw.js', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    next();
  });

  if (IS_PROD && fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR, {
      dotfiles: 'ignore',
      index: 'index.html',
      setHeaders: (res, filePath) => {
        const ext = path.extname(filePath).toLowerCase();
        if (ext === '.html') {
          res.setHeader('Cache-Control', 'no-cache, must-revalidate');
        }
      }
    }));
  } else {
    // Serve raw standalone HTML pages without Vite rewriting their inline scripts.
    app.get(Array.from(STANDALONE_HTML_PAGES), (req, res) => {
      const target = path.join(ROOT_DIR, req.path.slice(1));
      if (!fs.existsSync(target)) return res.status(404).end();
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      return res.sendFile(target);
    });

    // Serve static JSON data and media assets cleanly.
    app.use('/Data', express.static(path.join(ROOT_DIR, 'Data')));
    app.use('/src/assets', express.static(path.join(ROOT_DIR, 'src', 'assets')));

    // Mount Vite dev middleware for ES module bundling, code splitting, and CSS imports.
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      root: ROOT_DIR,
      server: {
        middlewareMode: true,
        hmr: false
      },
      appType: 'custom'
    });

    app.use(vite.middlewares);

    app.get(['/', '/index.html'], async (req, res, next) => {
      try {
        const htmlPath = path.join(ROOT_DIR, 'index.html');
        let html = fs.readFileSync(htmlPath, 'utf8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({
          'Content-Type': 'text/html',
          'Cache-Control': 'no-cache, must-revalidate'
        }).end(html);
      } catch (err) {
        vite.ssrFixStacktrace(err);
        next(err);
      }
    });

    // Fallback static serving for Ads.txt, sw.js, and legacy paths in dev.
    app.use(express.static(ROOT_DIR, {
      dotfiles: 'ignore',
      index: false
    }));
  }

  app.use((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return res.status(405).end();
    }
    const ext = path.extname(req.path).toLowerCase();
    if (ext && ext !== '.html') {
      return res.status(404).end();
    }
    const notFoundPath = IS_PROD && fs.existsSync(path.join(DIST_DIR, '404.html'))
      ? path.join(DIST_DIR, '404.html')
      : path.join(ROOT_DIR, '404.html');
    return res.status(404).sendFile(notFoundPath);
  });

  const server = app.listen(PORT, '0.0.0.0', () => {
    const mode = IS_PROD ? 'production' : 'vite-dev';
    console.log(`The Vault server (${mode}) listening on http://0.0.0.0:${PORT}`);
  });

  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
}

startServer().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
