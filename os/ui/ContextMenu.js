// os/ui/ContextMenu.js — Reusable right-click context menu
// Renders a floating menu at cursor position with items, separators,
// and nested submenus. Only one menu is visible at a time.

import { renderIconInto } from './IconRegistry.js';
import './ContextMenu.css';

const MENU_CLASS = 'vault-ctx-menu';
const SUB_CLASS  = 'vault-ctx-sub';

let _activeMenu = null;

function _injectStyles() {
  // Styles are statically imported via ContextMenu.css
}

/**
 * Build a <ul> menu element from an items array.
 * @param {Array} items
 * @returns {HTMLUListElement}
 */
function _buildMenu(items) {
  const ul = document.createElement('ul');
  ul.className = MENU_CLASS;

  for (const item of items) {
    const li = document.createElement('li');

    if (item.type === 'separator') {
      const sep = document.createElement('div');
      sep.className = 'vault-ctx-sep';
      li.appendChild(sep);
      ul.appendChild(li);
      continue;
    }

    const row = document.createElement('div');
    row.className = 'vault-ctx-item';
    if (item.disabled) row.dataset.disabled = 'true';

    // Icon
    if (item.icon) {
      const ico = document.createElement('span');
      ico.className = 'vault-ctx-icon';
      renderIconInto(ico, item.icon, { size: 14, variant: 'glyph' });
      row.appendChild(ico);
    }

    // Label
    const lbl = document.createElement('span');
    lbl.className = 'vault-ctx-label';
    lbl.textContent = item.label || '';
    row.appendChild(lbl);

    // Shortcut
    if (item.shortcut) {
      const sc = document.createElement('span');
      sc.className = 'vault-ctx-shortcut';
      sc.textContent = item.shortcut;
      row.appendChild(sc);
    }

    // Submenu arrow
    if (item.submenu) {
      const arrow = document.createElement('span');
      arrow.className = 'vault-ctx-arrow';
      arrow.textContent = '▸';
      row.appendChild(arrow);
    }

    // Click action
    if (item.action && !item.disabled && !item.submenu) {
      row.addEventListener('click', (e) => {
        e.stopPropagation();
        hideContextMenu();
        if (typeof item.action === 'function') {
          item.action(item);
        } else if (typeof item.action === 'string') {
          import('../core/Store.js').then(({ default: store }) => {
            store.emit(item.action, { item });
          }).catch(() => {});
          window.dispatchEvent(new CustomEvent(item.action, { detail: item }));
        }
      });
    }

    li.appendChild(row);

    // Submenu
    if (item.submenu) {
      const sub = _buildMenu(item.submenu);
      sub.classList.add(SUB_CLASS);
      li.appendChild(sub);
    }

    ul.appendChild(li);
  }

  return ul;
}

/**
 * Show a context menu at (x, y) with the given items.
 * @param {number} x
 * @param {number} y
 * @param {Array} items
 */
export function showContextMenu(x, y, items) {
  _injectStyles();
  hideContextMenu();

  const menu = _buildMenu(items);
  document.body.appendChild(menu);
  _activeMenu = menu;

  // Measure and clamp to viewport
  const rect = menu.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let left = x;
  let top  = y;
  if (left + rect.width > vw) left = vw - rect.width - 4;
  if (top + rect.height > vh) top = vh - rect.height - 4;
  if (left < 0) left = 4;
  if (top < 0) top = 4;

  menu.style.left = left + 'px';
  menu.style.top  = top + 'px';

  // Close on outside click or Escape
  const _onClose = (e) => {
    if (e.type === 'keydown' && e.key !== 'Escape') return;

    // Pointer events inside the menu must not remove the clicked item before
    // its click handler fires. Only outside clicks should dismiss the menu.
    if (e.type === 'pointerdown' && _activeMenu?.contains(e.target)) return;

    hideContextMenu();
    document.removeEventListener('pointerdown', _onClose, true);
    document.removeEventListener('keydown', _onClose, true);
  };
  // Defer so current click doesn't immediately close
  requestAnimationFrame(() => {
    document.addEventListener('pointerdown', _onClose, true);
    document.addEventListener('keydown', _onClose, true);
  });
}

/**
 * Hide any currently visible context menu.
 */
export function hideContextMenu() {
  if (_activeMenu) {
    _activeMenu.remove();
    _activeMenu = null;
  }
}

export default { showContextMenu, hideContextMenu };
