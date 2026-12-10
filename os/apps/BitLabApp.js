/**
 * ============================================================================
 *  BitLabApp.js — CS Binary, Hex, ASCII & Interactive Logic Gate Workbench
 * ============================================================================
 *  100% client-side, offline-ready Computer Science learning studio:
 *   1. Number Base & Bit Switcher (Bin / Dec / Hex / Oct / 8-bit Two's Comp)
 *   2. ASCII Text Encoder & Searchable Printable ASCII Table
 *   3. Interactive Logic Gate & Half-Adder Simulator with Live Truth Table
 * ============================================================================
 */

import studyDataService from '../services/StudyDataService.js';
import {
  escapeHtml,
  injectStudyCommonStyles,
  showStudyToast
} from '../services/StudyExportService.js';
import soundEngine from '../core/SoundEngine.js';

const STYLE_ID = 'vault-bitlab-styles';

function injectStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .bl-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .bl-bit-row {
      display: grid;
      grid-template-columns: repeat(8, minmax(0, 1fr));
      gap: 7px;
    }
    .bl-bit-btn {
      padding: 12px 4px;
      border-radius: 10px;
      border: 1.5px solid var(--st-border-strong);
      background: var(--st-surface);
      color: var(--st-text-2);
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
      font-family: var(--st-font-mono);
      transition: background 120ms ease, border-color 120ms ease, transform 100ms ease;
    }
    .bl-bit-btn.is-on {
      background: var(--st-accent-soft);
      border-color: var(--st-accent);
      color: var(--st-accent);
    }
    .bl-bit-btn strong { font-size: 20px; line-height: 1; }
    .bl-bit-btn span { font-size: 10px; opacity: 0.78; }
    .bl-two-zone {
      display: grid;
      grid-template-columns: 1.35fr 1fr;
      gap: 14px;
      align-items: start;
    }
    .bl-tt {
      width: 100%;
      border-collapse: collapse;
      font-family: var(--st-font-mono);
      font-size: 12.5px;
      text-align: center;
    }
    .bl-tt th, .bl-tt td { border: 1px solid var(--st-border); padding: 7px; }
    .bl-tt th { background: var(--st-surface-2); color: var(--st-text-2); }
    .bl-tt tr.is-hit { background: var(--st-accent-soft); font-weight: 800; color: var(--st-accent); }
    .bl-ascii-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(74px, 1fr));
      gap: 6px;
      max-height: 250px;
      overflow-y: auto;
    }
    .bl-ascii-cell {
      padding: 7px 4px;
      border-radius: 8px;
      border: 1px solid var(--st-border);
      background: var(--st-surface);
      text-align: center;
      font-family: var(--st-font-mono);
    }
    @media (max-width: 720px) {
      .bl-two-zone { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(s);
}

const GATES = {
  AND:  { expr: 'A · B',      desc: 'Outputs 1 only when BOTH A and B are 1.', fn: (a, b) => (a & b) },
  OR:   { expr: 'A + B',      desc: 'Outputs 1 when AT LEAST ONE of A or B is 1.', fn: (a, b) => (a | b) },
  XOR:  { expr: 'A ⊕ B',      desc: 'Outputs 1 when A and B are DIFFERENT.', fn: (a, b) => (a ^ b) },
  NAND: { expr: '¬(A · B)',   desc: 'Universal gate: inverted AND (0 only when both are 1).', fn: (a, b) => ((a & b) ? 0 : 1) },
  NOR:  { expr: '¬(A + B)',   desc: 'Universal gate: inverted OR (1 only when both are 0).', fn: (a, b) => ((a | b) ? 0 : 1) },
  XNOR: { expr: '¬(A ⊕ B)',   desc: 'Equality gate: outputs 1 when A and B match.', fn: (a, b) => ((a ^ b) ? 0 : 1) },
  NOT:  { expr: '¬A',         desc: 'Inverter: flips input A (0 → 1, 1 → 0).', unary: true, fn: (a) => (a ? 0 : 1) },
  HALF: { expr: 'S=A⊕B, C=A·B', desc: 'Half-Adder: computes binary Sum (S) and Carry-Out (C).', halfAdder: true, fn: (a, b) => ({ s: a ^ b, c: a & b }) }
};

export const AppManifest = {
  id: 'bit-lab',
  name: 'BitLab',
  icon: 'bit-lab',
  category: 'Education',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 880, height: 610 },
  minSize: { width: 580, height: 430 },

  mount(containerEl) {
    injectStyles();

    let tab = 'bases'; // 'bases' | 'ascii' | 'gates'
    let paperMode = studyDataService.getPaperMode('bit-lab');

    // Bases state (unsigned 0..255 for 8-bit interactive switches, supports arbitrary up to 65535)
    let value = 42;
    let asciiText = 'VaultOS';
    let asciiFilter = '';
    let gateType = 'XOR';
    let inA = 1;
    let inB = 0;

    const root = document.createElement('div');
    root.className = `vstudy-root${paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const renderBasesTab = () => {
      const clamped8 = value & 0xff;
      const signed8 = clamped8 >= 128 ? clamped8 - 256 : clamped8;
      const binStr = value.toString(2).padStart(8, '0');
      const hexStr = value.toString(16).toUpperCase().padStart(2, '0');
      const octStr = value.toString(8);

      return `
        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div>
              <div style="font-weight:700;font-size:15px;">Interactive 8-Bit Register</div>
              <div style="font-size:12px;color:var(--st-text-2);">Click any bit switch to toggle 0 / 1 and watch every base update live.</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="vstudy-btn" id="bl-shl">« Shift L</button>
              <button type="button" class="vstudy-btn" id="bl-shr">Shift R »</button>
              <button type="button" class="vstudy-btn" id="bl-not">~NOT</button>
              <button type="button" class="vstudy-btn" id="bl-zero">Reset 0</button>
            </div>
          </div>

          <div class="bl-bit-row">
            ${[7, 6, 5, 4, 3, 2, 1, 0].map((bit) => {
              const isOn = Boolean((clamped8 >> bit) & 1);
              return `<button type="button" class="bl-bit-btn ${isOn ? 'is-on' : ''}" data-bit="${bit}">
                <span>2^${bit} (${1 << bit})</span>
                <strong>${isOn ? '1' : '0'}</strong>
                <span>${bit === 7 ? 'MSB' : bit === 0 ? 'LSB' : `b${bit}`}</span>
              </button>`;
            }).join('')}
          </div>
        </section>

        <section class="vstudy-card" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(175px,1fr));gap:10px;">
          <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
            DECIMAL (BASE 10)
            <input type="text" id="bl-dec" class="vstudy-input" value="${value}" style="font-family:var(--st-font-mono);margin-top:4px;font-size:15px;font-weight:700;">
          </label>
          <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
            BINARY (BASE 2)
            <input type="text" id="bl-bin" class="vstudy-input" value="${binStr}" style="font-family:var(--st-font-mono);margin-top:4px;font-size:15px;font-weight:700;">
          </label>
          <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
            HEXADECIMAL (BASE 16)
            <input type="text" id="bl-hex" class="vstudy-input" value="0x${hexStr}" style="font-family:var(--st-font-mono);margin-top:4px;font-size:15px;font-weight:700;">
          </label>
          <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
            OCTAL (BASE 8)
            <input type="text" id="bl-oct" class="vstudy-input" value="${octStr}" style="font-family:var(--st-font-mono);margin-top:4px;font-size:15px;font-weight:700;">
          </label>
          <div class="vstudy-card" style="padding:10px;">
            <div style="font-size:10.5px;font-weight:700;color:var(--st-text-muted);">8-BIT TWO'S COMPLEMENT</div>
            <div style="font-family:var(--st-font-mono);font-size:18px;font-weight:800;color:${signed8 < 0 ? 'var(--st-warn)' : 'var(--st-ok)'};margin-top:3px;">${signed8}</div>
          </div>
          <div class="vstudy-card" style="padding:10px;">
            <div style="font-size:10.5px;font-weight:700;color:var(--st-text-muted);">ASCII CHARACTER</div>
            <div style="font-family:var(--st-font-mono);font-size:18px;font-weight:800;color:var(--st-info);margin-top:3px;">
              ${clamped8 >= 32 && clamped8 <= 126 ? `'${escapeHtml(String.fromCharCode(clamped8))}'` : 'Control / Non-Print'}
            </div>
          </div>
        </section>
      `;
    };

    const renderAsciiTab = () => {
      const bytes = Array.from(asciiText).map((ch) => ch.charCodeAt(0) & 0xff);
      const binOut = bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ');
      const hexOut = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
      const decOut = bytes.join(' ');

      const q = asciiFilter.trim().toLowerCase();
      const chart = [];
      for (let code = 32; code <= 126; code++) {
        const ch = code === 32 ? 'SPC' : String.fromCharCode(code);
        const hex = code.toString(16).toUpperCase().padStart(2, '0');
        if (!q || ch.toLowerCase().includes(q) || String(code) === q || hex.toLowerCase() === q) {
          chart.push({ code, ch, hex });
        }
      }

      return `
        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
          <label style="font-size:11.5px;font-weight:700;color:var(--st-text-muted);">
            TEXT INPUT (ENCODED LIVE TO ASCII BYTES)
            <input type="text" id="bl-ascii-in" class="vstudy-input" value="${escapeHtml(asciiText)}" placeholder="Type text to encode..." style="margin-top:4px;font-family:var(--st-font-mono);">
          </label>
          <div style="display:grid;grid-template-columns:1fr;gap:8px;">
            <div class="vstudy-card" style="padding:10px;">
              <div style="display:flex;justify-content:space-between;font-size:11px;font-weight:700;color:var(--st-text-muted);margin-bottom:4px;">
                <span>BINARY (8-BIT OCTETS)</span>
                <button type="button" class="vstudy-btn bl-copy-str" data-copy="${escapeHtml(binOut)}" style="padding:2px 7px;font-size:10.5px;">Copy</button>
              </div>
              <div style="font-family:var(--st-font-mono);font-size:12.5px;word-break:break-all;color:var(--st-accent);">${escapeHtml(binOut || '—')}</div>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <div class="vstudy-card" style="padding:10px;">
                <div style="font-size:11px;font-weight:700;color:var(--st-text-muted);margin-bottom:4px;">HEXADECIMAL</div>
                <div style="font-family:var(--st-font-mono);font-size:13px;word-break:break-all;">${escapeHtml(hexOut || '—')}</div>
              </div>
              <div class="vstudy-card" style="padding:10px;">
                <div style="font-size:11px;font-weight:700;color:var(--st-text-muted);margin-bottom:4px;">DECIMAL CODES</div>
                <div style="font-family:var(--st-font-mono);font-size:13px;word-break:break-all;">${escapeHtml(decOut || '—')}</div>
              </div>
            </div>
          </div>
        </section>

        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
            <div style="font-weight:700;">Printable ASCII Reference (32–126)</div>
            <input type="text" id="bl-ascii-filter" class="vstudy-input" value="${escapeHtml(asciiFilter)}" placeholder="Filter char, dec, or hex..." style="max-width:210px;">
          </div>
          <div class="bl-ascii-grid">
            ${chart.map((c) => `
              <div class="bl-ascii-cell">
                <div style="font-size:16px;font-weight:800;color:var(--st-text);">${escapeHtml(c.ch)}</div>
                <div style="font-size:10px;color:var(--st-text-2);">${c.code} · 0x${c.hex}</div>
              </div>
            `).join('')}
          </div>
        </section>
      `;
    };

    const renderGatesTab = () => {
      const gate = GATES[gateType] || GATES.XOR;
      const out = gate.fn(inA, inB);
      const isHigh = gate.halfAdder ? Boolean(out.s) : Boolean(out);
      const carryHigh = gate.halfAdder ? Boolean(out.c) : false;

      const wireColor = (hi) => (hi ? '#10b981' : '#64748b');

      return `
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          ${Object.keys(GATES).map((g) => `
            <button type="button" class="vstudy-btn ${gateType === g ? 'vstudy-btn--primary' : ''}" data-gate="${g}">
              ${g === 'HALF' ? 'Half-Adder' : g}
            </button>
          `).join('')}
        </div>

        <div class="bl-two-zone">
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-weight:700;font-size:15px;">${gateType === 'HALF' ? 'Binary Half-Adder Circuit' : `${gateType} Logic Gate`}</div>
                <div style="font-size:12px;color:var(--st-text-2);">${gate.desc}</div>
              </div>
              <span class="vstudy-badge vstudy-badge--info" style="font-family:var(--st-font-mono);">${gate.expr}</span>
            </div>

            <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="vstudy-btn ${inA ? 'vstudy-btn--primary' : ''}" id="bl-tog-a">
                Input A: ${inA ? '1 (HIGH)' : '0 (LOW)'}
              </button>
              ${!gate.unary ? `
                <button type="button" class="vstudy-btn ${inB ? 'vstudy-btn--primary' : ''}" id="bl-tog-b">
                  Input B: ${inB ? '1 (HIGH)' : '0 (LOW)'}
                </button>
              ` : ''}
            </div>

            <svg viewBox="0 0 360 150" style="width:100%;height:auto;background:var(--st-input-bg);border-radius:12px;border:1px solid var(--st-border);">
              <line x1="48" y1="${gate.unary ? 75 : 52}" x2="140" y2="${gate.unary ? 75 : 52}" stroke="${wireColor(inA)}" stroke-width="3.5"/>
              <circle cx="36" cy="${gate.unary ? 75 : 52}" r="14" fill="${inA ? 'rgba(16,185,129,0.2)' : 'rgba(100,116,139,0.18)'}" stroke="${wireColor(inA)}" stroke-width="2"/>
              <text x="36" y="${gate.unary ? 79 : 56}" text-anchor="middle" fill="var(--st-text)" font-size="11" font-weight="800">A=${inA}</text>

              ${!gate.unary ? `
                <line x1="48" y1="98" x2="140" y2="98" stroke="${wireColor(inB)}" stroke-width="3.5"/>
                <circle cx="36" cy="98" r="14" fill="${inB ? 'rgba(16,185,129,0.2)' : 'rgba(100,116,139,0.18)'}" stroke="${wireColor(inB)}" stroke-width="2"/>
                <text x="36" y="102" text-anchor="middle" fill="var(--st-text)" font-size="11" font-weight="800">B=${inB}</text>
              ` : ''}

              <rect x="140" y="34" width="90" height="82" rx="14" fill="var(--st-surface)" stroke="var(--st-accent)" stroke-width="2.4"/>
              <text x="185" y="79" text-anchor="middle" fill="var(--st-text)" font-size="14" font-weight="800" font-family="var(--st-font-mono)">${gateType === 'HALF' ? 'ADD' : gateType}</text>

              ${gate.halfAdder ? `
                <line x1="230" y1="56" x2="306" y2="56" stroke="${wireColor(isHigh)}" stroke-width="3.5"/>
                <circle cx="322" cy="56" r="16" fill="${isHigh ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.18)'}" stroke="${wireColor(isHigh)}" stroke-width="2"/>
                <text x="322" y="60" text-anchor="middle" fill="var(--st-text)" font-size="11" font-weight="800">S=${out.s}</text>

                <line x1="230" y1="98" x2="306" y2="98" stroke="${wireColor(carryHigh)}" stroke-width="3.5"/>
                <circle cx="322" cy="98" r="16" fill="${carryHigh ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.18)'}" stroke="${wireColor(carryHigh)}" stroke-width="2"/>
                <text x="322" y="102" text-anchor="middle" fill="var(--st-text)" font-size="11" font-weight="800">C=${out.c}</text>
              ` : `
                <line x1="230" y1="75" x2="306" y2="75" stroke="${wireColor(isHigh)}" stroke-width="3.5"/>
                <circle cx="322" cy="75" r="18" fill="${isHigh ? 'rgba(16,185,129,0.25)' : 'rgba(100,116,139,0.18)'}" stroke="${wireColor(isHigh)}" stroke-width="2.2"/>
                <text x="322" y="79" text-anchor="middle" fill="var(--st-text)" font-size="12" font-weight="800">Q=${out}</text>
              `}
            </svg>

            <div>
              ${gate.halfAdder
                ? `<span class="vstudy-badge ${isHigh || carryHigh ? 'vstudy-badge--ok' : 'vstudy-badge--info'}">● Binary Sum: ${out.c}${out.s}₂ (${out.c * 2 + out.s}₁₀)</span>`
                : `<span class="vstudy-badge ${isHigh ? 'vstudy-badge--ok' : 'vstudy-badge--warn'}">${isHigh ? '● OUTPUT HIGH (1)' : '○ OUTPUT LOW (0)'}</span>`}
            </div>
          </section>

          <section class="vstudy-card">
            <div style="font-weight:700;margin-bottom:8px;">Live Truth Table</div>
            ${gate.unary ? `
              <table class="bl-tt">
                <thead><tr><th>A</th><th>NOT A</th></tr></thead>
                <tbody>
                  ${[0, 1].map((a) => `<tr class="${a === inA ? 'is-hit' : ''}"><td>${a}</td><td>${gate.fn(a)}</td></tr>`).join('')}
                </tbody>
              </table>
            ` : gate.halfAdder ? `
              <table class="bl-tt">
                <thead><tr><th>A</th><th>B</th><th>Sum (S)</th><th>Carry (C)</th></tr></thead>
                <tbody>
                  ${[[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => {
                    const r = gate.fn(a, b);
                    return `<tr class="${a === inA && b === inB ? 'is-hit' : ''}"><td>${a}</td><td>${b}</td><td>${r.s}</td><td>${r.c}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            ` : `
              <table class="bl-tt">
                <thead><tr><th>A</th><th>B</th><th>${gateType}</th></tr></thead>
                <tbody>
                  ${[[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) =>
                    `<tr class="${a === inA && b === inB ? 'is-hit' : ''}"><td>${a}</td><td>${b}</td><td>${gate.fn(a, b)}</td></tr>`
                  ).join('')}
                </tbody>
              </table>
            `}
          </section>
        </div>
      `;
    };

    const render = () => {
      root.classList.toggle('is-paper', paperMode);
      root.innerHTML = `
        <header class="vstudy-topbar">
          <div class="vstudy-brand">
            <h1 class="vstudy-title">BitLab</h1>
            <div class="vstudy-tabs">
              <button type="button" class="vstudy-tab ${tab === 'bases' ? 'is-active' : ''}" data-tab="bases">Binary & Hex</button>
              <button type="button" class="vstudy-tab ${tab === 'ascii' ? 'is-active' : ''}" data-tab="ascii">ASCII Table</button>
              <button type="button" class="vstudy-tab ${tab === 'gates' ? 'is-active' : ''}" data-tab="gates">Logic Gates</button>
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="bl-paper-btn">${paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>
        <main class="bl-body">
          ${tab === 'bases' ? renderBasesTab() : tab === 'ascii' ? renderAsciiTab() : renderGatesTab()}
        </main>
      `;

      root.querySelectorAll('[data-tab]').forEach((b) => {
        b.addEventListener('click', () => { tab = b.dataset.tab; soundEngine.playClick(); render(); });
      });

      root.querySelector('#bl-paper-btn')?.addEventListener('click', () => {
        paperMode = !paperMode;
        studyDataService.setPaperMode('bit-lab', paperMode);
        soundEngine.playToggle(paperMode);
        render();
      });

      // Bases bindings
      root.querySelectorAll('[data-bit]').forEach((b) => {
        b.addEventListener('click', () => {
          const bit = Number(b.dataset.bit);
          value = (value & 0xff) ^ (1 << bit);
          soundEngine.playClick();
          render();
        });
      });
      root.querySelector('#bl-shl')?.addEventListener('click', () => { value = ((value & 0xff) << 1) & 0xff; render(); });
      root.querySelector('#bl-shr')?.addEventListener('click', () => { value = (value & 0xff) >>> 1; render(); });
      root.querySelector('#bl-not')?.addEventListener('click', () => { value = (~value) & 0xff; render(); });
      root.querySelector('#bl-zero')?.addEventListener('click', () => { value = 0; render(); });

      root.querySelector('#bl-dec')?.addEventListener('change', (e) => {
        const n = parseInt(e.target.value.trim(), 10);
        if (Number.isFinite(n) && n >= 0) { value = Math.min(65535, n); render(); }
      });
      root.querySelector('#bl-bin')?.addEventListener('change', (e) => {
        const n = parseInt(e.target.value.trim().replace(/^0b/i, ''), 2);
        if (Number.isFinite(n) && n >= 0) { value = Math.min(65535, n); render(); }
      });
      root.querySelector('#bl-hex')?.addEventListener('change', (e) => {
        const n = parseInt(e.target.value.trim().replace(/^0x/i, ''), 16);
        if (Number.isFinite(n) && n >= 0) { value = Math.min(65535, n); render(); }
      });
      root.querySelector('#bl-oct')?.addEventListener('change', (e) => {
        const n = parseInt(e.target.value.trim(), 8);
        if (Number.isFinite(n) && n >= 0) { value = Math.min(65535, n); render(); }
      });

      // ASCII bindings
      root.querySelector('#bl-ascii-in')?.addEventListener('input', (e) => {
        asciiText = e.target.value;
        render();
        const inp = root.querySelector('#bl-ascii-in');
        inp?.focus();
        inp?.setSelectionRange(asciiText.length, asciiText.length);
      });
      root.querySelector('#bl-ascii-filter')?.addEventListener('input', (e) => {
        asciiFilter = e.target.value;
        render();
        const inp = root.querySelector('#bl-ascii-filter');
        inp?.focus();
        inp?.setSelectionRange(asciiFilter.length, asciiFilter.length);
      });
      root.querySelectorAll('.bl-copy-str').forEach((b) => {
        b.addEventListener('click', () => {
          navigator.clipboard?.writeText(b.dataset.copy || '').catch(() => {});
          showStudyToast(root, 'Copied to clipboard');
        });
      });

      // Logic gates bindings
      root.querySelectorAll('[data-gate]').forEach((b) => {
        b.addEventListener('click', () => { gateType = b.dataset.gate; soundEngine.playClick(); render(); });
      });
      root.querySelector('#bl-tog-a')?.addEventListener('click', () => { inA = inA ? 0 : 1; soundEngine.playToggle(Boolean(inA)); render(); });
      root.querySelector('#bl-tog-b')?.addEventListener('click', () => { inB = inB ? 0 : 1; soundEngine.playToggle(Boolean(inB)); render(); });
    };

    render();
    return () => {};
  }
};

export default AppManifest;
