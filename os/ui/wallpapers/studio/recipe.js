/**
 * @fileoverview VaultOS Wallpaper Studio recipe schema, curated palettes,
 * starter presets, randomizer, and copy-paste share code encoder/decoder.
 * @module os/ui/wallpapers/studio/recipe
 */

export const STUDIO_ENGINES = [
  { id: 'fluid', name: 'Interactive Fluid', desc: 'Neon smoke & liquid that swirls with your mouse and bass hits' },
  { id: 'topo', name: 'Topography', desc: '3D normal-lit silk terrain with crisp anti-aliased contour isolines' },
  { id: 'mesh', name: 'Mesh Gradient', desc: 'Silky morphing multi-color aurora blobs & plasma' },
  { id: 'three', name: '3D Worlds (Three.js)', desc: 'Real-time 3D scenes with mouse parallax & audio reactivity' },
  { id: 'media', name: 'Image / Video + FX', desc: 'Any image, GIF, or MP4 URL layered with particles & click FX' },
  { id: 'none', name: 'Overlay Only', desc: 'Keep your normal VaultOS wallpaper and stack particles + click FX' },
];

export const TOPO_STYLES = [
  { id: 'silk', name: 'Silk Relief' },
  { id: 'cartography', name: 'Dense Atlas' },
  { id: 'ridges', name: 'Neon Ridges' },
  { id: 'liquid', name: 'Fluid Contours' },
];

export const THREE_SCENES = [
  { id: 'cyber-terrain', name: 'Cyber Terrain' },
  { id: 'neon-tunnel', name: 'Neon Tunnel' },
  { id: 'glass-knot', name: 'Crystal Knot' },
  { id: 'floating-geo', name: 'Floating Shards' },
  { id: 'warp-galaxy', name: 'Warp Galaxy' },
];

export const MESH_STYLES = [
  { id: 'blobs', name: 'Silk Blobs' },
  { id: 'plasma', name: 'Plasma Waves' },
  { id: 'lava', name: 'Lava Lamp' },
  { id: 'rings', name: 'Hypno Rings' },
];

export const PARTICLE_MODES = [
  { id: 'none', name: 'None' },
  { id: 'constellations', name: 'Constellations' },
  { id: 'fireflies', name: 'Fireflies' },
  { id: 'embers', name: 'Rising Embers' },
  { id: 'matrix', name: 'Matrix Rain' },
  { id: 'bokeh', name: 'Dream Bokeh' },
  { id: 'shards', name: 'Geo Shards' },
];

export const CLICK_FX_MODES = [
  { id: 'none', name: 'None' },
  { id: 'shockwave', name: 'Neon Shockwave' },
  { id: 'fireworks', name: 'Particle Burst' },
  { id: 'splash', name: 'Liquid Splash' },
  { id: 'lightning', name: 'Lightning Arcs' },
  { id: 'glyphs', name: 'Floating Glyphs' },
];

export const CURSOR_FX_MODES = [
  { id: 'none', name: 'None' },
  { id: 'stardust', name: 'Stardust Trail' },
  { id: 'ribbon', name: 'Neon Ribbon' },
  { id: 'spotlight', name: 'Glow Spotlight' },
  { id: 'repel', name: 'Magnetic Repel' },
  { id: 'attract', name: 'Gravity Well' },
];

export const STUDIO_PALETTES = [
  { id: 'obsidian', name: 'Obsidian Violet', bg: '#07070f', c1: '#8b5cf6', c2: '#38bdf8', c3: '#f43f5e' },
  { id: 'cyberpunk', name: 'Cyberpunk', bg: '#080414', c1: '#ff2a85', c2: '#00f0ff', c3: '#facc15' },
  { id: 'tokyo', name: 'Tokyo Night', bg: '#0b1021', c1: '#7aa2f7', c2: '#bb9af7', c3: '#2ac3de' },
  { id: 'vapor', name: 'Sunset Vapor', bg: '#12081c', c1: '#fb7185', c2: '#f59e0b', c3: '#a855f7' },
  { id: 'matrix', name: 'Emerald Grid', bg: '#030b07', c1: '#10b981', c2: '#34d399', c3: '#06b6d4' },
  { id: 'aurora', name: 'Arctic Aurora', bg: '#040c14', c1: '#22d3ee', c2: '#34d399', c3: '#818cf8' },
  { id: 'molten', name: 'Molten Gold', bg: '#0d0705', c1: '#f97316', c2: '#eab308', c3: '#ef4444' },
  { id: 'sakura', name: 'Sakura Dream', bg: '#140b14', c1: '#f472b6', c2: '#fda4af', c3: '#c084fc' },
  { id: 'ocean', name: 'Deep Ocean', bg: '#030a18', c1: '#0284c7', c2: '#06b6d4', c3: '#6366f1' },
  { id: 'mono', name: 'Monochrome', bg: '#07070a', c1: '#e2e8f0', c2: '#94a3b8', c3: '#475569' },
];

export const DEFAULT_STUDIO_RECIPE = {
  v: 1,
  name: 'Neon Obsidian Fluid',
  engine: 'fluid', // fluid | topo | mesh | three | media | none
  topoStyle: 'silk',
  threeScene: 'cyber-terrain',
  meshStyle: 'blobs',
  mediaUrl: '',
  mediaParallax: true,
  colors: {
    bg: '#07070f',
    c1: '#8b5cf6',
    c2: '#38bdf8',
    c3: '#f43f5e',
    syncAccent: false,
  },
  motion: {
    speed: 1.0, // 0.2..2.5
    intensity: 0.8, // 0.2..1.5
    scale: 1.0, // 0.5..2.0
    fpsCap: 60, // 30 | 60
    resScale: 1.0, // 0.5..1.5
  },
  particles: {
    mode: 'constellations',
    density: 60, // 15..160
    size: 1.0, // 0.5..2.5
    speed: 1.0, // 0.2..2.5
    opacity: 0.75, // 0.1..1.0
  },
  fx: {
    click: 'shockwave',
    shaderClick: true,
    cursor: 'stardust',
    glyphs: '✦ ★ ⚡ ◆',
    strength: 1.0, // 0.3..2.0
  },
  post: {
    grain: 0.08, // 0..0.5
    scanlines: 0, // 0..0.5
    vignette: 0.35, // 0..0.85
    blur: 0, // 0..16 px
    dim: 0, // 0..70 %
    saturate: 110, // 50..200 %
  },
  audio: {
    enabled: true,
    sensitivity: 1.0, // 0.2..2.0
  },
};

export const STARTER_RECIPES = [
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Alpine Topography',
    engine: 'topo',
    topoStyle: 'silk',
    colors: { bg: '#050b0e', c1: '#10b981', c2: '#38bdf8', c3: '#a7f3d0', syncAccent: false },
    motion: { speed: 0.85, intensity: 0.95, scale: 1.0, fpsCap: 60, resScale: 1.0 },
    particles: { mode: 'fireflies', density: 35, size: 0.9, speed: 0.7, opacity: 0.5 },
    fx: { click: 'shockwave', cursor: 'spotlight', glyphs: '✦ ◆', strength: 0.9 },
    post: { grain: 0.04, scanlines: 0, vignette: 0.34, blur: 0, dim: 0, saturate: 112 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Neon Cartography',
    engine: 'topo',
    topoStyle: 'ridges',
    colors: { bg: '#090614', c1: '#a855f7', c2: '#22d3ee', c3: '#f472b6', syncAccent: false },
    motion: { speed: 1.05, intensity: 1.15, scale: 1.25, fpsCap: 60, resScale: 1.0 },
    particles: { mode: 'constellations', density: 45, size: 0.9, speed: 0.8, opacity: 0.55 },
    fx: { click: 'shockwave', cursor: 'stardust', glyphs: '✦ ⚡', strength: 1.0 },
    post: { grain: 0.05, scanlines: 0, vignette: 0.38, blur: 0, dim: 0, saturate: 118 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Neon Fluid Smoke',
    engine: 'fluid',
    colors: { bg: '#07070f', c1: '#8b5cf6', c2: '#38bdf8', c3: '#f43f5e', syncAccent: false },
    particles: { mode: 'fireflies', density: 45, size: 1.0, speed: 0.9, opacity: 0.65 },
    fx: { click: 'splash', cursor: 'stardust', glyphs: '✦ ★ ⚡ ◆', strength: 1.1 },
    post: { grain: 0.06, scanlines: 0, vignette: 0.3, blur: 0, dim: 0, saturate: 115 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: '3D Cyber Terrain',
    engine: 'three',
    threeScene: 'cyber-terrain',
    colors: { bg: '#080414', c1: '#ff2a85', c2: '#00f0ff', c3: '#facc15', syncAccent: false },
    particles: { mode: 'none', density: 40, size: 1.0, speed: 1.0, opacity: 0.7 },
    fx: { click: 'shockwave', cursor: 'ribbon', glyphs: '✦ ★ ⚡ ◆', strength: 1.0 },
    post: { grain: 0.08, scanlines: 0.18, vignette: 0.45, blur: 0, dim: 0, saturate: 120 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: '3D Neon Tunnel',
    engine: 'three',
    threeScene: 'neon-tunnel',
    colors: { bg: '#030a18', c1: '#00f0ff', c2: '#8b5cf6', c3: '#f43f5e', syncAccent: false },
    motion: { speed: 1.2, intensity: 0.95, scale: 1.0, fpsCap: 60, resScale: 1.0 },
    particles: { mode: 'shards', density: 45, size: 1.0, speed: 1.4, opacity: 0.55 },
    fx: { click: 'lightning', cursor: 'stardust', glyphs: '⚡ ✦', strength: 1.2 },
    post: { grain: 0.05, scanlines: 0.1, vignette: 0.5, blur: 0, dim: 0, saturate: 125 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: '3D Crystal Knot',
    engine: 'three',
    threeScene: 'glass-knot',
    colors: { bg: '#0b1021', c1: '#7aa2f7', c2: '#bb9af7', c3: '#2ac3de', syncAccent: false },
    particles: { mode: 'constellations', density: 55, size: 0.9, speed: 0.7, opacity: 0.6 },
    fx: { click: 'shockwave', cursor: 'spotlight', glyphs: '✦ ◆', strength: 1.0 },
    post: { grain: 0.06, scanlines: 0, vignette: 0.35, blur: 0, dim: 0, saturate: 110 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: '3D Warp Galaxy',
    engine: 'three',
    threeScene: 'warp-galaxy',
    colors: { bg: '#040610', c1: '#818cf8', c2: '#38bdf8', c3: '#f472b6', syncAccent: false },
    particles: { mode: 'none', density: 40, size: 1.0, speed: 1.0, opacity: 0.7 },
    fx: { click: 'fireworks', cursor: 'stardust', glyphs: '✦ ★', strength: 1.1 },
    post: { grain: 0.04, scanlines: 0, vignette: 0.4, blur: 0, dim: 0, saturate: 115 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Sunset Silk Mesh',
    engine: 'mesh',
    meshStyle: 'blobs',
    colors: { bg: '#12081c', c1: '#fb7185', c2: '#f59e0b', c3: '#a855f7', syncAccent: false },
    particles: { mode: 'bokeh', density: 45, size: 1.4, speed: 0.65, opacity: 0.5 },
    fx: { click: 'fireworks', cursor: 'ribbon', glyphs: '✦ ♥', strength: 1.0 },
    post: { grain: 0.12, scanlines: 0, vignette: 0.28, blur: 0, dim: 0, saturate: 115 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Matrix Terminal',
    engine: 'mesh',
    meshStyle: 'plasma',
    colors: { bg: '#030b07', c1: '#10b981', c2: '#34d399', c3: '#06b6d4', syncAccent: false },
    motion: { speed: 0.6, intensity: 0.45, scale: 1.0, fpsCap: 60, resScale: 1.0 },
    particles: { mode: 'matrix', density: 85, size: 1.0, speed: 1.15, opacity: 0.8 },
    fx: { click: 'lightning', cursor: 'spotlight', glyphs: '0 1', strength: 1.0 },
    post: { grain: 0.05, scanlines: 0.24, vignette: 0.5, blur: 0, dim: 12, saturate: 110 },
  },
  {
    ...DEFAULT_STUDIO_RECIPE,
    name: 'Interactive Constellations',
    engine: 'mesh',
    meshStyle: 'rings',
    colors: { bg: '#040c14', c1: '#22d3ee', c2: '#34d399', c3: '#818cf8', syncAccent: false },
    motion: { speed: 0.7, intensity: 0.55, scale: 1.1, fpsCap: 60, resScale: 1.0 },
    particles: { mode: 'constellations', density: 95, size: 1.1, speed: 0.85, opacity: 0.85 },
    fx: { click: 'shockwave', cursor: 'attract', glyphs: '✦', strength: 1.2 },
    post: { grain: 0.05, scanlines: 0, vignette: 0.38, blur: 0, dim: 0, saturate: 110 },
  },
];

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const clamp = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
};
const safeHex = (v, fallback) => (typeof v === 'string' && HEX_RE.test(v.trim()) ? v.trim().toLowerCase() : fallback);

const UNSAFE_CSS_URL_RE = /["'()\\\s\u0000-\u001f\u007f]/;

/**
 * Validates that a Wallpaper Studio media URL is a clean http:// or https:// URL
 * without quotes, parentheses, backslashes, or control characters.
 */
export function sanitizeStudioMediaUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 1200);
  if (!trimmed || UNSAFE_CSS_URL_RE.test(trimmed)) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function normalizeStudioRecipe(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_STUDIO_RECIPE;
  const c = src.colors && typeof src.colors === 'object' ? src.colors : {};
  const m = src.motion && typeof src.motion === 'object' ? src.motion : {};
  const p = src.particles && typeof src.particles === 'object' ? src.particles : {};
  const fx = src.fx && typeof src.fx === 'object' ? src.fx : {};
  const post = src.post && typeof src.post === 'object' ? src.post : {};
  const audio = src.audio && typeof src.audio === 'object' ? src.audio : {};

  return {
    v: 1,
    name: String(src.name || d.name).trim().slice(0, 48) || d.name,
    engine: STUDIO_ENGINES.some((e) => e.id === src.engine) ? src.engine : d.engine,
    topoStyle: TOPO_STYLES.some((s) => s.id === src.topoStyle) ? src.topoStyle : d.topoStyle,
    threeScene: THREE_SCENES.some((s) => s.id === src.threeScene) ? src.threeScene : d.threeScene,
    meshStyle: MESH_STYLES.some((s) => s.id === src.meshStyle) ? src.meshStyle : d.meshStyle,
    mediaUrl: sanitizeStudioMediaUrl(src.mediaUrl),
    mediaParallax: src.mediaParallax !== false,
    colors: {
      bg: safeHex(c.bg, d.colors.bg),
      c1: safeHex(c.c1, d.colors.c1),
      c2: safeHex(c.c2, d.colors.c2),
      c3: safeHex(c.c3, d.colors.c3),
      syncAccent: Boolean(c.syncAccent),
    },
    motion: {
      speed: clamp(m.speed, 0.2, 2.5, d.motion.speed),
      intensity: clamp(m.intensity, 0.2, 1.5, d.motion.intensity),
      scale: clamp(m.scale, 0.5, 2.0, d.motion.scale),
      fpsCap: Number(m.fpsCap) === 30 ? 30 : 60,
      resScale: clamp(m.resScale, 0.5, 1.5, d.motion.resScale),
    },
    particles: {
      mode: PARTICLE_MODES.some((x) => x.id === p.mode) ? p.mode : d.particles.mode,
      density: Math.round(clamp(p.density, 15, 160, d.particles.density)),
      size: clamp(p.size, 0.5, 2.5, d.particles.size),
      speed: clamp(p.speed, 0.2, 2.5, d.particles.speed),
      opacity: clamp(p.opacity, 0.1, 1.0, d.particles.opacity),
    },
    fx: {
      click: CLICK_FX_MODES.some((x) => x.id === fx.click) ? fx.click : d.fx.click,
      shaderClick: fx.shaderClick !== false,
      cursor: CURSOR_FX_MODES.some((x) => x.id === fx.cursor) ? fx.cursor : d.fx.cursor,
      glyphs: String(fx.glyphs || d.fx.glyphs).trim().slice(0, 40) || d.fx.glyphs,
      strength: clamp(fx.strength, 0.3, 2.0, d.fx.strength),
    },
    post: {
      grain: clamp(post.grain, 0, 0.5, d.post.grain),
      scanlines: clamp(post.scanlines, 0, 0.5, d.post.scanlines),
      vignette: clamp(post.vignette, 0, 0.85, d.post.vignette),
      blur: Math.round(clamp(post.blur, 0, 16, d.post.blur)),
      dim: Math.round(clamp(post.dim, 0, 70, d.post.dim)),
      saturate: Math.round(clamp(post.saturate, 50, 200, d.post.saturate)),
    },
    audio: {
      enabled: audio.enabled !== false,
      sensitivity: clamp(audio.sensitivity, 0.2, 2.0, d.audio.sensitivity),
    },
  };
}

export function randomizeStudioRecipe() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const engines = ['fluid', 'topo', 'mesh', 'three'];
  const pal = pick(STUDIO_PALETTES);
  const engine = pick(engines);
  const topoStyle = pick(TOPO_STYLES).id;
  const threeScene = pick(THREE_SCENES).id;
  const meshStyle = pick(MESH_STYLES).id;
  const part = pick(PARTICLE_MODES).id;
  const click = pick(CLICK_FX_MODES.slice(1)).id;
  const cursor = pick(CURSOR_FX_MODES).id;

  return normalizeStudioRecipe({
    name: `${pal.name} Remix`,
    engine,
    topoStyle,
    threeScene,
    meshStyle,
    colors: { bg: pal.bg, c1: pal.c1, c2: pal.c2, c3: pal.c3, syncAccent: false },
    motion: {
      speed: +(0.6 + Math.random() * 1.1).toFixed(2),
      intensity: +(0.6 + Math.random() * 0.6).toFixed(2),
      scale: +(0.8 + Math.random() * 0.6).toFixed(2),
      fpsCap: 60,
      resScale: 1.0,
    },
    particles: {
      mode: part,
      density: Math.round(35 + Math.random() * 75),
      size: +(0.8 + Math.random() * 0.7).toFixed(2),
      speed: +(0.6 + Math.random() * 0.9).toFixed(2),
      opacity: +(0.5 + Math.random() * 0.35).toFixed(2),
    },
    fx: { click, cursor, glyphs: '✦ ★ ⚡ ◆', strength: 1.0 },
    post: {
      grain: +(Math.random() * 0.14).toFixed(2),
      scanlines: Math.random() < 0.25 ? +(0.1 + Math.random() * 0.18).toFixed(2) : 0,
      vignette: +(0.25 + Math.random() * 0.28).toFixed(2),
      blur: 0,
      dim: 0,
      saturate: Math.round(105 + Math.random() * 25),
    },
    audio: { enabled: true, sensitivity: 1.0 },
  });
}

export function encodeRecipeCode(recipe) {
  const clean = normalizeStudioRecipe(recipe);
  const json = JSON.stringify(clean);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return 'VWS1:' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeRecipeCode(code) {
  if (typeof code !== 'string') return null;
  const trimmed = code.trim();
  const payload = trimmed.startsWith('VWS1:') ? trimmed.slice(5) : trimmed;
  if (!payload) return null;
  try {
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const pad = b64.length % 4 ? '='.repeat(4 - (b64.length % 4)) : '';
    const bin = atob(b64 + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes));
    return normalizeStudioRecipe(parsed);
  } catch {
    return null;
  }
}

export function hexToRgb(hex) {
  const clean = safeHex(hex, '#8b5cf6').slice(1);
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}
