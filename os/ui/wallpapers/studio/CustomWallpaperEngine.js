/**
 * @fileoverview VaultOS Custom Wallpaper Studio Compositor.
 * Hosts the 4-layer stack (Post-FX, lazy-loaded Base Engine, Particles, Click/Cursor FX),
 * wires MusicEngine FFT reactivity, and enforces 0 fps auto-pause behind maximized windows
 * and hidden tabs.
 * @module os/ui/wallpapers/studio/CustomWallpaperEngine
 */

import Store from '../../../core/Store.js';
import settingsManager from '../../../core/SettingsManager.js';
import musicEngine from '../../../core/MusicEngine.js';
import { DEFAULT_STUDIO_RECIPE, normalizeStudioRecipe, sanitizeStudioMediaUrl } from './recipe.js';
import { ParticlesAndFxLayer } from './particlesAndFx.js';

const ENGINE_LOADERS = {
  mesh: () => import('./engines/meshEngine.js').then((m) => m.createMeshEngine),
  fluid: () => import('./engines/fluidEngine.js').then((m) => m.createFluidEngine),
  topo: () => import('./engines/topoEngine.js').then((m) => m.createTopoEngine),
  three: () => import('./engines/threeEngine.js').then((m) => m.createThreeEngine),
};

class CustomWallpaperEngine {
  constructor() {
    this._host = null;
    this._root = null;
    this._baseHost = null;
    this._mediaEl = null;
    this._fxCanvas = null;
    this._fxLayer = null;
    this._vignetteEl = null;
    this._scanlinesEl = null;
    this._grainEl = null;
    this._dimEl = null;

    this._enabled = false;
    this._recipe = normalizeStudioRecipe(DEFAULT_STUDIO_RECIPE);
    this._activeEngineId = null;
    this._activeEngine = null;
    this._engineLoadToken = 0;

    this._raf = 0;
    this._lastNow = 0;
    this._lastDraw = 0;
    this._width = 1;
    this._height = 1;
    this._lastResScale = 1;
    this._bodyObserver = null;
    this._px = 0.5;
    this._py = 0.5;
    this._unsubs = [];

    this._onResize = () => this._handleResize();
    this._onVisibility = () => this._syncLoop();
    this._onPointerMove = (e) => this._handlePointerMove(e);
    this._onPointerDown = (e) => this._handlePointerDown(e);
    this._tick = (now) => this._frame(now);
  }

  mount(desktopRoot) {
    if (!desktopRoot) return;
    if (this._root && this._root.isConnected && this._host === desktopRoot) {
      this._readFromSettings();
      return;
    }

    this.destroy();
    this._host = desktopRoot;

    const root = document.createElement('div');
    root.className = 'vault-custom-wallpaper absolute inset-0 w-full h-full pointer-events-none overflow-hidden z-[1] hidden';
    root.setAttribute('aria-hidden', 'true');

    const baseHost = document.createElement('div');
    baseHost.className = 'vault-cw-base absolute inset-0 w-full h-full';

    const fxCanvas = document.createElement('canvas');
    fxCanvas.className = 'vault-cw-fx absolute inset-0 w-full h-full pointer-events-none';

    const vignetteEl = document.createElement('div');
    vignetteEl.className = 'vault-cw-vignette absolute inset-0 pointer-events-none';

    const scanlinesEl = document.createElement('div');
    scanlinesEl.className = 'vault-cw-scanlines absolute inset-0 pointer-events-none';
    scanlinesEl.style.backgroundImage = 'repeating-linear-gradient(0deg, rgba(0,0,0,0.55) 0px, rgba(0,0,0,0.55) 1px, transparent 1px, transparent 3px)';

    const grainEl = document.createElement('div');
    grainEl.className = 'vault-cw-grain absolute inset-0 pointer-events-none mix-blend-overlay';
    grainEl.style.backgroundImage =
      'radial-gradient(rgba(255,255,255,0.45) 0.6px, transparent 0.6px), radial-gradient(rgba(0,0,0,0.45) 0.6px, transparent 0.6px)';
    grainEl.style.backgroundSize = '4px 4px';
    grainEl.style.backgroundPosition = '0 0, 2px 2px';

    const dimEl = document.createElement('div');
    dimEl.className = 'vault-cw-dim absolute inset-0 pointer-events-none bg-black';

    root.append(baseHost, fxCanvas, vignetteEl, scanlinesEl, grainEl, dimEl);
    desktopRoot.insertBefore(root, desktopRoot.firstChild);

    this._root = root;
    this._baseHost = baseHost;
    this._fxCanvas = fxCanvas;
    this._fxLayer = new ParticlesAndFxLayer(fxCanvas);
    this._vignetteEl = vignetteEl;
    this._scanlinesEl = scanlinesEl;
    this._grainEl = grainEl;
    this._dimEl = dimEl;

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });

    this._unsubs.push(
      Store.on('settings:changed', ({ key }) => {
        if (
          key === null ||
          key === 'customWallpaperEnabled' ||
          key === 'customWallpaperRecipe' ||
          key === 'reducedMotion' ||
          key === 'potatoMode' ||
          key === 'accent' ||
          key === 'customAccentHex'
        ) {
          this._readFromSettings();
        }
      })
    );

    const onWinChange = () => this._syncLoop();
    this._unsubs.push(Store.on('window:created', onWinChange));
    this._unsubs.push(Store.on('window:closed', onWinChange));
    this._unsubs.push(Store.on('window:stateChanged', onWinChange));
    this._unsubs.push(Store.on('shell:modeChanged', () => {
      this._handleResize();
      this._syncLoop();
    }));

    if (typeof MutationObserver !== 'undefined') {
      this._bodyObserver = new MutationObserver(() => this._syncLoop());
      this._bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class'],
      });
    }

    this._handleResize();
    this._readFromSettings();
  }

  /** Apply an in-memory preview recipe without forcing a settings write yet. */
  previewRecipe(recipe, enabled = true) {
    this._enabled = Boolean(enabled);
    this._recipe = this._resolveAccent(normalizeStudioRecipe(recipe));
    this._applyState();
  }

  /** Programmatically trigger a click effect (e.g. from a "Test Click FX" button). */
  triggerTestClick() {
    if (!this._enabled) return;
    const x = this._width * (0.3 + Math.random() * 0.4);
    const y = this._height * (0.3 + Math.random() * 0.4);
    this._fxLayer?.onPointerDown(x, y, this._recipe);
    if (this._recipe.fx.shaderClick !== false) {
      this._activeEngine?.onPointerDown?.(x / this._width, y / this._height, this._recipe);
    }
    this._syncLoop();
  }

  _resolveAccent(recipe) {
    if (!recipe.colors.syncAccent) return recipe;
    const cs = getComputedStyle(document.documentElement);
    const raw = (cs.getPropertyValue('--vault-accent-primary') || '').trim();
    if (/^#[0-9a-fA-F]{6}$/.test(raw)) {
      return { ...recipe, colors: { ...recipe.colors, c1: raw.toLowerCase() } };
    }
    return recipe;
  }

  _readFromSettings() {
    this._enabled = Boolean(settingsManager.get('customWallpaperEnabled'));
    const saved = settingsManager.get('customWallpaperRecipe');
    this._recipe = this._resolveAccent(normalizeStudioRecipe(saved || DEFAULT_STUDIO_RECIPE));
    this._applyState();
  }

  _applyState() {
    if (!this._root) return;
    const active = this._enabled;
    this._root.classList.toggle('hidden', !active);
    document.body.classList.toggle('vault-custom-wallpaper-active', active && this._recipe.engine !== 'none');
    Store.emit('custom-wallpaper:changed', { active: active && this._recipe.engine !== 'none' });

    // Suppress underlying default live wallpaper canvas when Studio owns the base layer
    const liveLayer = this._host?.querySelector('.vault-live-wallpaper-layer');
    if (liveLayer) {
      liveLayer.style.visibility = active && this._recipe.engine !== 'none' ? 'hidden' : '';
    }

    if (!active) {
      this._stopLoop();
      this._disposeBaseEngine();
      return;
    }

    this._applyPostFx();
    this._syncBaseEngine();
    const nextResScale = this._recipe?.motion?.resScale || 1;
    if (nextResScale !== this._lastResScale) {
      this._handleResize();
    }
    this._syncLoop();
  }

  _applyPostFx() {
    const { post, colors } = this._recipe;
    if (this._baseHost) {
      const filters = [];
      if (post.blur > 0) filters.push(`blur(${post.blur}px)`);
      if (post.saturate !== 100) filters.push(`saturate(${post.saturate}%)`);
      this._baseHost.style.filter = filters.join(' ');
      this._baseHost.style.backgroundColor = this._recipe.engine === 'none' ? 'transparent' : colors.bg;
    }
    if (this._vignetteEl) {
      this._vignetteEl.style.background = post.vignette > 0
        ? `radial-gradient(circle at center, transparent 42%, rgba(0,0,0,${post.vignette}) 100%)`
        : 'none';
    }
    if (this._scanlinesEl) {
      this._scanlinesEl.style.opacity = String(post.scanlines);
    }
    if (this._grainEl) {
      this._grainEl.style.opacity = String(post.grain);
    }
    if (this._dimEl) {
      this._dimEl.style.opacity = String(post.dim / 100);
    }
  }

  _disposeBaseEngine() {
    this._engineLoadToken += 1;
    if (this._activeEngine) {
      try { this._activeEngine.destroy(); } catch {}
      this._activeEngine = null;
    }
    this._activeEngineId = null;
    if (this._mediaEl) {
      try { this._mediaEl.pause?.(); } catch {}
      this._mediaEl.remove();
      this._mediaEl = null;
    }
    if (this._baseHost) this._baseHost.textContent = '';
  }

  _syncBaseEngine() {
    const wanted = this._recipe.engine;

    if (wanted === 'none') {
      if (this._activeEngineId !== 'none') {
        this._disposeBaseEngine();
        this._activeEngineId = 'none';
      }
      return;
    }

    if (wanted === 'media') {
      if (this._activeEngineId !== 'media') {
        this._disposeBaseEngine();
        this._activeEngineId = 'media';
      }
      this._syncMediaElement();
      return;
    }

    if (this._activeEngineId === wanted && this._activeEngine) {
      this._activeEngine.updateRecipe?.(this._recipe);
      return;
    }

    this._disposeBaseEngine();
    this._activeEngineId = wanted;
    const loader = ENGINE_LOADERS[wanted];
    if (!loader) return;
    const token = ++this._engineLoadToken;

    loader().then((createEngine) => {
      if (token !== this._engineLoadToken || !this._enabled || !this._baseHost) return;
      const engine = createEngine(this._baseHost, this._recipe);
      this._activeEngine = engine;
      const dpr = Math.min(2, (window.devicePixelRatio || 1) * this._recipe.motion.resScale);
      engine.resize?.(this._width, this._height, dpr);
      this._syncLoop();
    }).catch((err) => {
      console.error(`[WallpaperStudio] Failed to load "${wanted}" engine:`, err);
    });
  }

  _syncMediaElement() {
    const url = sanitizeStudioMediaUrl(this._recipe.mediaUrl);
    if (!url) {
      if (this._mediaEl) {
        try { this._mediaEl.pause?.(); } catch {}
        this._mediaEl.remove();
        this._mediaEl = null;
      }
      return;
    }
    const isVideo = /\.(mp4|webm|ogg)(\?|#|$)/i.test(url);
    const currentSrc = this._mediaEl?.dataset?.src || '';
    if (currentSrc === url) return;

    if (this._mediaEl) {
      try { this._mediaEl.pause?.(); } catch {}
      this._mediaEl.remove();
    }

    if (isVideo) {
      const vid = document.createElement('video');
      vid.src = url;
      vid.dataset.src = url;
      vid.autoplay = true;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      vid.className = 'w-[106%] h-[106%] -ml-[3%] -mt-[3%] object-cover transition-transform duration-150 ease-out';
      this._baseHost.appendChild(vid);
      this._mediaEl = vid;
      vid.play().catch(() => {});
    } else {
      const img = document.createElement('div');
      img.dataset.src = url;
      img.className = 'w-[106%] h-[106%] -ml-[3%] -mt-[3%] bg-cover bg-center transition-transform duration-150 ease-out';
      img.style.backgroundImage = `url("${url}")`;
      this._baseHost.appendChild(img);
      this._mediaEl = img;
    }
  }

  _shouldPause() {
    if (!this._enabled) return true;
    if (document.hidden) return true;
    const isLocked = document.body.classList.contains('auth-gated');
    if ((document.body.classList.contains('os-window-maximized') || document.body.classList.contains('os-game-active')) && !isLocked) return true;
    if (settingsManager.get('reducedMotion') || settingsManager.get('potatoMode')) return true;
    return false;
  }

  _handleResize() {
    if (!this._host) return;
    const rect = this._host.getBoundingClientRect();
    this._width = Math.max(1, Math.round(rect.width || window.innerWidth));
    this._height = Math.max(1, Math.round(rect.height || window.innerHeight));
    const resScale = this._recipe?.motion?.resScale || 1;
    this._lastResScale = resScale;
    const dpr = Math.min(2, (window.devicePixelRatio || 1) * resScale);
    this._fxLayer?.resize(this._width, this._height, dpr);
    this._activeEngine?.resize?.(this._width, this._height, dpr);
  }

  _handlePointerMove(e) {
    if (!this._enabled || this._shouldPause()) return;
    const x = e.clientX;
    const y = e.clientY;
    this._px = x / Math.max(1, this._width);
    this._py = y / Math.max(1, this._height);

    this._fxLayer?.onPointerMove(x, y, this._recipe);
    this._activeEngine?.onPointerMove?.(this._px, this._py, this._recipe);

    if (this._mediaEl && this._recipe.mediaParallax) {
      const tx = (0.5 - this._px) * 18;
      const ty = (0.5 - this._py) * 14;
      this._mediaEl.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0)`;
    }
  }

  _handlePointerDown(e) {
    if (!this._enabled || this._shouldPause()) return;
    const target = e.target;
    if (target?.closest?.('.vault-window, .vault-dock, .vault-topbar, .vault-ctx-menu, .vault-start-launcher')) {
      return;
    }
    this._fxLayer?.onPointerDown(e.clientX, e.clientY, this._recipe);
    if (this._recipe.fx.shaderClick !== false) {
      this._activeEngine?.onPointerDown?.(e.clientX / Math.max(1, this._width), e.clientY / Math.max(1, this._height), this._recipe);
    }
    this._syncLoop();
  }

  _syncLoop() {
    if (this._shouldPause()) {
      this._stopLoop();
      // Paint one frozen still frame when paused (Potato Mode / Reduced Motion) so the
      // desktop never collapses to a black void.
      if (this._enabled && this._activeEngine?.step) {
        try { this._activeEngine.step(0.016, this._recipe, 0); } catch {}
      }
      if (this._mediaEl?.tagName === 'VIDEO') {
        try { this._mediaEl.pause(); } catch {}
      }
      return;
    }
    if (this._mediaEl?.tagName === 'VIDEO') {
      this._mediaEl.play().catch(() => {});
    }
    const needsRaf = Boolean(this._activeEngine) || this._fxLayer?.hasActiveFx(this._recipe);
    if (!needsRaf) {
      this._stopLoop();
      return;
    }
    if (!this._raf) {
      this._lastNow = performance.now();
      this._lastDraw = 0;
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _frame(now) {
    this._raf = 0;
    if (this._shouldPause()) return;

    const minMs = this._recipe.motion.fpsCap === 30 ? 32 : 14;
    if (this._lastDraw && now - this._lastDraw < minMs) {
      this._raf = requestAnimationFrame(this._tick);
      return;
    }

    const dt = Math.min(0.06, Math.max(0.001, (now - this._lastNow) / 1000));
    this._lastNow = now;
    this._lastDraw = now;

    const audio = this._recipe.audio.enabled ? musicEngine.getAudioReactivityFrame() : null;
    this._activeEngine?.step?.(dt, this._recipe, audio);
    this._fxLayer?.step(dt, this._recipe, audio);

    if (Boolean(this._activeEngine) || this._fxLayer?.hasActiveFx(this._recipe)) {
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  destroy() {
    this._stopLoop();
    this._disposeBaseEngine();
    if (this._bodyObserver) {
      this._bodyObserver.disconnect();
      this._bodyObserver = null;
    }
    for (const u of this._unsubs) {
      try { u(); } catch {}
    }
    this._unsubs = [];
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    if (this._root) {
      this._root.remove();
      this._root = null;
    }
    this._host = null;
    document.body.classList.remove('vault-custom-wallpaper-active');
  }
}

const customWallpaperEngine = new CustomWallpaperEngine();
export default customWallpaperEngine;
