/**
 * @fileoverview Bespoke Luxury SVG Artwork Kit for Obsidian Casino:
 * - Authentic playing cards (exact pip grids 2-10, ornate Aces, court crests J/Q/K,
 *   linen ivory stock texture, obsidian-and-gold filigree backs, 3D flip wrapper)
 * - Molded clay-edge casino chips & miniature stacked chip visuals
 * - Bespoke Obsidian Slots luxury symbols (Crown, Wild, Diamond, Lucky 7, Gold Bar,
 *   Velvet Ruby Spade, Emerald Clover, Radiant Scatter Star)
 * - Faceted Emerald Vault Gem & Sculpted Brass Naval Mine for Mines
 * - Custom scene preview SVG artwork for all 11 Lobby Game Cards
 * @module os/apps/casino/shared/luxurySvg
 */

// ---------------------------------------------------------------------------
// 1. BESPOKE SVG PLAYING CARD ENGINE
// ---------------------------------------------------------------------------

const SUIT_PATHS = {
  S: 'M0,-10 C-1.5,-7 -9,-2 -9,3.2 C-9,6.6 -6.2,8.4 -3.4,7.6 C-2,7.2 -1,6 -0.7,5.2 L-3,10 L3,10 L0.7,5.2 C1,6 2,7.2 3.4,7.6 C6.2,8.4 9,6.6 9,3.2 C9,-2 1.5,-7 0,-10 Z',
  H: 'M0,9.5 C-1.2,7.8 -9.5,2.4 -9.5,-3.2 C-9.5,-7.2 -6.5,-9.5 -3.4,-9.5 C-1.4,-9.5 -0.3,-8.2 0,-7 C0.3,-8.2 1.4,-9.5 3.4,-9.5 C6.5,-9.5 9.5,-7.2 9.5,-3.2 C9.5,2.4 1.2,7.8 0,9.5 Z',
  D: 'M0,-10.5 L8.2,0 L0,10.5 L-8.2,0 Z',
  C: 'M0,-9.8 C2.6,-9.8 4.4,-7.8 4.4,-5.4 C4.4,-4.2 3.9,-3.1 3.1,-2.3 C4.2,-2.7 5.6,-2.7 6.8,-2 C8.8,-0.8 9.6,1.8 8.4,4 C7.2,6.2 4.5,6.8 2.4,5.6 C1.8,5.2 1.2,4.6 0.8,4 L2.8,10 L-2.8,10 L-0.8,4 C-1.2,4.6 -1.8,5.2 -2.4,5.6 C-4.5,6.8 -7.2,6.2 -8.4,4 C-9.6,1.8 -8.8,-0.8 -6.8,-2 C-5.6,-2.7 -4.2,-2.7 -3.1,-2.3 C-3.9,-3.1 -4.4,-4.2 -4.4,-5.4 C-4.4,-7.8 -2.6,-9.8 0,-9.8 Z',
};

// Traditional playing card pip coordinate matrices (in 100x140 card space, [x, y, inverted])
const PIP_LAYOUTS = {
  '2': [[50, 34, 0], [50, 106, 1]],
  '3': [[50, 32, 0], [50, 70, 0], [50, 108, 1]],
  '4': [[34, 34, 0], [66, 34, 0], [34, 106, 1], [66, 106, 1]],
  '5': [[34, 34, 0], [66, 34, 0], [50, 70, 0], [34, 106, 1], [66, 106, 1]],
  '6': [[34, 32, 0], [66, 32, 0], [34, 70, 0], [66, 70, 0], [34, 108, 1], [66, 108, 1]],
  '7': [[34, 32, 0], [66, 32, 0], [50, 51, 0], [34, 70, 0], [66, 70, 0], [34, 108, 1], [66, 108, 1]],
  '8': [[34, 32, 0], [66, 32, 0], [50, 51, 0], [34, 70, 0], [66, 70, 0], [50, 89, 1], [34, 108, 1], [66, 108, 1]],
  '9': [
    [34, 29, 0], [66, 29, 0],
    [34, 56, 0], [66, 56, 0],
    [50, 70, 0],
    [34, 84, 1], [66, 84, 1],
    [34, 111, 1], [66, 111, 1],
  ],
  '10': [
    [34, 28, 0], [66, 28, 0],
    [50, 44, 0],
    [34, 58, 0], [66, 58, 0],
    [34, 82, 1], [66, 82, 1],
    [50, 96, 1],
    [34, 112, 1], [66, 112, 1],
  ],
};

function renderSuitPip(suit, x, y, scale = 0.86, inverted = false, color = '#141622') {
  const path = SUIT_PATHS[suit] || SUIT_PATHS.S;
  const rot = inverted ? ' rotate(180)' : '';
  return `<g transform="translate(${x},${y}) scale(${scale})${rot}"><path d="${path}" fill="${color}"/></g>`;
}

function renderCourtArtwork(rank, suit, inkColor) {
  const accent = suit === 'H' || suit === 'D' ? '#b91c1c' : '#1e293b';
  const gold = '#c89b32';
  const goldLight = '#f5d47a';

  let emblem = '';
  if (rank === 'K') {
    // Imperial Crown + Crossed Scepters
    emblem = `
      <g transform="translate(50,70)">
        <path d="M-16,12 L16,-12 M-16,-12 L16,12" stroke="${gold}" stroke-width="2.2" stroke-linecap="round" opacity="0.65"/>
        <circle cx="-16" cy="-12" r="2.6" fill="${goldLight}" stroke="${gold}" stroke-width="1"/>
        <circle cx="16" cy="-12" r="2.6" fill="${goldLight}" stroke="${gold}" stroke-width="1"/>
        <path d="M-17,8 L-20,-10 L-9,-1 L0,-16 L9,-1 L20,-10 L17,8 Z" fill="url(#ocGoldGrad)" stroke="#7c5812" stroke-width="1.2" stroke-linejoin="round"/>
        <rect x="-17" y="8" width="34" height="5.5" rx="2" fill="${accent}" stroke="${gold}" stroke-width="1"/>
        <circle cx="0" cy="-17" r="2.4" fill="${accent}" stroke="${goldLight}" stroke-width="1"/>
        <circle cx="-20" cy="-11" r="2" fill="${goldLight}"/>
        <circle cx="20" cy="-11" r="2" fill="${goldLight}"/>
        <circle cx="0" cy="10.7" r="1.6" fill="${goldLight}"/>
      </g>
    `;
  } else if (rank === 'Q') {
    // Royal Diadem + Sovereign Rose Medallion
    emblem = `
      <g transform="translate(50,70)">
        <circle cx="0" cy="1" r="17" fill="none" stroke="${gold}" stroke-width="1.2" stroke-dasharray="2.5 2"/>
        <path d="M-15,9 L-17,-6 L-7,1 L0,-14 L7,1 L17,-6 L15,9 Z" fill="url(#ocGoldGrad)" stroke="#7c5812" stroke-width="1.1"/>
        <path d="M-14,10 Q0,16 14,10" fill="none" stroke="${accent}" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="0" cy="-15.5" r="2.5" fill="${accent}" stroke="${goldLight}" stroke-width="1"/>
        <path d="M0,-3 L4,3 L0,7 L-4,3 Z" fill="${accent}"/>
      </g>
    `;
  } else {
    // Royal Jack Shield & Halberd Crest
    emblem = `
      <g transform="translate(50,70)">
        <path d="M0,-18 L15,-10 L13,6 C11,13 5,17 0,19 C-5,17 -11,13 -13,6 L-15,-10 Z" fill="${accent}" stroke="${gold}" stroke-width="1.6"/>
        <path d="M0,-14 L11,-8 L9,5 C8,10 4,13 0,15 C-4,13 -8,10 -9,5 L-11,-8 Z" fill="none" stroke="${goldLight}" stroke-width="0.9" opacity="0.75"/>
        <path d="M-6,-2 L0,-9 L6,-2 L0,8 Z" fill="url(#ocGoldGrad)"/>
      </g>
    `;
  }

  return `
    <rect x="20" y="21" width="60" height="98" rx="4" fill="rgba(200,155,50,0.08)" stroke="${gold}" stroke-width="1.1"/>
    <rect x="23" y="24" width="54" height="92" rx="2.5" fill="none" stroke="${gold}" stroke-width="0.6" opacity="0.65"/>
    <path d="M23,36 L35,24 M77,36 L65,24 M23,104 L35,116 M77,104 L65,116" stroke="${gold}" stroke-width="0.8" opacity="0.55"/>
    ${renderSuitPip(suit, 31, 34, 0.56, false, inkColor)}
    ${renderSuitPip(suit, 69, 106, 0.56, true, inkColor)}
    ${emblem}
    <text x="50" y="106" text-anchor="middle" font-family="'Playfair Display', Georgia, serif" font-size="9" font-weight="700" letter-spacing="2.2" fill="${gold}">${rank === 'K' ? 'KING' : rank === 'Q' ? 'QUEEN' : 'JACK'}</text>
  `;
}

function renderAceArtwork(suit, inkColor) {
  const gold = '#c89b32';
  const isSpade = suit === 'S';
  return `
    <g>
      <circle cx="50" cy="70" r="24" fill="none" stroke="${gold}" stroke-width="1.1" opacity="${isSpade ? '0.85' : '0.45'}"/>
      <circle cx="50" cy="70" r="20.5" fill="none" stroke="${gold}" stroke-width="0.6" stroke-dasharray="2 2.5" opacity="0.7"/>
      ${renderSuitPip(suit, 50, 70, isSpade ? 1.95 : 1.7, false, inkColor)}
      ${isSpade ? '<circle cx="50" cy="69" r="3.4" fill="url(#ocGoldGrad)"/><text x="50" y="106" text-anchor="middle" font-family="\'Playfair Display\', Georgia, serif" font-size="7.5" font-weight="700" letter-spacing="2.4" fill="#9a721a">OBSIDIAN</text>' : ''}
    </g>
  `;
}

export function createCardFrontSVG(card) {
  const ink = card.red ? '#b91c1c' : '#11131d';
  const suit = card.suit || 'S';
  const rank = String(card.rank || 'A');
  const suitPath = SUIT_PATHS[suit] || SUIT_PATHS.S;
  const rankFontSize = rank === '10' ? '13.5' : '15.5';

  let centerArt = '';
  if (rank === 'A') {
    centerArt = renderAceArtwork(suit, ink);
  } else if (rank === 'K' || rank === 'Q' || rank === 'J') {
    centerArt = renderCourtArtwork(rank, suit, ink);
  } else {
    const coords = PIP_LAYOUTS[rank] || [[50, 70, 0]];
    const scale = rank === '9' || rank === '10' ? 0.72 : 0.84;
    centerArt = coords.map(([x, y, inv]) => renderSuitPip(suit, x, y, scale, Boolean(inv), ink)).join('');
  }

  return `
    <svg class="oc-card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="ocLinenGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fdfbf5"/>
          <stop offset="55%" stop-color="#f6f1e4"/>
          <stop offset="100%" stop-color="#ebe3d0"/>
        </linearGradient>
        <linearGradient id="ocGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f7dc84"/>
          <stop offset="50%" stop-color="#d4a336"/>
          <stop offset="100%" stop-color="#9e7217"/>
        </linearGradient>
      </defs>
      <rect x="0.8" y="0.8" width="98.4" height="138.4" rx="7.5" fill="url(#ocLinenGrad)" stroke="#d9ccb1" stroke-width="1.2"/>
      <rect x="3.8" y="3.8" width="92.4" height="132.4" rx="5.5" fill="none" stroke="rgba(180,142,56,0.22)" stroke-width="0.7"/>
      <g fill="${ink}">
        <text x="11.5" y="18.5" text-anchor="middle" font-family="'DM Sans', system-ui, sans-serif" font-size="${rankFontSize}" font-weight="800" letter-spacing="-0.6">${rank}</text>
        <g transform="translate(11.5,27.5) scale(0.46)"><path d="${suitPath}" fill="${ink}"/></g>
      </g>
      <g transform="rotate(180 50 70)" fill="${ink}">
        <text x="11.5" y="18.5" text-anchor="middle" font-family="'DM Sans', system-ui, sans-serif" font-size="${rankFontSize}" font-weight="800" letter-spacing="-0.6">${rank}</text>
        <g transform="translate(11.5,27.5) scale(0.46)"><path d="${suitPath}" fill="${ink}"/></g>
      </g>
      ${centerArt}
    </svg>
  `;
}

export function createCardBackSVG() {
  return `
    <svg class="oc-card-svg" viewBox="0 0 100 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs>
        <linearGradient id="ocBackBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#191c2b"/>
          <stop offset="50%" stop-color="#0d0f18"/>
          <stop offset="100%" stop-color="#171421"/>
        </linearGradient>
        <linearGradient id="ocBackGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fae08c"/>
          <stop offset="50%" stop-color="#d4a233"/>
          <stop offset="100%" stop-color="#8f6714"/>
        </linearGradient>
        <pattern id="ocFiligree" width="12" height="12" patternUnits="userSpaceOnUse">
          <path d="M6,0 L12,6 L6,12 L0,6 Z" fill="none" stroke="rgba(245,200,76,0.22)" stroke-width="0.65"/>
          <circle cx="6" cy="6" r="1.1" fill="rgba(245,200,76,0.26)"/>
        </pattern>
      </defs>
      <rect x="0.8" y="0.8" width="98.4" height="138.4" rx="7.5" fill="url(#ocBackBg)" stroke="url(#ocBackGold)" stroke-width="1.6"/>
      <rect x="6" y="6" width="88" height="128" rx="4.5" fill="url(#ocFiligree)" stroke="url(#ocBackGold)" stroke-width="1"/>
      <rect x="9.5" y="9.5" width="81" height="121" rx="3" fill="none" stroke="rgba(245,200,76,0.45)" stroke-width="0.6"/>
      <g transform="translate(50,70)">
        <polygon points="0,-24 18,0 0,24 -18,0" fill="#0c0d14" stroke="url(#ocBackGold)" stroke-width="1.3"/>
        <polygon points="0,-17 12,0 0,17 -12,0" fill="none" stroke="rgba(245,200,76,0.55)" stroke-width="0.8"/>
        <circle cx="0" cy="0" r="6" fill="url(#ocBackGold)"/>
        <circle cx="0" cy="0" r="2.8" fill="#0d0f18"/>
      </g>
      <circle cx="15" cy="15" r="2.2" fill="url(#ocBackGold)"/>
      <circle cx="85" cy="15" r="2.2" fill="url(#ocBackGold)"/>
      <circle cx="15" cy="125" r="2.2" fill="url(#ocBackGold)"/>
      <circle cx="85" cy="125" r="2.2" fill="url(#ocBackGold)"/>
    </svg>
  `;
}

// ---------------------------------------------------------------------------
// 2. BESPOKE SVG CLAY-EDGE CASINO CHIPS & MINI STACKS
// ---------------------------------------------------------------------------

export const CLAY_CHIP_PALETTE = {
  10:   { body: '#1f2433', rim: '#94a3b8', spot: '#e2e8f0', text: '#f8fafc', label: '10' },
  25:   { body: '#0d5e3a', rim: '#34d399', spot: '#f8fafc', text: '#ecfdf5', label: '25' },
  100:  { body: '#11121a', rim: '#f5c84c', spot: '#f5c84c', text: '#fef08a', label: '100' },
  500:  { body: '#4c1d95', rim: '#c4b5fd', spot: '#f5c84c', text: '#f5f3ff', label: '500' },
  1000: { body: '#991b1b', rim: '#f5c84c', spot: '#fef08a', text: '#fef9c3', label: '1K' },
  5000: { body: '#92600d', rim: '#fde047', spot: '#ffffff', text: '#11121a', label: '5K' },
};

export function createClayChipSVG(value, { labelOverride = '' } = {}) {
  const pal = CLAY_CHIP_PALETTE[value] || CLAY_CHIP_PALETTE[100];
  const label = labelOverride || pal.label;
  const spots = [];
  for (let i = 0; i < 6; i++) {
    const deg = i * 60;
    spots.push(`<rect x="27" y="2.2" width="6" height="7" rx="1.2" fill="${pal.spot}" transform="rotate(${deg} 30 30)"/>`);
  }
  const isGoldBody = value === 5000;
  return `
    <svg class="oc-chip-svg" viewBox="0 0 60 60" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="30" cy="30" r="28" fill="${pal.body}" stroke="${pal.rim}" stroke-width="2.2"/>
      ${spots.join('')}
      <circle cx="30" cy="30" r="21.5" fill="none" stroke="${pal.rim}" stroke-width="1.2" stroke-dasharray="3.2 2.4" opacity="0.85"/>
      <circle cx="30" cy="30" r="17.5" fill="${isGoldBody ? '#f5c84c' : '#0e1018'}" stroke="${pal.rim}" stroke-width="1.3"/>
      <text x="30" y="31.2" text-anchor="middle" dominant-baseline="middle" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="${label.length >= 4 ? '9.5' : '11.5'}" font-weight="800" fill="${pal.text}">${label}</text>
    </svg>
  `;
}

export function pickChipDenomForAmount(amount) {
  if (amount >= 5000) return 5000;
  if (amount >= 1000) return 1000;
  if (amount >= 500) return 500;
  if (amount >= 100) return 100;
  if (amount >= 25) return 25;
  return 10;
}

export function renderMiniChipStackHTML(amount) {
  const val = Math.round(Number(amount) || 0);
  if (val <= 0) return '';
  const denom = pickChipDenomForAmount(val);
  const layers = Math.min(4, Math.max(1, Math.ceil(Math.log10(val + 1))));
  const shortLbl = val >= 1000 ? `${(val / 1000).toFixed(val % 1000 === 0 ? 0 : 1)}K` : String(val);
  const pal = CLAY_CHIP_PALETTE[denom];
  let disks = '';
  for (let i = layers - 1; i >= 1; i--) {
    disks += `<span class="oc-mini-chip-disk" style="--stack-i:${i};background:${pal.body};border-color:${pal.rim}"></span>`;
  }
  return `
    <span class="oc-mini-chip-stack">
      ${disks}
      <span class="oc-mini-chip-top">${createClayChipSVG(denom, { labelOverride: shortLbl })}</span>
    </span>
  `;
}

// ---------------------------------------------------------------------------
// 3. BESPOKE LUXURY SLOT MACHINE SYMBOLS
// ---------------------------------------------------------------------------

export const SLOT_SYMBOL_SVGS = {
  crown: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slCr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f5c84c"/><stop offset="100%" stop-color="#a16207"/></linearGradient></defs><path d="M10,44 L6,20 L21,31 L32,14 L43,31 L58,20 L54,44 Z" fill="url(#slCr)" stroke="#fef9c3" stroke-width="1.6" stroke-linejoin="round"/><rect x="11" y="44" width="42" height="8" rx="3" fill="#7f1d1d" stroke="#f5c84c" stroke-width="1.5"/><circle cx="32" cy="12" r="3.4" fill="#ef4444" stroke="#fef08a" stroke-width="1.2"/><circle cx="6" cy="18" r="2.6" fill="#fef08a"/><circle cx="58" cy="18" r="2.6" fill="#fef08a"/><circle cx="32" cy="48" r="2.2" fill="#fef08a"/><circle cx="21" cy="48" r="1.8" fill="#34d399"/><circle cx="43" cy="48" r="1.8" fill="#34d399"/></svg>`,
  wild: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slWd" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b45309"/></linearGradient></defs><polygon points="32,5 39,23 58,23 43,34 48,53 32,42 16,53 21,34 6,23 25,23" fill="#131624" stroke="url(#slWd)" stroke-width="2.4"/><polygon points="32,12 36,24 49,24 39,32 42,44 32,37 22,44 25,32 15,24 28,24" fill="url(#slWd)" opacity="0.28"/><rect x="10" y="25" width="44" height="15" rx="4" fill="#0d0e15" stroke="#f5c84c" stroke-width="1.6"/><text x="32" y="35.5" text-anchor="middle" font-family="'Playfair Display', Georgia, serif" font-size="11.5" font-weight="900" letter-spacing="1.6" fill="#fef08a">WILD</text></svg>`,
  diamond: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slDm" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#e0f2fe"/><stop offset="45%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#1d4ed8"/></linearGradient></defs><polygon points="18,14 46,14 58,28 32,54 6,28" fill="url(#slDm)" stroke="#bae6fd" stroke-width="1.6" stroke-linejoin="round"/><polyline points="6,28 58,28" stroke="#e0f2fe" stroke-width="1.2" opacity="0.85"/><polyline points="18,14 24,28 32,54 40,28 46,14" fill="none" stroke="#e0f2fe" stroke-width="1.2" opacity="0.75"/><polygon points="24,28 32,14 40,28" fill="#ffffff" opacity="0.35"/></svg>`,
  seven: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="sl7" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb7185"/><stop offset="50%" stop-color="#dc2626"/><stop offset="100%" stop-color="#7f1d1d"/></linearGradient></defs><path d="M14,13 L50,13 L50,22 L31,53 L20,53 L38,23 L14,23 Z" fill="url(#sl7)" stroke="#f5c84c" stroke-width="2.4" stroke-linejoin="round"/><path d="M18,17 L45,17" stroke="#fef08a" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/></svg>`,
  bar: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slBr" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fef08a"/><stop offset="50%" stop-color="#e5b93c"/><stop offset="100%" stop-color="#92600d"/></linearGradient></defs><polygon points="14,24 50,24 55,34 9,34" fill="url(#slBr)" stroke="#fef9c3" stroke-width="1.3"/><polygon points="10,36 54,36 58,48 6,48" fill="url(#slBr)" stroke="#fef9c3" stroke-width="1.3"/><text x="32" y="44.5" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="9" font-weight="900" fill="#451a03">24K</text></svg>`,
  spade: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slRb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f43f5e"/><stop offset="55%" stop-color="#9f1239"/><stop offset="100%" stop-color="#4c0519"/></linearGradient></defs><polygon points="32,8 52,22 46,50 18,50 12,22" fill="url(#slRb)" stroke="#fda4af" stroke-width="1.6"/><polygon points="32,16 44,25 40,42 24,42 20,25" fill="#fb7185" opacity="0.35"/><path d="M32,8 L32,16 M52,22 L44,25 M12,22 L20,25 M46,50 L40,42 M18,50 L24,42" stroke="#fecdd3" stroke-width="1" opacity="0.6"/></svg>`,
  clover: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><linearGradient id="slCl" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#6ee7b7"/><stop offset="55%" stop-color="#10b981"/><stop offset="100%" stop-color="#065f46"/></linearGradient></defs><circle cx="24" cy="24" r="11" fill="url(#slCl)" stroke="#a7f3d0" stroke-width="1.3"/><circle cx="40" cy="24" r="11" fill="url(#slCl)" stroke="#a7f3d0" stroke-width="1.3"/><circle cx="24" cy="39" r="11" fill="url(#slCl)" stroke="#a7f3d0" stroke-width="1.3"/><circle cx="40" cy="39" r="11" fill="url(#slCl)" stroke="#a7f3d0" stroke-width="1.3"/><path d="M32,42 C32,51 35,55 40,56" fill="none" stroke="#34d399" stroke-width="3.2" stroke-linecap="round"/><circle cx="32" cy="31" r="3.5" fill="#fef08a"/></svg>`,
  scatter: `<svg viewBox="0 0 64 64" class="oc-slot-svg"><defs><radialGradient id="slSc" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#fef9c3"/><stop offset="60%" stop-color="#f5c84c"/><stop offset="100%" stop-color="#b45309"/></radialGradient></defs><polygon points="32,4 38,22 57,22 42,33 48,52 32,40 16,52 22,33 7,22 26,22" fill="url(#slSc)" stroke="#ffffff" stroke-width="1.6" stroke-linejoin="round"/><circle cx="32" cy="30" r="7" fill="#0f111a" stroke="#fef08a" stroke-width="1.3"/><text x="32" y="33" text-anchor="middle" font-size="8" font-weight="900" fill="#fef08a">★</text></svg>`,
};

// ---------------------------------------------------------------------------
// 4. MINES FACETED EMERALD GEM & SCULPTED BRASS NAVAL MINE
// ---------------------------------------------------------------------------

export const MINE_GEM_SVG = `
  <svg viewBox="0 0 64 64" class="oc-mine-svg is-gem-svg" aria-hidden="true">
    <defs>
      <linearGradient id="mgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#a7f3d0"/>
        <stop offset="45%" stop-color="#10b981"/>
        <stop offset="100%" stop-color="#064e3b"/>
      </linearGradient>
    </defs>
    <polygon points="32,6 54,24 46,56 18,56 10,24" fill="url(#mgGrad)" stroke="#6ee7b7" stroke-width="1.8" stroke-linejoin="round"/>
    <polygon points="32,16 44,26 39,46 25,46 20,26" fill="#6ee7b7" opacity="0.32"/>
    <path d="M32,6 L32,16 M54,24 L44,26 M10,24 L20,26 M46,56 L39,46 M18,56 L25,46" stroke="#d1fae5" stroke-width="1.1" opacity="0.72"/>
    <polygon points="24,20 32,12 36,22" fill="#ffffff" opacity="0.45"/>
  </svg>
`;

export const MINE_BOMB_SVG = `
  <svg viewBox="0 0 64 64" class="oc-mine-svg is-bomb-svg" aria-hidden="true">
    <defs>
      <radialGradient id="mbGrad" cx="38%" cy="35%" r="60%">
        <stop offset="0%" stop-color="#52525b"/>
        <stop offset="55%" stop-color="#18181b"/>
        <stop offset="100%" stop-color="#09090b"/>
      </radialGradient>
    </defs>
    <g stroke="#d4a233" stroke-width="4" stroke-linecap="round">
      <line x1="32" y1="6" x2="32" y2="58"/>
      <line x1="6" y1="32" x2="58" y2="32"/>
      <line x1="13" y1="13" x2="51" y2="51"/>
      <line x1="51" y1="13" x2="13" y2="51"/>
    </g>
    <circle cx="32" cy="32" r="19" fill="url(#mbGrad)" stroke="#b48216" stroke-width="2.2"/>
    <circle cx="32" cy="32" r="8" fill="#ef4444" opacity="0.9"/>
    <circle cx="32" cy="32" r="3.6" fill="#fef08a"/>
    <circle cx="25" cy="24" r="3" fill="#ffffff" opacity="0.22"/>
  </svg>
`;

// ---------------------------------------------------------------------------
// 5. BESPOKE SVG LOBBY GAME PREVIEW ARTWORK (ALL 11 GAMES)
// ---------------------------------------------------------------------------

export const GAME_PREVIEW_SVGS = {
  blackjack: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#0b2a1f" stroke="rgba(245,200,76,0.22)"/><path d="M14,56 Q60,40 106,56" fill="none" stroke="rgba(245,200,76,0.35)" stroke-width="1.2"/><g transform="translate(36,12) rotate(-10)"><rect width="32" height="44" rx="4" fill="#faf6ec" stroke="#d4af37"/><text x="6" y="13" font-size="10" font-weight="800" fill="#11131d">A</text><text x="16" y="30" text-anchor="middle" font-size="16" fill="#11131d">♠</text></g><g transform="translate(56,14) rotate(9)"><rect width="32" height="44" rx="4" fill="#faf6ec" stroke="#d4af37"/><text x="6" y="13" font-size="10" font-weight="800" fill="#b91c1c">K</text><text x="16" y="30" text-anchor="middle" font-size="16" fill="#b91c1c">♥</text></g></svg>`,
  roulette: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#12141e" stroke="rgba(245,200,76,0.22)"/><circle cx="60" cy="36" r="27" fill="#3a2010" stroke="#d4af37" stroke-width="2"/><circle cx="60" cy="36" r="21" fill="#161824" stroke="#f5c84c" stroke-width="1"/><path d="M60,36 L60,15 A21,21 0 0,1 78,25 Z" fill="#0f7a49"/><path d="M60,36 L78,25 A21,21 0 0,1 81,42 Z" fill="#b91c1c"/><path d="M60,36 L81,42 A21,21 0 0,1 67,56 Z" fill="#181a24"/><path d="M60,36 L67,56 A21,21 0 0,1 46,52 Z" fill="#b91c1c"/><path d="M60,36 L46,52 A21,21 0 0,1 39,34 Z" fill="#181a24"/><path d="M60,36 L39,34 A21,21 0 0,1 60,15 Z" fill="#b91c1c"/><circle cx="60" cy="36" r="9" fill="#0d0e15" stroke="#f5c84c" stroke-width="1.5"/><circle cx="71" cy="24" r="3" fill="#ffffff"/></svg>`,
  slots: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#15121c" stroke="rgba(245,200,76,0.26)"/><rect x="14" y="14" width="28" height="44" rx="5" fill="#0c0d14" stroke="#d4af37"/><rect x="46" y="14" width="28" height="44" rx="5" fill="#0c0d14" stroke="#f5c84c" stroke-width="1.4"/><rect x="78" y="14" width="28" height="44" rx="5" fill="#0c0d14" stroke="#d4af37"/><text x="28" y="44" text-anchor="middle" font-size="24" font-weight="900" fill="#ef4444">7</text><text x="60" y="44" text-anchor="middle" font-size="24" font-weight="900" fill="#f5c84c">7</text><text x="92" y="44" text-anchor="middle" font-size="24" font-weight="900" fill="#ef4444">7</text><line x1="10" y1="36" x2="110" y2="36" stroke="#f5c84c" stroke-width="1.4" stroke-dasharray="3 2" opacity="0.75"/></svg>`,
  crash: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#0b0e18" stroke="rgba(52,211,153,0.24)"/><path d="M14,58 Q56,54 96,16" fill="none" stroke="#34d399" stroke-width="2.6" stroke-linecap="round"/><path d="M14,58 Q56,54 96,16 L96,58 Z" fill="rgba(52,211,153,0.14)"/><g transform="translate(96,16) rotate(-42)"><path d="M-8,-4 L8,0 L-8,4 L-5,0 Z" fill="#f5c84c" stroke="#fef08a" stroke-width="0.8"/><circle cx="-9" cy="0" r="2.6" fill="#fb923c"/></g><text x="22" y="26" font-family="'JetBrains Mono',monospace" font-size="13" font-weight="800" fill="#fef08a">4.82×</text></svg>`,
  mines: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#0d111a" stroke="rgba(56,189,248,0.22)"/><g transform="translate(26,9)"><rect x="0" y="0" width="20" height="16" rx="3" fill="#1b2030" stroke="#2d3448"/><rect x="24" y="0" width="20" height="16" rx="3" fill="#0f3a2c" stroke="#34d399"/><polygon points="34,3 39,8 34,13 29,8" fill="#34d399"/><rect x="48" y="0" width="20" height="16" rx="3" fill="#1b2030" stroke="#2d3448"/><rect x="0" y="19" width="20" height="16" rx="3" fill="#0f3a2c" stroke="#34d399"/><polygon points="10,22 15,27 10,32 5,27" fill="#34d399"/><rect x="24" y="19" width="20" height="16" rx="3" fill="#1b2030" stroke="#2d3448"/><rect x="48" y="19" width="20" height="16" rx="3" fill="#3b1219" stroke="#ef4444"/><circle cx="58" cy="27" r="4.5" fill="#ef4444"/><rect x="0" y="38" width="20" height="16" rx="3" fill="#1b2030" stroke="#2d3448"/><rect x="24" y="38" width="20" height="16" rx="3" fill="#0f3a2c" stroke="#34d399"/><polygon points="34,41 39,46 34,51 29,46" fill="#34d399"/><rect x="48" y="38" width="20" height="16" rx="3" fill="#1b2030" stroke="#2d3448"/></g></svg>`,
  plinko: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#11101c" stroke="rgba(167,139,250,0.24)"/><g fill="#d4af37"><circle cx="60" cy="14" r="2.2"/><circle cx="50" cy="24" r="2.2"/><circle cx="70" cy="24" r="2.2"/><circle cx="40" cy="34" r="2.2"/><circle cx="60" cy="34" r="2.2"/><circle cx="80" cy="34" r="2.2"/><circle cx="30" cy="44" r="2.2"/><circle cx="50" cy="44" r="2.2"/><circle cx="70" cy="44" r="2.2"/><circle cx="90" cy="44" r="2.2"/></g><circle cx="66" cy="29" r="4" fill="#fef08a"/><rect x="20" y="54" width="18" height="10" rx="3" fill="#b45309"/><rect x="41" y="54" width="18" height="10" rx="3" fill="#15803d"/><rect x="62" y="54" width="18" height="10" rx="3" fill="#15803d"/><rect x="83" y="54" width="18" height="10" rx="3" fill="#d97706"/></svg>`,
  'video-poker': `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#111522" stroke="rgba(245,200,76,0.24)"/><rect x="14" y="18" width="24" height="36" rx="3" fill="#faf6ec" stroke="#d4af37"/><rect x="34" y="15" width="24" height="36" rx="3" fill="#faf6ec" stroke="#d4af37"/><rect x="54" y="12" width="24" height="36" rx="3" fill="#faf6ec" stroke="#f5c84c" stroke-width="1.5"/><rect x="74" y="15" width="24" height="36" rx="3" fill="#faf6ec" stroke="#d4af37"/><rect x="56" y="40" width="20" height="7" rx="2" fill="#f5c84c"/><text x="66" y="45.5" text-anchor="middle" font-size="5.5" font-weight="900" fill="#111">HOLD</text><text x="66" y="30" text-anchor="middle" font-size="13" font-weight="800" fill="#b91c1c">A♦</text></svg>`,
  'high-low': `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#0d231b" stroke="rgba(245,200,76,0.24)"/><rect x="44" y="12" width="32" height="46" rx="4" fill="#faf6ec" stroke="#d4af37"/><text x="60" y="39" text-anchor="middle" font-size="18" font-weight="800" fill="#11131d">7♠</text><path d="M24,42 L24,24 M18,30 L24,24 L30,30" fill="none" stroke="#34d399" stroke-width="2.6" stroke-linecap="round"/><path d="M96,24 L96,42 M90,36 L96,42 L102,36" fill="none" stroke="#f5c84c" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  dice: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#0e131e" stroke="rgba(52,211,153,0.22)"/><rect x="38" y="12" width="44" height="44" rx="9" fill="#171b29" stroke="#f5c84c" stroke-width="2"/><g fill="#f5c84c"><circle cx="49" cy="23" r="3.4"/><circle cx="71" cy="23" r="3.4"/><circle cx="60" cy="34" r="3.4"/><circle cx="49" cy="45" r="3.4"/><circle cx="71" cy="45" r="3.4"/></g></svg>`,
  wheel: `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#17131d" stroke="rgba(245,200,76,0.26)"/><circle cx="60" cy="38" r="25" fill="#1d2133" stroke="#f5c84c" stroke-width="2.5"/><path d="M60,38 L60,13 A25,25 0 0,1 82,26 Z" fill="#b45309"/><path d="M60,38 L82,26 A25,25 0 0,1 82,50 Z" fill="#14532d"/><path d="M60,38 L82,50 A25,25 0 0,1 60,63 Z" fill="#4c1d95"/><path d="M60,38 L60,63 A25,25 0 0,1 38,50 Z" fill="#1e3a5f"/><circle cx="60" cy="38" r="7" fill="#0c0d14" stroke="#f5c84c" stroke-width="1.5"/><polygon points="55,8 65,8 60,17" fill="#fef08a"/></svg>`,
  'coin-flip': `<svg viewBox="0 0 120 72" class="oc-preview-svg"><rect x="2" y="2" width="116" height="68" rx="10" fill="#15131c" stroke="rgba(245,200,76,0.25)"/><circle cx="46" cy="36" r="21" fill="#c9962b" stroke="#fef08a" stroke-width="2"/><circle cx="46" cy="36" r="15" fill="none" stroke="#fef9c3" stroke-width="1" stroke-dasharray="2 2"/><text x="46" y="42" text-anchor="middle" font-size="16" font-weight="900" fill="#1a1204">◈</text><circle cx="76" cy="36" r="21" fill="#475569" stroke="#e2e8f0" stroke-width="2"/><circle cx="76" cy="36" r="15" fill="none" stroke="#f8fafc" stroke-width="1" stroke-dasharray="2 2"/><text x="76" y="42" text-anchor="middle" font-size="16" font-weight="900" fill="#f8fafc">♛</text></svg>`,
};
