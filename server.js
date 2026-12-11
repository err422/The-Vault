const express = require('express');
const path = require('path');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = __dirname;

const BLOCKED_FILES = new Set([
  '/server.js',
  '/package.json',
  '/package-lock.json',
  '/database.rules.json',
  '/_headers',
  '/vercel.json'
]);

app.disable('x-powered-by');

// Block dotfiles, node_modules, and server/config files from static access.
app.use((req, res, next) => {
  const reqPath = req.path || '/';
  if (
    BLOCKED_FILES.has(reqPath) ||
    reqPath.startsWith('/node_modules') ||
    reqPath.startsWith('/vps-bundle') ||
    reqPath.startsWith('/scripts') ||
    reqPath.startsWith('/dist') ||
    reqPath.split('/').some((seg) => seg.startsWith('.'))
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

app.use(express.static(ROOT_DIR, {
  dotfiles: 'ignore',
  index: 'index.html',
  setHeaders: (res, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === '.js' || ext === '.css' || ext === '.html') {
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
    }
  }
}));

app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).end();
  }
  const ext = path.extname(req.path).toLowerCase();
  // Missing JS/CSS/image/font assets should stay raw 404 (never return HTML for a script!)
  if (ext && ext !== '.html') {
    return res.status(404).end();
  }
  return res.status(404).sendFile(path.join(ROOT_DIR, '404.html'));
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`The Vault dev server listening on http://0.0.0.0:${PORT}`);
});

// Prevent 5s Node keep-alive races behind reverse proxies when loading 70+ ES modules concurrently.
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
