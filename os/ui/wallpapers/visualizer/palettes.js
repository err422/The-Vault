export const BG_VISUALIZER_STYLES = [
  {
    id: 'bars',
    name: 'Horizon Bars',
    shortName: 'Bars',
    subtitle: 'Mirrored spectrum bars with peak-hold along the lower edge'
  },
  {
    id: 'halo',
    name: 'Orbital Halo',
    shortName: 'Halo',
    subtitle: 'Centered luminous frequency ring with bass bloom'
  },
  {
    id: 'ribbons',
    name: 'Silk Ribbons',
    shortName: 'Ribbons',
    subtitle: 'Three layered acoustic silk waveforms flowing across the backdrop'
  },
  {
    id: 'aurora',
    name: 'Aurora Particles',
    shortName: 'Aurora',
    subtitle: 'Beat-reactive atmospheric aurora plumes and drifting embers'
  }
];

export const BG_VISUALIZER_COLOR_MODES = [
  { id: 'accent', label: 'Accent Match' },
  { id: 'album',  label: 'Album Glow' },
  { id: 'mono',   label: 'Obsidian Mono' },
  { id: 'prism',  label: 'Prism Spectrum' }
];

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16)
    ];
  }
  return null;
}

export function readAccentRgb255() {
  try {
    const raw = getComputedStyle(document.documentElement).getPropertyValue('--vault-accent-rgb').trim();
    if (raw) {
      const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
      if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
        return parts;
      }
    }
  } catch {}
  return [139, 92, 246];
}

export function shiftHueRgb(rgb, shiftDeg) {
  const r = rgb[0] / 255;
  const g = rgb[1] / 255;
  const b = rgb[2] / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      default: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }

  const nh = ((h * 360 + shiftDeg) % 360 + 360) % 360 / 360;
  const ns = clamp(s * 1.05, 0.25, 0.92);
  const nl = clamp(l, 0.48, 0.72);

  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = nl < 0.5 ? nl * (1 + ns) : nl + ns - nl * ns;
  const p = 2 * nl - q;
  return [
    Math.round(hue2rgb(p, q, nh + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, nh) * 255),
    Math.round(hue2rgb(p, q, nh - 1 / 3) * 255)
  ];
}

export function hslToRgb255(hDeg, sPct, lPct) {
  const h = (((hDeg % 360) + 360) % 360) / 360;
  const s = sPct / 100;
  const l = lPct / 100;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hue2rgb = (t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return [
    Math.round(hue2rgb(h + 1 / 3) * 255),
    Math.round(hue2rgb(h) * 255),
    Math.round(hue2rgb(h - 1 / 3) * 255)
  ];
}

