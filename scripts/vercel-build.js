const { execFileSync } = require('node:child_process');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const viteBin = path.join(ROOT_DIR, 'node_modules', '.bin', process.platform === 'win32' ? 'vite.cmd' : 'vite');

execFileSync(viteBin, ['build'], {
  cwd: ROOT_DIR,
  stdio: 'inherit'
});
