/**
 * ============================================================================
 *  ScienceLabApp.js — Interactive STEM Workbench (Chemistry, Physics, Biology)
 * ============================================================================
 *  Two-Zone Sandbox Architecture (100% client-side, offline-ready, no AI APIs):
 *   1. Periodic Table & Molar Mass — 118 interactive elements + formula mass
 *   2. Equation Balancer & Stoichiometry — Exact matrix balancer + mole/g helper
 *   3. Physics Solver — Kinematics 5-var solver + Ohm's Law & Circuit Lab
 *   4. Biology Lab — Interactive SVG Cell & Mitosis diagrams + Punnett Squares
 * ============================================================================
 */

import studyDataService from '../services/StudyDataService.js';
import {
  escapeHtml,
  printStudyDocument,
  injectStudyCommonStyles
} from '../services/StudyExportService.js';
import {
  ELEMENTS,
  ELEMENT_CATEGORIES,
  calculateMolarMass,
  balanceChemicalEquation
} from './science/ChemistryEngine.js';
import soundEngine from '../core/SoundEngine.js';

const STYLE_ID = 'vault-sciencelab-styles';

function injectStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .sl-body {
      flex: 1;
      overflow-y: auto;
      padding: 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .sl-two-zone {
      display: grid;
      grid-template-columns: 1.55fr 1fr;
      gap: 14px;
      align-items: start;
    }
    .sl-ptable-wrap { overflow-x: auto; padding-bottom: 4px; }
    .sl-ptable {
      display: grid;
      grid-template-columns: repeat(18, minmax(36px, 1fr));
      gap: 3px;
      min-width: 690px;
    }
    .sl-el {
      border: 1px solid var(--st-border);
      border-top: 3px solid var(--el-col, #8b5cf6);
      border-radius: 6px;
      background: var(--st-surface);
      color: var(--st-text);
      padding: 4px 2px;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      font-family: inherit;
      min-height: 46px;
      transition: transform 110ms ease, border-color 140ms ease, background 140ms ease;
    }
    .sl-el:hover { transform: scale(1.08); z-index: 2; border-color: var(--el-col); background: var(--st-surface-2); }
    .sl-el.is-active { background: var(--st-accent-soft); border-color: var(--st-accent); box-shadow: 0 0 0 1px var(--st-accent); }
    .sl-el.is-dim { opacity: 0.22; }
    .sl-el-z { font-size: 9px; color: var(--st-text-muted); line-height: 1; font-variant-numeric: tabular-nums; }
    .sl-el-sym { font-family: var(--st-font-display); font-size: 13px; font-weight: 800; line-height: 1.2; }
    .sl-el-mass { font-size: 8px; color: var(--st-text-2); line-height: 1; }

    .sl-punnett-table {
      width: 100%;
      border-collapse: collapse;
      text-align: center;
      font-family: var(--st-font-mono);
    }
    .sl-punnett-table th, .sl-punnett-table td {
      border: 1px solid var(--st-border-strong);
      padding: 10px 6px;
    }
    .sl-punnett-table th {
      background: var(--st-accent-soft);
      color: var(--st-accent);
      font-weight: 800;
    }
    .sl-bio-node { cursor: pointer; transition: opacity 140ms ease, filter 140ms ease; }
    .sl-bio-node:hover { filter: brightness(1.18); }

    @media (max-width: 820px) {
      .sl-two-zone { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(s);
}

// ── Kinematics 5-Variable Solver ────────────────────────────────────────────

function solveKinematics(inputs) {
  const parse = (v) => (v === '' || v === null || v === undefined ? null : Number(v));
  let v0 = parse(inputs.v0);
  let v = parse(inputs.v);
  let a = parse(inputs.a);
  let t = parse(inputs.t);
  let dx = parse(inputs.dx);

  const knownCount = [v0, v, a, t, dx].filter((x) => x !== null && Number.isFinite(x)).length;
  if (knownCount < 3) {
    return { error: 'Enter any 3 known values (leave the other 2 blank) to solve.' };
  }
  const steps = [];

  for (let pass = 0; pass < 3; pass++) {
    if (v === null && v0 !== null && a !== null && t !== null) {
      v = v0 + a * t;
      steps.push(`v = v₀ + at = ${v0} + (${a})(${t}) = ${v.toFixed(3)} m/s`);
    }
    if (v0 === null && v !== null && a !== null && t !== null) {
      v0 = v - a * t;
      steps.push(`v₀ = v − at = ${v} − (${a})(${t}) = ${v0.toFixed(3)} m/s`);
    }
    if (a === null && v !== null && v0 !== null && t !== null && t !== 0) {
      a = (v - v0) / t;
      steps.push(`a = (v − v₀) / t = (${v} − ${v0}) / ${t} = ${a.toFixed(3)} m/s²`);
    }
    if (t === null && v !== null && v0 !== null && a !== null && a !== 0) {
      t = (v - v0) / a;
      steps.push(`t = (v − v₀) / a = (${v} − ${v0}) / ${a} = ${t.toFixed(3)} s`);
    }
    if (dx === null && v0 !== null && v !== null && t !== null) {
      dx = 0.5 * (v0 + v) * t;
      steps.push(`Δx = ½(v₀ + v)t = 0.5(${v0} + ${v})(${t}) = ${dx.toFixed(3)} m`);
    }
    if (dx === null && v0 !== null && a !== null && t !== null) {
      dx = v0 * t + 0.5 * a * t * t;
      steps.push(`Δx = v₀t + ½at² = ${dx.toFixed(3)} m`);
    }
    if (v === null && v0 !== null && a !== null && dx !== null) {
      const sq = v0 * v0 + 2 * a * dx;
      if (sq < 0) return { error: 'No real velocity solution (v₀² + 2aΔx < 0).' };
      v = Math.sqrt(sq);
      steps.push(`v = √(v₀² + 2aΔx) = ${v.toFixed(3)} m/s`);
    }
    if (v0 === null && v !== null && a !== null && dx !== null) {
      const sq = v * v - 2 * a * dx;
      if (sq < 0) return { error: 'No real initial velocity solution (v² − 2aΔx < 0).' };
      v0 = Math.sqrt(sq);
      steps.push(`v₀ = √(v² − 2aΔx) = ${v0.toFixed(3)} m/s`);
    }
    if (a === null && v !== null && v0 !== null && dx !== null && dx !== 0) {
      a = (v * v - v0 * v0) / (2 * dx);
      steps.push(`a = (v² − v₀²) / (2Δx) = ${a.toFixed(3)} m/s²`);
    }
    if (a === null && dx !== null && v0 !== null && t !== null && t !== 0) {
      a = (2 * (dx - v0 * t)) / (t * t);
      steps.push(`a = 2(Δx − v₀t) / t² = ${a.toFixed(3)} m/s²`);
    }
    if (v0 === null && dx !== null && a !== null && t !== null && t !== 0) {
      v0 = (dx - 0.5 * a * t * t) / t;
      steps.push(`v₀ = (Δx − ½at²) / t = ${v0.toFixed(3)} m/s`);
    }
    if (t === null && dx !== null && v0 !== null && v !== null && (v0 + v) !== 0) {
      t = (2 * dx) / (v0 + v);
      steps.push(`t = 2Δx / (v₀ + v) = ${t.toFixed(3)} s`);
    }
  }

  return { v0, v, a, t, dx, steps };
}

// ── Punnett Square Helper ───────────────────────────────────────────────────

function buildGametes(genotype, isDihybrid) {
  const g = String(genotype || '').trim();
  if (!isDihybrid) {
    if (g.length !== 2) return null;
    return [g[0], g[1]];
  }
  if (g.length !== 4) return null;
  return [
    g[0] + g[2],
    g[0] + g[3],
    g[1] + g[2],
    g[1] + g[3]
  ];
}

function combineAlleles(a, b, isDihybrid) {
  const sortPair = (x, y) => (x.toUpperCase() === y.toUpperCase() ? (x < y ? x + y : y + x) : x + y);
  if (!isDihybrid) return sortPair(a, b);
  return sortPair(a[0], b[0]) + sortPair(a[1], b[1]);
}

// ── Biology Interactive Reference Data ──────────────────────────────────────

const CELL_ORGANELLES = {
  nucleus: { name: 'Nucleus', role: 'Houses chromosomal DNA and coordinates transcription & cell division.', color: '#8b5cf6' },
  mito: { name: 'Mitochondrion', role: 'Generates ATP via cellular respiration (Krebs cycle & oxidative phosphorylation).', color: '#f97316' },
  er: { name: 'Endoplasmic Reticulum', role: 'Rough ER folds secreted proteins; Smooth ER synthesizes lipids & detoxifies.', color: '#0ea5e9' },
  golgi: { name: 'Golgi Apparatus', role: 'Modifies, sorts, and packages proteins into transport vesicles.', color: '#10b981' },
  ribo: { name: 'Ribosomes', role: 'Translates mRNA codons into polypeptide chains.', color: '#eab308' },
  membrane: { name: 'Plasma Membrane', role: 'Phospholipid bilayer controlling selective transport and cell signaling.', color: '#ec4899' }
};

const MITOSIS_STAGES = [
  { id: 'interphase', name: 'Interphase (G1/S/G2)', desc: 'Cell grows and replicates DNA into identical sister chromatids before division.' },
  { id: 'prophase', name: 'Prophase', desc: 'Chromatin condenses into visible chromosomes; nuclear envelope breaks down and spindle forms.' },
  { id: 'metaphase', name: 'Metaphase', desc: 'Spindle fibers align chromosomes along the cell’s metaphase plate (equator).' },
  { id: 'anaphase', name: 'Anaphase', desc: 'Sister chromatids separate at centromeres and move toward opposite poles.' },
  { id: 'telophase', name: 'Telophase & Cytokinesis', desc: 'Two new nuclear envelopes reform and the cytoplasm splits into two identical diploid daughter cells.' }
];

export const AppManifest = {
  id: 'science-lab',
  name: 'ScienceLab',
  icon: 'science-lab',
  category: 'Education',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 980, height: 660 },
  minSize: { width: 640, height: 460 },

  mount(containerEl) {
    injectStyles();

    let tab = 'periodic'; // 'periodic' | 'chem' | 'physics' | 'bio'
    let paperMode = studyDataService.getPaperMode('science-lab');

    // Periodic Table & Molar Mass state
    let selectedZ = 6; // Carbon
    let categoryFilter = 'all';
    let elSearch = '';
    let molarFormula = 'C6H12O6';

    // Equation Balancer & Stoichiometry state
    let eqInput = 'Fe + O2 -> Fe2O3';
    let stoichGrams = 50;
    let stoichSpeciesIdx = 0;

    // Physics state
    let kin = { v0: '0', v: '', a: '9.8', t: '3', dx: '' };
    let circV = 12;
    let circMode = 'series';
    let circR = [100, 220, 330];

    // Biology state
    let bioDiagram = 'cell'; // 'cell' | 'mitosis'
    let activeOrganelle = 'nucleus';
    let activeMitosis = 'prophase';
    let punnettMode = 'mono'; // 'mono' | 'di'
    let parent1 = 'Aa';
    let parent2 = 'Aa';

    const root = document.createElement('div');
    root.className = `vstudy-root${paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const renderPeriodicTab = () => {
      const activeEl = ELEMENTS.find((e) => e.z === selectedZ) || ELEMENTS[5];
      const activeCat = ELEMENT_CATEGORIES[activeEl.category] || { label: activeEl.category, color: '#8b5cf6' };
      const q = elSearch.trim().toLowerCase();

      let molarRes = null;
      let molarErr = '';
      try {
        molarRes = calculateMolarMass(molarFormula);
      } catch (err) {
        molarErr = err.message;
      }

      return `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;">
          <input type="text" id="sl-el-search" class="vstudy-input" placeholder="Search element by name, symbol, or atomic #..." value="${escapeHtml(elSearch)}" style="max-width:300px;">
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button type="button" class="vstudy-btn ${categoryFilter === 'all' ? 'vstudy-btn--primary' : ''}" data-cat="all" style="padding:4px 8px;font-size:11px;">All</button>
            ${Object.entries(ELEMENT_CATEGORIES).map(([k, v]) => `
              <button type="button" class="vstudy-btn ${categoryFilter === k ? 'vstudy-btn--primary' : ''}" data-cat="${k}" style="padding:4px 8px;font-size:11px;border-left:3px solid ${v.color};">${v.label}</button>
            `).join('')}
          </div>
        </div>

        <div class="sl-ptable-wrap vstudy-card" style="padding:10px;">
          <div class="sl-ptable">
            ${ELEMENTS.map((e) => {
              const cat = ELEMENT_CATEGORIES[e.category];
              const matchCat = categoryFilter === 'all' || e.category === categoryFilter;
              const matchQ = !q || e.name.toLowerCase().includes(q) || e.symbol.toLowerCase() === q || String(e.z) === q;
              const dim = !(matchCat && matchQ);
              return `<button type="button" class="sl-el ${e.z === selectedZ ? 'is-active' : ''} ${dim ? 'is-dim' : ''}"
                data-el-z="${e.z}"
                style="grid-row:${e.row};grid-column:${e.col};--el-col:${cat?.color || '#8b5cf6'};"
                title="${escapeHtml(e.name)} (${e.mass})">
                <span class="sl-el-z">${e.z}</span>
                <span class="sl-el-sym">${e.symbol}</span>
                <span class="sl-el-mass">${Number(e.mass).toFixed(e.mass < 10 ? 2 : 1)}</span>
              </button>`;
            }).join('')}
          </div>
        </div>

        <div class="sl-two-zone">
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
            <div style="display:flex;align-items:center;gap:14px;">
              <div style="width:64px;height:64px;border-radius:12px;background:var(--st-accent-soft);border:2px solid ${activeCat.color};display:flex;flex-direction:column;align-items:center;justify-content:center;flex-shrink:0;">
                <span style="font-size:10px;font-weight:700;color:var(--st-text-2);">${activeEl.z}</span>
                <span style="font-family:var(--st-font-display);font-size:24px;font-weight:800;line-height:1;">${activeEl.symbol}</span>
              </div>
              <div>
                <h2 style="margin:0;font-family:var(--st-font-display);font-size:20px;">${activeEl.name}</h2>
                <div style="font-size:12px;color:var(--st-text-2);">${activeCat.label} · Standard Phase: <strong>${activeEl.phase}</strong></div>
                <div style="font-size:12px;font-family:var(--st-font-mono);color:var(--st-accent);margin-top:2px;">${activeEl.config}</div>
              </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">
              <div class="vstudy-card" style="padding:8px 10px;"><div style="color:var(--st-text-muted);font-size:10.5px;">ATOMIC MASS</div><strong>${activeEl.mass} g/mol</strong></div>
              <div class="vstudy-card" style="padding:8px 10px;"><div style="color:var(--st-text-muted);font-size:10.5px;">PROTONS / e⁻</div><strong>${activeEl.z}</strong></div>
              <div class="vstudy-card" style="padding:8px 10px;"><div style="color:var(--st-text-muted);font-size:10.5px;">AVG NEUTRONS</div><strong>${Math.max(0, Math.round(activeEl.mass) - activeEl.z)}</strong></div>
            </div>
          </section>

          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
            <div style="font-weight:700;font-size:14px;">Molar Mass & Percent Composition</div>
            <div style="display:flex;gap:6px;">
              <input type="text" id="sl-molar-in" class="vstudy-input" value="${escapeHtml(molarFormula)}" placeholder="e.g., Ca(OH)2, H2SO4, C6H12O6" style="font-family:var(--st-font-mono);">
            </div>
            <div style="display:flex;gap:5px;flex-wrap:wrap;">
              ${['H2O', 'NaCl', 'C6H12O6', 'Ca(OH)2', 'Al2(SO4)3'].map((f) =>
                `<button type="button" class="vstudy-btn" data-molar-preset="${f}" style="padding:3px 7px;font-size:11px;font-family:var(--st-font-mono);">${f}</button>`
              ).join('')}
            </div>
            ${molarErr ? `<div class="vstudy-badge vstudy-badge--bad">▲ ${escapeHtml(molarErr)}</div>` : `
              <div style="font-family:var(--st-font-display);font-size:24px;font-weight:800;color:var(--st-ok);">
                ${molarRes.totalMass.toFixed(3)} <span style="font-size:13px;font-weight:600;color:var(--st-text-2);">g/mol</span>
              </div>
              <div style="display:flex;flex-direction:column;gap:4px;font-size:12px;">
                ${molarRes.breakdown.map((b) => `
                  <div style="display:flex;justify-content:space-between;border-bottom:1px solid var(--st-border);padding-bottom:3px;">
                    <span><strong>${b.symbol}</strong> × ${b.count} (${b.name})</span>
                    <span style="font-family:var(--st-font-mono);">${b.subMass.toFixed(2)} g · <strong>${b.pct.toFixed(1)}%</strong></span>
                  </div>
                `).join('')}
              </div>
            `}
          </section>
        </div>
      `;
    };

    const renderChemTab = () => {
      let bal = null;
      let balErr = '';
      try {
        bal = balanceChemicalEquation(eqInput);
      } catch (err) {
        balErr = err.message;
      }

      const allSpecies = bal ? [...bal.reactants, ...bal.products] : [];
      const refIdx = Math.min(stoichSpeciesIdx, Math.max(0, allSpecies.length - 1));
      const refSp = allSpecies[refIdx];
      const refMoles = refSp && refSp.molarMass > 0 ? (Number(stoichGrams) || 0) / refSp.molarMass : 0;

      return `
        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="font-weight:700;font-size:15px;">Chemical Equation Balancer</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="text" id="sl-eq-in" class="vstudy-input" value="${escapeHtml(eqInput)}" placeholder="e.g., Fe + O2 -> Fe2O3" style="flex:1;min-width:240px;font-family:var(--st-font-mono);">
            <button type="button" class="vstudy-btn vstudy-btn--primary" id="sl-eq-solve">Balance</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${[
              'Fe + O2 -> Fe2O3',
              'C3H8 + O2 -> CO2 + H2O',
              'Al + H2SO4 -> Al2(SO4)3 + H2',
              'NH3 + O2 -> NO + H2O'
            ].map((ex) => `<button type="button" class="vstudy-btn" data-eq-preset="${escapeHtml(ex)}" style="padding:4px 8px;font-size:11px;font-family:var(--st-font-mono);">${escapeHtml(ex)}</button>`).join('')}
          </div>
          ${balErr ? `<div class="vstudy-badge vstudy-badge--bad">▲ ${escapeHtml(balErr)}</div>` : `
            <div style="padding:14px;border-radius:10px;background:var(--st-ok-bg);border:1px solid var(--st-ok);font-family:var(--st-font-mono);font-size:18px;font-weight:700;color:var(--st-text);text-align:center;">
              ${escapeHtml(bal.formatted)}
            </div>
          `}
        </section>

        ${bal ? `
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div>
                <div style="font-weight:700;font-size:15px;">Stoichiometry Mole & Mass Helper</div>
                <div style="font-size:12px;color:var(--st-text-2);">Enter grams of any reactant or product to calculate theoretical yields for every species.</div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="number" id="sl-stoich-g" class="vstudy-input" min="0" step="1" value="${stoichGrams}" style="width:96px;">
                <span style="font-size:12px;color:var(--st-text-2);">grams of</span>
                <select id="sl-stoich-sp" class="vstudy-select" style="width:140px;font-family:var(--st-font-mono);">
                  ${allSpecies.map((sp, i) => `<option value="${i}" ${i === refIdx ? 'selected' : ''}>${escapeHtml(sp.formula)}</option>`).join('')}
                </select>
              </div>
            </div>

            <table style="width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;">
              <thead>
                <tr style="border-bottom:1px solid var(--st-border-strong);color:var(--st-text-muted);text-align:left;">
                  <th style="padding:6px 8px;">Species</th>
                  <th style="padding:6px 8px;">Side</th>
                  <th style="padding:6px 8px;">Ratio</th>
                  <th style="padding:6px 8px;">Molar Mass</th>
                  <th style="padding:6px 8px;">Moles (mol)</th>
                  <th style="padding:6px 8px;">Mass (g)</th>
                </tr>
              </thead>
              <tbody>
                ${allSpecies.map((sp, i) => {
                  const isReact = i < bal.reactants.length;
                  const moles = refSp.coef > 0 ? refMoles * (sp.coef / refSp.coef) : 0;
                  const grams = moles * sp.molarMass;
                  return `<tr style="border-bottom:1px solid var(--st-border);${i === refIdx ? 'background:var(--st-accent-soft);' : ''}">
                    <td style="padding:7px 8px;font-family:var(--st-font-mono);font-weight:700;">${escapeHtml(sp.formula)}</td>
                    <td style="padding:7px 8px;">${isReact ? 'Reactant' : 'Product'}</td>
                    <td style="padding:7px 8px;">${sp.coef}</td>
                    <td style="padding:7px 8px;">${sp.molarMass.toFixed(2)} g/mol</td>
                    <td style="padding:7px 8px;"><strong>${moles.toFixed(3)} mol</strong></td>
                    <td style="padding:7px 8px;"><strong>${grams.toFixed(2)} g</strong></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </section>
        ` : ''}
      `;
    };

    const renderPhysicsTab = () => {
      const kRes = solveKinematics(kin);
      const validR = circR.map((r) => Math.max(0.1, Number(r) || 1));
      const rEq = circMode === 'series'
        ? validR.reduce((a, b) => a + b, 0)
        : 1 / validR.reduce((a, b) => a + 1 / b, 0);
      const totalI = rEq > 0 ? circV / rEq : 0;
      const totalP = circV * totalI;

      return `
        <div class="sl-two-zone">
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div>
                <div style="font-weight:700;font-size:15px;">Kinematics Solver (Constant Acceleration)</div>
                <div style="font-size:12px;color:var(--st-text-2);">Fill any 3 values and leave 2 blank to solve automatically.</div>
              </div>
              <button type="button" class="vstudy-btn" id="sl-kin-clear">Clear</button>
            </div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px;">
              ${[
                ['v0', 'Initial Velocity v₀ (m/s)'],
                ['v', 'Final Velocity v (m/s)'],
                ['a', 'Acceleration a (m/s²)'],
                ['t', 'Time t (s)'],
                ['dx', 'Displacement Δx (m)']
              ].map(([key, lbl]) => `
                <label style="display:flex;flex-direction:column;gap:4px;font-size:11px;font-weight:600;color:var(--st-text-2);">
                  <span>${lbl}</span>
                  <input type="number" step="any" class="vstudy-input sl-kin-in" data-kin="${key}" value="${escapeHtml(kin[key])}" placeholder="Unknown">
                </label>
              `).join('')}
            </div>

            ${kRes.error ? `<div class="vstudy-badge vstudy-badge--warn">▲ ${escapeHtml(kRes.error)}</div>` : `
              <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;text-align:center;">
                ${[
                  ['v₀', kRes.v0, 'm/s'],
                  ['v', kRes.v, 'm/s'],
                  ['a', kRes.a, 'm/s²'],
                  ['t', kRes.t, 's'],
                  ['Δx', kRes.dx, 'm']
                ].map(([lbl, val, u]) => `
                  <div class="vstudy-card" style="padding:8px 4px;">
                    <div style="font-size:10.5px;color:var(--st-text-muted);font-weight:700;">${lbl}</div>
                    <div style="font-family:var(--st-font-mono);font-size:13.5px;font-weight:800;color:var(--st-accent);">${val !== null ? Number(val).toFixed(2) : '—'}</div>
                    <div style="font-size:10px;color:var(--st-text-2);">${u}</div>
                  </div>
                `).join('')}
              </div>
              ${kRes.steps.length ? `
                <div style="font-size:12px;background:var(--st-input-bg);border:1px solid var(--st-border);border-radius:8px;padding:10px;font-family:var(--st-font-mono);">
                  ${kRes.steps.map((st) => `<div>• ${escapeHtml(st)}</div>`).join('')}
                </div>
              ` : ''}
            `}
          </section>

          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-weight:700;font-size:15px;">Ohm’s Law & Circuit Lab</div>
              <div class="vstudy-tabs">
                <button type="button" class="vstudy-tab ${circMode === 'series' ? 'is-active' : ''}" data-cmode="series">Series</button>
                <button type="button" class="vstudy-tab ${circMode === 'parallel' ? 'is-active' : ''}" data-cmode="parallel">Parallel</button>
              </div>
            </div>

            <label style="display:flex;flex-direction:column;gap:4px;font-size:12px;font-weight:600;">
              <div style="display:flex;justify-content:space-between;"><span>Source Voltage (V)</span><strong>${circV} V</strong></div>
              <input type="range" id="sl-circ-v" min="1" max="48" step="1" value="${circV}" style="accent-color:var(--st-accent);">
            </label>

            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;">
              ${circR.map((r, i) => `
                <label style="font-size:11px;font-weight:600;color:var(--st-text-2);">
                  R${i + 1} (Ω)
                  <input type="number" min="1" step="10" class="vstudy-input sl-circ-r" data-r-idx="${i}" value="${r}" style="margin-top:3px;">
                </label>
              `).join('')}
            </div>

            <svg viewBox="0 0 320 110" style="width:100%;height:auto;background:var(--st-input-bg);border-radius:10px;border:1px solid var(--st-border);">
              <rect x="22" y="34" width="32" height="42" rx="6" fill="var(--st-accent-soft)" stroke="var(--st-accent)" stroke-width="2"/>
              <text x="38" y="59" text-anchor="middle" fill="var(--st-text)" font-size="11" font-weight="700">${circV}V</text>
              ${circMode === 'series' ? `
                <path d="M38 34 V18 H292 V92 H38 V76" fill="none" stroke="var(--st-info)" stroke-width="2.2"/>
                ${validR.map((r, i) => `
                  <rect x="${88 + i * 68}" y="8" width="46" height="20" rx="4" fill="var(--st-surface)" stroke="var(--st-ok)" stroke-width="1.8"/>
                  <text x="${111 + i * 68}" y="22" text-anchor="middle" fill="var(--st-text)" font-size="10" font-weight="700">${r}Ω</text>
                `).join('')}
              ` : `
                <path d="M38 34 V16 H268 M38 76 V94 H268" fill="none" stroke="var(--st-info)" stroke-width="2.2"/>
                ${validR.map((r, i) => `
                  <line x1="${112 + i * 72}" y1="16" x2="${112 + i * 72}" y2="94" stroke="var(--st-info)" stroke-width="2"/>
                  <rect x="${90 + i * 72}" y="44" width="44" height="22" rx="4" fill="var(--st-surface)" stroke="var(--st-ok)" stroke-width="1.8"/>
                  <text x="${112 + i * 72}" y="58" text-anchor="middle" fill="var(--st-text)" font-size="10" font-weight="700">${r}Ω</text>
                `).join('')}
              `}
            </svg>

            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;text-align:center;">
              <div class="vstudy-card" style="padding:8px;"><div style="font-size:10.5px;color:var(--st-text-muted);">R_eq</div><strong style="font-family:var(--st-font-mono);">${rEq.toFixed(1)} Ω</strong></div>
              <div class="vstudy-card" style="padding:8px;"><div style="font-size:10.5px;color:var(--st-text-muted);">Current (I)</div><strong style="font-family:var(--st-font-mono);color:var(--st-info);">${(totalI * 1000).toFixed(1)} mA</strong></div>
              <div class="vstudy-card" style="padding:8px;"><div style="font-size:10.5px;color:var(--st-text-muted);">Power (P)</div><strong style="font-family:var(--st-font-mono);color:var(--st-ok);">${totalP.toFixed(2)} W</strong></div>
            </div>
          </section>
        </div>
      `;
    };

    const renderBioTab = () => {
      const isDi = punnettMode === 'di';
      const g1 = buildGametes(parent1, isDi);
      const g2 = buildGametes(parent2, isDi);
      const grid = [];
      const genoCounts = {};
      if (g1 && g2) {
        for (const r of g1) {
          const row = [];
          for (const c of g2) {
            const combo = combineAlleles(r, c, isDi);
            row.push(combo);
            genoCounts[combo] = (genoCounts[combo] || 0) + 1;
          }
          grid.push(row);
        }
      }
      const totalCells = g1 && g2 ? g1.length * g2.length : 0;
      const org = CELL_ORGANELLES[activeOrganelle] || CELL_ORGANELLES.nucleus;
      const stage = MITOSIS_STAGES.find((s) => s.id === activeMitosis) || MITOSIS_STAGES[0];

      return `
        <div class="sl-two-zone">
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
              <div style="font-weight:700;font-size:15px;">Interactive Biology Reference Diagrams</div>
              <div class="vstudy-tabs">
                <button type="button" class="vstudy-tab ${bioDiagram === 'cell' ? 'is-active' : ''}" data-bio-diag="cell">Eukaryotic Cell</button>
                <button type="button" class="vstudy-tab ${bioDiagram === 'mitosis' ? 'is-active' : ''}" data-bio-diag="mitosis">Mitosis Stages</button>
              </div>
            </div>

            ${bioDiagram === 'cell' ? `
              <svg viewBox="0 0 420 230" style="width:100%;height:auto;background:var(--st-input-bg);border-radius:12px;border:1px solid var(--st-border);">
                <ellipse class="sl-bio-node" data-org="membrane" cx="210" cy="115" rx="188" ry="98" fill="rgba(236,72,153,0.08)" stroke="#ec4899" stroke-width="${activeOrganelle === 'membrane' ? 4 : 2}"/>
                <circle class="sl-bio-node" data-org="nucleus" cx="155" cy="112" r="46" fill="rgba(139,92,246,0.26)" stroke="#8b5cf6" stroke-width="${activeOrganelle === 'nucleus' ? 4 : 2}"/>
                <circle cx="155" cy="112" r="14" fill="#8b5cf6" opacity="0.7" pointer-events="none"/>
                <text x="155" y="116" text-anchor="middle" fill="#fff" font-size="10" font-weight="700" pointer-events="none">Nucleus</text>

                <g class="sl-bio-node" data-org="mito">
                  <ellipse cx="290" cy="78" rx="34" ry="18" fill="rgba(249,115,22,0.25)" stroke="#f97316" stroke-width="${activeOrganelle === 'mito' ? 3.5 : 2}"/>
                  <path d="M266 78 q8 -8 16 0 t16 0 t16 0" fill="none" stroke="#f97316" stroke-width="1.8"/>
                  <text x="290" y="108" text-anchor="middle" fill="var(--st-text-2)" font-size="9.5" font-weight="600">Mitochondrion</text>
                </g>

                <g class="sl-bio-node" data-org="er">
                  <path d="M98 72 q-24 22 0 44 q-24 22 0 42" fill="none" stroke="#0ea5e9" stroke-width="${activeOrganelle === 'er' ? 5 : 3.2}" stroke-linecap="round"/>
                  <text x="72" y="176" text-anchor="middle" fill="var(--st-text-2)" font-size="9.5" font-weight="600">ER</text>
                </g>

                <g class="sl-bio-node" data-org="golgi">
                  <path d="M250 148 q30 -12 60 0 M255 158 q25 -10 50 0 M260 168 q20 -8 40 0" fill="none" stroke="#10b981" stroke-width="${activeOrganelle === 'golgi' ? 4.5 : 3}" stroke-linecap="round"/>
                  <text x="280" y="186" text-anchor="middle" fill="var(--st-text-2)" font-size="9.5" font-weight="600">Golgi</text>
                </g>

                <g class="sl-bio-node" data-org="ribo">
                  <circle cx="222" cy="76" r="5" fill="#eab308"/>
                  <circle cx="235" cy="90" r="5" fill="#eab308"/>
                  <circle cx="226" cy="112" r="5" fill="#eab308"/>
                  <text x="228" y="64" text-anchor="middle" fill="var(--st-text-2)" font-size="9.5" font-weight="600">Ribosomes</text>
                </g>
              </svg>
              <div class="vstudy-card" style="border-left:4px solid ${org.color};">
                <div style="font-weight:700;font-size:14px;">${org.name}</div>
                <div style="font-size:12.5px;color:var(--st-text-2);margin-top:3px;">${org.role}</div>
              </div>
            ` : `
              <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;">
                ${MITOSIS_STAGES.map((st, idx) => `
                  <button type="button" class="vstudy-btn ${activeMitosis === st.id ? 'vstudy-btn--primary' : ''}" data-mitosis="${st.id}" style="flex-direction:column;padding:10px 6px;text-align:center;">
                    <span style="font-size:10px;opacity:0.8;">Stage ${idx + 1}</span>
                    <span style="font-size:11.5px;">${st.name.split(' ')[0]}</span>
                  </button>
                `).join('')}
              </div>
              <div class="vstudy-card" style="border-left:4px solid var(--st-accent);">
                <div style="font-weight:700;font-size:15px;">${stage.name}</div>
                <p style="margin:6px 0 0;font-size:13px;color:var(--st-text-2);">${stage.desc}</p>
              </div>
            `}
          </section>

          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-weight:700;font-size:15px;">Punnett Square Generator</div>
              <div class="vstudy-tabs">
                <button type="button" class="vstudy-tab ${!isDi ? 'is-active' : ''}" data-pmode="mono">Monohybrid</button>
                <button type="button" class="vstudy-tab ${isDi ? 'is-active' : ''}" data-pmode="di">Dihybrid</button>
              </div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <label style="font-size:11.5px;font-weight:600;color:var(--st-text-2);">
                Parent 1 Genotype
                <input type="text" id="sl-p1" class="vstudy-input" maxlength="${isDi ? 4 : 2}" value="${escapeHtml(parent1)}" style="font-family:var(--st-font-mono);margin-top:3px;">
              </label>
              <label style="font-size:11.5px;font-weight:600;color:var(--st-text-2);">
                Parent 2 Genotype
                <input type="text" id="sl-p2" class="vstudy-input" maxlength="${isDi ? 4 : 2}" value="${escapeHtml(parent2)}" style="font-family:var(--st-font-mono);margin-top:3px;">
              </label>
            </div>

            ${!(g1 && g2) ? `<div class="vstudy-badge vstudy-badge--warn">▲ Enter ${isDi ? '4 letters (e.g. AaBb)' : '2 letters (e.g. Aa)'} for each parent.</div>` : `
              <table class="sl-punnett-table">
                <thead>
                  <tr><th>×</th>${g2.map((g) => `<th>${escapeHtml(g)}</th>`).join('')}</tr>
                </thead>
                <tbody>
                  ${grid.map((row, rIdx) => `
                    <tr>
                      <th>${escapeHtml(g1[rIdx])}</th>
                      ${row.map((cell) => `<td><strong>${escapeHtml(cell)}</strong></td>`).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>

              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${Object.entries(genoCounts).map(([geno, cnt]) =>
                  `<span class="vstudy-badge vstudy-badge--info">${escapeHtml(geno)}: ${cnt}/${totalCells} (${Math.round((cnt / totalCells) * 100)}%)</span>`
                ).join('')}
              </div>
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
            <h1 class="vstudy-title">ScienceLab</h1>
            <div class="vstudy-tabs">
              ${[
                ['periodic', 'Periodic & Mass'],
                ['chem', 'Equations & Stoich'],
                ['physics', 'Physics & Circuits'],
                ['bio', 'Biology & Punnett']
              ].map(([id, lbl]) => `<button type="button" class="vstudy-tab ${tab === id ? 'is-active' : ''}" data-tab="${id}">${lbl}</button>`).join('')}
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn" id="sl-print-btn">Print Sheet</button>
            <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="sl-paper-btn">${paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>
        <main class="sl-body">
          ${tab === 'periodic' ? renderPeriodicTab() : tab === 'chem' ? renderChemTab() : tab === 'physics' ? renderPhysicsTab() : renderBioTab()}
        </main>
      `;

      root.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          tab = btn.dataset.tab;
          soundEngine.playClick();
          render();
        });
      });

      root.querySelector('#sl-paper-btn')?.addEventListener('click', () => {
        paperMode = !paperMode;
        studyDataService.setPaperMode('science-lab', paperMode);
        soundEngine.playToggle(paperMode);
        render();
      });

      root.querySelector('#sl-print-btn')?.addEventListener('click', () => {
        const mainHtml = root.querySelector('.sl-body')?.innerHTML || '';
        printStudyDocument({
          title: `ScienceLab Reference — ${tab.toUpperCase()}`,
          subtitle: new Date().toLocaleDateString(),
          html: mainHtml
        });
      });

      // Periodic bindings
      root.querySelector('#sl-el-search')?.addEventListener('input', (e) => {
        elSearch = e.target.value;
        render();
        const input = root.querySelector('#sl-el-search');
        input?.focus();
        input?.setSelectionRange(elSearch.length, elSearch.length);
      });
      root.querySelectorAll('[data-cat]').forEach((b) => {
        b.addEventListener('click', () => { categoryFilter = b.dataset.cat; render(); });
      });
      root.querySelectorAll('[data-el-z]').forEach((b) => {
        b.addEventListener('click', () => { selectedZ = Number(b.dataset.elZ); soundEngine.playClick(); render(); });
      });
      root.querySelector('#sl-molar-in')?.addEventListener('change', (e) => { molarFormula = e.target.value; render(); });
      root.querySelectorAll('[data-molar-preset]').forEach((b) => {
        b.addEventListener('click', () => { molarFormula = b.dataset.molarPreset; render(); });
      });

      // Chem bindings
      root.querySelector('#sl-eq-solve')?.addEventListener('click', () => {
        eqInput = root.querySelector('#sl-eq-in')?.value || eqInput;
        render();
      });
      root.querySelector('#sl-eq-in')?.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { eqInput = e.target.value; render(); }
      });
      root.querySelectorAll('[data-eq-preset]').forEach((b) => {
        b.addEventListener('click', () => { eqInput = b.dataset.eqPreset; stoichSpeciesIdx = 0; render(); });
      });
      root.querySelector('#sl-stoich-g')?.addEventListener('change', (e) => { stoichGrams = Math.max(0, Number(e.target.value) || 0); render(); });
      root.querySelector('#sl-stoich-sp')?.addEventListener('change', (e) => { stoichSpeciesIdx = Number(e.target.value) || 0; render(); });

      // Physics bindings
      root.querySelectorAll('.sl-kin-in').forEach((inp) => {
        inp.addEventListener('change', (e) => { kin[inp.dataset.kin] = e.target.value.trim(); render(); });
      });
      root.querySelector('#sl-kin-clear')?.addEventListener('click', () => {
        kin = { v0: '', v: '', a: '', t: '', dx: '' };
        render();
      });
      root.querySelectorAll('[data-cmode]').forEach((b) => {
        b.addEventListener('click', () => { circMode = b.dataset.cmode; render(); });
      });
      root.querySelector('#sl-circ-v')?.addEventListener('input', (e) => { circV = Number(e.target.value); render(); });
      root.querySelectorAll('.sl-circ-r').forEach((inp) => {
        inp.addEventListener('change', (e) => { circR[Number(inp.dataset.rIdx)] = Math.max(1, Number(e.target.value) || 10); render(); });
      });

      // Bio bindings
      root.querySelectorAll('[data-bio-diag]').forEach((b) => {
        b.addEventListener('click', () => { bioDiagram = b.dataset.bioDiag; render(); });
      });
      root.querySelectorAll('[data-org]').forEach((el) => {
        el.addEventListener('click', () => { activeOrganelle = el.dataset.org; soundEngine.playClick(); render(); });
      });
      root.querySelectorAll('[data-mitosis]').forEach((b) => {
        b.addEventListener('click', () => { activeMitosis = b.dataset.mitosis; soundEngine.playClick(); render(); });
      });
      root.querySelectorAll('[data-pmode]').forEach((b) => {
        b.addEventListener('click', () => {
          punnettMode = b.dataset.pmode;
          if (punnettMode === 'di' && parent1.length !== 4) { parent1 = 'AaBb'; parent2 = 'AaBb'; }
          if (punnettMode === 'mono' && parent1.length !== 2) { parent1 = 'Aa'; parent2 = 'Aa'; }
          render();
        });
      });
      root.querySelector('#sl-p1')?.addEventListener('input', (e) => { parent1 = e.target.value.trim(); render(); });
      root.querySelector('#sl-p2')?.addEventListener('input', (e) => { parent2 = e.target.value.trim(); render(); });
    };

    render();
    return () => {};
  }
};

export default AppManifest;
