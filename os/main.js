/**
 * @fileoverview Primary Vite entry point for VaultOS.
 * Imports base global stylesheets, initializes modernized shared services,
 * and launches the VaultOS Kernel with resilient error recovery.
 * @module os/main
 */

import './shared/perfProbe.js';
import './styles/index.css';
import { bootSharedServices } from './shared/bootShared.js';

if (window.location.hostname === '127.0.0.1') {
  window.location.replace(window.location.href.replace('//127.0.0.1:', '//localhost:'));
}

// Auto-recover once when a new deploy invalidates lazy chunk hashes on an open tab.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'vault_preload_reload_at';
    const last = Number(sessionStorage.getItem(key) || 0);
    if (Date.now() - last > 15_000) {
      sessionStorage.setItem(key, String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

try {
  localStorage.removeItem('vault_view_mode');
} catch {}

bootSharedServices();

async function startVaultOS() {
  try {
    const { boot } = await import('./core/Kernel.js');
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => boot(), { once: true });
    } else {
      await boot();
    }
  } catch (error) {
    console.error('[WebOS] Startup failed:', error);
    const terminal = document.getElementById('boot-terminal-output');
    const prompt = document.getElementById('boot-prompt-bar');
    if (terminal) {
      terminal.innerHTML = '';
      const heading = document.createElement('div');
      heading.className = 'vb-boot-error-heading';
      heading.textContent = 'WEBOS STARTUP FAILED';

      const detail = document.createElement('pre');
      detail.className = 'vb-boot-error-detail';
      detail.textContent = error?.stack || error?.message || String(error);

      const retryBtn = document.createElement('button');
      retryBtn.type = 'button';
      retryBtn.className = 'vb-boot-retry-btn';
      retryBtn.textContent = 'Retry Startup';
      retryBtn.addEventListener('click', () => window.location.reload());

      terminal.append(heading, detail, retryBtn);
    }
    if (prompt) {
      prompt.textContent = 'Startup error shown above — click Retry Startup or reload.';
      prompt.classList.add('is-error');
    }
  }
}

startVaultOS();
