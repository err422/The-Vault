export const QUALITY_SPECS = {
  auto:     { minFrameMs: 16, dprCap: 1.75 },
  eco:      { minFrameMs: 40, dprCap: 0.75 },
  balanced: { minFrameMs: 24, dprCap: 1.15 },
  ultra:    { minFrameMs: 15, dprCap: 2.0  }
};

export const MAX_RIPPLES = 4;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function readAccentRgb() {
  const styles = getComputedStyle(document.documentElement);
  const raw = styles.getPropertyValue('--vault-accent-rgb').trim();
  if (raw) {
    const parts = raw.split(',').map((n) => parseInt(n.trim(), 10));
    if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
    }
  }
  return [139 / 255, 92 / 255, 246 / 255];
}

export function detectInitialAutoDpr() {
  const nativeDpr = window.devicePixelRatio || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const isTouch = window.matchMedia?.('(pointer: coarse)')?.matches || false;
  if (isTouch) return clamp(nativeDpr * 0.65, 0.85, 1.25);
  if (cores <= 4) return clamp(nativeDpr * 0.75, 0.9, 1.25);
  return clamp(nativeDpr, 1.0, 1.65);
}

