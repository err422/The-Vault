/**
 * ============================================================================
 *  LiveWallpaperEngine.js — Full-Scene Interactive Live Wallpapers & Video
 * ============================================================================
 *  Renders 10 complete, self-contained animated worlds plus custom looping
 *  MP4/WebM video wallpapers directly inside `.vault-desktop` (z-index: 0),
 *  working seamlessly across Desktop, iPadOS, Phone, and Lock Screen.
 *
 *  Worlds:
 *    1. dynamic-alpine     — Real-clock Time-of-Day mountain horizon
 *    2. sakura-river       — Moonlit twilight river with tumbling sakura petals
 *    3. ocean-tide         — Nocturnal ocean swells & bioluminescent foam
 *    4. black-hole         — Relativistic singularity & swirling accretion disk
 *    5. ringed-planet      — Atmospheric gas giant with front/back ice rings
 *    6. lofi-city          — Rainy Midnight Tokyo skyline, train & reflections
 *    7. starlit-campfire   — Milky Way pine clearing with embers & fireflies
 *    8. liquid-obsidian    — WebGL molten obsidian shader (+ 2D fallback)
 *    9. topo-waves         — 3D perspective silk topographic elevation waves
 *   10. synthwave-highway  — Retro striped sun, jagged peaks & rushing grid
 *
 *  Controls & Smart Power Management:
 *    - Animation Speed (0.4x – 2.0x)
 *    - Performance Presets: eco (24fps/0.75x), balanced (40fps/1.0x), ultra (60fps/1.5x)
 *    - Accent Color Tinting toggle
 *    - Frame-retention Auto-Pause when a window is maximized, tab is hidden,
 *      or Potato Mode / Reduced Motion is active (0% idle CPU/GPU).
 * ============================================================================
 */

import Store from '../core/Store.js';
import settingsManager, {
  WALLPAPERS,
  sanitizeWallpaperUrl,
  isVideoWallpaperUrl
} from '../core/SettingsManager.js';

const QUALITY_SPECS = {
  eco:      { minFrameMs: 40, dprCap: 0.75, density: 0.55 },
  balanced: { minFrameMs: 24, dprCap: 1.0,  density: 0.85 },
  ultra:    { minFrameMs: 15, dprCap: 1.5,  density: 1.0  }
};

const MAX_RIPPLES = 12;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpRgb(c1, c2, t) {
  return [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t))
  ];
}

function rgbStr(c, a = 1) {
  return a >= 0.999
    ? `rgb(${c[0]}, ${c[1]}, ${c[2]})`
    : `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;
}

function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function readAccentRgb() {
  const styles = getComputedStyle(document.documentElement);
  const raw = styles.getPropertyValue('--vault-accent-rgb').trim();
  if (raw) {
    const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return parts;
    }
  }
  return [139, 92, 246];
}

// Astronomical sky keyframes for Alpine Horizon (hours 0..24)
const ALPINE_KEYFRAMES = [
  { h: 0.0,  skyTop: [5, 9, 24],     skyMid: [11, 20, 44],   skyLow: [20, 32, 62],   m1: [16, 26, 48],  m2: [11, 18, 35],  m3: [6, 11, 22],   stars: 1.0,  mist: [72, 108, 165],  sunAlpha: 0 },
  { h: 5.2,  skyTop: [12, 16, 42],   skyMid: [42, 34, 74],   skyLow: [128, 76, 104], m1: [34, 32, 62],  m2: [22, 22, 44],  m3: [12, 14, 28],  stars: 0.55, mist: [188, 126, 146], sunAlpha: 0.4 },
  { h: 6.8,  skyTop: [36, 76, 134],  skyMid: [118, 128, 174],skyLow: [246, 178, 132],m1: [76, 86, 124], m2: [48, 56, 88],  m3: [24, 30, 52],  stars: 0.05, mist: [252, 204, 168], sunAlpha: 0.95 },
  { h: 11.5, skyTop: [24, 98, 176],  skyMid: [76, 152, 218], skyLow: [174, 216, 242],m1: [78, 118, 156],m2: [46, 78, 114], m3: [22, 44, 72],  stars: 0.0,  mist: [218, 236, 250], sunAlpha: 1.0 },
  { h: 17.5, skyTop: [26, 52, 106],  skyMid: [114, 74, 118], skyLow: [242, 138, 92], m1: [64, 52, 86],  m2: [38, 34, 62],  m3: [18, 18, 36],  stars: 0.15, mist: [244, 164, 122], sunAlpha: 0.95 },
  { h: 19.6, skyTop: [10, 16, 44],   skyMid: [34, 28, 68],   skyLow: [96, 52, 86],   m1: [26, 26, 52],  m2: [16, 18, 38],  m3: [8, 11, 24],   stars: 0.78, mist: [116, 86, 138],  sunAlpha: 0.1 },
  { h: 24.0, skyTop: [5, 9, 24],     skyMid: [11, 20, 44],   skyLow: [20, 32, 62],   m1: [16, 26, 48],  m2: [11, 18, 35],  m3: [6, 11, 22],   stars: 1.0,  mist: [72, 108, 165],  sunAlpha: 0 }
];

function sampleAlpinePalette(hourFloat) {
  const h = ((hourFloat % 24) + 24) % 24;
  let a = ALPINE_KEYFRAMES[0];
  let b = ALPINE_KEYFRAMES[ALPINE_KEYFRAMES.length - 1];
  for (let i = 0; i < ALPINE_KEYFRAMES.length - 1; i++) {
    if (h >= ALPINE_KEYFRAMES[i].h && h <= ALPINE_KEYFRAMES[i + 1].h) {
      a = ALPINE_KEYFRAMES[i];
      b = ALPINE_KEYFRAMES[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, b.h - a.h);
  const t = clamp((h - a.h) / span, 0, 1);
  return {
    skyTop: lerpRgb(a.skyTop, b.skyTop, t),
    skyMid: lerpRgb(a.skyMid, b.skyMid, t),
    skyLow: lerpRgb(a.skyLow, b.skyLow, t),
    m1: lerpRgb(a.m1, b.m1, t),
    m2: lerpRgb(a.m2, b.m2, t),
    m3: lerpRgb(a.m3, b.m3, t),
    mist: lerpRgb(a.mist, b.mist, t),
    stars: lerp(a.stars, b.stars, t),
    sunAlpha: lerp(a.sunAlpha, b.sunAlpha, t)
  };
}

// Compact WebGL1 Fragment Shader for Liquid Obsidian
const LIQUID_VERT_SRC = `
  attribute vec2 a_pos;
  void main() {
    gl_Position = vec4(a_pos, 0.0, 1.0);
  }
`;

const LIQUID_FRAG_SRC = `
  precision mediump float;
  uniform vec2 u_res;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec3 u_accent;
  uniform float u_tint;
  uniform vec4 u_ripples[6];

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = rot * p * 2.02;
      a *= 0.5;
    }
    return v;
  }

  float heightField(vec2 uv, float t) {
    vec2 p = uv * 2.6;
    vec2 q = vec2(
      fbm(p + vec2(t * 0.14, -t * 0.11)),
      fbm(p + vec2(-t * 0.12 + 3.1, t * 0.15 + 1.7))
    );
    vec2 r = vec2(
      fbm(p + 2.2 * q + vec2(1.4, 2.8) + t * 0.09),
      fbm(p + 2.2 * q + vec2(5.2, 1.3) - t * 0.08)
    );
    float h = fbm(p + 1.8 * r);

    // Subtle cursor well & ripples
    float aspect = u_res.x / max(u_res.y, 1.0);
    vec2 dMouse = (uv - u_mouse) * vec2(aspect, 1.0);
    h += 0.12 * exp(-dot(dMouse, dMouse) * 14.0);

    for (int i = 0; i < 6; i++) {
      vec4 rp = u_ripples[i];
      if (rp.w > 0.001) {
        vec2 d = (uv - rp.xy) * vec2(aspect, 1.0);
        float dist = length(d);
        float wave = sin((dist - rp.z * 0.55) * 28.0) * exp(-abs(dist - rp.z * 0.55) * 9.0);
        h += wave * rp.w * 0.16;
      }
    }
    return h;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_res, vec2(1.0));
    float t = u_time;
    float eps = 0.008;
    float h = heightField(uv, t);
    float hx = heightField(uv + vec2(eps, 0.0), t);
    float hy = heightField(uv + vec2(0.0, eps), t);

    vec3 norm = normalize(vec3((h - hx) * 7.5, (h - hy) * 7.5, 0.45));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);
    vec3 light1 = normalize(vec3(0.45 + (u_mouse.x - 0.5) * 0.4, 0.55 + (u_mouse.y - 0.5) * 0.4, 0.8));
    vec3 light2 = normalize(vec3(-0.65, -0.45, 0.55));

    float diff1 = max(dot(norm, light1), 0.0);
    float spec1 = pow(max(dot(reflect(-light1, norm), viewDir), 0.0), 32.0);
    float spec2 = pow(max(dot(reflect(-light2, norm), viewDir), 0.0), 18.0);
    float fresnel = pow(1.0 - max(dot(norm, viewDir), 0.0), 2.8);

    vec3 baseObsidian = vec3(0.025, 0.028, 0.052);
    vec3 midMetal = vec3(0.085, 0.095, 0.145);
    vec3 colA = mix(vec3(0.42, 0.30, 0.85), u_accent, u_tint * 0.85);
    vec3 colB = mix(vec3(0.14, 0.68, 0.88), u_accent * 0.85 + vec3(0.15), u_tint * 0.65);

    vec3 col = mix(baseObsidian, midMetal, clamp(h * 1.15, 0.0, 1.0));
    col += colA * diff1 * 0.24;
    col += colB * fresnel * 0.46;
    col += mix(vec3(0.82, 0.88, 1.0), u_accent + vec3(0.35), u_tint * 0.5) * spec1 * 0.62;
    col += colA * spec2 * 0.36;

    // Gentle edge vignette for clean desktop icon framing
    vec2 vig = uv - 0.5;
    col *= 1.0 - dot(vig, vig) * 0.45;
    gl_FragColor = vec4(col, 1.0);
  }
`;

class LiveWallpaperEngine {
  constructor() {
    this._host = null;
    this._layer = null;
    this._canvas = null;
    this._ctx = null;
    this._glCanvas = null;
    this._gl = null;
    this._glProg = null;
    this._glLocs = null;
    this._glFailed = false;
    this._video = null;
    this._activeVideoUrl = '';

    this._mode = 'none'; // 'none' | 'scene' | 'video'
    this._sceneId = '';
    this._speed = 1.0;
    this._quality = 'balanced';
    this._autoPause = true;
    this._matchAccent = false;
    this._reducedMotion = false;
    this._accent = [139, 92, 246];

    this._width = 1;
    this._height = 1;
    this._dpr = 1;
    this._raf = 0;
    this._lastTime = 0;
    this._elapsed = 0;
    this._hasPaintedCurrent = false;

    // Pointer & ripple state
    this._pointerX = 0.5;
    this._pointerY = 0.5;
    this._smoothX = 0.5;
    this._smoothY = 0.5;
    this._pointerVx = 0;
    this._pointerVy = 0;
    this._lastWakeTime = 0;
    this._ripples = [];

    // Procedural scene data pools
    this._state = Object.create(null);

    this._unsubs = [];
    this._onResize = this._handleResize.bind(this);
    this._onVisibility = this._syncLoop.bind(this);
    this._onPointerMove = this._handlePointerMove.bind(this);
    this._onPointerDown = this._handlePointerDown.bind(this);
    this._tick = this._frame.bind(this);
  }

  mount(desktopRoot) {
    if (!desktopRoot) return;
    if (this._layer && this._layer.isConnected && this._host === desktopRoot) {
      this._readFromSettings();
      return;
    }

    this.destroy();
    this._host = desktopRoot;

    const layer = document.createElement('div');
    layer.className = 'vault-live-wallpaper-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;overflow:hidden;display:none;';

    const canvas = document.createElement('canvas');
    canvas.className = 'vault-live-wp-canvas';
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    layer.appendChild(canvas);

    desktopRoot.insertBefore(layer, desktopRoot.firstChild);

    this._layer = layer;
    this._canvas = canvas;
    this._ctx = canvas.getContext('2d', { alpha: false });

    window.addEventListener('resize', this._onResize, { passive: true });
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerdown', this._onPointerDown, { passive: true });

    this._unsubs.push(Store.on('settings:changed', ({ key }) => {
      if (
        key === null ||
        key === 'wallpaper' ||
        key === 'customWallpaperUrl' ||
        key === 'liveWallpaperSpeed' ||
        key === 'liveWallpaperQuality' ||
        key === 'liveWallpaperAutoPause' ||
        key === 'liveWallpaperMatchAccent' ||
        key === 'reducedMotion' ||
        key === 'potatoMode' ||
        key === 'accent' ||
        key === 'customAccentHex' ||
        key === 'theme'
      ) {
        this._readFromSettings();
      }
    }));

    this._unsubs.push(Store.on('window:stateChanged', () => this._syncLoop()));
    this._unsubs.push(Store.on('window:closed', () => this._syncLoop()));
    this._unsubs.push(Store.on('window:created', () => this._syncLoop()));
    this._unsubs.push(Store.on('shell:modeChanged', () => this._handleResize()));

    this._handleResize();
    this._readFromSettings();
  }

  _readFromSettings() {
    const customUrl = sanitizeWallpaperUrl(settingsManager.get('customWallpaperUrl') || '');
    const wpId = settingsManager.get('wallpaper') || 'vault-default';
    const wp = WALLPAPERS.find((w) => w.id === wpId);

    const prevMode = this._mode;
    const prevScene = this._sceneId;
    const prevQuality = this._quality;
    const prevVideo = this._activeVideoUrl;

    this._speed = clamp(Number(settingsManager.get('liveWallpaperSpeed') ?? 1.0) || 1.0, 0.4, 2.0);
    const q = settingsManager.get('liveWallpaperQuality') || 'balanced';
    this._quality = QUALITY_SPECS[q] ? q : 'balanced';
    this._autoPause = settingsManager.get('liveWallpaperAutoPause') !== false;
    this._matchAccent = Boolean(settingsManager.get('liveWallpaperMatchAccent'));
    this._reducedMotion = Boolean(settingsManager.get('reducedMotion')) || Boolean(settingsManager.get('potatoMode'));
    this._accent = readAccentRgb();

    if (customUrl && isVideoWallpaperUrl(customUrl)) {
      this._mode = 'video';
      this._sceneId = '';
      this._activeVideoUrl = customUrl;
    } else if (!customUrl && wp && wp.kind === 'live' && wp.sceneId) {
      this._mode = 'scene';
      this._sceneId = wp.sceneId;
      this._activeVideoUrl = '';
    } else {
      this._mode = 'none';
      this._sceneId = '';
      this._activeVideoUrl = '';
    }

    const modeOrSceneChanged = prevMode !== this._mode || prevScene !== this._sceneId;
    const qualityChanged = prevQuality !== this._quality;

    if (this._mode === 'none') {
      this._teardownVideo();
      this._hideGlCanvas();
      if (this._layer) this._layer.style.display = 'none';
      this._stopLoop();
      return;
    }

    if (this._layer) this._layer.style.display = 'block';

    if (this._mode === 'video') {
      this._stopLoop();
      this._hideGlCanvas();
      if (this._canvas) this._canvas.style.display = 'none';
      if (prevVideo !== this._activeVideoUrl || !this._video) {
        this._mountVideo(this._activeVideoUrl);
      }
      this._syncVideoPlayback();
      return;
    }

    // Scene mode
    this._teardownVideo();
    const wantsGl = this._sceneId === 'liquid-obsidian' && !this._glFailed;
    if (wantsGl && this._ensureGlContext()) {
      this._canvas.style.display = 'none';
      this._glCanvas.style.display = 'block';
    } else {
      this._hideGlCanvas();
      this._canvas.style.display = 'block';
    }

    if (qualityChanged) {
      this._handleResize();
    } else if (modeOrSceneChanged) {
      this._hasPaintedCurrent = false;
      this._ripples = [];
      this._initSceneState();
    }

    this._syncLoop();
  }

  _mountVideo(url) {
    this._teardownVideo();
    if (!this._layer || !url) return;
    const vid = document.createElement('video');
    vid.className = 'vault-live-wp-video';
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.autoplay = true;
    vid.preload = 'auto';
    vid.setAttribute('muted', '');
    vid.setAttribute('playsinline', '');
    vid.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;background:#06060b;';
    vid.src = url;
    vid.addEventListener('error', () => {
      Store.emit('live-wallpaper:videoError', { url });
    });
    this._layer.appendChild(vid);
    this._video = vid;
    this._syncVideoPlayback();
  }

  _teardownVideo() {
    if (!this._video) return;
    try {
      this._video.pause();
      this._video.removeAttribute('src');
      this._video.load();
    } catch {}
    this._video.remove();
    this._video = null;
  }

  _syncVideoPlayback() {
    if (!this._video) return;
    const paused = this._isPaused();
    this._video.playbackRate = clamp(this._speed, 0.5, 2.0);
    if (paused) {
      try { this._video.pause(); } catch {}
    } else {
      const p = this._video.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
    }
  }

  _ensureGlContext() {
    if (this._gl && this._glCanvas && this._glCanvas.isConnected) return true;
    if (this._glFailed || !this._layer) return false;

    try {
      const glCanvas = document.createElement('canvas');
      glCanvas.className = 'vault-live-wp-gl';
      glCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:none;';
      this._layer.appendChild(glCanvas);

      const gl = glCanvas.getContext('webgl', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: true });
      if (!gl) {
        glCanvas.remove();
        this._glFailed = true;
        return false;
      }

      const compile = (type, src) => {
        const sh = gl.createShader(type);
        gl.shaderSource(sh, src);
        gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
          gl.deleteShader(sh);
          return null;
        }
        return sh;
      };

      const vs = compile(gl.VERTEX_SHADER, LIQUID_VERT_SRC);
      const fs = compile(gl.FRAGMENT_SHADER, LIQUID_FRAG_SRC);
      if (!vs || !fs) {
        glCanvas.remove();
        this._glFailed = true;
        return false;
      }

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        glCanvas.remove();
        this._glFailed = true;
        return false;
      }

      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'a_pos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      this._glCanvas = glCanvas;
      this._gl = gl;
      this._glProg = prog;
      this._glLocs = {
        res: gl.getUniformLocation(prog, 'u_res'),
        time: gl.getUniformLocation(prog, 'u_time'),
        mouse: gl.getUniformLocation(prog, 'u_mouse'),
        accent: gl.getUniformLocation(prog, 'u_accent'),
        tint: gl.getUniformLocation(prog, 'u_tint'),
        ripples: gl.getUniformLocation(prog, 'u_ripples')
      };

      this._resizeGlCanvas();
      return true;
    } catch {
      this._glFailed = true;
      return false;
    }
  }

  _hideGlCanvas() {
    if (this._glCanvas) this._glCanvas.style.display = 'none';
  }

  _resizeGlCanvas() {
    if (!this._glCanvas || !this._gl) return;
    // Slightly lower internal shader scale for 60fps smoothness on laptops/Chromebooks
    const glScale = clamp(this._dpr * 0.65, 0.5, 1.0);
    const rw = Math.max(2, Math.round(this._width * glScale));
    const rh = Math.max(2, Math.round(this._height * glScale));
    this._glCanvas.width = rw;
    this._glCanvas.height = rh;
    this._gl.viewport(0, 0, rw, rh);
  }

  _handleResize() {
    if (!this._host || !this._canvas) return;
    const rect = this._host.getBoundingClientRect();
    this._width = Math.max(1, Math.round(rect.width || window.innerWidth));
    this._height = Math.max(1, Math.round(rect.height || window.innerHeight));
    const qSpec = QUALITY_SPECS[this._quality] || QUALITY_SPECS.balanced;
    this._dpr = Math.min(window.devicePixelRatio || 1, qSpec.dprCap);

    this._canvas.width = Math.max(1, Math.round(this._width * this._dpr));
    this._canvas.height = Math.max(1, Math.round(this._height * this._dpr));
    if (this._ctx) {
      this._ctx.setTransform(this._dpr, 0, 0, this._dpr, 0, 0);
    }
    this._resizeGlCanvas();

    if (this._mode === 'scene') {
      this._hasPaintedCurrent = false;
      this._initSceneState();
      if (this._isPaused()) {
        this._renderSingleFrame(0.016);
      }
    }
  }

  _handlePointerMove(e) {
    if (this._mode !== 'scene' || this._isPaused()) return;
    const w = Math.max(1, this._width || window.innerWidth);
    const h = Math.max(1, this._height || window.innerHeight);
    const nx = clamp(e.clientX / w, 0, 1);
    const ny = clamp(e.clientY / h, 0, 1);
    const dx = nx - this._pointerX;
    const dy = ny - this._pointerY;
    this._pointerVx = clamp(dx * 24, -1.5, 1.5);
    this._pointerVy = clamp(dy * 24, -1.5, 1.5);
    this._pointerX = nx;
    this._pointerY = ny;

    const now = performance.now();
    if (Math.hypot(dx, dy) > 0.016 && now - this._lastWakeTime > 75) {
      this._lastWakeTime = now;
      this._pushRipple(nx, ny, 0.48, false);
    }
  }

  _handlePointerDown(e) {
    if (this._mode !== 'scene' || this._isPaused()) return;
    const w = Math.max(1, this._width || window.innerWidth);
    const h = Math.max(1, this._height || window.innerHeight);
    const nx = clamp(e.clientX / w, 0, 1);
    const ny = clamp(e.clientY / h, 0, 1);
    this._pointerX = nx;
    this._pointerY = ny;
    this._pushRipple(nx, ny, 1.0, true);
  }

  _pushRipple(x, y, strength, isClick) {
    this._ripples.push({ x, y, age: 0, strength, isClick });
    if (this._ripples.length > MAX_RIPPLES) {
      this._ripples.shift();
    }
  }

  _isPaused() {
    if (document.hidden) return true;
    if (this._reducedMotion) return true;
    if (
      this._autoPause &&
      document.body.classList.contains('os-window-maximized') &&
      !document.body.classList.contains('auth-gated')
    ) {
      return true;
    }
    return false;
  }

  _stopLoop() {
    if (this._raf) {
      cancelAnimationFrame(this._raf);
      this._raf = 0;
    }
  }

  _syncLoop() {
    if (this._mode === 'video') {
      this._syncVideoPlayback();
      return;
    }
    if (this._mode !== 'scene') {
      this._stopLoop();
      return;
    }

    if (this._isPaused()) {
      this._stopLoop();
      // Always retain a crisp still frame behind glass windows instead of blanking
      if (!this._hasPaintedCurrent) {
        this._renderSingleFrame(0.016);
      }
      return;
    }

    if (!this._raf) {
      this._lastTime = performance.now();
      this._raf = requestAnimationFrame(this._tick);
    }
  }

  _tint(baseRgb, weight = 0.55) {
    if (!this._matchAccent) return baseRgb;
    return lerpRgb(baseRgb, this._accent, weight);
  }

  _initSceneState() {
    const w = Math.max(320, this._width);
    const h = Math.max(240, this._height);
    const dens = (QUALITY_SPECS[this._quality] || QUALITY_SPECS.balanced).density;
    const rand = seededRandom(this._sceneId.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 17));

    if (this._sceneId === 'dynamic-alpine') {
      const makeRidge = (pts, baseH, amp, freq) => {
        const arr = [];
        for (let i = 0; i <= pts; i++) {
          const u = i / pts;
          const v = Math.sin(u * freq + rand() * 0.4) * 0.55
            + Math.sin(u * freq * 2.3 + 1.4) * 0.3
            + Math.cos(u * freq * 4.7 + 0.7) * 0.15;
          arr.push(baseH - Math.abs(v) * amp);
        }
        return arr;
      };
      this._state = {
        stars: Array.from({ length: Math.round(90 * dens) }, () => ({
          x: rand(), y: rand() * 0.62, r: 0.6 + rand() * 1.3, ph: rand() * 6.28
        })),
        clouds: Array.from({ length: Math.round(8 * dens) + 4 }, () => ({
          x: rand() * (w + 300) - 150,
          y: h * (0.1 + rand() * 0.34),
          rx: 75 + rand() * 110,
          ry: 20 + rand() * 26,
          speed: 5 + rand() * 11,
          alpha: 0.12 + rand() * 0.18
        })),
        birds: Array.from({ length: 6 }, (_, i) => ({
          x: w * 0.18 + i * 24 + rand() * 12,
          y: h * (0.24 + rand() * 0.12),
          speed: 22 + rand() * 12,
          ph: rand() * 6.28
        })),
        fireflies: Array.from({ length: Math.round(28 * dens) }, () => ({
          x: rand() * w, y: h * (0.58 + rand() * 0.38), ph: rand() * 6.28, sp: 0.7 + rand() * 1.1
        })),
        ridges: [
          makeRidge(44, 0.56, 0.16, 5.2),
          makeRidge(44, 0.67, 0.14, 7.1),
          makeRidge(44, 0.79, 0.11, 9.4)
        ],
        meteors: []
      };
    } else if (this._sceneId === 'sakura-river') {
      this._state = {
        stars: Array.from({ length: Math.round(70 * dens) }, () => ({
          x: rand(), y: rand() * 0.5, r: 0.6 + rand() * 1.2, ph: rand() * 6.28
        })),
        petals: Array.from({ length: Math.round(68 * dens) }, () => ({
          x: rand() * w,
          y: rand() * h,
          vx: -18 - rand() * 34,
          vy: 16 + rand() * 28,
          size: 3.5 + rand() * 5.2,
          rot: rand() * 6.28,
          vrot: (rand() - 0.5) * 2.4,
          sway: rand() * 6.28,
          depth: 0.4 + rand() * 0.6
        })),
        lanterns: Array.from({ length: 7 }, (_, i) => ({
          x: (i / 7 + rand() * 0.08) * w,
          y: h * (0.68 + rand() * 0.24),
          speed: 6 + rand() * 8,
          size: 5 + rand() * 5,
          ph: rand() * 6.28
        }))
      };
    } else if (this._sceneId === 'ocean-tide') {
      this._state = {
        stars: Array.from({ length: Math.round(80 * dens) }, () => ({
          x: rand(), y: rand() * 0.42, r: 0.6 + rand() * 1.3, ph: rand() * 6.28
        })),
        sparks: Array.from({ length: Math.round(52 * dens) }, () => ({
          x: rand() * w,
          y: h * (0.48 + rand() * 0.5),
          r: 1.0 + rand() * 2.4,
          ph: rand() * 6.28,
          vx: 8 + rand() * 18
        }))
      };
    } else if (this._sceneId === 'black-hole') {
      this._state = {
        stars: Array.from({ length: Math.round(130 * dens) }, () => ({
          x: rand(), y: rand(), r: 0.5 + rand() * 1.4, ph: rand() * 6.28
        })),
        particles: Array.from({ length: Math.round(220 * dens) }, () => {
          const rad = 0.145 + Math.pow(rand(), 1.35) * 0.34;
          return {
            angle: rand() * Math.PI * 2,
            rad,
            speed: (0.28 / Math.pow(rad, 1.15)) * (0.85 + rand() * 0.3),
            size: 1.0 + rand() * 2.2,
            heat: clamp(1 - (rad - 0.145) / 0.32, 0, 1),
            tiltOffset: (rand() - 0.5) * 0.03
          };
        })
      };
    } else if (this._sceneId === 'ringed-planet') {
      this._state = {
        stars: Array.from({ length: Math.round(140 * dens) }, () => ({
          x: rand(), y: rand(), r: 0.5 + rand() * 1.4, ph: rand() * 6.28
        })),
        ringSpecs: Array.from({ length: Math.round(120 * dens) }, () => ({
          angle: rand() * Math.PI * 2,
          rad: 1.35 + rand() * 0.85,
          speed: 0.12 + rand() * 0.16,
          size: 0.8 + rand() * 1.8
        })),
        moons: [
          { angle: 0.6, rad: 2.35, speed: 0.18, r: 5.5 },
          { angle: 3.4, rad: 1.72, speed: 0.31, r: 3.2 }
        ]
      };
    } else if (this._sceneId === 'lofi-city') {
      const buildings = [];
      const layers = [
        { count: 14, minH: 0.24, maxH: 0.44, baseColor: [18, 22, 42], winAlpha: 0.42 },
        { count: 12, minH: 0.16, maxH: 0.38, baseColor: [12, 16, 32], winAlpha: 0.72 }
      ];
      for (const layer of layers) {
        const bw = w / layer.count;
        for (let i = 0; i < layer.count; i++) {
          const bh = h * (layer.minH + rand() * (layer.maxH - layer.minH));
          const cols = Math.max(2, Math.floor((bw * 0.78) / 13));
          const rows = Math.max(3, Math.floor((bh * 0.82) / 14));
          const windows = [];
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
              if (rand() < 0.42) {
                windows.push({
                  c, r,
                  tone: rand() < 0.62 ? 'warm' : (rand() < 0.5 ? 'cyan' : 'pink'),
                  ph: rand() * 12
                });
              }
            }
          }
          buildings.push({
            layerColor: layer.baseColor,
            winAlpha: layer.winAlpha,
            x: i * bw - 2,
            w: bw + 4,
            h: bh,
            cols,
            rows,
            windows,
            hasSign: rand() < 0.32,
            signTone: rand() < 0.5 ? 'pink' : 'cyan',
            hasAntenna: rand() < 0.38
          });
        }
      }
      this._state = {
        buildings,
        rain: Array.from({ length: Math.round(130 * dens) }, () => ({
          x: rand() * (w + 160) - 80,
          y: rand() * h,
          len: 14 + rand() * 24,
          speed: 320 + rand() * 280,
          alpha: 0.14 + rand() * 0.26
        })),
        trainX: -w * 0.3
      };
    } else if (this._sceneId === 'starlit-campfire') {
      this._state = {
        stars: Array.from({ length: Math.round(145 * dens) }, () => ({
          x: rand(), y: rand() * 0.68, r: 0.5 + rand() * 1.4, ph: rand() * 6.28
        })),
        trees: Array.from({ length: 24 }, (_, i) => ({
          x: (i / 23) * w + (rand() - 0.5) * 30,
          h: h * (0.14 + rand() * 0.24),
          w: 24 + rand() * 34,
          near: i < 6 || i > 17
        })),
        embers: Array.from({ length: Math.round(80 * dens) }, () => ({
          x: w * 0.5 + (rand() - 0.5) * 44,
          y: h * (0.76 + rand() * 0.16),
          vx: (rand() - 0.5) * 20,
          vy: -38 - rand() * 68,
          life: rand(),
          size: 1.2 + rand() * 2.5,
          seed: rand() * 6.28
        })),
        fireflies: Array.from({ length: Math.round(24 * dens) }, () => ({
          x: rand() * w,
          y: h * (0.48 + rand() * 0.42),
          ph: rand() * 6.28,
          sp: 0.6 + rand() * 1.0
        }))
      };
    } else if (this._sceneId === 'synthwave-highway') {
      const makePeaks = (side) => {
        const pts = [];
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const u = i / steps;
          const edgeBoost = side === 0 ? (1 - u) : u;
          const height = (0.04 + edgeBoost * 0.16) * (0.5 + rand() * 0.9);
          pts.push({ u, height });
        }
        return pts;
      };
      this._state = {
        stars: Array.from({ length: Math.round(90 * dens) }, () => ({
          x: rand(), y: rand() * 0.48, r: 0.5 + rand() * 1.3, ph: rand() * 6.28
        })),
        leftPeaks: makePeaks(0),
        rightPeaks: makePeaks(1)
      };
    } else {
      this._state = {};
    }
  }

  _frame(now) {
    if (this._mode !== 'scene' || this._isPaused()) {
      this._raf = 0;
      return;
    }
    const qSpec = QUALITY_SPECS[this._quality] || QUALITY_SPECS.balanced;
    const rawMs = now - this._lastTime;
    if (rawMs < qSpec.minFrameMs) {
      this._raf = requestAnimationFrame(this._tick);
      return;
    }
    const dt = clamp(rawMs / 1000, 0.008, 0.08);
    this._lastTime = now;
    this._renderSingleFrame(dt);
    this._raf = requestAnimationFrame(this._tick);
  }

  _renderSingleFrame(dt) {
    const scaledDt = dt * this._speed;
    this._elapsed += scaledDt;

    // Smooth pointer inertia
    const smoothK = Math.min(1, dt * 6);
    this._smoothX = lerp(this._smoothX, this._pointerX, smoothK);
    this._smoothY = lerp(this._smoothY, this._pointerY, smoothK);
    this._pointerVx *= 0.9;
    this._pointerVy *= 0.9;

    // Age ripples
    for (let i = this._ripples.length - 1; i >= 0; i--) {
      this._ripples[i].age += dt;
      if (this._ripples[i].age > 2.4) {
        this._ripples.splice(i, 1);
      }
    }

    if (this._sceneId === 'liquid-obsidian' && this._gl && this._glCanvas && this._glCanvas.style.display !== 'none') {
      this._drawLiquidObsidianGl(this._elapsed);
      this._hasPaintedCurrent = true;
      return;
    }

    const ctx = this._ctx;
    if (!ctx) return;

    switch (this._sceneId) {
      case 'dynamic-alpine':
        this._drawDynamicAlpine(ctx, scaledDt, this._elapsed);
        break;
      case 'sakura-river':
        this._drawSakuraRiver(ctx, scaledDt, this._elapsed);
        break;
      case 'ocean-tide':
        this._drawOceanTide(ctx, scaledDt, this._elapsed);
        break;
      case 'black-hole':
        this._drawBlackHole(ctx, scaledDt, this._elapsed);
        break;
      case 'ringed-planet':
        this._drawRingedPlanet(ctx, scaledDt, this._elapsed);
        break;
      case 'lofi-city':
        this._drawLofiCity(ctx, scaledDt, this._elapsed);
        break;
      case 'starlit-campfire':
        this._drawStarlitCampfire(ctx, scaledDt, this._elapsed);
        break;
      case 'liquid-obsidian':
        this._drawLiquidObsidian2D(ctx, this._elapsed);
        break;
      case 'topo-waves':
        this._drawTopoWaves(ctx, this._elapsed);
        break;
      case 'synthwave-highway':
        this._drawSynthwaveHighway(ctx, this._elapsed);
        break;
      default:
        break;
    }
    this._hasPaintedCurrent = true;
  }

  // ── 1. Alpine Horizon (Dynamic Time-of-Day) ───────────────────────────────
  _drawDynamicAlpine(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    const pal = sampleAlpinePalette(hour);
    const px = (this._smoothX - 0.5);
    const py = (this._smoothY - 0.5);

    const skyTop = this._tint(pal.skyTop, 0.25);
    const skyMid = this._tint(pal.skyMid, 0.22);
    const skyLow = this._tint(pal.skyLow, 0.18);

    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
    sky.addColorStop(0, rgbStr(skyTop));
    sky.addColorStop(0.55, rgbStr(skyMid));
    sky.addColorStop(1, rgbStr(skyLow));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Stars at twilight / night
    if (pal.stars > 0.02 && this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.45 + 0.55 * Math.sin(t * 1.4 + st.ph);
        ctx.fillStyle = `rgba(236, 244, 255, ${(pal.stars * tw * 0.85).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w - px * 8, st.y * h - py * 5, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Orbiting Sun (6:00–18:45) or Crescent Moon (night)
    const isDay = hour >= 6.0 && hour <= 18.75;
    if (isDay) {
      const prog = clamp((hour - 6.0) / 12.75, 0, 1);
      const sx = w * (0.14 + prog * 0.72) - px * 18;
      const sy = h * (0.56 - Math.sin(prog * Math.PI) * 0.42) - py * 10;
      const sunGlow = ctx.createRadialGradient(sx, sy, 4, sx, sy, Math.min(w, h) * 0.28);
      sunGlow.addColorStop(0, `rgba(255, 248, 224, ${(0.95 * pal.sunAlpha).toFixed(3)})`);
      sunGlow.addColorStop(0.22, `rgba(253, 200, 128, ${(0.45 * pal.sunAlpha).toFixed(3)})`);
      sunGlow.addColorStop(1, 'rgba(253, 186, 116, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.min(w, h) * 0.28, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 252, 238, ${Math.min(1, pal.sunAlpha + 0.2).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const nightProg = hour > 18.75 ? (hour - 18.75) / 11.25 : (hour + 5.25) / 11.25;
      const mx = w * (0.18 + clamp(nightProg, 0, 1) * 0.64) - px * 16;
      const my = h * (0.42 - Math.sin(clamp(nightProg, 0, 1) * Math.PI) * 0.24) - py * 10;
      const halo = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
      halo.addColorStop(0, 'rgba(224, 236, 255, 0.34)');
      halo.addColorStop(0.45, 'rgba(148, 184, 244, 0.1)');
      halo.addColorStop(1, 'rgba(148, 184, 244, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(mx, my, 120, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f1f5ff';
      ctx.beginPath();
      ctx.arc(mx, my, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgbStr(skyTop);
      ctx.beginPath();
      ctx.arc(mx + 7, my - 4, 17, 0, Math.PI * 2);
      ctx.fill();
    }

    // Volumetric drifting clouds
    if (this._state.clouds) {
      for (const c of this._state.clouds) {
        c.x += (c.speed + this._pointerVx * 18) * dt;
        if (c.x - c.rx > w + 120) c.x = -c.rx - 100;
        const cx = c.x - px * 22;
        const cy = c.y - py * 8;
        const cg = ctx.createRadialGradient(cx, cy - c.ry * 0.3, c.ry * 0.2, cx, cy, c.rx);
        cg.addColorStop(0, rgbStr(pal.mist, c.alpha * 1.15));
        cg.addColorStop(0.55, rgbStr(pal.mist, c.alpha * 0.45));
        cg.addColorStop(1, rgbStr(pal.mist, 0));
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.ellipse(cx, cy, c.rx, c.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Layered Mountain Ridges with mist between layers
    const ridgeColors = [this._tint(pal.m1, 0.16), this._tint(pal.m2, 0.14), this._tint(pal.m3, 0.12)];
    const parallaxScales = [18, 36, 58];
    if (this._state.ridges) {
      this._state.ridges.forEach((ridge, idx) => {
        const shiftX = -px * parallaxScales[idx];
        const shiftY = -py * (parallaxScales[idx] * 0.3);
        ctx.beginPath();
        ctx.moveTo(-80, h + 40);
        for (let i = 0; i < ridge.length; i++) {
          const rx = (i / (ridge.length - 1)) * (w + 160) - 80 + shiftX;
          const ry = ridge[i] * h + shiftY;
          ctx.lineTo(rx, ry);
        }
        ctx.lineTo(w + 80, h + 40);
        ctx.closePath();
        ctx.fillStyle = rgbStr(ridgeColors[idx]);
        ctx.fill();

        // Atmospheric valley fog ribbon
        const fogY = (0.58 + idx * 0.11) * h;
        const fog = ctx.createLinearGradient(0, fogY - 36, 0, fogY + 70);
        fog.addColorStop(0, rgbStr(pal.mist, 0));
        fog.addColorStop(0.5, rgbStr(pal.mist, 0.14 - idx * 0.03));
        fog.addColorStop(1, rgbStr(pal.mist, 0));
        ctx.fillStyle = fog;
        ctx.fillRect(0, fogY - 36, w, 106);
      });
    }

    // Daytime gliding birds OR nighttime fireflies
    if (isDay && this._state.birds) {
      ctx.strokeStyle = rgbStr(pal.m3, 0.62);
      ctx.lineWidth = 1.5;
      for (const b of this._state.birds) {
        b.x += b.speed * dt;
        if (b.x > w + 40) b.x = -40;
        const flap = Math.sin(t * 5.2 + b.ph) * 4.5;
        ctx.beginPath();
        ctx.moveTo(b.x - 7, b.y + flap);
        ctx.quadraticCurveTo(b.x - 2, b.y - 3, b.x, b.y);
        ctx.quadraticCurveTo(b.x + 2, b.y - 3, b.x + 7, b.y + flap);
        ctx.stroke();
      }
    } else if (this._state.fireflies) {
      const fCol = this._tint([251, 211, 120], 0.55);
      for (const f of this._state.fireflies) {
        const fx = f.x + Math.sin(t * f.sp + f.ph) * 18;
        const fy = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 12;
        const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.1 + f.ph), 2);
        ctx.fillStyle = rgbStr(fCol, glow * 0.75);
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive click effects: shooting star at night or shimmering breeze ring by day
    for (const rp of this._ripples) {
      const prog = rp.age / 1.8;
      if (prog >= 1) continue;
      const rx = rp.x * w;
      const ry = rp.y * h;
      if (!isDay && rp.isClick) {
        const len = 140 * Math.sin(prog * Math.PI);
        const sx = rx + prog * 240;
        const sy = ry + prog * 95;
        const mg = ctx.createLinearGradient(sx, sy, sx - len, sy - len * 0.4);
        mg.addColorStop(0, `rgba(255, 255, 255, ${(1 - prog).toFixed(3)})`);
        mg.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.strokeStyle = mg;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - len, sy - len * 0.4);
        ctx.stroke();
      } else {
        const rad = 18 + prog * (rp.isClick ? 120 : 65);
        ctx.strokeStyle = rgbStr(pal.mist, (1 - prog) * 0.35 * rp.strength);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(rx, ry, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  // ── 2. Sakura River ───────────────────────────────────────────────────────
  _drawSakuraRiver(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const horizonY = h * 0.62;
    const px = this._smoothX - 0.5;
    const py = this._smoothY - 0.5;
    const pink = this._tint([249, 168, 212], 0.5);
    const lanternCol = this._tint([251, 191, 36], 0.35);

    // Twilight plum sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#0d091c');
    sky.addColorStop(0.55, '#251536');
    sky.addColorStop(1, '#3d2148');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Stars
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.4 + 0.6 * Math.sin(t * 1.5 + st.ph);
        ctx.fillStyle = `rgba(255, 240, 248, ${(tw * 0.7).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w - px * 8, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Moon & Rose Halo
    const mx = w * 0.68 - px * 16;
    const my = h * 0.25 - py * 8;
    const mGlow = ctx.createRadialGradient(mx, my, 12, mx, my, 160);
    mGlow.addColorStop(0, 'rgba(255, 242, 247, 0.92)');
    mGlow.addColorStop(0.22, rgbStr(pink, 0.34));
    mGlow.addColorStop(1, rgbStr(pink, 0));
    ctx.fillStyle = mGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 160, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7fa';
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, Math.PI * 2);
    ctx.fill();

    // Distant twilight hills
    ctx.fillStyle = '#180f28';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= w; x += 28) {
      const y = horizonY - 26 - Math.sin(x * 0.0045 + 1.1) * 28 - Math.cos(x * 0.011) * 12;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizonY);
    ctx.closePath();
    ctx.fill();

    // Moonlit River surface
    const river = ctx.createLinearGradient(0, horizonY, 0, h);
    river.addColorStop(0, '#1e1330');
    river.addColorStop(0.45, '#120e24');
    river.addColorStop(1, '#080714');
    ctx.fillStyle = river;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Shimmering Moon Reflection Ribbons
    for (let i = 0; i < 22; i++) {
      const frac = i / 22;
      const ry = horizonY + 8 + frac * (h - horizonY - 12);
      const rw = (24 + frac * 78) * (0.7 + 0.3 * Math.sin(t * 2.2 + i * 0.9));
      const rx = mx + Math.sin(t * 1.4 + i * 1.3) * (6 + frac * 14);
      ctx.fillStyle = rgbStr(pink, (0.34 - frac * 0.24));
      ctx.fillRect(rx - rw * 0.5, ry, rw, 2 + frac * 1.6);
    }

    // Floating Water Lanterns
    if (this._state.lanterns) {
      for (const l of this._state.lanterns) {
        l.x -= (l.speed + this._pointerVx * 8) * dt;
        if (l.x < -30) l.x = w + 30;
        const bob = Math.sin(t * 1.8 + l.ph) * 2.2;
        const ly = l.y + bob;
        const lg = ctx.createRadialGradient(l.x, ly, 1, l.x, ly, l.size * 4.5);
        lg.addColorStop(0, rgbStr(lanternCol, 0.72));
        lg.addColorStop(1, rgbStr(lanternCol, 0));
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(l.x, ly, l.size * 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff5db';
        ctx.fillRect(l.x - l.size * 0.55, ly - l.size * 0.7, l.size * 1.1, l.size * 1.3);
        // Water reflection
        ctx.fillStyle = rgbStr(lanternCol, 0.26);
        ctx.fillRect(l.x - l.size * 0.7, ly + l.size, l.size * 1.4, l.size * 1.8);
      }
    }

    // Interactive Water Ripples (on river) & Petal Swirl Ripples
    for (const rp of this._ripples) {
      const prog = rp.age / 2.0;
      if (prog >= 1) continue;
      const rx = rp.x * w;
      const ry = rp.y * h;
      const rad = 10 + prog * (rp.isClick ? 120 : 65);
      ctx.strokeStyle = rgbStr(pink, (1 - prog) * 0.55 * rp.strength);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (ry > horizonY) {
        ctx.ellipse(rx, ry, rad, rad * 0.34, 0, 0, Math.PI * 2);
      } else {
        ctx.arc(rx, ry, rad * 0.6, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // Overhanging swaying cherry branch silhouettes (top-left & top-right)
    const sway = Math.sin(t * 0.9) * 10 + px * 16;
    ctx.strokeStyle = '#140a1e';
    ctx.lineCap = 'round';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-10, h * 0.08);
    ctx.quadraticCurveTo(w * 0.14, h * 0.14 + sway * 0.5, w * 0.26 + sway, h * 0.26 + sway * 0.4);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w + 10, h * 0.05);
    ctx.quadraticCurveTo(w * 0.85, h * 0.13 - sway * 0.4, w * 0.76 + sway * 0.7, h * 0.22);
    ctx.stroke();

    // Fluttering 3D-tumbling Sakura Petals
    if (this._state.petals) {
      for (const p of this._state.petals) {
        let boostX = this._pointerVx * 26 * p.depth;
        let boostY = this._pointerVy * 16 * p.depth;
        for (const rp of this._ripples) {
          if (rp.age > 0.7) continue;
          const dx = p.x - rp.x * w;
          const dy = p.y - rp.y * h;
          const dist = Math.hypot(dx, dy);
          if (dist > 1 && dist < 170) {
            const f = (1 - dist / 170) * rp.strength * 140;
            boostX += (dx / dist) * f;
            boostY += (dy / dist) * f;
          }
        }
        p.x += (p.vx + Math.sin(t * 1.6 + p.sway) * 18 + boostX) * dt;
        p.y += (p.vy + Math.cos(t * 1.2 + p.sway) * 8 + boostY) * dt;
        p.rot += p.vrot * dt;

        if (p.x < -20) p.x = w + 20;
        if (p.x > w + 20) p.x = -20;
        if (p.y > h + 20) { p.y = -16; p.x = Math.random() * w; }

        const scaleY = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.2 + p.sway));
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, scaleY);
        ctx.fillStyle = rgbStr(pink, 0.45 + p.depth * 0.48);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // ── 3. Bioluminescent Tide ────────────────────────────────────────────────
  _drawOceanTide(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const horizonY = h * 0.44;
    const px = this._smoothX - 0.5;
    const py = this._smoothY - 0.5;
    const bio = this._tint([34, 211, 238], 0.65);
    const bioDeep = this._tint([14, 165, 233], 0.55);

    // Deep nocturnal sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#020712');
    sky.addColorStop(0.65, '#071529');
    sky.addColorStop(1, '#0c263d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY + 2);

    // Stars
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.4 + 0.6 * Math.sin(t * 1.6 + st.ph);
        ctx.fillStyle = `rgba(214, 242, 255, ${(tw * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w - px * 10, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Horizon glow
    const hg = ctx.createRadialGradient(w * 0.5 - px * 25, horizonY, 10, w * 0.5 - px * 25, horizonY, w * 0.42);
    hg.addColorStop(0, rgbStr(bio, 0.24));
    hg.addColorStop(1, rgbStr(bio, 0));
    ctx.fillStyle = hg;
    ctx.fillRect(0, horizonY - 180, w, 240);

    // Ocean base
    const sea = ctx.createLinearGradient(0, horizonY, 0, h);
    sea.addColorStop(0, '#061a2e');
    sea.addColorStop(1, '#020a14');
    ctx.fillStyle = sea;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // 7 Layered rolling ocean waves with bioluminescent crest lines
    const waveCount = 7;
    const step = Math.max(14, Math.round(w / 56));
    for (let i = 0; i < waveCount; i++) {
      const frac = i / (waveCount - 1);
      const yBase = horizonY + 14 + Math.pow(frac, 1.3) * (h - horizonY - 24) - py * (8 + frac * 18);
      const amp = 6 + frac * 18;
      const freq = 0.0055 - frac * 0.002;
      const spd = (0.65 + frac * 0.9) * (i % 2 === 0 ? 1 : -0.8);

      ctx.beginPath();
      ctx.moveTo(0, h + 10);
      const pts = [];
      for (let x = 0; x <= w + step; x += step) {
        let y = yBase
          + Math.sin(x * freq + t * spd + i * 1.7) * amp
          + Math.cos(x * freq * 1.8 - t * spd * 0.7 + i) * (amp * 0.35);

        // Interactive ripple displacement
        for (const rp of this._ripples) {
          const rx = rp.x * w;
          const ry = rp.y * h;
          const dist = Math.hypot(x - rx, (y - ry) * 2.1);
          const ring = rp.age * 240;
          const diff = Math.abs(dist - ring);
          if (diff < 52) {
            y += Math.sin((dist - ring) * 0.14) * (1 - diff / 52) * (1 - rp.age / 2.4) * 14 * rp.strength;
          }
        }
        pts.push([x, y]);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w + step, h + 10);
      ctx.closePath();

      const wGrad = ctx.createLinearGradient(0, yBase - amp, 0, yBase + 95);
      wGrad.addColorStop(0, rgbStr(lerpRgb([8, 34, 58], bioDeep, 0.2 + frac * 0.25), 0.94));
      wGrad.addColorStop(1, '#020913');
      ctx.fillStyle = wGrad;
      ctx.fill();

      // Bioluminescent glowing foam ridge
      ctx.beginPath();
      for (let p = 0; p < pts.length; p++) {
        if (p === 0) ctx.moveTo(pts[p][0], pts[p][1]);
        else ctx.lineTo(pts[p][0], pts[p][1]);
      }
      ctx.strokeStyle = rgbStr(bio, 0.22 + frac * 0.42);
      ctx.lineWidth = 1.2 + frac * 1.4;
      ctx.stroke();
    }

    // Glowing plankton motes
    if (this._state.sparks) {
      for (const s of this._state.sparks) {
        s.x += s.vx * dt;
        if (s.x > w + 10) s.x = -10;
        const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.4 + s.ph), 2);
        ctx.fillStyle = rgbStr(bio, glow * 0.65);
        ctx.beginPath();
        ctx.arc(s.x, s.y + Math.sin(t + s.ph) * 4, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive Bioluminescent Ripple Rings
    for (const rp of this._ripples) {
      const prog = rp.age / 2.0;
      if (prog >= 1) continue;
      const rad = 14 + prog * (rp.isClick ? 170 : 85);
      ctx.strokeStyle = rgbStr(bio, (1 - prog) * 0.72 * rp.strength);
      ctx.lineWidth = rp.isClick ? 2.2 : 1.3;
      ctx.beginPath();
      ctx.ellipse(rp.x * w, rp.y * h, rad, rad * 0.36, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ── 4. Gargantua Singularity (Black Hole) ─────────────────────────────────
  _drawBlackHole(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const minDim = Math.min(w, h);
    const cx = w * 0.5 - (this._smoothX - 0.5) * 32;
    const cy = h * 0.5 - (this._smoothY - 0.5) * 24;
    const bhR = minDim * 0.135;
    const tilt = -0.18 + (this._smoothY - 0.5) * 0.12;
    const hot = this._tint([255, 224, 150], 0.35);
    const warm = this._tint([249, 115, 22], 0.62);
    const outer = this._tint([124, 58, 237], 0.55);

    ctx.fillStyle = '#030308';
    ctx.fillRect(0, 0, w, h);

    // Deep nebula glow
    const bgGlow = ctx.createRadialGradient(cx, cy, bhR * 0.8, cx, cy, minDim * 0.62);
    bgGlow.addColorStop(0, rgbStr(warm, 0.24));
    bgGlow.addColorStop(0.45, rgbStr(outer, 0.13));
    bgGlow.addColorStop(1, 'rgba(3, 3, 8, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, w, h);

    // Starfield
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const sx = st.x * w - (this._smoothX - 0.5) * 14;
        const sy = st.y * h - (this._smoothY - 0.5) * 14;
        if (Math.hypot(sx - cx, sy - cy) < bhR * 1.15) continue;
        const tw = 0.4 + 0.6 * Math.sin(t * 1.3 + st.ph);
        ctx.fillStyle = `rgba(232, 238, 255, ${(tw * 0.72).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Gravitational Lensing Upper & Lower Halos (bent light over the sphere)
    ctx.globalCompositeOperation = 'screen';
    for (const dir of [-1, 1]) {
      const arcGrad = ctx.createRadialGradient(0, dir * bhR * 0.15, bhR * 0.92, 0, dir * bhR * 0.15, bhR * 1.65);
      arcGrad.addColorStop(0, rgbStr(hot, 0.7));
      arcGrad.addColorStop(0.35, rgbStr(warm, 0.36));
      arcGrad.addColorStop(1, rgbStr(outer, 0));
      ctx.strokeStyle = arcGrad;
      ctx.lineWidth = bhR * 0.34;
      ctx.beginPath();
      ctx.arc(0, 0, bhR * 1.16, dir === -1 ? Math.PI : 0, dir === -1 ? Math.PI * 2 : Math.PI);
      ctx.stroke();
    }

    // Accretion Disk Helper (back half = sin < 0, front half = sin >= 0)
    const drawDiskHalf = (front) => {
      if (!this._state.particles) return;
      for (const p of this._state.particles) {
        if (!front) p.angle += p.speed * dt;
        const sinA = Math.sin(p.angle);
        if (front ? sinA < 0 : sinA >= 0) continue;
        const rx = Math.cos(p.angle) * p.rad * minDim;
        const ry = sinA * p.rad * minDim * 0.24 + p.tiltOffset * minDim;
        const col = lerpRgb(outer, lerpRgb(warm, hot, p.heat), Math.min(1, p.heat * 1.25));
        const doppler = 0.65 + 0.35 * (-Math.cos(p.angle));
        ctx.fillStyle = rgbStr(col, (0.35 + p.heat * 0.55) * doppler);
        ctx.beginPath();
        ctx.ellipse(rx, ry, p.size * (1.8 + p.heat * 2.2), p.size * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    // Back half of swirling disk
    drawDiskHalf(false);

    // Event Horizon pitch-black shadow + razor photon ring
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#010103';
    ctx.beginPath();
    ctx.arc(0, 0, bhR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rgbStr(hot, 0.92);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, bhR + 1, 0, Math.PI * 2);
    ctx.stroke();

    // Front half of swirling accretion disk sweeping over event horizon
    ctx.globalCompositeOperation = 'screen';
    const frontBand = ctx.createLinearGradient(-minDim * 0.44, 0, minDim * 0.44, 0);
    frontBand.addColorStop(0, rgbStr(outer, 0));
    frontBand.addColorStop(0.25, rgbStr(warm, 0.52));
    frontBand.addColorStop(0.5, rgbStr(hot, 0.75));
    frontBand.addColorStop(0.75, rgbStr(warm, 0.42));
    frontBand.addColorStop(1, rgbStr(outer, 0));
    ctx.strokeStyle = frontBand;
    ctx.lineWidth = bhR * 0.22;
    ctx.beginPath();
    ctx.ellipse(0, bhR * 0.06, minDim * 0.4, bhR * 0.28, 0, 0.08, Math.PI - 0.08);
    ctx.stroke();

    drawDiskHalf(true);
    ctx.restore();

    // Interactive relativistic shockwave rings on click
    for (const rp of this._ripples) {
      const prog = rp.age / 1.9;
      if (prog >= 1) continue;
      const rad = 16 + prog * (rp.isClick ? 210 : 90);
      ctx.strokeStyle = rgbStr(warm, (1 - prog) * 0.65 * rp.strength);
      ctx.lineWidth = rp.isClick ? 2.2 : 1.1;
      ctx.beginPath();
      ctx.arc(rp.x * w, rp.y * h, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ── 5. Saturnian Rings ────────────────────────────────────────────────────
  _drawRingedPlanet(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const minDim = Math.min(w, h);
    const px = this._smoothX - 0.5;
    const py = this._smoothY - 0.5;
    const cx = w * 0.54 - px * 28;
    const cy = h * 0.49 - py * 20;
    const pR = minDim * 0.19;
    const tilt = -0.32 + px * 0.14;
    const nebA = this._tint([124, 58, 237], 0.65);
    const nebB = this._tint([56, 189, 248], 0.55);

    ctx.fillStyle = '#04040c';
    ctx.fillRect(0, 0, w, h);

    // Drifting Nebula clouds
    const n1 = ctx.createRadialGradient(w * 0.22 + Math.sin(t * 0.12) * 30, h * 0.3, 10, w * 0.22, h * 0.3, w * 0.48);
    n1.addColorStop(0, rgbStr(nebA, 0.26));
    n1.addColorStop(1, rgbStr(nebA, 0));
    ctx.fillStyle = n1;
    ctx.fillRect(0, 0, w, h);

    const n2 = ctx.createRadialGradient(w * 0.82, h * 0.72 + Math.cos(t * 0.1) * 24, 10, w * 0.82, h * 0.72, w * 0.45);
    n2.addColorStop(0, rgbStr(nebB, 0.2));
    n2.addColorStop(1, rgbStr(nebB, 0));
    ctx.fillStyle = n2;
    ctx.fillRect(0, 0, w, h);

    // Stars
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.4 + 0.6 * Math.sin(t * 1.4 + st.ph);
        ctx.fillStyle = `rgba(236, 240, 255, ${(tw * 0.76).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w - px * 10, st.y * h - py * 8, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);

    // Back Ring Arc
    const drawRings = (startA, endA) => {
      const bands = [
        { rad: 1.48, w: pR * 0.22, col: this._tint([196, 181, 253], 0.4), a: 0.45 },
        { rad: 1.82, w: pR * 0.18, col: this._tint([165, 180, 252], 0.45), a: 0.34 },
        { rad: 2.08, w: pR * 0.08, col: this._tint([125, 211, 252], 0.5), a: 0.24 }
      ];
      for (const b of bands) {
        ctx.strokeStyle = rgbStr(b.col, b.a);
        ctx.lineWidth = b.w;
        ctx.beginPath();
        ctx.ellipse(0, 0, pR * b.rad, pR * b.rad * 0.29, 0, startA, endA);
        ctx.stroke();
      }
    };
    drawRings(Math.PI, Math.PI * 2);

    // Planet Sphere with Atmospheric Bands & Terminator Shadow
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, pR, 0, Math.PI * 2);
    ctx.clip();

    const pGrad = ctx.createLinearGradient(-pR, -pR, pR, pR);
    pGrad.addColorStop(0, rgbStr(this._tint([226, 214, 255], 0.35)));
    pGrad.addColorStop(0.42, rgbStr(this._tint([109, 74, 184], 0.5)));
    pGrad.addColorStop(0.76, '#1a1138');
    pGrad.addColorStop(1, '#080514');
    ctx.fillStyle = pGrad;
    ctx.fillRect(-pR, -pR, pR * 2, pR * 2);

    // Subtle animated atmospheric cloud bands
    for (let i = -4; i <= 4; i++) {
      const by = i * (pR * 0.2);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(10, 5, 25, 0.14)';
      ctx.fillRect(-pR, by + Math.sin(t * 0.4 + i) * 3, pR * 2, pR * 0.11);
    }

    // Terminator night shadow
    const term = ctx.createRadialGradient(-pR * 0.38, -pR * 0.32, pR * 0.25, pR * 0.18, pR * 0.22, pR * 1.35);
    term.addColorStop(0, 'rgba(0, 0, 0, 0)');
    term.addColorStop(0.62, 'rgba(5, 3, 14, 0.55)');
    term.addColorStop(1, 'rgba(3, 2, 10, 0.94)');
    ctx.fillStyle = term;
    ctx.fillRect(-pR, -pR, pR * 2, pR * 2);
    ctx.restore();

    // Rim atmospheric halo
    ctx.strokeStyle = rgbStr(this._tint([196, 181, 253], 0.6), 0.36);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, pR, Math.PI * 0.85, Math.PI * 1.75);
    ctx.stroke();

    // Front Ring Arc + sparkling orbital dust & moons
    drawRings(0, Math.PI);

    if (this._state.ringSpecs) {
      ctx.fillStyle = 'rgba(240, 244, 255, 0.72)';
      for (const s of this._state.ringSpecs) {
        s.angle += s.speed * dt;
        const sx = Math.cos(s.angle) * pR * s.rad;
        const sy = Math.sin(s.angle) * pR * s.rad * 0.29;
        if (Math.sin(s.angle) < 0 && Math.hypot(sx, sy) < pR) continue;
        ctx.fillRect(sx, sy, s.size, s.size);
      }
    }
    if (this._state.moons) {
      for (const m of this._state.moons) {
        m.angle += m.speed * dt;
        const mx = Math.cos(m.angle) * pR * m.rad;
        const my = Math.sin(m.angle) * pR * m.rad * 0.32;
        if (Math.sin(m.angle) < 0 && Math.hypot(mx, my) < pR) continue;
        ctx.fillStyle = '#e2e8ff';
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Click Meteor Streaks
    for (const rp of this._ripples) {
      const prog = rp.age / 1.4;
      if (prog >= 1) continue;
      const sx = rp.x * w + prog * 220;
      const sy = rp.y * h + prog * 110;
      const len = (rp.isClick ? 130 : 50) * Math.sin(prog * Math.PI);
      const mg = ctx.createLinearGradient(sx, sy, sx - len, sy - len * 0.5);
      mg.addColorStop(0, `rgba(255, 255, 255, ${(1 - prog) * rp.strength})`);
      mg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = mg;
      ctx.lineWidth = rp.isClick ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - len, sy - len * 0.5);
      ctx.stroke();
    }
  }

  // ── 6. Midnight Tokyo Rain ────────────────────────────────────────────────
  _drawLofiCity(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const waterY = h * 0.72;
    const px = this._smoothX - 0.5;
    const pink = this._tint([236, 72, 153], 0.65);
    const cyan = this._tint([56, 189, 248], 0.5);
    const warm = [253, 214, 138];

    // Rainy night sky
    const sky = ctx.createLinearGradient(0, 0, 0, waterY);
    sky.addColorStop(0, '#070a16');
    sky.addColorStop(0.6, '#12152b');
    sky.addColorStop(1, '#221836');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, waterY);

    // Distant urban neon smog glow
    const glowL = ctx.createRadialGradient(w * 0.25, waterY, 10, w * 0.25, waterY, w * 0.36);
    glowL.addColorStop(0, rgbStr(pink, 0.25));
    glowL.addColorStop(1, rgbStr(pink, 0));
    ctx.fillStyle = glowL;
    ctx.fillRect(0, 0, w, waterY);

    const glowR = ctx.createRadialGradient(w * 0.75, waterY, 10, w * 0.75, waterY, w * 0.36);
    glowR.addColorStop(0, rgbStr(cyan, 0.22));
    glowR.addColorStop(1, rgbStr(cyan, 0));
    ctx.fillStyle = glowR;
    ctx.fillRect(0, 0, w, waterY);

    // Skyscrapers & glowing windows
    if (this._state.buildings) {
      for (const b of this._state.buildings) {
        const bx = b.x - px * (b.winAlpha > 0.5 ? 24 : 10);
        const by = waterY - b.h;
        ctx.fillStyle = rgbStr(b.layerColor);
        ctx.fillRect(bx, by, b.w, b.h + 2);

        if (b.hasAntenna) {
          ctx.fillStyle = 'rgba(180, 195, 230, 0.35)';
          ctx.fillRect(bx + b.w * 0.5, by - 18, 1.5, 18);
          const blink = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5 + b.x), 3);
          ctx.fillStyle = `rgba(244, 63, 94, ${blink.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx + b.w * 0.5 + 0.75, by - 19, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        const cellW = (b.w - 10) / b.cols;
        const cellH = (b.h - 14) / b.rows;
        for (const win of b.windows) {
          const pulse = 0.65 + 0.35 * Math.sin(t * 0.45 + win.ph);
          const wc = win.tone === 'warm' ? warm : (win.tone === 'cyan' ? cyan : pink);
          ctx.fillStyle = rgbStr(wc, b.winAlpha * pulse);
          ctx.fillRect(bx + 6 + win.c * cellW, by + 8 + win.r * cellH, Math.max(3, cellW * 0.48), Math.max(4, cellH * 0.5));
        }

        if (b.hasSign) {
          const sc = b.signTone === 'pink' ? pink : cyan;
          ctx.fillStyle = rgbStr(sc, 0.82);
          ctx.fillRect(bx + b.w - 7, by + 18, 3.5, Math.min(36, b.h * 0.34));
        }
      }
    }

    // Elevated viaduct & gliding illuminated train
    const viaductY = waterY - 22;
    ctx.fillStyle = '#090b16';
    ctx.fillRect(0, viaductY, w, 7);
    this._state.trainX = (this._state.trainX ?? -200) + 145 * dt;
    if (this._state.trainX > w + 260) this._state.trainX = -260;
    const tx = this._state.trainX;
    ctx.fillStyle = '#14182c';
    ctx.fillRect(tx, viaductY - 7, 136, 7);
    for (let c = 0; c < 11; c++) {
      ctx.fillStyle = rgbStr(warm, 0.85);
      ctx.fillRect(tx + 5 + c * 12, viaductY - 5, 7, 3);
    }

    // Wet reflective canal / boulevard
    const wet = ctx.createLinearGradient(0, waterY, 0, h);
    wet.addColorStop(0, '#101226');
    wet.addColorStop(1, '#060710');
    ctx.fillStyle = wet;
    ctx.fillRect(0, waterY, w, h - waterY);

    // Rippling vertical neon reflections on wet ground
    const stripeCount = 26;
    for (let i = 0; i < stripeCount; i++) {
      const rx = (i / stripeCount) * w + Math.sin(t * 2.1 + i) * 4;
      const col = i % 3 === 0 ? pink : (i % 3 === 1 ? cyan : warm);
      const rh = 32 + (i * 37 % 90);
      const rg = ctx.createLinearGradient(0, waterY, 0, waterY + rh);
      rg.addColorStop(0, rgbStr(col, 0.3));
      rg.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = rg;
      ctx.fillRect(rx, waterY + 2, 10 + (i % 4) * 4, rh);
    }

    // Angled nocturnal rain
    if (this._state.rain) {
      ctx.strokeStyle = 'rgba(216, 232, 255, 0.25)';
      ctx.lineWidth = 1;
      for (const r of this._state.rain) {
        r.x += (-42 + this._pointerVx * 45) * dt;
        r.y += r.speed * dt;
        if (r.y > h + 20) { r.y = -20; r.x = Math.random() * (w + 140); }
        if (r.x < -60) r.x = w + 60;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + 4, r.y - r.len);
        ctx.stroke();
      }
    }

    // Interactive puddle splash rings
    for (const rp of this._ripples) {
      const prog = rp.age / 1.6;
      if (prog >= 1) continue;
      const rad = 8 + prog * (rp.isClick ? 95 : 46);
      const col = rp.x < 0.5 ? pink : cyan;
      ctx.strokeStyle = rgbStr(col, (1 - prog) * 0.72 * rp.strength);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rp.x * w, Math.max(waterY + 6, rp.y * h), rad, rad * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ── 7. Starlit Campfire ───────────────────────────────────────────────────
  _drawStarlitCampfire(ctx, dt, t) {
    const w = this._width;
    const h = this._height;
    const px = this._smoothX - 0.5;
    const fireX = w * 0.5;
    const fireY = h * 0.86;
    const flameA = this._tint([249, 115, 22], 0.45);
    const flameB = this._tint([253, 224, 71], 0.3);

    // Deep starry night sky
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#040714');
    sky.addColorStop(0.58, '#0c1528');
    sky.addColorStop(1, '#080b12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Subtle Milky Way diagonal haze
    ctx.save();
    ctx.translate(w * 0.5, h * 0.32);
    ctx.rotate(-0.34);
    const mw = ctx.createRadialGradient(0, 0, 10, 0, 0, w * 0.55);
    mw.addColorStop(0, 'rgba(165, 180, 252, 0.14)');
    mw.addColorStop(0.5, 'rgba(99, 102, 241, 0.05)');
    mw.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mw;
    ctx.scale(1.6, 0.36);
    ctx.beginPath();
    ctx.arc(0, 0, w * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Stars
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.4 + 0.6 * Math.sin(t * 1.5 + st.ph);
        ctx.fillStyle = `rgba(236, 244, 255, ${(tw * 0.82).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w - px * 8, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Breathing warm campfire ambient halo
    const flicker = 0.88 + 0.12 * Math.sin(t * 7.2) * Math.cos(t * 4.3);
    const halo = ctx.createRadialGradient(fireX, fireY, 10, fireX, fireY, Math.min(w, h) * 0.58);
    halo.addColorStop(0, rgbStr(flameA, 0.52 * flicker));
    halo.addColorStop(0.4, rgbStr(flameA, 0.18 * flicker));
    halo.addColorStop(1, rgbStr(flameA, 0));
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // Pine tree silhouettes framing the clearing
    const groundY = h * 0.84;
    if (this._state.trees) {
      for (const tr of this._state.trees) {
        const tx = tr.x - px * (tr.near ? 26 : 12);
        ctx.fillStyle = tr.near ? '#06080f' : '#0b101d';
        ctx.beginPath();
        ctx.moveTo(tx, groundY - tr.h);
        ctx.lineTo(tx - tr.w * 0.5, groundY + 12);
        ctx.lineTo(tx + tr.w * 0.5, groundY + 12);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Forest ground clearing
    ctx.fillStyle = '#070910';
    ctx.fillRect(0, groundY, w, h - groundY);

    // Crossed logs
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fireX - 30, fireY + 10);
    ctx.lineTo(fireX + 30, fireY - 2);
    ctx.moveTo(fireX + 30, fireY + 10);
    ctx.lineTo(fireX - 30, fireY - 2);
    ctx.stroke();

    // Animated layered flames
    const wind = px * 26 + this._pointerVx * 22;
    for (let i = 0; i < 3; i++) {
      const fH = (44 - i * 10) * (0.85 + 0.15 * Math.sin(t * (9 + i * 3) + i));
      const fW = 22 - i * 5;
      const tipX = fireX + wind * (0.4 + i * 0.15) + Math.sin(t * (7 + i * 2)) * 6;
      ctx.fillStyle = i === 2 ? rgbStr(flameB, 0.92) : rgbStr(flameA, 0.55 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(fireX - fW, fireY + 4);
      ctx.quadraticCurveTo(fireX - fW * 0.5, fireY - fH * 0.55, tipX, fireY - fH);
      ctx.quadraticCurveTo(fireX + fW * 0.5, fireY - fH * 0.55, fireX + fW, fireY + 4);
      ctx.closePath();
      ctx.fill();
    }

    // Curling rising embers
    if (this._state.embers) {
      const clickBoost = this._ripples.some((r) => r.isClick && r.age < 0.35) ? 1.8 : 1;
      for (const em of this._state.embers) {
        em.life += dt * 0.35;
        em.x += (em.vx + wind * 0.7 + Math.sin(t * 3 + em.seed) * 20) * dt;
        em.y += em.vy * clickBoost * dt;
        if (em.life >= 1 || em.y < h * 0.12) {
          em.life = 0;
          em.x = fireX + (Math.random() - 0.5) * 34;
          em.y = fireY - Math.random() * 14;
        }
        const a = Math.sin(em.life * Math.PI);
        ctx.fillStyle = rgbStr(lerpRgb(flameA, flameB, 1 - em.life), a * 0.9);
        ctx.beginPath();
        ctx.arc(em.x, em.y, em.size * (1 - em.life * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Forest fireflies
    if (this._state.fireflies) {
      const ffCol = this._tint([190, 242, 100], 0.45);
      for (const f of this._state.fireflies) {
        const fx = f.x + Math.sin(t * f.sp + f.ph) * 22;
        const fy = f.y + Math.cos(t * f.sp * 0.8 + f.ph) * 14;
        const glow = 0.2 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + f.ph), 2);
        ctx.fillStyle = rgbStr(ffCol, glow * 0.72);
        ctx.beginPath();
        ctx.arc(fx, fy, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Interactive warm spark rings on click
    for (const rp of this._ripples) {
      const prog = rp.age / 1.5;
      if (prog >= 1) continue;
      const rad = 10 + prog * (rp.isClick ? 110 : 50);
      ctx.strokeStyle = rgbStr(flameB, (1 - prog) * 0.55 * rp.strength);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(rp.x * w, rp.y * h, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // ── 8. Liquid Obsidian (WebGL Shader + 2D Fallback) ───────────────────────
  _drawLiquidObsidianGl(t) {
    const gl = this._gl;
    const prog = this._glProg;
    const locs = this._glLocs;
    if (!gl || !prog || !locs) return;

    gl.useProgram(prog);
    gl.uniform2f(locs.res, this._glCanvas.width, this._glCanvas.height);
    gl.uniform1f(locs.time, t);
    gl.uniform2f(locs.mouse, this._smoothX, 1.0 - this._smoothY);
    gl.uniform3f(locs.accent, this._accent[0] / 255, this._accent[1] / 255, this._accent[2] / 255);
    gl.uniform1f(locs.tint, this._matchAccent ? 1.0 : 0.0);

    const rippleData = new Float32Array(24);
    const recent = this._ripples.slice(-6);
    for (let i = 0; i < recent.length; i++) {
      const rp = recent[i];
      const fade = Math.max(0, 1 - rp.age / 2.2) * rp.strength;
      rippleData[i * 4 + 0] = rp.x;
      rippleData[i * 4 + 1] = 1.0 - rp.y;
      rippleData[i * 4 + 2] = rp.age;
      rippleData[i * 4 + 3] = fade;
    }
    gl.uniform4fv(locs.ripples, rippleData);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  _drawLiquidObsidian2D(ctx, t) {
    const w = this._width;
    const h = this._height;
    const colA = this._tint([139, 92, 246], 0.8);
    const colB = this._tint([56, 189, 248], 0.65);

    ctx.fillStyle = '#07070d';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 6; i++) {
      const yBase = h * (0.14 + i * 0.14);
      const grad = ctx.createLinearGradient(0, yBase - 80, 0, yBase + 140);
      const c = i % 2 === 0 ? colA : colB;
      grad.addColorStop(0, rgbStr(c, 0.28));
      grad.addColorStop(0.45, 'rgba(20, 22, 36, 0.85)');
      grad.addColorStop(1, '#06060b');

      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 24; x += 24) {
        const y = yBase
          + Math.sin(x * 0.004 + t * (0.45 + i * 0.08) + i * 1.3) * 48
          + Math.cos(x * 0.0025 - t * 0.32 + this._smoothX * 3) * 32;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  // ── 9. Topographic Flow (3D Perspective Silk Contours) ────────────────────
  _drawTopoWaves(ctx, t) {
    const w = this._width;
    const h = this._height;
    const px = this._smoothX - 0.5;
    const py = this._smoothY - 0.5;
    const ridgeA = this._tint([16, 185, 129], 0.85);
    const ridgeB = this._tint([56, 189, 248], 0.65);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#05070c');
    bg.addColorStop(0.55, '#081116');
    bg.addColorStop(1, '#04060a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const rows = this._quality === 'eco' ? 16 : 24;
    const step = Math.max(14, Math.round(w / 54));

    for (let r = 0; r < rows; r++) {
      const depth = r / (rows - 1);
      const yBase = h * (0.16 + Math.pow(depth, 1.15) * 0.78) - py * (14 + depth * 22);
      const amp = 16 + depth * 34;

      ctx.beginPath();
      for (let x = 0; x <= w + step; x += step) {
        const nx = x / w;
        let elev = Math.sin(nx * 5.2 + t * 0.55 + r * 0.34 + px * 1.4) * amp
          + Math.cos(nx * 9.1 - t * 0.38 + r * 0.22) * (amp * 0.42);

        for (const rp of this._ripples) {
          const dx = x - rp.x * w;
          const dy = (yBase - rp.y * h) * 1.4;
          const dist = Math.hypot(dx, dy);
          const waveFront = rp.age * 260;
          const band = Math.abs(dist - waveFront);
          if (band < 68) {
            elev -= Math.cos((band / 68) * Math.PI * 0.5) * 32 * (1 - rp.age / 2.4) * rp.strength;
          }
        }
        const y = yBase + elev;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }

      const col = lerpRgb(ridgeB, ridgeA, depth);
      ctx.strokeStyle = rgbStr(col, 0.12 + depth * 0.52);
      ctx.lineWidth = 0.9 + depth * 1.15;
      ctx.stroke();

      // Soft depth mask underneath each ribbon for clean 3D occlusion
      ctx.lineTo(w + step, h + 10);
      ctx.lineTo(0, h + 10);
      ctx.closePath();
      ctx.fillStyle = 'rgba(5, 8, 13, 0.34)';
      ctx.fill();
    }
  }

  // ── 10. Outrun Highway (Retro Cyber World) ────────────────────────────────
  _drawSynthwaveHighway(ctx, t) {
    const w = this._width;
    const h = this._height;
    const horizonY = Math.round(h * 0.54);
    const vanishX = w * 0.5 - (this._smoothX - 0.5) * 60;
    const neonPink = this._tint([236, 72, 153], 0.72);
    const neonCyan = this._tint([34, 211, 238], 0.6);

    // Deep synthwave sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#0a0319');
    sky.addColorStop(0.55, '#240842');
    sky.addColorStop(1, '#581154');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, horizonY);

    // Stars
    if (this._state.stars) {
      for (const st of this._state.stars) {
        const tw = 0.4 + 0.6 * Math.sin(t * 1.6 + st.ph);
        ctx.fillStyle = `rgba(255, 238, 255, ${(tw * 0.75).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.x * w, st.y * h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Giant Striped Retro Sun
    const sunR = Math.min(w, h) * 0.19;
    const sunY = horizonY - sunR * 0.25;
    const sunHalo = ctx.createRadialGradient(vanishX, sunY, sunR * 0.4, vanishX, sunY, sunR * 2.1);
    sunHalo.addColorStop(0, rgbStr(neonPink, 0.48));
    sunHalo.addColorStop(1, rgbStr(neonPink, 0));
    ctx.fillStyle = sunHalo;
    ctx.beginPath();
    ctx.arc(vanishX, sunY, sunR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(vanishX, sunY, sunR, 0, Math.PI * 2);
    ctx.clip();
    const sunGrad = ctx.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
    sunGrad.addColorStop(0, '#fde047');
    sunGrad.addColorStop(0.5, '#fb923c');
    sunGrad.addColorStop(1, rgbStr(neonPink));
    ctx.fillStyle = sunGrad;
    ctx.fillRect(vanishX - sunR, sunY - sunR, sunR * 2, sunR * 2);

    // Horizontal scanline slices on lower half of sun
    ctx.fillStyle = '#2b0946';
    for (let i = 0; i < 6; i++) {
      const sy = sunY + sunR * (0.1 + i * 0.15);
      ctx.fillRect(vanishX - sunR, sy, sunR * 2, 2 + i * 2.2);
    }
    ctx.restore();

    // Jagged Twin Low-Poly Mountains
    const drawPeaks = (peaks, xStart, xEnd) => {
      if (!peaks) return;
      ctx.beginPath();
      ctx.moveTo(xStart, horizonY);
      for (const pt of peaks) {
        const pxPos = lerp(xStart, xEnd, pt.u);
        ctx.lineTo(pxPos, horizonY - pt.height * h);
      }
      ctx.lineTo(xEnd, horizonY);
      ctx.closePath();
      ctx.fillStyle = '#0d051d';
      ctx.fill();
      ctx.strokeStyle = rgbStr(neonPink, 0.55);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    };
    drawPeaks(this._state.leftPeaks, 0, vanishX - sunR * 0.45);
    drawPeaks(this._state.rightPeaks, vanishX + sunR * 0.45, w);

    // Perspective Ground Floor
    const floor = ctx.createLinearGradient(0, horizonY, 0, h);
    floor.addColorStop(0, '#18062e');
    floor.addColorStop(1, '#070210');
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    // Glowing Horizon Line
    ctx.strokeStyle = rgbStr(neonCyan, 0.85);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    // Perspective Grid Rays
    const floorH = h - horizonY;
    ctx.strokeStyle = rgbStr(neonPink, 0.34);
    ctx.lineWidth = 1.1;
    for (let i = -10; i <= 10; i++) {
      ctx.beginPath();
      ctx.moveTo(vanishX + i * 14, horizonY);
      ctx.lineTo(vanishX + i * (w * 0.16), h + 10);
      ctx.stroke();
    }

    // Center Highway Lane Lines
    ctx.strokeStyle = rgbStr(neonCyan, 0.72);
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(vanishX + side * 14, horizonY);
      ctx.lineTo(vanishX + side * (w * 0.18), h + 10);
      ctx.stroke();
    }

    // Rushing Horizontal Depth Lines + Center Dashes
    const lineCount = 14;
    for (let i = 0; i < lineCount; i++) {
      const p = ((i / lineCount) + t * 0.42) % 1;
      const eased = p * p;
      const y = horizonY + eased * floorH;
      ctx.strokeStyle = rgbStr(neonPink, 0.1 + eased * 0.55);
      ctx.lineWidth = 0.8 + eased * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();

      // Center road dash
      const y2 = horizonY + Math.min(1, (p + 0.03) * (p + 0.03)) * floorH;
      ctx.strokeStyle = rgbStr(neonCyan, 0.2 + eased * 0.75);
      ctx.lineWidth = 1.5 + eased * 3.2;
      ctx.beginPath();
      ctx.moveTo(vanishX, y);
      ctx.lineTo(vanishX, y2);
      ctx.stroke();
    }

    // Interactive Neon Pulse Shockwaves on click
    for (const rp of this._ripples) {
      const prog = rp.age / 1.5;
      if (prog >= 1) continue;
      const y = horizonY + prog * prog * floorH;
      ctx.strokeStyle = rgbStr(neonCyan, (1 - prog) * 0.9 * rp.strength);
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  destroy() {
    this._stopLoop();
    this._teardownVideo();
    window.removeEventListener('resize', this._onResize);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('pointermove', this._onPointerMove);
    window.removeEventListener('pointerdown', this._onPointerDown);
    for (const unsub of this._unsubs) unsub();
    this._unsubs = [];
    if (this._layer) {
      this._layer.remove();
      this._layer = null;
    }
    this._canvas = null;
    this._ctx = null;
    this._glCanvas = null;
    this._gl = null;
    this._glProg = null;
    this._glLocs = null;
    this._host = null;
  }
}

const liveWallpaperEngine = new LiveWallpaperEngine();
export default liveWallpaperEngine;
