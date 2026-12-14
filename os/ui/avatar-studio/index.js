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

import soundEngine from '../../core/SoundEngine.js';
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
} from '../AvatarEngine.js';

import { createEmblemTab } from './emblemTab.js';

import { QUICK_SWATCHES, MONO_PALETTES, esc, clickSfx, VAS_CLS } from './constants.js';

export function mountAvatarStudio(containerEl, {
  initialAvatar = 'av_wolf',
  initialFrame = 'none',
  displayName = 'V',
  onChange = () => {}
} = {}) {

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
  root.className = VAS_CLS.root;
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
  previewStripEl.className = VAS_CLS.previewStrip;
  root.appendChild(previewStripEl);

  function renderPreviewStrip() {
    const st = state.previewStatus === 'none' ? null : state.previewStatus;
    previewStripEl.innerHTML = `
      <div class="${VAS_CLS.previewSizes}">
        <div class="${VAS_CLS.previewSlot}">
          ${getAvatarMarkup(state.avatar, { size: 70, frame: state.frame, shape: 'circle' })}
          <span class="${VAS_CLS.previewLabel}">Lock Screen</span>
        </div>
        <div class="${VAS_CLS.previewSlot}">
          ${getAvatarMarkup(state.avatar, { size: 54, frame: state.frame, status: st, shape: 'squircle' })}
          <span class="${VAS_CLS.previewLabel}">Profile</span>
        </div>
        <div class="${VAS_CLS.previewSlot}">
          ${getAvatarMarkup(state.avatar, { size: 32, frame: state.frame, status: st, shape: 'squircle' })}
          <span class="${VAS_CLS.previewLabel}">Friends</span>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end;">
        <span class="${VAS_CLS.note}">Status Ring Preview</span>
        <div class="${VAS_CLS.subtabs}">
          ${['online', 'playing', 'idle', 'none'].map((k) => `
            <button type="button" class="${VAS_CLS.btn} ${state.previewStatus === k ? 'is-active' : ''}" data-pstat="${k}">${k === 'none' ? 'Off' : k[0].toUpperCase() + k.slice(1)}</button>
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
  tabsEl.className = VAS_CLS.tabs;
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
      <button type="button" class="${VAS_CLS.tab} ${state.tab === d.id ? 'is-active' : ''}" data-vtab="${d.id}">${d.label}</button>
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
      { id: 'gaming', label: 'Icons' },
      { id: 'monograms', label: 'Monograms' },
      { id: 'classic', label: 'Classic' }
    ];
    const filtered = state.presetFilter === 'all'
      ? AVATAR_CATALOG
      : AVATAR_CATALOG.filter((a) => a.category === state.presetFilter);

    bodyEl.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:12px;">
        <div class="${VAS_CLS.subtabs}">
          ${cats.map((c) => `<button type="button" class="${VAS_CLS.btn} ${state.presetFilter === c.id ? 'is-active' : ''}" data-pcat="${c.id}">${c.label}</button>`).join('')}
        </div>

        <div class="${VAS_CLS.presetGrid}">
          ${filtered.map((av) => `
            <button type="button" class="${VAS_CLS.presetItem} ${state.avatar === av.id ? 'is-selected' : ''}" data-preset="${av.id}" title="${esc(av.name)}">
              ${getAvatarMarkup(av.id, { size: 42 })}
              <span class="${VAS_CLS.presetName}">${esc(av.name)}</span>
            </button>
          `).join('')}
        </div>

        <div class="${VAS_CLS.section}">
          <div class="${VAS_CLS.secTitle}">Custom Initials Monogram</div>
          <div class="${VAS_CLS.row}">
            <input type="text" class="${VAS_CLS.input} ${VAS_CLS.mono}" style="max-width:90px;text-align:center;font-weight:700;text-transform:uppercase;" maxlength="2" data-role="mono-text" value="${esc(state.monoText)}" placeholder="V" />
            <div class="${VAS_CLS.swatches}">
              ${MONO_PALETTES.map((p, idx) => `
                <button type="button" class="${VAS_CLS.swatch}" data-mpal="${idx}" style="background:linear-gradient(135deg, ${p.bg1}, ${p.bg2});" title="Apply gradient"></button>
              `).join('')}
            </div>
            <label class="${VAS_CLS.note}" style="display:inline-flex;align-items:center;gap:4px;">BG1 <input type="color" class="${VAS_CLS.colorIn}" data-mcol="monoBg1" value="${state.monoBg1}" /></label>
            <label class="${VAS_CLS.note}" style="display:inline-flex;align-items:center;gap:4px;">BG2 <input type="color" class="${VAS_CLS.colorIn}" data-mcol="monoBg2" value="${state.monoBg2}" /></label>
            <button type="button" class="${VAS_CLS.btn} is-primary" data-act="apply-mono">Use Monogram</button>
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
      <div class="${VAS_CLS.section}">
        <div class="${VAS_CLS.secTitle}">Paste Direct Image URL (HTTPS)</div>
        <div class="${VAS_CLS.row}">
          <input type="url" class="${VAS_CLS.input}" data-role="url-in" value="${esc(state.urlInput)}" placeholder="https://example.com/your-avatar.png" />
          <button type="button" class="${VAS_CLS.btn} is-primary" data-act="apply-url">Apply</button>
          <button type="button" class="${VAS_CLS.btn}" data-act="reset-crop">Reset Crop</button>
        </div>
        <div class="${VAS_CLS.note}" data-role="url-status">Paste any direct https:// image link (.png, .jpg, .webp, .gif). If an image host blocks loading, VaultOS falls back cleanly with zero broken icons.</div>

        <div style="display:flex;flex-direction:column;gap:8px;margin-top:6px;">
          <div class="${VAS_CLS.sliderRow}">
            <span>Zoom</span>
            <input type="range" class="${VAS_CLS.range}" data-ucrop="urlZoom" min="1" max="2.5" step="0.05" value="${state.urlZoom}" />
            <span class="${VAS_CLS.mono}" data-ulab="urlZoom">${state.urlZoom.toFixed(2)}x</span>
          </div>
          <div class="${VAS_CLS.sliderRow}">
            <span>Pan X</span>
            <input type="range" class="${VAS_CLS.range}" data-ucrop="urlPanX" min="-50" max="50" step="1" value="${state.urlPanX}" />
            <span class="${VAS_CLS.mono}" data-ulab="urlPanX">${state.urlPanX}%</span>
          </div>
          <div class="${VAS_CLS.sliderRow}">
            <span>Pan Y</span>
            <input type="range" class="${VAS_CLS.range}" data-ucrop="urlPanY" min="-50" max="50" step="1" value="${state.urlPanY}" />
            <span class="${VAS_CLS.mono}" data-ulab="urlPanY">${state.urlPanY}%</span>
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


  const { renderEmblemTab } = createEmblemTab({
    state,
    bodyEl,
    defaultInitials,
    snapshotEmblem,
    applyEmblemAsAvatar,
    renderPreviewStrip,
  });

  function renderFramesTab() {
    bodyEl.innerHTML = `
      <div class="${VAS_CLS.framesGrid}">
        ${AVATAR_FRAMES.map((fr) => `
          <button type="button" class="${VAS_CLS.frameCard} ${state.frame === fr.id ? 'is-selected' : ''}" data-frame="${fr.id}">
            ${getAvatarMarkup(state.avatar, { size: 54, frame: fr.id, shape: 'squircle' })}
            <span class="${VAS_CLS.frameTitle}">${esc(fr.name)}</span>
            <span class="${VAS_CLS.frameDesc}">${esc(fr.desc)}</span>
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

