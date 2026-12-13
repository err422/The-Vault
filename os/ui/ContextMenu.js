// os/ui/ContextMenu.js — Reusable right-click context menu
// Renders a floating menu at cursor position with items, separators,
// and nested submenus. Only one menu is visible at a time.

import { renderIconInto } from './IconRegistry.js';

const MENU_CLASS = 'vault-ctx-menu fixed z-[9000] min-w-[180px] max-w-[280px] py-1 px-0 m-0 list-none bg-[rgba(18,0,36,0.92)] backdrop-blur-[18px] backdrop-saturate-[140%] border border-solid border-white/10 rounded-[10px] shadow-[0_12px_40px_rgba(0,0,0,0.55),inset_0_0_0_1px_rgba(255,255,255,0.05)] font-sans text-[13px] text-[#e8e0f0] select-none animate-vault-ctx-in';
const SUB_CLASS = 'vault-ctx-sub hidden group-hover/ctx:block !absolute left-full -top-1';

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
    li.className = 'relative group/ctx';

    if (item.type === 'separator') {
      const sep = document.createElement('div');
      sep.className = 'vault-ctx-sep h-px my-1 mx-[10px] bg-white/10';
      li.appendChild(sep);
      ul.appendChild(li);
      continue;
    }

    const row = document.createElement('div');
    row.className = 'vault-ctx-item flex items-center gap-2 py-[6px] px-[14px] cursor-default rounded-[6px] my-px mx-1 transition-colors duration-100 hover:bg-[rgba(143,104,255,0.25)] data-[disabled=true]:opacity-[0.38] data-[disabled=true]:pointer-events-none';
    if (item.disabled) row.dataset.disabled = 'true';

    // Icon
    if (item.icon) {
      const ico = document.createElement('span');
      ico.className = 'vault-ctx-icon w-4 h-4 inline-flex items-center justify-center shrink-0 text-[#c4b5fd]';
      renderIconInto(ico, item.icon, { size: 14, variant: 'glyph' });
      row.appendChild(ico);
    }

    // Label
    const lbl = document.createElement('span');
    lbl.className = 'vault-ctx-label flex-1 whitespace-nowrap overflow-hidden text-ellipsis';
    lbl.textContent = item.label || '';
    row.appendChild(lbl);

    // Shortcut
    if (item.shortcut) {
      const sc = document.createElement('span');
      sc.className = 'vault-ctx-shortcut ml-[18px] text-[11px] opacity-50 shrink-0';
      sc.textContent = item.shortcut;
      row.appendChild(sc);
    }

    // Submenu arrow
    if (item.submenu) {
      const arrow = document.createElement('span');
      arrow.className = 'vault-ctx-arrow ml-2 text-[10px] opacity-60 shrink-0';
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
      sub.classList.add(...SUB_CLASS.split(' '));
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
