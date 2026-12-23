/**
 * ============================================================================
 *  CursorTrails.js — Lightweight Cosmetic Cursor Particle Trails
 * ============================================================================
 *  Renders optional unlocked cursor particle trails from Vault Locker /
 *  Obsidian Crates while automatically honoring Reduced Motion mode.
 * ============================================================================
 * @module os/ui/CursorTrails
 */

import Store from '../core/Store.js';
import settingsManager from '../core/SettingsManager.js';
import vaultLockerService, { CURSOR_TRAILS } from '../core/cosmeticsCatalog.js';

let _initialized = false;
let _activeTrailId = 'none';
let _lastTrailTs = 0;
let _moveHandler = null;
let _unsub = null;

function _spawnTrailParticle(x, y, trailId) {
  const trail = CURSOR_TRAILS.find((t) => t.id === trailId);
  if (!trail || trail.id === 'none') return;
  const dot = document.createElement('div');
  const size = trail.id === 'prism-glint' ? 7 : 5;
  const color = trail.id === 'prism-glint'
    ? (Math.random() > 0.5 ? '#fbbf24' : '#a855f7')
    : trail.color;
  dot.className = 'pointer-events-none fixed z-[935] rounded-full transition-[transform,opacity] duration-500 ease-out';
  dot.style.left = `${x - size / 2}px`;
  dot.style.top = `${y - size / 2}px`;
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.background = color;
  dot.style.boxShadow = `0 0 8px ${color}`;
  dot.style.opacity = '0.85';
  document.body.appendChild(dot);
  requestAnimationFrame(() => {
    dot.style.opacity = '0';
    dot.style.transform = `translate(${(Math.random() - 0.5) * 14}px, ${-8 - Math.random() * 12}px) scale(0.2)`;
  });
  window.setTimeout(() => dot.remove(), 520);
}

export function init() {
  if (_initialized) return;
  _initialized = true;
  vaultLockerService.init();
  _activeTrailId = vaultLockerService.getState().equipped?.cursorTrail || 'none';

  _moveHandler = (e) => {
    if (_activeTrailId === 'none' || settingsManager.get('reducedMotion')) return;
    if (document.documentElement.getAttribute('data-decoy-active') === 'true') return;
    const now = performance.now();
    if (now - _lastTrailTs < 38) return;
    _lastTrailTs = now;
    _spawnTrailParticle(e.clientX, e.clientY, _activeTrailId);
  };
  window.addEventListener('pointermove', _moveHandler, { passive: true });

  _unsub = Store.on('cosmetics:cursorTrail', ({ trailId } = {}) => {
    _activeTrailId = trailId || 'none';
  });
}

export function destroy() {
  if (_moveHandler) window.removeEventListener('pointermove', _moveHandler);
  if (_unsub) _unsub();
  _moveHandler = null;
  _unsub = null;
  _initialized = false;
}

export default { init, destroy };
