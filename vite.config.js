import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const STATIC_COPY_ENTRIES = [
  'Data',
  'src/assets',
  '404.html',
  'launcher.html',
  'ugs.html',
  'terms.html',
  'drive.html',
  'Ads.txt',
  'CNAME',
  '_headers'
];

function vaultStaticAssetsPlugin() {
  return {
    name: 'vault-static-assets',
    closeBundle() {
      const outDir = path.join(ROOT_DIR, 'dist');
      if (!fs.existsSync(outDir)) return;

      for (const relPath of STATIC_COPY_ENTRIES) {
        const srcPath = path.join(ROOT_DIR, relPath);
        if (!fs.existsSync(srcPath)) continue;
        const destPath = path.join(outDir, relPath);
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        fs.cpSync(srcPath, destPath, {
          recursive: true,
          filter: (source) => !path.basename(source).startsWith('.')
        });
      }

      // Prevent GitHub Pages Jekyll processing on built assets
      fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
    }
  };
}

export default defineConfig({
  root: ROOT_DIR,
  publicDir: false,
  base: './',
  plugins: [tailwindcss(), vaultStaticAssetsPlugin()],
  server: {
    hmr: false
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    cssCodeSplit: true,
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: path.join(ROOT_DIR, 'index.html')
    }
  }
});
