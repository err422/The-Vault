/**
 * VaultOS Avatar & Call of Duty–Style Emblem Studio UI
 *
 * Theme-reactive interactive avatar creator embedded inside ProfileApp Customize
 * (and launchable anywhere in VaultOS). Supports:
 *   1. Presets & Custom Gradient Monograms
 *   2. Paste Image URL with live HTTPS validation, Zoom & Pan cropping
 *   3. Multi-Layer Call of Duty–Style Emblem Editor (16 layers, drag-to-move,
 *      rotate, scale/stretch, flip H/V, gradients, outlines, undo/redo, starter templates)
 *   4. Optional Avatar Frames with multi-size live preview (Lock Screen / Profile / Friends)
 */

import soundEngine from '../core/SoundEngine.js';
import {
  AVATAR_CATALOG,
  AVATAR_FRAMES,
  EMBLEM_STICKERS,
  EMBLEM_TEMPLATES,
  normalizeAvatarFrame,
  parseAvatarValue,
  encodeEmblem,
  encodeImageUrlAvatar,
  encodeMonogramAvatar,
  isSafeAvatarImageUrl,
  sanitizeEmblemSpec,
  renderEmblemSvg,
  getAvatarMarkup
} from './AvatarEngine.js';

const STUDIO_STYLE_ID = 'vault-avatar-studio-styles';

const QUICK_SWATCHES = [
  '#f8fafc', '#94a3b8', '#0f172a', '#ef4444', '#f97316', '#fbbf24',
  '#34d399', '#22d3ee', '#38bdf8', '#6366f1', '#a855f7', '#f472b6'
];

const MONO_PALETTES = [
  { bg1: '#8b5cf6', bg2: '#1e1b4b', fg: '#ffffff' },
  { bg1: '#38bdf8', bg2: '#0c2340', fg: '#ffffff' },
  { bg1: '#f43f5e', bg2: '#2d0b1a', fg: '#ffffff' },
  { bg1: '#10b981', bg2: '#07241e', fg: '#ffffff' },
  { bg1: '#f59e0b', bg2: '#2b1608', fg: '#ffffff' },
  { bg1: '#ec4899', bg2: '#1f0d2b', fg: '#ffffff' },
  { bg1: '#e2e8f0', bg2: '#475569', fg: '#0f172a' },
  { bg1: '#fbbf24', bg2: '#09090b', fg: '#fef08a' }
];

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

function injectStudioStyles() {
  if (document.getElementById(STUDIO_STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STUDIO_STYLE_ID;
  s.textContent = `
    .vas-root {
      display: flex;
      flex-direction: column;
      gap: 12px;
      color: var(--vault-text-primary, #f1f5f9);
      font-size: 12.5px;
    }
    .vas-root * { box-sizing: border-box; }
    .vas-mono {
      font-family: var(--vault-font-mono, ui-monospace, SFMono-Regular, Menlo, monospace);
      font-variant-numeric: tabular-nums;
    }

    /* Multi-size Live Preview Strip */
    .vas-preview-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding: 12px 14px;
      border-radius: 10px;
      background: var(--vault-input-bg, rgba(255,255,255,0.035));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
    }
    .vas-preview-sizes {
      display: flex;
      align-items: flex-end;
      gap: 16px;
    }
    .vas-preview-slot {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 5px;
    }
    .vas-preview-label {
      font-size: 10.5px;
      color: var(--vault-text-muted, #94a3b8);
    }

    /* Segmented Tabs */
    .vas-tabs {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      padding: 3px;
      border-radius: 9px;
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }
    .vas-tab {
      flex: 1;
      min-width: 92px;
      padding: 7px 10px;
      border: none;
      border-radius: 6px;
      background: transparent;
      color: var(--vault-text-secondary, #94a3b8);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
      white-space: nowrap;
    }
    .vas-tab:hover { color: var(--vault-text-primary, #fff); background: var(--vault-surface-hover, rgba(255,255,255,0.05)); }
    .vas-tab.is-active {
      background: var(--vault-accent-primary, #8b5cf6);
      color: #ffffff;
    }

    .vas-subtabs {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }
    .vas-btn {
      padding: 5px 10px;
      border-radius: 6px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.1));
      background: var(--vault-input-bg, rgba(255,255,255,0.04));
      color: var(--vault-text-secondary, #cbd5e1);
      font-size: 11.5px;
      font-weight: 500;
      cursor: pointer;
      transition: background 120ms ease, color 120ms ease, border-color 120ms ease;
      white-space: nowrap;
    }
    .vas-btn:hover { background: var(--vault-surface-hover, rgba(255,255,255,0.09)); color: var(--vault-text-primary, #fff); }
    .vas-btn.is-active {
      background: var(--vault-accent-soft, rgba(139,92,246,0.22));
      border-color: var(--vault-accent-border, rgba(139,92,246,0.5));
      color: var(--vault-accent-primary, #c4b5fd);
      font-weight: 600;
    }
    .vas-btn.is-primary {
      background: var(--vault-accent-primary, #8b5cf6);
      border-color: transparent;
      color: #ffffff;
      font-weight: 600;
    }
    .vas-btn.is-danger:hover {
      border-color: rgba(244, 63, 94, 0.5);
      color: #fb7185;
    }
    .vas-btn:disabled { opacity: 0.4; cursor: not-allowed; }

    /* Preset Grid */
    .vas-preset-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
      gap: 8px;
    }
    .vas-preset-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      padding: 6px 4px;
      border-radius: 9px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      background: var(--vault-card-bg, rgba(255,255,255,0.025));
      cursor: pointer;
      transition: transform 120ms ease, border-color 120ms ease, background 120ms ease;
      color: var(--vault-text-secondary, #cbd5e1);
    }
    .vas-preset-item:hover { transform: translateY(-1px); border-color: rgba(255,255,255,0.24); }
    .vas-preset-item.is-selected {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139,92,246,0.18));
      color: var(--vault-text-primary, #fff);
    }
    .vas-preset-name {
      font-size: 10px;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Monogram Strip & URL Box */
    .vas-section {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border-radius: 10px;
      background: var(--vault-card-bg, rgba(255,255,255,0.025));
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
    }
    .vas-sec-title {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--vault-text-muted, #94a3b8);
    }
    .vas-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
    }
    .vas-input {
      flex: 1;
      min-width: 0;
      padding: 7px 10px;
      border-radius: 7px;
      border: 1px solid var(--vault-border-default, rgba(255,255,255,0.14));
      background: var(--vault-input-bg, rgba(0,0,0,0.24));
      color: var(--vault-text-primary, #fff);
      font-size: 12.5px;
      outline: none;
    }
    .vas-input:focus { border-color: var(--vault-accent-primary, #8b5cf6); }
    .vas-slider-row {
      display: grid;
      grid-template-columns: 72px 1fr 44px;
      align-items: center;
      gap: 8px;
      font-size: 11.5px;
      color: var(--vault-text-secondary, #cbd5e1);
    }
    .vas-range {
      width: 100%;
      accent-color: var(--vault-accent-primary, #8b5cf6);
      cursor: pointer;
    }
    .vas-swatches {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      align-items: center;
    }
    .vas-swatch {
      width: 20px;
      height: 20px;
      border-radius: 5px;
      border: 1.5px solid rgba(255,255,255,0.22);
      cursor: pointer;
      padding: 0;
    }
    .vas-swatch:hover { transform: scale(1.1); }
    .vas-color-in {
      width: 26px;
      height: 24px;
      padding: 0;
      border: 1px solid rgba(255,255,255,0.2);
      border-radius: 5px;
      background: transparent;
      cursor: pointer;
    }

    /* Call of Duty Emblem Editor Workbench */
    .vas-cod-grid {
      display: grid;
      grid-template-columns: 244px minmax(0, 1fr);
      gap: 12px;
      align-items: start;
    }
    @media (max-width: 720px) {
      .vas-cod-grid { grid-template-columns: 1fr; }
    }
    .vas-canvas-col {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .vas-emblem-stage {
      width: 240px;
      height: 240px;
      border-radius: 14px;
      overflow: hidden;
      position: relative;
      border: 1.5px solid var(--vault-border-default, rgba(255,255,255,0.18));
      background: #0d0a1a;
      cursor: grab;
      touch-action: none;
      outline: none;
    }
    .vas-emblem-stage:focus { border-color: var(--vault-accent-primary, #8b5cf6); }
    .vas-emblem-stage:active { cursor: grabbing; }
    .vas-emblem-stage svg { width: 100%; height: 100%; display: block; }
    .vas-grid-overlay {
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, rgba(255,255,255,0.09) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,0.09) 1px, transparent 1px);
      background-size: 24px 24px;
    }
    .vas-grid-overlay::after {
      content: '';
      position: absolute;
      inset: 0;
      background:
        linear-gradient(to right, transparent calc(50% - 0.5px), rgba(56,189,248,0.35) 50%, transparent calc(50% + 0.5px)),
        linear-gradient(to bottom, transparent calc(50% - 0.5px), rgba(56,189,248,0.35) 50%, transparent calc(50% + 0.5px));
    }

    /* Layer Stack */
    .vas-layers {
      display: flex;
      flex-direction: column;
      gap: 4px;
      max-height: 158px;
      overflow-y: auto;
    }
    .vas-layer-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
      padding: 5px 7px;
      border-radius: 7px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.08));
      background: var(--vault-input-bg, rgba(255,255,255,0.03));
      cursor: pointer;
      font-size: 11.5px;
    }
    .vas-layer-row.is-selected {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139,92,246,0.18));
    }
    .vas-layer-dot {
      width: 11px;
      height: 11px;
      border-radius: 3px;
      border: 1px solid rgba(255,255,255,0.3);
      flex-shrink: 0;
    }
    .vas-layer-name {
      flex: 1;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vas-layer-acts { display: flex; gap: 2px; }
    .vas-mini-icon {
      border: none;
      background: rgba(255,255,255,0.06);
      color: var(--vault-text-secondary, #cbd5e1);
      border-radius: 4px;
      padding: 2px 5px;
      font-size: 10.5px;
      cursor: pointer;
    }
    .vas-mini-icon:hover { background: rgba(255,255,255,0.14); color: #fff; }

    /* Sticker Picker Grid */
    .vas-sticker-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(46px, 1fr));
      gap: 5px;
      max-height: 142px;
      overflow-y: auto;
      padding-right: 2px;
    }
    .vas-sticker-btn {
      height: 44px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 7px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      background: var(--vault-input-bg, rgba(255,255,255,0.035));
      color: var(--vault-text-primary, #f1f5f9);
      cursor: pointer;
      transition: border-color 110ms ease, background 110ms ease;
    }
    .vas-sticker-btn:hover {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139,92,246,0.18));
    }

    /* Frames Gallery */
    .vas-frames-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(126px, 1fr));
      gap: 9px;
    }
    .vas-frame-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 10px 8px;
      border-radius: 10px;
      border: 1px solid var(--vault-border-subtle, rgba(255,255,255,0.09));
      background: var(--vault-card-bg, rgba(255,255,255,0.025));
      cursor: pointer;
      color: var(--vault-text-primary, #f1f5f9);
      transition: border-color 120ms ease, background 120ms ease;
    }
    .vas-frame-card:hover { border-color: rgba(255,255,255,0.24); }
    .vas-frame-card.is-selected {
      border-color: var(--vault-accent-primary, #8b5cf6);
      background: var(--vault-accent-soft, rgba(139,92,246,0.18));
    }
    .vas-frame-title { font-size: 11.5px; font-weight: 600; }
    .vas-frame-desc { font-size: 10px; color: var(--vault-text-muted, #94a3b8); text-align: center; }
    .vas-note { font-size: 11px; color: var(--vault-text-muted, #94a3b8); }
  `;
  document.head.appendChild(s);
}

/**
 * Mounts the full Avatar & Call of Duty Emblem Studio into `containerEl`.
 */
export function mountAvatarStudio(containerEl, {
  initialAvatar = 'av_wolf',
  initialFrame = 'none',
  displayName = 'V',
  onChange = () => {}
} = {}) {
  injectStudioStyles();

  const initialParsed = parseAvatarValue(initialAvatar);
  const defaultInitials = String(displayName || 'V')
    .trim()
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 2) || 'V';

  const state = {
    avatar: initialAvatar || 'av_wolf',
    frame: normalizeAvatarFrame(initialFrame),
    previewStatus: 'online',
    tab: initialParsed.kind === 'emblem'
      ? 'emblem'
      : initialParsed.kind === 'url'
        ? 'url'
        : 'presets',
    presetFilter: 'all',
    // Monogram controls
    monoText: initialParsed.kind === 'mono' ? initialParsed.text : defaultInitials,
    monoBg1: initialParsed.kind === 'mono' ? initialParsed.bg1 : '#8b5cf6',
    monoBg2: initialParsed.kind === 'mono' ? initialParsed.bg2 : '#1e1b4b',
    monoFg: initialParsed.kind === 'mono' ? initialParsed.fg : '#ffffff',
    // Image URL controls
    urlInput: initialParsed.kind === 'url' ? initialParsed.url : '',
    urlZoom: initialParsed.kind === 'url' ? initialParsed.zoom : 1,
    urlPanX: initialParsed.kind === 'url' ? initialParsed.panX : 0,
    urlPanY: initialParsed.kind === 'url' ? initialParsed.panY : 0,
    urlLoadStatus: initialParsed.kind === 'url' ? 'checking' : 'idle',
    // Call of Duty Emblem Editor controls
    emblem: initialParsed.kind === 'emblem'
      ? sanitizeEmblemSpec(initialParsed.emblem)
      : JSON.parse(JSON.stringify(EMBLEM_TEMPLATES[0].emblem)),
    selectedLayerIdx: initialParsed.kind === 'emblem' && initialParsed.emblem.layers.length > 0 ? 0 : 0,
    stickerCat: 'characters',
    showGrid: true,
    undoStack: [],
    redoStack: []
  };

  const root = document.createElement('div');
  root.className = 'vas-root';
  containerEl.innerHTML = '';
  containerEl.appendChild(root);

  function emitChange() {
    onChange({ avatar: state.avatar, avatarFrame: state.frame });
    renderPreviewStrip();
  }

  function snapshotEmblem() {
    state.undoStack.push(JSON.stringify(state.emblem));
    if (state.undoStack.length > 35) state.undoStack.shift();
    state.redoStack = [];
  }

  function applyEmblemAsAvatar() {
    state.avatar = encodeEmblem(state.emblem);
    emitChange();
  }

  // ── Live Multi-Size Preview Strip ───────────────────────────────────────

  const previewStripEl = document.createElement('div');
  previewStripEl.className = 'vas-preview-strip';
  root.appendChild(previewStripEl);

  function renderPreviewStrip() {
    const st = state.previewStatus === 'none' ? null : state.previewStatus;
    previewStripEl.innerHTML = `
      <div class="vas-preview-sizes">
        <div class="vas-preview-slot">
          ${getAvatarMarkup(state.avatar, { size: 70, frame: state.frame, shape: 'circle' })}
          <span class="vas-preview-label">Lock Screen</span>
        </div>
        <div class="vas-preview-slot">
          ${getAvatarMarkup(state.avatar, { size: 54, frame: state.frame, status: st, shape: 'squircle' })}
          <span class="vas-preview-label">Profile</span>
        </div>
        <div class="vas-preview-slot">
          ${getAvatarMarkup(state.avatar, { size: 32, frame: state.frame, status: st, shape: 'squircle' })}
          <span class="vas-preview-label">Friends</span>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
        <span class="vas-note">Status Ring Preview</span>
        <div class="vas-subtabs">
          ${['online', 'playing', 'idle', 'none'].map((k) => `
            <button type="button" class="vas-btn ${state.previewStatus === k ? 'is-active' : ''}" data-pstat="${k}">${k === 'none' ? 'Off' : k[0].toUpperCase() + k.slice(1)}</button>
          `).join('')}
        </div>
      </div>
    `;
    previewStripEl.querySelectorAll('[data-pstat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.previewStatus = b.dataset.pstat;
        clickSfx();
        renderPreviewStrip();
      });
    });
  }

  // ── Top Studio Mode Tabs ────────────────────────────────────────────────

  const tabsEl = document.createElement('div');
  tabsEl.className = 'vas-tabs';
  root.appendChild(tabsEl);

  const bodyEl = document.createElement('div');
  root.appendChild(bodyEl);

  function renderTabs() {
    const defs = [
      { id: 'presets', label: 'Presets & Monogram' },
      { id: 'emblem',  label: 'Emblem Editor' },
      { id: 'url',     label: 'Paste Image URL' },
      { id: 'frames',  label: 'Frames' }
    ];
    tabsEl.innerHTML = defs.map((d) => `
      <button type="button" class="vas-tab ${state.tab === d.id ? 'is-active' : ''}" data-vtab="${d.id}">${d.label}</button>
    `).join('');
    tabsEl.querySelectorAll('[data-vtab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.tab = b.dataset.vtab;
        clickSfx();
        renderTabs();
        renderBody();
      });
    });
  }

  // ── TAB 1: Presets & Custom Monogram ────────────────────────────────────

  function renderPresetsTab() {
    const cats = [
      { id: 'all', label: 'All (24)' },
      { id: 'characters', label: 'Characters' },
      { id: 'gaming', label: 'Gaming' },
      { id: 'monograms', label: 'Monograms' },
      { id: 'classic', label: 'Classic' }
    ];
    const filtered = state.presetFilter === 'all'
      ? AVATAR_CATALOG
      : AVATAR_CATALOG.filter((a) => a.category === state.presetFilter);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="vas-subtabs">
          ${cats.map((c) => `<button type="button" class="vas-btn ${state.presetFilter === c.id ? 'is-active' : ''}" data-pcat="${c.id}">${c.label}</button>`).join('')}
        </div>

        <div class="vas-preset-grid">
          ${filtered.map((av) => `
            <button type="button" class="vas-preset-item ${state.avatar === av.id ? 'is-selected' : ''}" data-preset="${av.id}" title="${esc(av.name)}">
              ${getAvatarMarkup(av.id, { size: 42 })}
              <span class="vas-preset-name">${esc(av.name)}</span>
            </button>
          `).join('')}
        </div>

        <div class="vas-section">
          <div class="vas-sec-title">Custom Initials Monogram</div>
          <div class="vas-row">
            <input type="text" class="vas-input vas-mono" style="max-width:90px;text-align:center;font-weight:700;text-transform:uppercase;" maxlength="2" data-role="mono-text" value="${esc(state.monoText)}" placeholder="V" />
            <div class="vas-swatches">
              ${MONO_PALETTES.map((p, idx) => `
                <button type="button" class="vas-swatch" data-mpal="${idx}" style="background:linear-gradient(135deg, ${p.bg1}, ${p.bg2});" title="Apply gradient"></button>
              `).join('')}
            </div>
            <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">BG1 <input type="color" class="vas-color-in" data-mcol="monoBg1" value="${state.monoBg1}" /></label>
            <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">BG2 <input type="color" class="vas-color-in" data-mcol="monoBg2" value="${state.monoBg2}" /></label>
            <button type="button" class="vas-btn is-primary" data-act="apply-mono">Use Monogram</button>
          </div>
        </div>
      </div>
    `;

    bodyEl.querySelectorAll('[data-pcat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.presetFilter = b.dataset.pcat;
        clickSfx();
        renderPresetsTab();
      });
    });

    bodyEl.querySelectorAll('[data-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        state.avatar = b.dataset.preset;
        clickSfx();
        bodyEl.querySelectorAll('[data-preset]').forEach((x) => x.classList.toggle('is-selected', x === b));
        emitChange();
      });
    });

    const monoIn = bodyEl.querySelector('[data-role="mono-text"]');
    const commitMono = () => {
      state.monoText = monoIn.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 2) || 'V';
      state.avatar = encodeMonogramAvatar(state.monoText, state.monoBg1, state.monoBg2, state.monoFg);
      emitChange();
    };
    monoIn.addEventListener('input', commitMono);
    bodyEl.querySelector('[data-act="apply-mono"]').addEventListener('click', () => { clickSfx(); commitMono(); });
    bodyEl.querySelectorAll('[data-mpal]').forEach((b) => {
      b.addEventListener('click', () => {
        const pal = MONO_PALETTES[Number(b.dataset.mpal)];
        state.monoBg1 = pal.bg1;
        state.monoBg2 = pal.bg2;
        state.monoFg = pal.fg;
        clickSfx();
        commitMono();
        renderPresetsTab();
      });
    });
    bodyEl.querySelectorAll('[data-mcol]').forEach((inp) => {
      inp.addEventListener('input', (e) => {
        state[e.target.dataset.mcol] = e.target.value;
        commitMono();
      });
    });
  }

  // ── TAB 2: Paste Image URL + Crop & Framing ─────────────────────────────

  function renderUrlTab() {
    bodyEl.innerHTML = `
      <div class="vas-section">
        <div class="vas-sec-title">Paste Direct Image URL (HTTPS)</div>
        <div class="vas-row">
          <input type="url" class="vas-input" data-role="url-in" value="${esc(state.urlInput)}" placeholder="https://example.com/your-avatar.png" />
          <button type="button" class="vas-btn is-primary" data-act="apply-url">Apply</button>
          <button type="button" class="vas-btn" data-act="reset-crop">Reset Crop</button>
        </div>
        <div class="vas-note" data-role="url-status">Paste any direct https:// image link (.png, .jpg, .webp, .gif). If an image host blocks loading, VaultOS falls back cleanly with zero broken icons.</div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
          <div class="vas-slider-row">
            <span>Zoom</span>
            <input type="range" class="vas-range" data-ucrop="urlZoom" min="1" max="2.5" step="0.05" value="${state.urlZoom}" />
            <span class="vas-mono" data-ulab="urlZoom">${state.urlZoom.toFixed(2)}x</span>
          </div>
          <div class="vas-slider-row">
            <span>Pan X</span>
            <input type="range" class="vas-range" data-ucrop="urlPanX" min="-50" max="50" step="1" value="${state.urlPanX}" />
            <span class="vas-mono" data-ulab="urlPanX">${state.urlPanX}%</span>
          </div>
          <div class="vas-slider-row">
            <span>Pan Y</span>
            <input type="range" class="vas-range" data-ucrop="urlPanY" min="-50" max="50" step="1" value="${state.urlPanY}" />
            <span class="vas-mono" data-ulab="urlPanY">${state.urlPanY}%</span>
          </div>
        </div>
      </div>
    `;

    const urlIn = bodyEl.querySelector('[data-role="url-in"]');
    const statusEl = bodyEl.querySelector('[data-role="url-status"]');

    const verifyAndApplyUrl = () => {
      const val = urlIn.value.trim();
      state.urlInput = val;
      if (!val) {
        statusEl.textContent = 'Enter a direct https:// image URL.';
        statusEl.style.color = '';
        return;
      }
      if (!isSafeAvatarImageUrl(val)) {
        statusEl.textContent = 'URL must start with https:// and point to a public image address.';
        statusEl.style.color = '#fb7185';
        return;
      }
      statusEl.textContent = 'Checking image...';
      statusEl.style.color = '';

      const probe = new Image();
      probe.referrerPolicy = 'no-referrer';
      probe.onload = () => {
        statusEl.textContent = `Loaded (${probe.naturalWidth}x${probe.naturalHeight}) — adjust Zoom and Pan to frame your avatar.`;
        statusEl.style.color = '#34d399';
      };
      probe.onerror = () => {
        statusEl.textContent = 'Could not load that image (the host may block hotlinking or the link is not a direct image).';
        statusEl.style.color = '#f59e0b';
      };
      probe.src = val;

      state.avatar = encodeImageUrlAvatar(val, state.urlZoom, state.urlPanX, state.urlPanY);
      emitChange();
    };

    bodyEl.querySelector('[data-act="apply-url"]').addEventListener('click', () => { clickSfx(); verifyAndApplyUrl(); });
    urlIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); verifyAndApplyUrl(); } });

    bodyEl.querySelector('[data-act="reset-crop"]').addEventListener('click', () => {
      state.urlZoom = 1;
      state.urlPanX = 0;
      state.urlPanY = 0;
      clickSfx();
      if (isSafeAvatarImageUrl(state.urlInput)) {
        state.avatar = encodeImageUrlAvatar(state.urlInput, 1, 0, 0);
        emitChange();
      }
      renderUrlTab();
    });

    bodyEl.querySelectorAll('[data-ucrop]').forEach((rng) => {
      rng.addEventListener('input', (e) => {
        const key = e.target.dataset.ucrop;
        state[key] = Number(e.target.value);
        const lab = bodyEl.querySelector(`[data-ulab="${key}"]`);
        if (lab) lab.textContent = key === 'urlZoom' ? `${state[key].toFixed(2)}x` : `${state[key]}%`;
        if (isSafeAvatarImageUrl(state.urlInput)) {
          state.avatar = encodeImageUrlAvatar(state.urlInput, state.urlZoom, state.urlPanX, state.urlPanY);
          emitChange();
        }
      });
    });
  }

  // ── TAB 3: Call of Duty–Style Layered Emblem Editor ─────────────────────

  function renderEmblemTab() {
    const emb = state.emblem;
    if (state.selectedLayerIdx >= emb.layers.length) {
      state.selectedLayerIdx = emb.layers.length - 1;
    }
    const selLayer = state.selectedLayerIdx >= 0 ? emb.layers[state.selectedLayerIdx] : null;
    const stickerCats = [
      { id: 'shields', label: 'Shields' },
      { id: 'characters', label: 'Characters' },
      { id: 'gaming', label: 'Gaming' },
      { id: 'shapes', label: 'Shapes' },
      { id: 'text', label: 'Text' }
    ];
    const filteredStickers = EMBLEM_STICKERS.filter((s) => s.category === state.stickerCat);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <!-- Starter Templates & Undo Toolbar -->
        <div class="vas-row" style="justify-content:space-between;">
          <div class="vas-row" style="gap:5px;">
            <span class="vas-note">Starter:</span>
            ${EMBLEM_TEMPLATES.map((t) => `<button type="button" class="vas-btn" data-tpl="${t.id}">${esc(t.name)}</button>`).join('')}
          </div>
          <div class="vas-row" style="gap:4px;">
            <button type="button" class="vas-btn" data-eact="undo" ${state.undoStack.length ? '' : 'disabled'}>Undo</button>
            <button type="button" class="vas-btn" data-eact="redo" ${state.redoStack.length ? '' : 'disabled'}>Redo</button>
            <button type="button" class="vas-btn ${state.showGrid ? 'is-active' : ''}" data-eact="grid">Grid</button>
          </div>
        </div>

        <div class="vas-cod-grid">
          <!-- Left: Interactive Canvas + Layer Stack -->
          <div class="vas-canvas-col">
            <div class="vas-emblem-stage" tabindex="0" data-role="emblem-stage" title="Click a layer to select, drag to move, arrow keys to nudge">
              <div data-role="emblem-svg-host">${renderEmblemSvg(emb, 240, state.selectedLayerIdx)}</div>
              ${state.showGrid ? '<div class="vas-grid-overlay"></div>' : ''}
            </div>

            <div class="vas-section" style="padding:9px;">
              <div class="vas-row" style="justify-content:space-between;">
                <span class="vas-sec-title">Layers (${emb.layers.length} / 16)</span>
                <button type="button" class="vas-btn" data-eact="select-bg">Backdrop</button>
              </div>
              <div class="vas-layers" data-role="layer-list">
                ${emb.layers.length === 0 ? '<div class="vas-note">Click any sticker on the right to add Layer 1.</div>' : ''}
                ${emb.layers.map((l, idx) => ({ l, idx })).reverse().map(({ l, idx }) => {
                  const stMeta = EMBLEM_STICKERS.find((x) => x.id === l.s);
                  const label = l.s === 'text' ? `Text "${l.t || 'VLT'}"` : (stMeta?.name || l.s);
                  return `
                    <div class="vas-layer-row ${idx === state.selectedLayerIdx ? 'is-selected' : ''}" data-lidx="${idx}">
                      <span class="vas-layer-dot" style="background:${l.c};"></span>
                      <span class="vas-layer-name">${idx + 1}. ${esc(label)}</span>
                      <div class="vas-layer-acts">
                        <button type="button" class="vas-mini-icon" data-lact="up" data-idx="${idx}" title="Move Forward">&uarr;</button>
                        <button type="button" class="vas-mini-icon" data-lact="down" data-idx="${idx}" title="Move Backward">&darr;</button>
                        <button type="button" class="vas-mini-icon" data-lact="dup" data-idx="${idx}" title="Duplicate">+</button>
                        <button type="button" class="vas-mini-icon" data-lact="del" data-idx="${idx}" title="Delete">&times;</button>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          </div>

          <!-- Right: Add Stickers + Selected Layer / Backdrop Inspector -->
          <div style="display:flex;flex-direction:column;gap:10px;min-width:0;">
            <div class="vas-section" style="padding:10px;">
              <div class="vas-row" style="justify-content:space-between;">
                <span class="vas-sec-title">Add Decal / Layer</span>
                <div class="vas-subtabs">
                  ${stickerCats.map((c) => `<button type="button" class="vas-btn ${state.stickerCat === c.id ? 'is-active' : ''}" data-scat="${c.id}">${c.label}</button>`).join('')}
                </div>
              </div>
              <div class="vas-sticker-grid">
                ${filteredStickers.map((st) => `
                  <button type="button" class="vas-sticker-btn" data-add-sticker="${st.id}" title="${esc(st.name)}">
                    ${st.isText
                      ? '<span class="vas-mono" style="font-weight:800;font-size:13px;">ABC</span>'
                      : `<svg viewBox="-50 -50 100 100" width="28" height="28" fill="currentColor">${st.path}</svg>`
                    }
                  </button>
                `).join('')}
              </div>
            </div>

            <div class="vas-section" style="padding:10px;" data-role="inspector">
              ${selLayer ? renderLayerInspectorHtml(selLayer) : renderBackdropInspectorHtml(emb)}
            </div>
          </div>
        </div>
      </div>
    `;

    wireEmblemInteractions();
  }

  function renderLayerInspectorHtml(l) {
    return `
      <div class="vas-row" style="justify-content:space-between;">
        <span class="vas-sec-title">Layer ${state.selectedLayerIdx + 1} Transform &amp; Paint</span>
        <div class="vas-row" style="gap:4px;">
          <button type="button" class="vas-btn ${l.fh ? 'is-active' : ''}" data-lprop="flipH">Flip H</button>
          <button type="button" class="vas-btn ${l.fv ? 'is-active' : ''}" data-lprop="flipV">Flip V</button>
          <button type="button" class="vas-btn" data-lprop="center">Center</button>
          <button type="button" class="vas-btn is-danger" data-lprop="delete">Delete</button>
        </div>
      </div>

      ${l.s === 'text' ? `
        <div class="vas-row">
          <span class="vas-note">Tag Text</span>
          <input type="text" class="vas-input vas-mono" style="max-width:120px;text-transform:uppercase;font-weight:700;" maxlength="4" data-ltext value="${esc(l.t || 'VLT')}" />
        </div>
      ` : ''}

      <div class="vas-slider-row">
        <span>Scale</span>
        <input type="range" class="vas-range" data-lslider="scale" min="0.12" max="1.8" step="0.02" value="${l.sx}" />
        <span class="vas-mono" data-lval="scale">${Math.round(l.sx * 100)}%</span>
      </div>
      <div class="vas-slider-row">
        <span>Rotate</span>
        <input type="range" class="vas-range" data-lslider="r" min="-180" max="180" step="1" value="${l.r}" />
        <span class="vas-mono" data-lval="r">${l.r}&deg;</span>
      </div>
      <div class="vas-slider-row">
        <span>Opacity</span>
        <input type="range" class="vas-range" data-lslider="o" min="0.1" max="1" step="0.05" value="${l.o}" />
        <span class="vas-mono" data-lval="o">${Math.round(l.o * 100)}%</span>
      </div>
      <div class="vas-slider-row">
        <span>Stretch X</span>
        <input type="range" class="vas-range" data-lslider="sx" min="0.12" max="1.9" step="0.02" value="${l.sx}" />
        <span class="vas-mono" data-lval="sx">${l.sx.toFixed(2)}</span>
      </div>
      <div class="vas-slider-row">
        <span>Stretch Y</span>
        <input type="range" class="vas-range" data-lslider="sy" min="0.12" max="1.9" step="0.02" value="${l.sy}" />
        <span class="vas-mono" data-lval="sy">${l.sy.toFixed(2)}</span>
      </div>

      <div class="vas-row" style="margin-top:2px;">
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Fill <input type="color" class="vas-color-in" data-lcol="c" value="${l.c}" /></label>
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Grad 2 <input type="color" class="vas-color-in" data-lcol="c2" value="${l.c2 || l.c}" /></label>
        ${l.c2 ? '<button type="button" class="vas-btn" data-lprop="clear-c2">Solid</button>' : ''}
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:4px;">Outline <input type="color" class="vas-color-in" data-lcol="st" value="${l.st || '#0f172a'}" /></label>
        <input type="range" class="vas-range" style="width:68px;" data-lslider="stw" min="0" max="5" step="0.5" value="${l.stw || 0}" title="Outline width" />
      </div>

      <div class="vas-swatches">
        ${QUICK_SWATCHES.map((hex) => `<button type="button" class="vas-swatch" data-lswatch="${hex}" style="background:${hex};" title="Set fill ${hex}"></button>`).join('')}
      </div>
    `;
  }

  function renderBackdropInspectorHtml(emb) {
    return `
      <div class="vas-sec-title">Emblem Backdrop Paint</div>
      <div class="vas-subtabs">
        ${['radial', 'linear', 'solid'].map((t) => `
          <button type="button" class="vas-btn ${emb.bgType === t ? 'is-active' : ''}" data-bgtype="${t}">${t[0].toUpperCase() + t.slice(1)}</button>
        `).join('')}
      </div>
      <div class="vas-row">
        <label class="vas-note" style="display:inline-flex;align-items:center;gap:5px;">Color 1 <input type="color" class="vas-color-in" data-bgcol="bg1" value="${emb.bg1}" /></label>
        ${emb.bgType !== 'solid' ? `<label class="vas-note" style="display:inline-flex;align-items:center;gap:5px;">Color 2 <input type="color" class="vas-color-in" data-bgcol="bg2" value="${emb.bg2}" /></label>` : ''}
      </div>
      ${emb.bgType === 'linear' ? `
        <div class="vas-slider-row">
          <span>Angle</span>
          <input type="range" class="vas-range" data-bgangle min="0" max="360" step="5" value="${emb.bgAngle}" />
          <span class="vas-mono">${emb.bgAngle}&deg;</span>
        </div>
      ` : ''}
      <div class="vas-note">Tip: Select any layer on the canvas or layer stack to edit its transform and color.</div>
    `;
  }

  function wireEmblemInteractions() {
    const stageEl = bodyEl.querySelector('[data-role="emblem-stage"]');
    const svgHostEl = bodyEl.querySelector('[data-role="emblem-svg-host"]');

    const refreshStageOnly = () => {
      svgHostEl.innerHTML = renderEmblemSvg(state.emblem, 240, state.selectedLayerIdx);
      applyEmblemAsAvatar();
    };

    // Starter template buttons
    bodyEl.querySelectorAll('[data-tpl]').forEach((b) => {
      b.addEventListener('click', () => {
        const tpl = EMBLEM_TEMPLATES.find((t) => t.id === b.dataset.tpl);
        if (!tpl) return;
        snapshotEmblem();
        state.emblem = JSON.parse(JSON.stringify(tpl.emblem));
        state.selectedLayerIdx = state.emblem.layers.length > 0 ? state.emblem.layers.length - 1 : -1;
        clickSfx();
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Undo / Redo / Grid / Backdrop
    bodyEl.querySelectorAll('[data-eact]').forEach((b) => {
      b.addEventListener('click', () => {
        const act = b.dataset.eact;
        clickSfx();
        if (act === 'undo' && state.undoStack.length) {
          state.redoStack.push(JSON.stringify(state.emblem));
          state.emblem = sanitizeEmblemSpec(JSON.parse(state.undoStack.pop()));
          applyEmblemAsAvatar();
          renderEmblemTab();
        } else if (act === 'redo' && state.redoStack.length) {
          state.undoStack.push(JSON.stringify(state.emblem));
          state.emblem = sanitizeEmblemSpec(JSON.parse(state.redoStack.pop()));
          applyEmblemAsAvatar();
          renderEmblemTab();
        } else if (act === 'grid') {
          state.showGrid = !state.showGrid;
          renderEmblemTab();
        } else if (act === 'select-bg') {
          state.selectedLayerIdx = -1;
          renderEmblemTab();
        }
      });
    });

    // Sticker categories & Add sticker
    bodyEl.querySelectorAll('[data-scat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.stickerCat = b.dataset.scat;
        clickSfx();
        renderEmblemTab();
      });
    });

    bodyEl.querySelectorAll('[data-add-sticker]').forEach((b) => {
      b.addEventListener('click', () => {
        if (state.emblem.layers.length >= 16) return;
        const sid = b.dataset.addSticker;
        snapshotEmblem();
        const newLayer = {
          s: sid,
          x: 50,
          y: 50,
          sx: 0.62,
          sy: 0.62,
          r: 0,
          c: '#f8fafc',
          c2: '',
          o: 1,
          st: '#0f172a',
          stw: 1.5,
          fh: 0,
          fv: 0
        };
        if (sid === 'text') newLayer.t = state.monoText || 'VLT';
        state.emblem.layers.push(newLayer);
        state.selectedLayerIdx = state.emblem.layers.length - 1;
        clickSfx();
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Layer list click & reorder/duplicate/delete
    bodyEl.querySelectorAll('.vas-layer-row').forEach((row) => {
      row.addEventListener('click', (e) => {
        if (e.target.closest('[data-lact]')) return;
        state.selectedLayerIdx = Number(row.dataset.lidx);
        clickSfx();
        renderEmblemTab();
      });
    });

    bodyEl.querySelectorAll('[data-lact]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = b.dataset.lact;
        const idx = Number(b.dataset.idx);
        const arr = state.emblem.layers;
        snapshotEmblem();
        clickSfx();
        if (act === 'up' && idx < arr.length - 1) {
          [arr[idx], arr[idx + 1]] = [arr[idx + 1], arr[idx]];
          state.selectedLayerIdx = idx + 1;
        } else if (act === 'down' && idx > 0) {
          [arr[idx], arr[idx - 1]] = [arr[idx - 1], arr[idx]];
          state.selectedLayerIdx = idx - 1;
        } else if (act === 'dup' && arr.length < 16) {
          const copy = { ...arr[idx], x: Math.min(95, arr[idx].x + 4), y: Math.min(95, arr[idx].y + 4) };
          arr.splice(idx + 1, 0, copy);
          state.selectedLayerIdx = idx + 1;
        } else if (act === 'del') {
          arr.splice(idx, 1);
          state.selectedLayerIdx = Math.min(idx, arr.length - 1);
        }
        applyEmblemAsAvatar();
        renderEmblemTab();
      });
    });

    // Canvas direct click-to-select + drag-to-move
    let dragging = false;
    let dragStartPt = null;
    let dragStartLayer = null;

    stageEl.addEventListener('pointerdown', (e) => {
      stageEl.focus();
      const hitG = e.target.closest('g[data-layer-idx]');
      if (hitG) {
        const hitIdx = Number(hitG.dataset.layerIdx);
        if (hitIdx !== state.selectedLayerIdx) {
          state.selectedLayerIdx = hitIdx;
          renderEmblemTab();
          return;
        }
      } else if (state.selectedLayerIdx < 0) {
        return;
      }

      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      snapshotEmblem();
      dragging = true;
      dragStartPt = { x: e.clientX, y: e.clientY };
      dragStartLayer = { x: sel.x, y: sel.y };
      stageEl.setPointerCapture(e.pointerId);
    });

    stageEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      const rect = stageEl.getBoundingClientRect();
      const dx = ((e.clientX - dragStartPt.x) / rect.width) * 100;
      const dy = ((e.clientY - dragStartPt.y) / rect.height) * 100;
      sel.x = Math.round(Math.max(-10, Math.min(110, dragStartLayer.x + dx)) * 10) / 10;
      sel.y = Math.round(Math.max(-10, Math.min(110, dragStartLayer.y + dy)) * 10) / 10;
      refreshStageOnly();
    });

    stageEl.addEventListener('pointerup', () => { dragging = false; });

    // Keyboard nudging & shortcuts on canvas
    stageEl.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && state.undoStack.length) {
        e.preventDefault();
        state.redoStack.push(JSON.stringify(state.emblem));
        state.emblem = sanitizeEmblemSpec(JSON.parse(state.undoStack.pop()));
        applyEmblemAsAvatar();
        renderEmblemTab();
        return;
      }
      const sel = state.emblem.layers[state.selectedLayerIdx];
      if (!sel) return;
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowLeft') { e.preventDefault(); sel.x -= step; refreshStageOnly(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); sel.x += step; refreshStageOnly(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); sel.y -= step; refreshStageOnly(); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); sel.y += step; refreshStageOnly(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        snapshotEmblem();
        state.emblem.layers.splice(state.selectedLayerIdx, 1);
        state.selectedLayerIdx = Math.min(state.selectedLayerIdx, state.emblem.layers.length - 1);
        applyEmblemAsAvatar();
        renderEmblemTab();
      }
    });

    // Selected layer inspector handlers
    const sel = state.emblem.layers[state.selectedLayerIdx];
    if (sel) {
      const ltext = bodyEl.querySelector('[data-ltext]');
      if (ltext) {
        ltext.addEventListener('input', () => {
          sel.t = ltext.value.toUpperCase().replace(/[^A-Z0-9!+#&_-]/g, '').slice(0, 4) || 'V';
          refreshStageOnly();
        });
      }

      bodyEl.querySelectorAll('[data-lprop]').forEach((b) => {
        b.addEventListener('click', () => {
          const p = b.dataset.lprop;
          snapshotEmblem();
          clickSfx();
          if (p === 'flipH') sel.fh = sel.fh ? 0 : 1;
          else if (p === 'flipV') sel.fv = sel.fv ? 0 : 1;
          else if (p === 'center') { sel.x = 50; sel.y = 50; }
          else if (p === 'clear-c2') sel.c2 = '';
          else if (p === 'delete') {
            state.emblem.layers.splice(state.selectedLayerIdx, 1);
            state.selectedLayerIdx = Math.min(state.selectedLayerIdx, state.emblem.layers.length - 1);
          }
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });

      bodyEl.querySelectorAll('[data-lslider]').forEach((rng) => {
        rng.addEventListener('input', (e) => {
          const k = e.target.dataset.lslider;
          const v = Number(e.target.value);
          if (k === 'scale') {
            sel.sx = v;
            sel.sy = v;
            const sxIn = bodyEl.querySelector('[data-lslider="sx"]');
            const syIn = bodyEl.querySelector('[data-lslider="sy"]');
            if (sxIn) sxIn.value = v;
            if (syIn) syIn.value = v;
          } else {
            sel[k] = v;
          }
          const lab = bodyEl.querySelector(`[data-lval="${k}"]`);
          if (lab) {
            lab.textContent = k === 'scale' || k === 'o' ? `${Math.round(v * 100)}%` : k === 'r' ? `${v}\u00B0` : v.toFixed(2);
          }
          refreshStageOnly();
        });
      });

      bodyEl.querySelectorAll('[data-lcol]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const k = e.target.dataset.lcol;
          sel[k] = e.target.value;
          if (k === 'st' && (!sel.stw || sel.stw === 0)) {
            sel.stw = 2;
            const stwEl = bodyEl.querySelector('[data-lslider="stw"]');
            if (stwEl) stwEl.value = 2;
          }
          refreshStageOnly();
        });
      });

      bodyEl.querySelectorAll('[data-lswatch]').forEach((b) => {
        b.addEventListener('click', () => {
          snapshotEmblem();
          sel.c = b.dataset.lswatch;
          clickSfx();
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });
    } else {
      // Backdrop controls
      bodyEl.querySelectorAll('[data-bgtype]').forEach((b) => {
        b.addEventListener('click', () => {
          snapshotEmblem();
          state.emblem.bgType = b.dataset.bgtype;
          clickSfx();
          applyEmblemAsAvatar();
          renderEmblemTab();
        });
      });
      bodyEl.querySelectorAll('[data-bgcol]').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          state.emblem[e.target.dataset.bgcol] = e.target.value;
          refreshStageOnly();
        });
      });
      const angEl = bodyEl.querySelector('[data-bgangle]');
      if (angEl) {
        angEl.addEventListener('input', () => {
          state.emblem.bgAngle = Number(angEl.value);
          refreshStageOnly();
        });
      }
    }
  }

  // ── TAB 4: Optional Avatar Frames ───────────────────────────────────────

  function renderFramesTab() {
    bodyEl.innerHTML = `
      <div class="vas-frames-grid">
        ${AVATAR_FRAMES.map((fr) => `
          <button type="button" class="vas-frame-card ${state.frame === fr.id ? 'is-selected' : ''}" data-frame="${fr.id}">
            ${getAvatarMarkup(state.avatar, { size: 54, frame: fr.id, shape: 'squircle' })}
            <span class="vas-frame-title">${esc(fr.name)}</span>
            <span class="vas-frame-desc">${esc(fr.desc)}</span>
          </button>
        `).join('')}
      </div>
    `;

    bodyEl.querySelectorAll('[data-frame]').forEach((b) => {
      b.addEventListener('click', () => {
        state.frame = b.dataset.frame;
        clickSfx();
        bodyEl.querySelectorAll('[data-frame]').forEach((x) => x.classList.toggle('is-selected', x === b));
        emitChange();
      });
    });
  }

  function renderBody() {
    if (state.tab === 'presets') renderPresetsTab();
    else if (state.tab === 'url') renderUrlTab();
    else if (state.tab === 'emblem') renderEmblemTab();
    else renderFramesTab();
  }

  renderPreviewStrip();
  renderTabs();
  renderBody();

  return {
    getValue() {
      return { avatar: state.avatar, avatarFrame: state.frame };
    }
  };
}
