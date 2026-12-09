/**
 * ============================================================================
 *  DesktopGrid.js — Unified Shared Grid for Desktop Icons & Desktop Widgets
 * ============================================================================
 *  Single source of truth for desktop grid geometry, cell spans, pixel-to-cell
 *  conversion, and zero-overlap occupancy tracking across both Desktop.js
 *  (app icons, shortcuts, VFS files) and DesktopWidgets.js (S / M / L widgets).
 *
 *  Every icon occupies a 1x1 cell; widgets occupy exact multi-cell spans on
 *  the same grid:
 *    - sm (Small)  -> 2x2 cells
 *    - md (Medium) -> 4x2 cells
 *    - lg (Large)  -> 4x4 cells
 * ============================================================================
 */

import settingsManager from '../core/SettingsManager.js';

export const GRID_PAD_X = 10;
export const GRID_PAD_Y = 10;

export const DESKTOP_SIZE_SPECS = {
  small:  { cellW: 78,  cellH: 88,  iconW: 74,  iconH: 84,  glyphBox: 54, tileSize: 42, surfaceSize: 22, fontSize: 10.5 },
  medium: { cellW: 94,  cellH: 108, iconW: 88,  iconH: 104, glyphBox: 68, tileSize: 54, surfaceSize: 26, fontSize: 11 },
  large:  { cellW: 114, cellH: 128, iconW: 108, iconH: 124, glyphBox: 84, tileSize: 68, surfaceSize: 32, fontSize: 12 }
};

export const WIDGET_CELL_SPANS = {
  sm: { cols: 2, rows: 2 },
  md: { cols: 4, rows: 2 },
  lg: { cols: 4, rows: 4 }
};

let _surfaceEl = null;
const _widgetRects = new Map(); // widgetId -> { col, row, colSpan, rowSpan }
const _iconRects = new Map();   // iconKey  -> { col, row, colSpan: 1, rowSpan: 1 }

export function registerDesktopGridSurface(el) {
  _surfaceEl = el || null;
}

export function getDesktopSizeSpec() {
  const sz = settingsManager.get('desktopIconSize') || 'medium';
  return DESKTOP_SIZE_SPECS[sz] || DESKTOP_SIZE_SPECS.medium;
}

export function getGridMetrics(containerEl = null) {
  const host = containerEl || _surfaceEl;
  const spec = getDesktopSizeSpec();
  const topBarH = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--vault-menubar-height'), 10) || 32;
  const dockPos = settingsManager.get('dockPosition') || 'bottom';
  const dockAutoHide = settingsManager.get('dockAutoHide') !== false;
  const fallbackW = Math.max(240, (window.innerWidth || 1280) - ((dockPos === 'left' || dockPos === 'right') ? 74 : 0));
  const fallbackH = Math.max(200, (window.innerHeight || 800) - topBarH - ((!dockAutoHide && dockPos === 'bottom') ? 72 : 14));

  const width = host?.clientWidth > 0 ? host.clientWidth : fallbackW;
  const height = host?.clientHeight > 0 ? host.clientHeight : fallbackH;

  const maxCols = Math.max(1, Math.floor(Math.max(0, width - GRID_PAD_X * 2 - spec.iconW) / spec.cellW) + 1);
  const maxRows = Math.max(1, Math.floor(Math.max(0, height - GRID_PAD_Y * 2 - spec.iconH) / spec.cellH) + 1);

  return {
    spec,
    width,
    height,
    maxCols,
    maxRows,
    gapX: Math.max(0, spec.cellW - spec.iconW),
    gapY: Math.max(0, spec.cellH - spec.iconH),
    padX: GRID_PAD_X,
    padY: GRID_PAD_Y
  };
}

export function getWidgetSpan(size, metrics = null) {
  const base = WIDGET_CELL_SPANS[size] || WIDGET_CELL_SPANS.sm;
  const m = metrics || getGridMetrics();
  return {
    colSpan: Math.max(1, Math.min(base.cols, m.maxCols)),
    rowSpan: Math.max(1, Math.min(base.rows, m.maxRows))
  };
}

export function cellRectToPixels(col, row, colSpan = 1, rowSpan = 1, metrics = null) {
  const m = metrics || getGridMetrics();
  const x = GRID_PAD_X + col * m.spec.cellW;
  const y = GRID_PAD_Y + row * m.spec.cellH;
  const w = Math.max(m.spec.iconW, colSpan * m.spec.cellW - m.gapX);
  const h = Math.max(m.spec.iconH, rowSpan * m.spec.cellH - m.gapY);
  return { x, y, w, h };
}

export function clampArea(col, row, colSpan = 1, rowSpan = 1, metrics = null) {
  const m = metrics || getGridMetrics();
  const maxCol = Math.max(0, m.maxCols - colSpan);
  const maxRow = Math.max(0, m.maxRows - rowSpan);
  return {
    col: Math.max(0, Math.min(maxCol, Math.round(col))),
    row: Math.max(0, Math.min(maxRow, Math.round(row)))
  };
}

export function pixelsToCell(x, y, colSpan = 1, rowSpan = 1, metrics = null) {
  const m = metrics || getGridMetrics();
  const rawCol = Math.round((x - GRID_PAD_X) / m.spec.cellW);
  const rawRow = Math.round((y - GRID_PAD_Y) / m.spec.cellH);
  return clampArea(rawCol, rawRow, colSpan, rowSpan, m);
}

export function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return !(
    a.col + a.colSpan <= b.col ||
    b.col + b.colSpan <= a.col ||
    a.row + a.rowSpan <= b.row ||
    b.row + b.rowSpan <= a.row
  );
}

export function pixelRectsOverlap(a, b, margin = 0) {
  if (!a || !b) return false;
  return !(
    a.x + a.w + margin <= b.x ||
    b.x + b.w + margin <= a.x ||
    a.y + a.h + margin <= b.y ||
    b.y + b.h + margin <= a.y
  );
}

export function setWidgetRects(rectMap) {
  _widgetRects.clear();
  if (!rectMap) return;
  const entries = rectMap instanceof Map ? rectMap.entries() : Object.entries(rectMap);
  for (const [id, rect] of entries) {
    if (!rect) continue;
    _widgetRects.set(id, {
      col: rect.col,
      row: rect.row,
      colSpan: rect.colSpan,
      rowSpan: rect.rowSpan
    });
  }
}

export function getWidgetRects() {
  return _widgetRects;
}

export function setIconRects(rectMap) {
  _iconRects.clear();
  if (!rectMap) return;
  const entries = rectMap instanceof Map ? rectMap.entries() : Object.entries(rectMap);
  for (const [key, pos] of entries) {
    if (!pos || pos.free) continue;
    if (!Number.isFinite(pos.col) || !Number.isFinite(pos.row)) continue;
    _iconRects.set(key, {
      col: Math.round(pos.col),
      row: Math.round(pos.row),
      colSpan: 1,
      rowSpan: 1
    });
  }
}

export function getIconRects() {
  return _iconRects;
}

export function isWidgetOccupiedAt(col, row, colSpan = 1, rowSpan = 1, ignoreWidgetId = null, customWidgetRects = null) {
  const probe = { col, row, colSpan, rowSpan };
  const source = customWidgetRects || _widgetRects;
  for (const [id, rect] of source.entries()) {
    if (id === ignoreWidgetId) continue;
    if (rectsOverlap(probe, rect)) return true;
  }
  return false;
}

export function isIconOccupiedAt(col, row, colSpan = 1, rowSpan = 1, ignoreIconKey = null, customIconRects = null) {
  const probe = { col, row, colSpan, rowSpan };
  const source = customIconRects || _iconRects;
  for (const [key, rect] of source.entries()) {
    if (key === ignoreIconKey) continue;
    if (rectsOverlap(probe, rect)) return true;
  }
  return false;
}

export function isAreaFree(col, row, colSpan = 1, rowSpan = 1, options = {}) {
  const {
    ignoreIconKey = null,
    ignoreWidgetId = null,
    ignoreIcons = false,
    ignoreWidgets = false,
    metrics = null,
    customWidgetRects = null,
    customIconRects = null
  } = options;

  const m = metrics || getGridMetrics();
  if (col < 0 || row < 0 || col + colSpan > m.maxCols || row + rowSpan > m.maxRows) {
    return false;
  }
  if (!ignoreWidgets && isWidgetOccupiedAt(col, row, colSpan, rowSpan, ignoreWidgetId, customWidgetRects)) {
    return false;
  }
  if (!ignoreIcons && isIconOccupiedAt(col, row, colSpan, rowSpan, ignoreIconKey, customIconRects)) {
    return false;
  }
  return true;
}

export function findNearestFreeArea(targetCol, targetRow, colSpan = 1, rowSpan = 1, options = {}) {
  const m = options.metrics || getGridMetrics();
  const clamped = clampArea(targetCol, targetRow, colSpan, rowSpan, m);

  if (isAreaFree(clamped.col, clamped.row, colSpan, rowSpan, { ...options, metrics: m })) {
    return clamped;
  }

  const maxCol = Math.max(0, m.maxCols - colSpan);
  const maxRow = Math.max(0, m.maxRows - rowSpan);
  const maxRadius = Math.max(m.maxCols, m.maxRows);
  const preferRight = Boolean(options.preferRight);

  for (let radius = 1; radius <= maxRadius; radius++) {
    const candidates = [];
    for (let dc = -radius; dc <= radius; dc++) {
      for (let dr = -radius; dr <= radius; dr++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== radius) continue;
        const col = clamped.col + dc;
        const row = clamped.row + dr;
        if (col < 0 || col > maxCol || row < 0 || row > maxRow) continue;
        candidates.push({
          col,
          row,
          distance: dc * dc + dr * dr
        });
      }
    }
    candidates.sort((a, b) => (
      a.distance - b.distance ||
      a.row - b.row ||
      (preferRight ? b.col - a.col : a.col - b.col)
    ));
    const found = candidates.find(({ col, row }) => (
      isAreaFree(col, row, colSpan, rowSpan, { ...options, metrics: m })
    ));
    if (found) return { col: found.col, row: found.row };
  }

  return null;
}

/**
 * Checks whether placing a widget at `candidateRect` would leave enough open
 * grid cells for every displaced icon to relocate cleanly without overlapping
 * any widget or any other icon.
 */
export function canDisplaceIconsForWidget(candidateRect, ignoreWidgetId = null, metrics = null) {
  const m = metrics || getGridMetrics();
  if (
    candidateRect.col < 0 ||
    candidateRect.row < 0 ||
    candidateRect.col + candidateRect.colSpan > m.maxCols ||
    candidateRect.row + candidateRect.rowSpan > m.maxRows
  ) {
    return false;
  }

  // Must NEVER overlap another widget
  if (isWidgetOccupiedAt(candidateRect.col, candidateRect.row, candidateRect.colSpan, candidateRect.rowSpan, ignoreWidgetId)) {
    return false;
  }

  // Build simulated widget map with candidateRect applied
  const simWidgets = new Map();
  for (const [id, rect] of _widgetRects.entries()) {
    if (id === ignoreWidgetId) continue;
    simWidgets.set(id, rect);
  }
  simWidgets.set(ignoreWidgetId || '__candidate__', candidateRect);

  const simIcons = new Map();
  const displaced = [];
  for (const [key, rect] of _iconRects.entries()) {
    if (rectsOverlap(rect, candidateRect)) {
      displaced.push({ key, rect });
    } else {
      simIcons.set(key, rect);
    }
  }

  for (const item of displaced) {
    const next = findNearestFreeArea(item.rect.col, item.rect.row, 1, 1, {
      metrics: m,
      customWidgetRects: simWidgets,
      customIconRects: simIcons
    });
    if (!next) return false;
    simIcons.set(item.key, { col: next.col, row: next.row, colSpan: 1, rowSpan: 1 });
  }

  return true;
}

export function doesPixelBoxHitWidget(x, y, w, h, metrics = null) {
  const m = metrics || getGridMetrics();
  const probe = { x, y, w, h };
  for (const rect of _widgetRects.values()) {
    const px = cellRectToPixels(rect.col, rect.row, rect.colSpan, rect.rowSpan, m);
    if (pixelRectsOverlap(probe, px, 2)) return true;
  }
  return false;
}
