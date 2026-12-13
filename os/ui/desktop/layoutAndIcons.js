/**
 * ============================================================================
 *  Desktop.js — Main Desktop Surface (Real Icon Sizing + Freeform / Grid)
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Before today, "Desktop Icon Size" and "Snap Icons to Grid" in Settings
 *  were literally decorative museum pieces. Now:
 *   - Switching Small / Medium / Large immediately resizes tiles, artwork,
 *     labels, and grid cell math.
 *   - Turning Snap Icons to Grid OFF lets you drop icons anywhere to the exact
 *     pixel, and "Tidy Up Icons" (Settings or right-click) snaps the chaos
 *     back into neat columns.
 * ============================================================================
 */

import Store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import soundEngine from '../../core/SoundEngine.js';
import AppRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import virtualFS from '../../core/VirtualFS.js';
import { showContextMenu } from '../ContextMenu.js';
import { maybeTriggerChaos } from '../../core/VaultChaos.js';
import { renderIconInto, isAppIconKey, getCrownSvg, getUiIconSvg } from '../IconRegistry.js';
import ambientWallpaperEngine from '../AmbientWallpaperEngine.js';
import liveWallpaperEngine from '../LiveWallpaperEngine.js';
import backgroundVisualizerEngine from '../BackgroundVisualizerEngine.js';
import desktopWidgets from '../DesktopWidgets.js';
import { getLoadingQuip } from '../LoadingQuips.js';
import {
  GRID_PAD_X,
  GRID_PAD_Y,
  registerDesktopGridSurface,
  getDesktopSizeSpec,
  getGridMetrics,
  cellRectToPixels,
  clampArea,
  setIconRects,
  isWidgetOccupiedAt,
  doesPixelBoxHitWidget
} from '../DesktopGrid.js';

import {
  _getSizeSpec,
  LAYOUT_STORAGE_KEY,
  DRAG_THRESHOLD,
  dState,
} from './state.js';
import {
  _getVisibleDesktopIcons,
  _iconKey,
  _launchDesktopShortcut,
  _removeCustomShortcut,
  _showShortcutDialog,
} from './greetingAndShortcuts.js';

function _getMaxCols() {
  return getGridMetrics(dState._iconGrid).maxCols;
}

function _getMaxRows() {
  return getGridMetrics(dState._iconGrid).maxRows;
}

function _clampCell(col, row) {
  return clampArea(col, row, 1, 1, getGridMetrics(dState._iconGrid));
}

function _isCellOccupied(col, row, ignoreKey = null) {
  if (isWidgetOccupiedAt(col, row, 1, 1)) return true;
  return Object.entries(dState._iconPositions).some(
    ([id, pos]) => id !== ignoreKey && pos && !pos.free && pos.col === col && pos.row === row
  );
}

export function _findNearestFreeCell(targetCol, targetRow, ignoreKey = null) {
  const target = _clampCell(targetCol, targetRow);
  if (!_isCellOccupied(target.col, target.row, ignoreKey)) return target;

  const maxCols = _getMaxCols();
  const maxRows = _getMaxRows();
  const maxRadius = Math.max(maxCols, maxRows);

  for (let radius = 1; radius <= maxRadius; radius++) {
    const candidates = [];
    for (let dc = -radius; dc <= radius; dc++) {
      for (let dr = -radius; dr <= radius; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue;
        const col = target.col + dc;
        const row = target.row + dr;
        if (col < 0 || col >= maxCols || row < 0 || row >= maxRows) continue;
        candidates.push({ col, row, distance: (col - target.col) ** 2 + (row - target.row) ** 2 });
      }
    }
    candidates.sort((a, b) => a.distance - b.distance || a.row - b.row || a.col - b.col);
    const free = candidates.find(({ col, row }) => !_isCellOccupied(col, row, ignoreKey));
    if (free) return { col: free.col, row: free.row };
  }
  return target;
}

function _gridToPixels(col, row) {
  const px = cellRectToPixels(col, row, 1, 1, getGridMetrics(dState._iconGrid));
  return { x: px.x, y: px.y };
}

function _positionToPixels(pos) {
  const metrics = getGridMetrics(dState._iconGrid);
  const spec = metrics.spec;
  const maxX = Math.max(0, metrics.width - spec.iconW);
  const maxY = Math.max(0, metrics.height - spec.iconH);
  if (pos && pos.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
    return {
      x: Math.max(0, Math.min(maxX, Math.round(pos.x))),
      y: Math.max(0, Math.min(maxY, Math.round(pos.y)))
    };
  }
  return _gridToPixels(pos?.col ?? 0, pos?.row ?? 0);
}

export function _syncIconOccupancy() {
  setIconRects(dState._iconPositions);
}

export function _saveLayout() {
  _syncIconOccupancy();
  try {
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(dState._iconPositions));
  } catch (err) {
    console.warn('[Desktop] Failed to save icon layout:', err);
  }
}

function _showDropGhost(col, row) {
  if (!dState._dropGhost) return;
  const px = cellRectToPixels(col, row, 1, 1, getGridMetrics(dState._iconGrid));
  dState._dropGhost.style.left = `${px.x}px`;
  dState._dropGhost.style.top = `${px.y}px`;
  dState._dropGhost.style.width = `${px.w}px`;
  dState._dropGhost.style.height = `${px.h}px`;
  dState._dropGhost.classList.add('is-visible');
}

function _hideDropGhost() {
  dState._dropGhost?.classList.remove('is-visible');
}

export function _relocateConflictingIcons() {
  if (!dState._iconGrid) return;
  const metrics = getGridMetrics(dState._iconGrid);
  const spec = metrics.spec;
  let changed = false;

  for (const [key, pos] of Object.entries(dState._iconPositions)) {
    if (!pos) continue;
    let conflicts = false;
    if (pos.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      const clamped = _positionToPixels(pos);
      conflicts = doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics);
    } else {
      const col = Number.isFinite(pos.col) ? pos.col : 0;
      const row = Number.isFinite(pos.row) ? pos.row : 0;
      conflicts = isWidgetOccupiedAt(col, row, 1, 1);
    }

    if (conflicts) {
      const next = _findNearestFreeCell(pos.col ?? 0, pos.row ?? 0, key);
      dState._iconPositions[key] = next;
      const el = dState._iconElements.get(key);
      if (el) {
        const px = _gridToPixels(next.col, next.row);
        el.style.left = `${px.x}px`;
        el.style.top = `${px.y}px`;
      }
      changed = true;
    }
  }

  _syncIconOccupancy();
  if (changed) {
    _saveLayout();
  }
}

export function _loadLayout() {
  let saved = {};
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) saved = parsed;
    }
  } catch {}

  const snapOn = settingsManager.get('snapToGrid') !== false;
  const metrics = getGridMetrics(dState._iconGrid);
  const spec = metrics.spec;
  dState._iconPositions = Object.create(null);
  const maxRows = metrics.maxRows;

  [..._getVisibleDesktopIcons(), ...dState.customShortcuts].forEach((def, index) => {
    const key = _iconKey(def);
    const existing = saved[key];
    if (!snapOn && existing && existing.free && Number.isFinite(existing.x) && Number.isFinite(existing.y)) {
      const clamped = _positionToPixels(existing);
      if (!doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics)) {
        dState._iconPositions[key] = { free: true, x: clamped.x, y: clamped.y, col: existing.col ?? 0, row: existing.row ?? 0 };
        return;
      }
    }
    if (existing && Number.isFinite(existing.col) && Number.isFinite(existing.row) && existing.col >= 0 && existing.row >= 0) {
      const cell = _clampCell(existing.col, existing.row);
      if (!_isCellOccupied(cell.col, cell.row)) {
        dState._iconPositions[key] = cell;
        return;
      }
    }
    const defaultCol = Math.floor(index / maxRows);
    const defaultRow = index % maxRows;
    dState._iconPositions[key] = _findNearestFreeCell(defaultCol, defaultRow);
  });

  _syncIconOccupancy();
}

export function _reflowLayout() {
  if (!dState._iconGrid) return;
  const previous = dState._iconPositions;
  const snapOn = settingsManager.get('snapToGrid') !== false;
  const metrics = getGridMetrics(dState._iconGrid);
  const spec = metrics.spec;
  dState._iconPositions = Object.create(null);

  for (const def of [..._getVisibleDesktopIcons(), ...dState.customShortcuts]) {
    const key = _iconKey(def);
    const pos = previous[key];
    if (!snapOn && pos?.free && Number.isFinite(pos.x) && Number.isFinite(pos.y)) {
      const clamped = _positionToPixels(pos);
      if (!doesPixelBoxHitWidget(clamped.x, clamped.y, spec.iconW, spec.iconH, metrics)) {
        dState._iconPositions[key] = { free: true, x: clamped.x, y: clamped.y, col: pos.col ?? 0, row: pos.row ?? 0 };
        continue;
      }
    }
    const cell = _findNearestFreeCell(pos?.col ?? 0, pos?.row ?? 0);
    dState._iconPositions[key] = cell;
  }
  _renderIcons();
  _saveLayout();
}

export function tidyUpLayout() {
  const maxRows = _getMaxRows();
  dState._iconPositions = Object.create(null);
  const items = [..._getVisibleDesktopIcons(), ...dState.customShortcuts];
  items.forEach((def, index) => {
    const key = _iconKey(def);
    const col = Math.floor(index / maxRows);
    const row = index % maxRows;
    dState._iconPositions[key] = _findNearestFreeCell(col, row);
  });
  soundEngine.playSnap();
  _renderIcons();
  _saveLayout();
}

export function _resetLayout() {
  try { localStorage.removeItem(LAYOUT_STORAGE_KEY); } catch {}
  tidyUpLayout();
}

function _createIcon(def) {
  const spec = _getSizeSpec();
  const el = document.createElement('div');
  el.className = 'vault-desktop-icon absolute flex flex-col items-center justify-center gap-[4px] box-border rounded-[10px] border-[1.5px] border-solid border-transparent cursor-grab select-none touch-none [transition:left_150ms_cubic-bezier(0.2,1,0.3,1),top_150ms_cubic-bezier(0.2,1,0.3,1),background_150ms,border-color_150ms,box-shadow_150ms] hover:bg-[var(--vault-accent-soft,rgba(139,92,246,0.14))] [&.selected]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.22))] [&.selected]:border-[var(--vault-accent-border,rgba(139,92,246,0.52))] [&.dragging]:cursor-grabbing [&.dragging]:z-[50] [&.dragging]:opacity-[0.94] [&.dragging]:[transform:scale(1.04)] [&.dragging]:bg-[var(--vault-accent-soft,rgba(139,92,246,0.26))] [&.dragging]:border-[var(--vault-accent-primary,#8b5cf6)] [&.dragging]:shadow-[0_12px_28px_rgba(0,0,0,0.45)] [&.dragging]:[transition:background_150ms,border-color_150ms,box-shadow_150ms,transform_150ms]';
  el.dataset.appId = def.appId;
  el.setAttribute('role', 'button');
  el.setAttribute('aria-label', def.label);
  el.tabIndex = 0;
  el.style.width = `${spec.iconW}px`;
  el.style.height = `${spec.iconH}px`;

  const key = _iconKey(def);
  const pos = dState._iconPositions[key] || { col: 0, row: 0 };
  const pixel = _positionToPixels(pos);
  el.style.left = `${pixel.x}px`;
  el.style.top = `${pixel.y}px`;

  const glyph = document.createElement('div');
  const iconKey = def.icon || def.appId;
  const isCustomTile = !def.url && !def.vfsPath && isAppIconKey(iconKey);
  glyph.className = isCustomTile
    ? 'vault-desktop-icon__glyph flex items-center justify-center rounded-[14px] [filter:drop-shadow(0_4px_10px_rgba(0,0,0,0.4))] pointer-events-none'
    : 'vault-desktop-icon__glyph vault-desktop-icon__glyph--surface flex items-center justify-center rounded-[14px] [filter:drop-shadow(0_4px_10px_rgba(0,0,0,0.4))] pointer-events-none bg-[linear-gradient(155deg,rgba(36,30,56,0.94),rgba(16,14,26,0.96))] border border-solid border-[rgba(255,255,255,0.16)] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_14px_rgba(0,0,0,0.4)] text-[var(--vault-accent-secondary,#c4b5fd)]';
  glyph.style.width = `${isCustomTile ? spec.glyphBox : spec.tileSize}px`;
  glyph.style.height = `${isCustomTile ? spec.glyphBox : spec.tileSize}px`;
  renderIconInto(glyph, iconKey, {
    size: isCustomTile ? spec.tileSize : spec.surfaceSize,
    variant: isCustomTile ? 'tile' : 'glyph'
  });

  const label = document.createElement('div');
  label.className = 'vault-desktop-icon__label text-[#f4f4f7] text-center overflow-hidden text-ellipsis whitespace-nowrap [text-shadow:0_1px_4px_rgba(0,0,0,0.8)] pointer-events-none font-sans font-medium [[data-theme="light"]_&]:text-[#161622] [[data-theme="light"]_&]:[text-shadow:0_1px_3px_rgba(255,255,255,0.9)]';
  label.style.fontSize = `${spec.fontSize}px`;
  label.style.maxWidth = `${spec.iconW - 6}px`;
  label.textContent = def.label;
  el.append(glyph, label);

  let pointerActive = false;
  let hasMoved = false;
  let pointerId = null;
  let startPointerX = 0;
  let startPointerY = 0;
  let startIconX = pixel.x;
  let startIconY = pixel.y;

  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    _selectIcon(el);
    pointerActive = true;
    hasMoved = false;
    pointerId = e.pointerId;
    startPointerX = e.clientX;
    startPointerY = e.clientY;
    startIconX = parseFloat(el.style.left) || 0;
    startIconY = parseFloat(el.style.top) || 0;
    try { el.setPointerCapture(e.pointerId); } catch {}
  });

  el.addEventListener('pointermove', (e) => {
    if (!pointerActive || e.pointerId !== pointerId) return;
    const dx = e.clientX - startPointerX;
    const dy = e.clientY - startPointerY;
    if (!hasMoved && Math.hypot(dx, dy) >= DRAG_THRESHOLD) {
      hasMoved = true;
      el.classList.add('dragging');
    }
    if (!hasMoved) return;

    const curSpec = _getSizeSpec();
    const maxX = Math.max(0, (dState._iconGrid?.clientWidth || window.innerWidth) - curSpec.iconW);
    const maxY = Math.max(0, (dState._iconGrid?.clientHeight || window.innerHeight - 104) - curSpec.iconH);
    const nx = Math.max(0, Math.min(maxX, startIconX + dx));
    const ny = Math.max(0, Math.min(maxY, startIconY + dy));
    el.style.left = `${nx}px`;
    el.style.top = `${ny}px`;

    if (settingsManager.get('snapToGrid') !== false) {
      const rawCol = Math.round((nx - GRID_PAD_X) / curSpec.cellW);
      const rawRow = Math.round((ny - GRID_PAD_Y) / curSpec.cellH);
      const preview = _findNearestFreeCell(rawCol, rawRow, key);
      _showDropGhost(preview.col, preview.row);
    }
  });

  const finishPointer = (e, cancelled = false) => {
    if (!pointerActive || e.pointerId !== pointerId) return;
    pointerActive = false;
    const activePointerId = pointerId;
    pointerId = null;
    try {
      if (el.hasPointerCapture(activePointerId)) el.releasePointerCapture(activePointerId);
    } catch {}

    el.classList.remove('dragging');
    _hideDropGhost();
    if (!hasMoved || cancelled) {
      const committed = _positionToPixels(dState._iconPositions[key] || pos);
      el.style.left = `${committed.x}px`;
      el.style.top = `${committed.y}px`;
      return;
    }

    const metrics = getGridMetrics(dState._iconGrid);
    const curSpec = metrics.spec;
    const currentX = parseFloat(el.style.left) || 0;
    const currentY = parseFloat(el.style.top) || 0;
    const rawCol = Math.round((currentX - GRID_PAD_X) / curSpec.cellW);
    const rawRow = Math.round((currentY - GRID_PAD_Y) / curSpec.cellH);

    if (settingsManager.get('snapToGrid') === false && !doesPixelBoxHitWidget(currentX, currentY, curSpec.iconW, curSpec.iconH, metrics)) {
      // Freeform pixel placement (still never allowed to overlap widgets)
      dState._iconPositions[key] = { free: true, x: Math.round(currentX), y: Math.round(currentY), col: Math.max(0, rawCol), row: Math.max(0, rawRow) };
      _saveLayout();
      return;
    }

    const snapped = _findNearestFreeCell(rawCol, rawRow, key);
    dState._iconPositions[key] = snapped;
    const finalPixel = _gridToPixels(snapped.col, snapped.row);
    el.style.left = `${finalPixel.x}px`;
    el.style.top = `${finalPixel.y}px`;
    soundEngine.playSnap();
    _saveLayout();
  };

  el.addEventListener('pointerup', (e) => finishPointer(e, false));
  el.addEventListener('pointercancel', (e) => finishPointer(e, true));

  el.addEventListener('dblclick', (e) => {
    e.stopPropagation();
    if (hasMoved) return;
    _launchDesktopShortcut(def);
  });

  if (def.id && def.url) {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      showContextMenu(e.clientX, e.clientY, [
        { label: 'Open Website', icon: 'globe', action: () => _launchDesktopShortcut(def) },
        { type: 'separator' },
        { label: 'Remove Shortcut', icon: 'trash', action: () => _removeCustomShortcut(def.id) }
      ]);
    });
  } else if (def.appId && !def.vfsPath) {
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const items = [
        { label: `Open ${def.label}`, icon: 'external-link', action: () => AppRegistry.launch(def.appId) }
      ];
      if (def.appId === 'browser') {
        items.push({ label: 'New Incognito Window', icon: 'incognito', action: () => AppRegistry.launch('browser', { incognito: true }) });
      }
      const pinned = appPackageManager.isPinnedToDock(def.appId);
      items.push(
        { type: 'separator' },
        { label: pinned ? 'Unpin from Dock' : 'Pin to Dock', icon: 'layers', action: () => appPackageManager.togglePinToDock(def.appId) },
        { label: 'Remove from Desktop', icon: 'eye-off', action: () => appPackageManager.toggleDesktopIcon(def.appId) }
      );
      if (!appPackageManager.isProtected(def.appId)) {
        items.push({
          label: `Uninstall ${def.label}`,
          icon: 'trash',
          action: () => appPackageManager.uninstallApp(def.appId)
        });
      }
      showContextMenu(e.clientX, e.clientY, items);
    });
  }

  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      _launchDesktopShortcut(def);
    }
  });

  return el;
}

export function _selectIcon(el) {
  if (dState._selectedIcon && dState._selectedIcon !== el) dState._selectedIcon.classList.remove('selected');
  dState._selectedIcon = el;
  el.classList.add('selected');
}

export function _deselectAll() {
  if (dState._selectedIcon) {
    dState._selectedIcon.classList.remove('selected');
    dState._selectedIcon = null;
  }
}



export async function _renderIcons() {
  if (!dState._iconGrid) return;
  dState._iconGrid.textContent = '';
  dState._iconElements.clear();

  if (!dState._dropGhost) {
    dState._dropGhost = document.createElement('div');
    dState._dropGhost.className = 'vault-desktop-drop-ghost';
  }
  dState._iconGrid.appendChild(dState._dropGhost);

  let vfsItems = [];
  try {
    const list = await virtualFS.list('/Desktop');
    if (Array.isArray(list)) {
      vfsItems = list
        .filter((item) => !item.name.endsWith('.lnk'))
        .map((item) => ({
          vfsPath: item.path,
          label: item.name,
          icon: item.type === 'dir' ? 'folder' : (item.name.endsWith('.md') || item.name.endsWith('.txt') ? 'file-text' : 'file'),
          type: item.type
        }));
    }
  } catch {}

  const allIcons = [..._getVisibleDesktopIcons(), ...dState.customShortcuts, ...vfsItems];
  for (const def of allIcons) {
    const key = _iconKey(def);
    if (!dState._iconPositions[key]) {
      dState._iconPositions[key] = _findNearestFreeCell(0, 0, key);
    }
    const iconEl = _createIcon(def);
    dState._iconElements.set(key, iconEl);
    dState._iconGrid.appendChild(iconEl);
  }
  _syncIconOccupancy();
  dState._selectedIcon = null;
}
