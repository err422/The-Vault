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
  '/_headers'
]);

app.disable('x-powered-by');

// Block dotfiles, node_modules, and server/config files from static access.
app.use((req, res, next) => {
  const reqPath = req.path || '/';
  if (
    BLOCKED_FILES.has(reqPath) ||
    reqPath.startsWith('/node_modules') ||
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

app.use(express.static(ROOT_DIR, { dotfiles: 'ignore', index: 'index.html' }));

app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.status(405).end();
  }
  if (path.extname(req.path)) {
    return res.status(404).end();
  }
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`The Vault dev server listening on http://0.0.0.0:${PORT}`);
});
