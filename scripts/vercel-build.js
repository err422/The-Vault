const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, 'dist');

const EXCLUDED_NAMES = new Set([
  'dist',
  'node_modules',
  'scripts',
  'vps-bundle',
  'public',
  'server.js',
  'package.json',
  'package-lock.json',
  'bun.lock',
  'database.rules.json',
  '_headers',
  'vercel.json',
  'CNAME',
  'README.md'
]);

fs.rmSync(OUT_DIR, { recursive: true, force: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

const entries = fs.readdirSync(ROOT_DIR, { withFileTypes: true });
let copied = 0;

for (const entry of entries) {
  const name = entry.name;
  if (name.startsWith('.') || EXCLUDED_NAMES.has(name)) continue;

  const srcPath = path.join(ROOT_DIR, name);
  const destPath = path.join(OUT_DIR, name);
  fs.cpSync(srcPath, destPath, {
    recursive: true,
    filter: (source) => {
      const base = path.basename(source);
      return !base.startsWith('.');
    }
  });
  copied++;
}

if (!fs.existsSync(path.join(OUT_DIR, 'index.html'))) {
  console.error('[vercel-build] Missing dist/index.html after copy.');
  process.exit(1);
}

console.log(`[vercel-build] Built static output in dist/ (${copied} top-level entries).`);
