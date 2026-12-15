/**
 * WallpaperStudioApp.js - Interactive 4-layer wallpaper builder (Fluid Sim, Mesh, Topo,
 * Three.js 3D worlds, particles, click/cursor FX, audio reactivity, and shareable recipe codes).
 * Lazy-loaded on demand so Three.js doesn't bloat initial OS boot for people who just want a static bg.
 */

import settingsManager from '../core/SettingsManager.js';
import soundEngine from '../core/SoundEngine.js';
import notificationManager from '../core/NotificationManager.js';
import windowManager from '../core/WindowManager.js';
import Store from '../core/Store.js';
import { createScope } from '../core/Scope.js';
import customWallpaperEngine from '../ui/wallpapers/studio/CustomWallpaperEngine.js';
import {
  STUDIO_ENGINES,
  TOPO_STYLES,
  THREE_SCENES,
  MESH_STYLES,
  PARTICLE_MODES,
  CLICK_FX_MODES,
  CURSOR_FX_MODES,
  STUDIO_PALETTES,
  STARTER_RECIPES,
  DEFAULT_STUDIO_RECIPE,
  normalizeStudioRecipe,
  sanitizeStudioMediaUrl,
  randomizeStudioRecipe,
  encodeRecipeCode,
  decodeRecipeCode,
} from '../ui/wallpapers/studio/recipe.js';

const TABS = [
  { id: 'base', label: 'Base Engine' },
  { id: 'colors', label: 'Colors' },
  { id: 'particles', label: 'Particles' },
  { id: 'fx', label: 'Click & Cursor' },
  { id: 'post', label: 'Post-FX & Audio' },
  { id: 'presets', label: 'Presets & Share' },
];

const CLS = {
  // Translucent floating-sheet glass so you can actually see your wallpaper react behind the controls.
  root: 'h-full flex flex-col bg-[var(--vault-popover-bg,rgba(14,15,24,0.78))] [backdrop-filter:blur(22px)_saturate(150%)] text-[var(--vault-text-primary,#f4f4f7)] font-[var(--vault-font-sans,system-ui,sans-serif)] select-none overflow-hidden',
  header: 'shrink-0 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-surface-base,rgba(16,17,26,0.55))]',
  btn: 'appearance-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[11.5px] font-semibold font-[inherit] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.06))] text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.11))] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.2))] active:scale-[0.98] transition-[background,border-color,transform] duration-150 cursor-pointer',
  btnPrimary: 'appearance-none inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-[11.5px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-primary,#8b5cf6)] bg-[var(--vault-accent-primary,#8b5cf6)] text-white hover:brightness-[1.08] active:scale-[0.98] transition-[background,border-color,transform,filter] duration-150 cursor-pointer',
  tabs: 'shrink-0 flex items-center gap-1 px-3 py-2 border-0 border-b border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.06))] overflow-x-auto bg-[var(--vault-surface-base,rgba(13,14,22,0.45))]',
  tab: 'appearance-none px-2.5 py-1.5 rounded-[7px] text-[11.5px] font-semibold font-[inherit] border border-solid border-transparent bg-transparent text-[var(--vault-text-secondary,#9e9eb2)] hover:text-[var(--vault-text-primary,#f4f4f7)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.06))] transition-[background,color,border-color] duration-150 whitespace-nowrap cursor-pointer',
  tabActive: 'appearance-none px-2.5 py-1.5 rounded-[7px] text-[11.5px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.45))] bg-[var(--vault-accent-soft,rgba(139,92,246,0.18))] text-[var(--vault-text-primary,#f4f4f7)] whitespace-nowrap cursor-pointer',
  body: 'flex-1 overflow-y-auto p-3.5 space-y-3.5',
  card: 'rounded-[12px] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] bg-[var(--vault-card-bg,rgba(255,255,255,0.03))] p-3 space-y-2.5',
  cardTitle: 'text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--vault-text-muted,#8f8fa6)]',
  chip: 'appearance-none px-2.5 py-1.5 rounded-[8px] text-[12px] font-medium font-[inherit] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.1))] bg-[var(--vault-surface-raised,rgba(255,255,255,0.04))] text-[var(--vault-text-secondary,#c8c8d8)] hover:bg-[var(--vault-surface-hover,rgba(255,255,255,0.09))] hover:text-[var(--vault-text-primary,#f4f4f7)] hover:border-[var(--vault-border-strong,rgba(255,255,255,0.18))] transition-[background,color,border-color] duration-150 cursor-pointer text-left',
  chipActive: 'appearance-none px-2.5 py-1.5 rounded-[8px] text-[12px] font-semibold font-[inherit] border border-solid border-[var(--vault-accent-border,rgba(139,92,246,0.55))] bg-[var(--vault-accent-soft,rgba(139,92,246,0.2))] text-[var(--vault-text-primary,#f4f4f7)] cursor-pointer text-left',
  input: 'w-full px-3 py-1.5 rounded-[8px] text-[12.5px] font-[inherit] bg-[var(--vault-surface-sunken,rgba(0,0,0,0.35))] border border-solid border-[var(--vault-border-default,rgba(255,255,255,0.12))] text-[var(--vault-text-primary,#f4f4f7)] placeholder:text-[var(--vault-text-muted,#8f8fa6)] focus:outline-none focus:border-[var(--vault-accent-primary,#8b5cf6)] box-border',
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sliderRow(id, label, value, min, max, step, unit = '') {
  return `
    <label class="block space-y-1">
      <div class="flex items-center justify-between text-[12px]">
        <span class="text-[var(--vault-text-primary,#f4f4f7)]">${esc(label)}</span>
        <span class="font-mono text-[11px] text-[var(--vault-text-muted,#9e9eb8)]" data-val-for="${id}">${value}${unit}</span>
      </div>
      <input type="range" data-slider="${id}" min="${min}" max="${max}" step="${step}" value="${value}"
        class="w-full accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer h-1.5 bg-[var(--vault-border-default,rgba(255,255,255,0.12))] rounded-lg" />
    </label>
  `;
}

function mount(containerEl, context = {}) {
  const scope = createScope();
  const instanceId = context.instanceId;

  // Ensure compositor is mounted on the desktop right away
  const desktopRoot = document.querySelector('.vault-desktop');
  if (desktopRoot) customWallpaperEngine.mount(desktopRoot);

  let activeTab = 'base';
  let enabled = Boolean(settingsManager.get('customWallpaperEnabled'));
  let recipe = normalizeStudioRecipe(settingsManager.get('customWallpaperRecipe') || DEFAULT_STUDIO_RECIPE);
  let savedPresets = Array.isArray(settingsManager.get('customWallpaperPresets'))
    ? [...settingsManager.get('customWallpaperPresets')]
    : [];
  // Open docked as a sleek floating side overlay by default so you see your live desktop immediately.
  let dockedSide = true;
  let peeking = false;
  let saveTimer = 0;

  const commitLive = (immediateSave = false) => {
    recipe = normalizeStudioRecipe(recipe);
    customWallpaperEngine.previewRecipe(recipe, enabled);
    window.clearTimeout(saveTimer);
    const persist = () => {
      settingsManager.set('customWallpaperEnabled', enabled);
      settingsManager.set('customWallpaperRecipe', recipe);
    };
    if (immediateSave) persist();
    else saveTimer = window.setTimeout(persist, 160);
  };

  scope.add(() => window.clearTimeout(saveTimer));

  if (enabled) {
    customWallpaperEngine.previewRecipe(recipe, true);
  }

  scope.add(
    Store.on('settings:changed', ({ key }) => {
      if (key === null || key === 'customWallpaperEnabled') {
        const nextEnabled = Boolean(settingsManager.get('customWallpaperEnabled'));
        if (nextEnabled !== enabled) {
          enabled = nextEnabled;
          render();
        }
      }
    })
  );

  const root = document.createElement('div');
  root.className = CLS.root;
  containerEl.textContent = '';
  containerEl.appendChild(root);

  const applyOverlayDock = (isDocked) => {
    if (!instanceId) return;
    const wa = windowManager.getWorkArea(false, false);
    const frame = windowManager.getFrame(instanceId);
    const hostWin = containerEl.closest('.vault-window');
    if (hostWin) {
      hostWin.style.background = isDocked ? 'transparent' : '';
      hostWin.style.transition = 'opacity 180ms ease';
    }
    if (isDocked) {
      const w = Math.min(392, Math.max(330, Math.round(wa.width * 0.34)));
      const bounds = {
        x: wa.x + wa.width - w - 12,
        y: wa.y + 10,
        width: w,
        height: Math.max(440, wa.height - 20),
      };
      windowManager.updateBounds(instanceId, bounds);
      frame?.updateBounds(bounds, true);
    } else {
      const w = Math.min(760, wa.width - 40);
      const h = Math.min(600, wa.height - 40);
      const bounds = {
        x: Math.round(wa.x + (wa.width - w) / 2),
        y: Math.round(wa.y + (wa.height - h) / 2),
        width: w,
        height: h,
      };
      windowManager.updateBounds(instanceId, bounds);
      frame?.updateBounds(bounds, true);
    }
  };

  const toggleSideDrawer = () => {
    dockedSide = !dockedSide;
    applyOverlayDock(dockedSide);
    render();
  };

  const setPeekMode = (active) => {
    peeking = active;
    const hostWin = containerEl.closest('.vault-window');
    if (hostWin) hostWin.style.opacity = peeking ? '0.12' : '1';
  };

  // Dock cleanly to the right edge right after the window finishes mounting.
  const rafId = window.requestAnimationFrame(() => applyOverlayDock(true));
  scope.add(() => window.cancelAnimationFrame(rafId));
  scope.add(() => {
    const hostWin = containerEl.closest('.vault-window');
    if (hostWin) {
      hostWin.style.opacity = '';
      hostWin.style.background = '';
    }
  });

  const renderTabContent = () => {
    if (activeTab === 'base') {
      return `
        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Visual Engine (Lazy-Loaded)</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            ${STUDIO_ENGINES.map((eng) => `
              <button type="button" data-engine="${eng.id}" class="${recipe.engine === eng.id ? CLS.chipActive : CLS.chip} p-2.5 flex flex-col gap-0.5">
                <span class="text-[12.5px] font-semibold">${esc(eng.name)}</span>
                <span class="text-[11px] opacity-70 font-normal leading-snug">${esc(eng.desc)}</span>
              </button>
            `).join('')}
          </div>
        </div>

        ${recipe.engine === 'topo' ? `
          <div class="${CLS.card}">
            <div class="${CLS.cardTitle}">Topography Style</div>
            <div class="flex flex-wrap gap-2">
              ${TOPO_STYLES.map((st) => `
                <button type="button" data-topo-style="${st.id}" class="${recipe.topoStyle === st.id ? CLS.chipActive : CLS.chip}">
                  ${esc(st.name)}
                </button>
              `).join('')}
            </div>
            <p class="text-[11.5px] text-[var(--vault-text-muted,#8f8fa6)] m-0">Tip: Adjust Scale / Zoom for contour density, Colors for valley &amp; ridge lines, and click the desktop for elevation ripples.</p>
          </div>
        ` : ''}

        ${recipe.engine === 'three' ? `
          <div class="${CLS.card}">
            <div class="${CLS.cardTitle}">3D World Scene (Three.js)</div>
            <div class="flex flex-wrap gap-2">
              ${THREE_SCENES.map((sc) => `
                <button type="button" data-three-scene="${sc.id}" class="${recipe.threeScene === sc.id ? CLS.chipActive : CLS.chip}">
                  ${esc(sc.name)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${recipe.engine === 'mesh' ? `
          <div class="${CLS.card}">
            <div class="${CLS.cardTitle}">Mesh Gradient Style</div>
            <div class="flex flex-wrap gap-2">
              ${MESH_STYLES.map((st) => `
                <button type="button" data-mesh-style="${st.id}" class="${recipe.meshStyle === st.id ? CLS.chipActive : CLS.chip}">
                  ${esc(st.name)}
                </button>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${recipe.engine === 'media' ? `
          <div class="${CLS.card}">
            <div class="${CLS.cardTitle}">Custom Image, GIF, or MP4/WebM URL</div>
            <div class="flex gap-2">
              <input type="url" data-media-url value="${esc(recipe.mediaUrl)}" placeholder="https://example.com/loop.mp4 or image.jpg" class="${CLS.input}" />
              <button type="button" data-apply-media class="${CLS.btnPrimary} shrink-0">Apply</button>
            </div>
            <label class="flex items-center gap-2 text-[12px] text-[var(--vault-text-primary,#f4f4f7)] cursor-pointer pt-1">
              <input type="checkbox" data-toggle="mediaParallax" ${recipe.mediaParallax ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)]" />
              <span>Subtle mouse parallax depth</span>
            </label>
          </div>
        ` : ''}

        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Motion & Performance</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            ${sliderRow('motion.speed', 'Speed', recipe.motion.speed, 0.2, 2.5, 0.05, '×')}
            ${sliderRow('motion.intensity', 'Intensity', recipe.motion.intensity, 0.2, 1.5, 0.05, '×')}
            ${sliderRow('motion.scale', recipe.engine === 'topo' ? 'Contour Density / Zoom' : 'Scale / Zoom', recipe.motion.scale, 0.5, 2.0, 0.05, '×')}
            ${sliderRow('motion.resScale', 'Resolution Scale', recipe.motion.resScale, 0.5, 1.5, 0.1, '×')}
          </div>
          <div class="flex items-center justify-between gap-2 pt-1">
            <span class="text-[12px] text-[var(--vault-text-secondary,#c8c8d8)]">Frame Rate Cap (auto-pauses at 0 fps behind maximized windows)</span>
            <div class="flex gap-1.5 shrink-0">
              <button type="button" data-fps="30" class="${recipe.motion.fpsCap === 30 ? CLS.chipActive : CLS.chip}">30 FPS</button>
              <button type="button" data-fps="60" class="${recipe.motion.fpsCap === 60 ? CLS.chipActive : CLS.chip}">60 FPS</button>
            </div>
          </div>
        </div>
      `;
    }

    if (activeTab === 'colors') {
      const colorLabels = recipe.engine === 'topo'
        ? [
            ['bg', 'Valley Base'],
            ['c1', 'Major Lines'],
            ['c2', 'Minor Lines'],
            ['c3', 'Silk Glow'],
          ]
        : [
            ['bg', 'Background'],
            ['c1', 'Primary'],
            ['c2', 'Secondary'],
            ['c3', 'Accent'],
          ];
      return `
        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Custom Color Palette</div>
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            ${colorLabels.map(([key, label]) => `
              <label class="flex flex-col gap-1.5 p-2.5 rounded-lg bg-[var(--vault-surface-sunken,rgba(0,0,0,0.3))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] cursor-pointer">
                <span class="text-[11px] text-[var(--vault-text-muted,#9e9eb8)]">${label}</span>
                <div class="flex items-center gap-2">
                  <input type="color" data-color="${key}" value="${esc(recipe.colors[key])}"
                    class="w-7 h-7 rounded cursor-pointer bg-transparent border-0 p-0" />
                  <span class="font-mono text-[11px] text-[var(--vault-text-primary,#e4e4ec)]" data-color-hex="${key}">${esc(recipe.colors[key])}</span>
                </div>
              </label>
            `).join('')}
          </div>
          <label class="flex items-center gap-2 text-[12px] text-[var(--vault-text-primary,#d4d4e0)] cursor-pointer pt-1">
            <input type="checkbox" data-toggle="colors.syncAccent" ${recipe.colors.syncAccent ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)]" />
            <span>Sync Primary color with VaultOS system accent</span>
          </label>
        </div>

        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">1-Click Curated Palettes</div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${STUDIO_PALETTES.map((pal) => `
              <button type="button" data-palette="${pal.id}" class="${CLS.chip} flex items-center justify-between gap-2">
                <span class="truncate">${esc(pal.name)}</span>
                <span class="flex items-center gap-1 shrink-0">
                  <span class="w-3 h-3 rounded-full border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.2))]" style="background:${pal.c1}"></span>
                  <span class="w-3 h-3 rounded-full border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.2))]" style="background:${pal.c2}"></span>
                  <span class="w-3 h-3 rounded-full border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.2))]" style="background:${pal.c3}"></span>
                </span>
              </button>
            `).join('')}
          </div>
        </div>
      `;
    }

    if (activeTab === 'particles') {
      return `
        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Particle & Atmosphere Layer</div>
          <div class="flex flex-wrap gap-2">
            ${PARTICLE_MODES.map((m) => `
              <button type="button" data-particle-mode="${m.id}" class="${recipe.particles.mode === m.id ? CLS.chipActive : CLS.chip}">
                ${esc(m.name)}
              </button>
            `).join('')}
          </div>
        </div>
        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Particle Tuning</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            ${sliderRow('particles.density', 'Density', recipe.particles.density, 15, 160, 5, '')}
            ${sliderRow('particles.size', 'Size', recipe.particles.size, 0.5, 2.5, 0.1, '×')}
            ${sliderRow('particles.speed', 'Drift Speed', recipe.particles.speed, 0.2, 2.5, 0.1, '×')}
            ${sliderRow('particles.opacity', 'Opacity', recipe.particles.opacity, 0.1, 1.0, 0.05, '')}
          </div>
        </div>
      `;
    }

    if (activeTab === 'fx') {
      return `
        <div class="${CLS.card}">
          <div class="flex items-center justify-between">
            <div class="${CLS.cardTitle}">Click Effect (Desktop Clicks)</div>
            <button type="button" data-test-click class="${CLS.btnPrimary} py-1 px-2.5 text-[11px]">Test Click FX</button>
          </div>
          <div class="flex flex-wrap gap-2">
            ${CLICK_FX_MODES.map((m) => `
              <button type="button" data-click-fx="${m.id}" class="${recipe.fx.click === m.id ? CLS.chipActive : CLS.chip}">
                ${esc(m.name)}
              </button>
            `).join('')}
          </div>
          ${recipe.fx.click === 'glyphs' ? `
            <div class="pt-1 space-y-1">
              <div class="text-[11px] text-[var(--vault-text-muted,#9e9eb8)]">Custom Symbols / Emojis (space-separated)</div>
              <input type="text" data-glyphs value="${esc(recipe.fx.glyphs)}" class="${CLS.input}" />
            </div>
          ` : ''}
          <label class="flex items-start gap-2.5 pt-2 border-0 border-t border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))] text-[12.5px] text-[var(--vault-text-primary,#e4e4ec)] cursor-pointer">
            <input type="checkbox" data-toggle="fx.shaderClick" ${recipe.fx.shaderClick !== false ? 'checked' : ''} class="mt-0.5 accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
            <span class="flex flex-col">
              <span class="font-medium">Built-in Shader Click Ripples</span>
              <span class="text-[11px] text-[var(--vault-text-muted,#8f8fa6)]">Pulse the Topography, Fluid, Mesh, or 3D background directly when you click the desktop.</span>
            </span>
          </label>
        </div>

        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Cursor Trail & Pointer Physics</div>
          <div class="flex flex-wrap gap-2">
            ${CURSOR_FX_MODES.map((m) => `
              <button type="button" data-cursor-fx="${m.id}" class="${recipe.fx.cursor === m.id ? CLS.chipActive : CLS.chip}">
                ${esc(m.name)}
              </button>
            `).join('')}
          </div>
          <div class="pt-2">
            ${sliderRow('fx.strength', 'Effect Strength / Force', recipe.fx.strength, 0.3, 2.0, 0.1, '×')}
          </div>
        </div>
      `;
    }

    if (activeTab === 'post') {
      return `
        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Post-Processing & Color Grade</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            ${sliderRow('post.vignette', 'Vignette', recipe.post.vignette, 0, 0.85, 0.05, '')}
            ${sliderRow('post.grain', 'Film Grain', recipe.post.grain, 0, 0.5, 0.02, '')}
            ${sliderRow('post.scanlines', 'CRT Scanlines', recipe.post.scanlines, 0, 0.5, 0.02, '')}
            ${sliderRow('post.blur', 'Backdrop Blur', recipe.post.blur, 0, 16, 1, 'px')}
            ${sliderRow('post.dim', 'Dim Scrim', recipe.post.dim, 0, 70, 2, '%')}
            ${sliderRow('post.saturate', 'Saturation', recipe.post.saturate, 50, 200, 5, '%')}
          </div>
        </div>

        <div class="${CLS.card}">
          <div class="${CLS.cardTitle}">Music & Audio Reactivity</div>
          <label class="flex items-center gap-2 text-[12.5px] text-[var(--vault-text-primary,#e4e4ec)] cursor-pointer">
            <input type="checkbox" data-toggle="audio.enabled" ${recipe.audio.enabled ? 'checked' : ''} class="accent-[var(--vault-accent-primary,#8b5cf6)]" />
            <span>React to Vault Music bass & beat hits in real time</span>
          </label>
          ${sliderRow('audio.sensitivity', 'Audio Sensitivity', recipe.audio.sensitivity, 0.2, 2.0, 0.1, '×')}
        </div>
      `;
    }

    // presets & share
    const shareCode = encodeRecipeCode(recipe);
    return `
      <div class="${CLS.card}">
        <div class="${CLS.cardTitle}">Curated Starter Gallery</div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${STARTER_RECIPES.map((st, idx) => `
            <button type="button" data-starter="${idx}" class="${CLS.chip} p-2.5 flex flex-col gap-1.5">
              <div class="h-8 w-full rounded-md border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.1))]" style="background:linear-gradient(135deg, ${st.colors.bg} 0%, ${st.colors.c1} 52%, ${st.colors.c2} 100%)"></div>
              <span class="text-[11.5px] font-semibold truncate">${esc(st.name)}</span>
              <span class="text-[10px] opacity-65 uppercase">${esc(st.engine === 'three' ? st.threeScene : st.engine === 'topo' ? `topo · ${st.topoStyle}` : st.engine)}</span>
            </button>
          `).join('')}
        </div>
      </div>

      <div class="${CLS.card}">
        <div class="${CLS.cardTitle}">My Saved Presets (${savedPresets.length})</div>
        <div class="flex gap-2">
          <input type="text" data-preset-name value="${esc(recipe.name)}" placeholder="Preset name..." class="${CLS.input}" />
          <button type="button" data-save-preset class="${CLS.btnPrimary} shrink-0">Save Current</button>
        </div>
        ${savedPresets.length ? `
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            ${savedPresets.map((p, idx) => `
              <div class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[var(--vault-surface-sunken,rgba(0,0,0,0.3))] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]">
                <button type="button" data-load-preset="${idx}" class="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer bg-transparent border-0 p-0 text-[var(--vault-text-primary,#f4f4f7)]">
                  <span class="w-4 h-4 rounded-full shrink-0 border border-solid border-[var(--vault-border-strong,rgba(255,255,255,0.2))]" style="background:linear-gradient(135deg,${p.colors?.c1 || '#8b5cf6'},${p.colors?.c2 || '#38bdf8'})"></span>
                  <span class="text-[12px] font-medium truncate text-[var(--vault-text-primary,#f4f4f7)]">${esc(p.name || 'Custom')}</span>
                </button>
                <button type="button" data-del-preset="${idx}" class="text-[11px] text-rose-500 hover:text-rose-400 px-1.5 cursor-pointer bg-transparent border-0">Delete</button>
              </div>
            `).join('')}
          </div>
        ` : `<p class="text-[11.5px] text-[var(--vault-text-muted,#8f8fa6)] m-0">No saved presets yet. Customize your wallpaper and save it here.</p>`}
      </div>

      <div class="${CLS.card}">
        <div class="${CLS.cardTitle}">Share Code (Copy & Paste with Friends)</div>
        <div class="flex gap-2">
          <input type="text" readonly data-share-out value="${esc(shareCode)}" class="${CLS.input} font-mono text-[11px]" />
          <button type="button" data-copy-code class="${CLS.btnPrimary} shrink-0">Copy Code</button>
        </div>
        <div class="flex gap-2">
          <input type="text" data-share-in placeholder="Paste a VWS1:... share code here" class="${CLS.input} font-mono text-[11px]" />
          <button type="button" data-import-code class="${CLS.btn} shrink-0">Import</button>
        </div>
      </div>
    `;
  };

  const render = () => {
    root.innerHTML = `
      <div class="${CLS.header}">
        <div class="flex items-center gap-2.5">
          <label class="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" data-master-toggle ${enabled ? 'checked' : ''} class="w-4 h-4 accent-[var(--vault-accent-primary,#8b5cf6)] cursor-pointer" />
            <span class="text-[13px] font-semibold text-[var(--vault-text-primary,#f4f4f7)]">Studio Active</span>
          </label>
          <span class="text-[11px] px-2 py-0.5 rounded-full bg-[var(--vault-surface-raised,rgba(255,255,255,0.06))] text-[var(--vault-text-secondary,#a6a6bd)] border border-solid border-[var(--vault-border-subtle,rgba(255,255,255,0.08))]">${esc(recipe.engine.toUpperCase())}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" data-peek class="${peeking ? CLS.btnPrimary : CLS.btn}" title="Hold or click to peek at your desktop">Peek</button>
          <button type="button" data-randomize class="${CLS.btn}">Randomize</button>
          <button type="button" data-test-click class="${CLS.btn}">Click FX</button>
          <button type="button" data-side-drawer class="${CLS.btn}" title="Switch between floating side drawer and centered window">
            ${dockedSide ? 'Expand' : 'Overlay'}
          </button>
        </div>
      </div>
      <div class="${CLS.tabs}" role="tablist">
        ${TABS.map((t) => `
          <button type="button" role="tab" aria-selected="${activeTab === t.id}" data-tab="${t.id}" class="${activeTab === t.id ? CLS.tabActive : CLS.tab}">
            ${esc(t.label)}
          </button>
        `).join('')}
      </div>
      <div class="${CLS.body}">
        ${renderTabContent()}
      </div>
    `;
  };

  const setPath = (obj, path, val) => {
    const parts = path.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) cur = cur[parts[i]];
    cur[parts[parts.length - 1]] = val;
  };

  scope.on(root, 'click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;

    if (btn.dataset.tab) {
      activeTab = btn.dataset.tab;
      soundEngine.playClick();
      render();
      return;
    }
    if (btn.hasAttribute('data-randomize')) {
      recipe = randomizeStudioRecipe();
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.hasAttribute('data-test-click')) {
      enabled = true;
      customWallpaperEngine.previewRecipe(recipe, true);
      customWallpaperEngine.triggerTestClick();
      soundEngine.playClick();
      return;
    }
    if (btn.hasAttribute('data-peek')) {
      soundEngine.playClick();
      setPeekMode(!peeking);
      render();
      return;
    }
    if (btn.hasAttribute('data-side-drawer')) {
      soundEngine.playClick();
      toggleSideDrawer();
      return;
    }
    if (btn.dataset.engine) {
      recipe.engine = btn.dataset.engine;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.topoStyle) {
      recipe.topoStyle = btn.dataset.topoStyle;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.threeScene) {
      recipe.threeScene = btn.dataset.threeScene;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.meshStyle) {
      recipe.meshStyle = btn.dataset.meshStyle;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.fps) {
      recipe.motion.fpsCap = Number(btn.dataset.fps) === 30 ? 30 : 60;
      commitLive(true);
      render();
      return;
    }
    if (btn.hasAttribute('data-apply-media')) {
      const inp = root.querySelector('[data-media-url]');
      const rawUrl = inp ? inp.value.trim() : '';
      const safeUrl = sanitizeStudioMediaUrl(rawUrl);
      if (rawUrl && !safeUrl) {
        notificationManager.notify({
          title: 'Invalid Media URL',
          message: 'Enter a valid http:// or https:// image or video URL without quotes or parentheses.',
          type: 'warning',
        });
        return;
      }
      recipe.mediaUrl = safeUrl;
      if (inp) inp.value = safeUrl;
      enabled = true;
      commitLive(true);
      notificationManager.notify({
        title: 'Wallpaper Studio',
        message: safeUrl ? 'Custom media URL applied.' : 'Custom media URL cleared.',
        type: 'success',
      });
      return;
    }
    if (btn.dataset.palette) {
      const pal = STUDIO_PALETTES.find((p) => p.id === btn.dataset.palette);
      if (pal) {
        recipe.colors = { ...recipe.colors, bg: pal.bg, c1: pal.c1, c2: pal.c2, c3: pal.c3, syncAccent: false };
        enabled = true;
        soundEngine.playClick();
        commitLive(true);
        render();
      }
      return;
    }
    if (btn.dataset.particleMode) {
      recipe.particles.mode = btn.dataset.particleMode;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.clickFx) {
      recipe.fx.click = btn.dataset.clickFx;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      if (recipe.fx.click !== 'none') {
        customWallpaperEngine.triggerTestClick();
      }
      render();
      return;
    }
    if (btn.dataset.cursorFx) {
      recipe.fx.cursor = btn.dataset.cursorFx;
      enabled = true;
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (btn.dataset.starter != null) {
      const st = STARTER_RECIPES[Number(btn.dataset.starter)];
      if (st) {
        recipe = normalizeStudioRecipe(st);
        enabled = true;
        soundEngine.playClick();
        commitLive(true);
        render();
      }
      return;
    }
    if (btn.hasAttribute('data-save-preset')) {
      const nameInp = root.querySelector('[data-preset-name]');
      const cleanName = (nameInp?.value || recipe.name || 'Custom Wallpaper').trim().slice(0, 48);
      recipe.name = cleanName;
      savedPresets = [normalizeStudioRecipe(recipe), ...savedPresets.filter((p) => p.name !== cleanName)].slice(0, 24);
      settingsManager.set('customWallpaperPresets', savedPresets);
      commitLive(true);
      soundEngine.playClick();
      notificationManager.notify({ title: 'Wallpaper Studio', message: `Saved "${cleanName}" to My Presets.`, type: 'success' });
      render();
      return;
    }
    if (btn.dataset.loadPreset != null) {
      const preset = savedPresets[Number(btn.dataset.loadPreset)];
      if (preset) {
        recipe = normalizeStudioRecipe(preset);
        enabled = true;
        soundEngine.playClick();
        commitLive(true);
        render();
      }
      return;
    }
    if (btn.dataset.delPreset != null) {
      const idx = Number(btn.dataset.delPreset);
      savedPresets.splice(idx, 1);
      settingsManager.set('customWallpaperPresets', [...savedPresets]);
      soundEngine.playClick();
      render();
      return;
    }
    if (btn.hasAttribute('data-copy-code')) {
      const code = encodeRecipeCode(recipe);
      navigator.clipboard?.writeText(code).catch(() => {});
      soundEngine.playClick();
      notificationManager.notify({ title: 'Share Code Copied', message: 'Paste it in Wallpaper Studio to load this desktop.', type: 'success' });
      return;
    }
    if (btn.hasAttribute('data-import-code')) {
      const inp = root.querySelector('[data-share-in]');
      const decoded = decodeRecipeCode(inp?.value || '');
      if (!decoded) {
        notificationManager.notify({ title: 'Invalid Share Code', message: 'Could not decode that Wallpaper Studio code.', type: 'warning' });
        return;
      }
      recipe = decoded;
      enabled = true;
      commitLive(true);
      soundEngine.playClick();
      notificationManager.notify({ title: 'Wallpaper Imported', message: `Loaded "${decoded.name}".`, type: 'success' });
      render();
    }
  });

  scope.on(root, 'input', (e) => {
    const target = e.target;
    if (target.dataset.slider) {
      const val = Number(target.value);
      setPath(recipe, target.dataset.slider, val);
      const badge = root.querySelector(`[data-val-for="${target.dataset.slider}"]`);
      if (badge) {
        const suffix = badge.textContent.replace(/^-?[\d.]+/, '');
        badge.textContent = `${val}${suffix}`;
      }
      if (!enabled) {
        enabled = true;
        const master = root.querySelector('[data-master-toggle]');
        if (master) master.checked = true;
      }
      commitLive(false);
      return;
    }
    if (target.dataset.color) {
      recipe.colors[target.dataset.color] = target.value;
      if (target.dataset.color === 'c1') recipe.colors.syncAccent = false;
      const hexSpan = root.querySelector(`[data-color-hex="${target.dataset.color}"]`);
      if (hexSpan) hexSpan.textContent = target.value;
      if (!enabled) {
        enabled = true;
        const master = root.querySelector('[data-master-toggle]');
        if (master) master.checked = true;
      }
      commitLive(false);
      return;
    }
    if (target.hasAttribute('data-glyphs')) {
      recipe.fx.glyphs = target.value;
      commitLive(false);
    }
  });

  scope.on(root, 'change', (e) => {
    const target = e.target;
    if (target.hasAttribute('data-master-toggle')) {
      enabled = Boolean(target.checked);
      soundEngine.playClick();
      commitLive(true);
      render();
      return;
    }
    if (target.dataset.toggle) {
      setPath(recipe, target.dataset.toggle, Boolean(target.checked));
      soundEngine.playToggle(Boolean(target.checked));
      commitLive(true);
      render();
    }
  });

  render();

  return () => {
    scope.dispose();
    containerEl.textContent = '';
  };
}

export default {
  id: 'wallpaper-studio',
  name: 'Wallpaper Studio',
  icon: 'wallpaper-studio',
  category: 'Personalization',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 392, height: 640 },
  minSize: { width: 330, height: 420 },
  mount,
};
