import { formatDecimal } from '../MathParser.js';
import {
  computeStatistics,
  computeLinearRegression,
  computeMatrixOp,
  UNIT_CATEGORIES,
  convertUnit,
} from '../MathUtilities.js';
import { escapeHtml, copyToClipboard, VM_CLS } from './constants.js';

export function createToolsViews(ctx) {
  const { root, state, clickSound, toolMountEl, switchTab, ensureGraphMounted } = ctx;

    function renderToolsPane() {
      if (state.activeTool === 'stats') renderStatsTool();
      else if (state.activeTool === 'matrix') renderMatrixTool();
      else renderUnitsTool();
    }

    function renderStatsTool() {
      toolMountEl.innerHTML = `
        <div class="${VM_CLS.trigGrid}">
          <div class="${VM_CLS.panelCard}">
            <div class="${VM_CLS.graphSecHead}">
              <span class="${VM_CLS.secLabel}">Quick Statistics</span>
              <span class="${VM_CLS.tinyNote}">Comma or space separated</span>
            </div>
            <div class="${VM_CLS.field}">
              <textarea rows="3" data-role="stats-in">12, 15, 18, 18, 21, 24, 29, 31</textarea>
            </div>
            <div><button type="button" class="${VM_CLS.primaryBtn}" data-act="run-stats">Analyze Dataset</button></div>
            <div data-role="stats-out"></div>
          </div>

          <div class="${VM_CLS.panelCard}">
            <div class="${VM_CLS.graphSecHead}">
              <span class="${VM_CLS.secLabel}">Linear Regression (Least Squares)</span>
              <span class="${VM_CLS.tinyNote}">One x, y pair per line</span>
            </div>
            <div class="${VM_CLS.field}">
              <textarea rows="4" data-role="reg-in">1, 2.1\n2, 3.9\n3, 6.2\n4, 7.8\n5, 10.1</textarea>
            </div>
            <div><button type="button" class="${VM_CLS.primaryBtn}" data-act="run-reg">Fit Line</button></div>
            <div data-role="reg-out"></div>
          </div>
        </div>
      `;

      const statsIn = toolMountEl.querySelector('[data-role="stats-in"]');
      const statsOut = toolMountEl.querySelector('[data-role="stats-out"]');
      const regIn = toolMountEl.querySelector('[data-role="reg-in"]');
      const regOut = toolMountEl.querySelector('[data-role="reg-out"]');

      const runStats = () => {
        const res = computeStatistics(statsIn.value);
        if (!res.ok) {
          statsOut.innerHTML = `<div style="color:#fb7185;font-size:12px;">${escapeHtml(res.error)}</div>`;
          return;
        }
        const cells = [
          ['Count (n)', res.count],
          ['Mean (\u03BC)', `${formatDecimal(res.mean, 4)}`],
          ['Median', formatDecimal(res.median, 4)],
          ['Mode', res.modes.length ? res.modes.map((v) => formatDecimal(v, 3)).join(', ') : 'None'],
          ['Pop Std (\u03C3)', formatDecimal(res.popStdDev, 4)],
          ['Sample Std (s)', Number.isFinite(res.sampleStdDev) ? formatDecimal(res.sampleStdDev, 4) : 'N/A'],
          ['Q1 / Q3', `${formatDecimal(res.q1, 3)} / ${formatDecimal(res.q3, 3)}`],
          ['IQR', formatDecimal(res.iqr, 4)],
          ['Min / Max', `${formatDecimal(res.min, 3)} / ${formatDecimal(res.max, 3)}`]
        ];
        statsOut.innerHTML = `
          <div class="${VM_CLS.statsGrid}">
            ${cells.map(([k, v]) => `<div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">${escapeHtml(k)}</div><div class="${VM_CLS.statV}">${escapeHtml(v)}</div></div>`).join('')}
          </div>
        `;
      };

      const runReg = () => {
        const res = computeLinearRegression(regIn.value);
        if (!res.ok) {
          regOut.innerHTML = `<div style="color:#fb7185;font-size:12px;">${escapeHtml(res.error)}</div>`;
          return;
        }
        regOut.innerHTML = `
          <div class="${VM_CLS.subBox}" style="gap:8px;padding:10px;">
            <div class="${VM_CLS.mono}" style="font-size:15px;font-weight:700;">${escapeHtml(res.equation)}</div>
            <div class="${VM_CLS.tinyNote}">Pearson r = ${formatDecimal(res.r, 5)} &middot; R&sup2; = ${formatDecimal(res.r2, 5)} &middot; n = ${res.count} points</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button type="button" class="${VM_CLS.miniBtnAccent}" data-act="plot-reg">Plot Line &amp; Points in Graph</button>
              <button type="button" class="${VM_CLS.miniBtn}" data-act="copy-reg">Copy LaTeX</button>
            </div>
          </div>
        `;
        regOut.querySelector('[data-act="plot-reg"]').addEventListener('click', () => {
          clickSound();
          switchTab('graph');
          const g = ensureGraphMounted();
          g.loadFromSolver({ expr: res.plotExpr, points: res.points });
        });
        const copyBtn = regOut.querySelector('[data-act="copy-reg"]');
        copyBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(res.latex, copyBtn);
        });
      };

      toolMountEl.querySelector('[data-act="run-stats"]').addEventListener('click', () => { clickSound(); runStats(); });
      toolMountEl.querySelector('[data-act="run-reg"]').addEventListener('click', () => { clickSound(); runReg(); });
      runStats();
      runReg();
    }

    function renderMatrixTool() {
      const sz = state.matrixSize;
      const buildGridHtml = (which, grid) => {
        let cells = '';
        for (let r = 0; r < sz; r++) {
          for (let c = 0; c < sz; c++) {
            cells += `<input type="text" class="${VM_CLS.matCell}" data-mat="${which}" data-r="${r}" data-c="${c}" value="${escapeHtml(grid[r][c])}" />`;
          }
        }
        return `<div class="${VM_CLS.matGrid} is-${sz}">${cells}</div>`;
      };

      toolMountEl.innerHTML = `
        <div class="${VM_CLS.panelCard}">
          <div class="${VM_CLS.graphSecHead}">
            <span class="${VM_CLS.secLabel}">Exact Matrix Calculator</span>
            <div class="${VM_CLS.seg}">
              <button type="button" data-msz="2" class="${sz === 2 ? 'is-active' : ''}">2&times;2</button>
              <button type="button" data-msz="3" class="${sz === 3 ? 'is-active' : ''}">3&times;3</button>
            </div>
          </div>

          <div class="${VM_CLS.matPair}">
            <div>
              <div class="${VM_CLS.tinyNote}" style="margin-bottom:5px;">Matrix A (accepts fractions like 1/2)</div>
              ${buildGridHtml('A', state.matA)}
            </div>
            <div>
              <div class="${VM_CLS.tinyNote}" style="margin-bottom:5px;">Matrix B</div>
              ${buildGridHtml('B', state.matB)}
            </div>
          </div>

          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            <button type="button" class="${VM_CLS.miniBtnAccent}" data-mop="add">A + B</button>
            <button type="button" class="${VM_CLS.miniBtnAccent}" data-mop="sub">A &minus; B</button>
            <button type="button" class="${VM_CLS.miniBtnAccent}" data-mop="mul">A &middot; B</button>
            <button type="button" class="${VM_CLS.miniBtn}" data-mop="det">det(A)</button>
            <button type="button" class="${VM_CLS.miniBtn}" data-mop="transpose">A&#7488;</button>
            <button type="button" class="${VM_CLS.miniBtn}" data-mop="inv">A&#8315;&sup1; (Inverse)</button>
          </div>

          <div data-role="mat-result"></div>
        </div>
      `;

      toolMountEl.querySelectorAll('[data-msz]').forEach((b) => {
        b.addEventListener('click', () => {
          state.matrixSize = Number(b.dataset.msz);
          clickSound();
          renderMatrixTool();
        });
      });

      toolMountEl.querySelectorAll('.vm-mat-cell').forEach((inp) => {
        inp.addEventListener('input', (e) => {
          const r = Number(e.target.dataset.r);
          const c = Number(e.target.dataset.c);
          if (e.target.dataset.mat === 'A') state.matA[r][c] = e.target.value;
          else state.matB[r][c] = e.target.value;
        });
      });

      const matResEl = toolMountEl.querySelector('[data-role="mat-result"]');
      const paintMatrixResult = () => {
        const res = state.lastMatrixRes;
        if (!res) return;
        if (!res.ok) {
          matResEl.innerHTML = `
            <div class="${VM_CLS.resultCard} is-error" style="padding:10px 12px;">
              <div style="color:#fb7185;font-weight:600;">${escapeHtml(res.error)}</div>
              ${res.quip ? `<div class="${VM_CLS.quip}">${escapeHtml(res.quip)}</div>` : ''}
            </div>
          `;
          return;
        }
        const useExact = state.matrixFormat === 'exact';
        let bodyHtml = '';
        if (res.kind === 'scalar') {
          bodyHtml = `<div class="${VM_CLS.answerValue}">${escapeHtml(useExact ? res.exact : res.decimal)}</div>`;
        } else {
          const grid = useExact ? res.exactGrid : res.decimalGrid;
          const cols = grid[0].length;
          bodyHtml = `
            <div style="padding:6px 0;">
              <div class="${VM_CLS.matOut}" style="grid-template-columns:repeat(${cols}, auto);">
                ${grid.flat().map((cell) => `<span>${escapeHtml(cell)}</span>`).join('')}
              </div>
            </div>
          `;
        }

        matResEl.innerHTML = `
          <div class="${VM_CLS.subBox}" style="padding:12px;gap:8px;">
            <div class="${VM_CLS.resultHead}">
              <span class="${VM_CLS.resultTitle}">${escapeHtml(res.title)}</span>
              <div class="${VM_CLS.resultActions}">
                <div class="${VM_CLS.seg}">
                  <button type="button" data-mfmt="exact" class="${useExact ? 'is-active' : ''}">Exact</button>
                  <button type="button" data-mfmt="decimal" class="${!useExact ? 'is-active' : ''}">Decimal</button>
                </div>
                <button type="button" class="${VM_CLS.miniBtn}" data-act="mcopy-text">Copy Text</button>
                <button type="button" class="${VM_CLS.miniBtn}" data-act="mcopy-latex">Copy LaTeX</button>
                <button type="button" class="${VM_CLS.miniBtn} ${state.matrixStepsOpen ? 'is-active' : ''}" data-act="msteps">${state.matrixStepsOpen ? 'Hide Steps' : 'Show Steps'}</button>
              </div>
            </div>
            ${bodyHtml}
            ${state.matrixStepsOpen && res.steps ? `
              <div class="${VM_CLS.stepsWrap}">
                ${res.steps.map((st, idx) => `
                  <div class="${VM_CLS.stepRow}">
                    <div class="${VM_CLS.stepNum}">${idx + 1}</div>
                    <div><div class="${VM_CLS.stepRule}">${escapeHtml(st.rule)}</div><div class="${VM_CLS.stepDetail}">${escapeHtml(st.detail)}</div></div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
          </div>
        `;

        matResEl.querySelectorAll('[data-mfmt]').forEach((b) => {
          b.addEventListener('click', () => { state.matrixFormat = b.dataset.mfmt; clickSound(); paintMatrixResult(); });
        });
        const ct = matResEl.querySelector('[data-act="mcopy-text"]');
        ct.addEventListener('click', () => { clickSound(); copyToClipboard(res.text, ct); });
        const cl = matResEl.querySelector('[data-act="mcopy-latex"]');
        cl.addEventListener('click', () => { clickSound(); copyToClipboard(res.latex, cl); });
        matResEl.querySelector('[data-act="msteps"]').addEventListener('click', () => {
          state.matrixStepsOpen = !state.matrixStepsOpen;
          clickSound();
          paintMatrixResult();
        });
      };

      toolMountEl.querySelectorAll('[data-mop]').forEach((b) => {
        b.addEventListener('click', () => {
          clickSound();
          state.lastMatrixRes = computeMatrixOp(b.dataset.mop, state.matA, state.matB, state.matrixSize);
          paintMatrixResult();
        });
      });

      paintMatrixResult();
    }

    function renderUnitsTool() {
      const cat = UNIT_CATEGORIES.find((c) => c.id === state.unitCat) || UNIT_CATEGORIES[0];
      if (!cat.units.some((u) => u.key === state.unitFrom)) state.unitFrom = cat.units[0].key;
      if (!cat.units.some((u) => u.key === state.unitTo)) state.unitTo = cat.units[Math.min(1, cat.units.length - 1)].key;

      toolMountEl.innerHTML = `
        <div class="${VM_CLS.panelCard}" style="max-width:680px;">
          <div class="${VM_CLS.subnav}">
            ${UNIT_CATEGORIES.map((c) => `<button type="button" class="${VM_CLS.modeBtn} ${c.id === cat.id ? 'is-active' : ''}" data-ucat="${c.id}">${escapeHtml(c.label)}</button>`).join('')}
          </div>

          <div style="display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:end;">
            <div class="${VM_CLS.field}">
              <label>Value (expressions like pi/3 work!)</label>
              <input type="text" data-role="u-val" value="${escapeHtml(state.unitVal)}" />
            </div>
            <button type="button" class="${VM_CLS.miniBtn}" data-act="u-swap" style="height:32px;" title="Swap units">&harr;</button>
            <div class="${VM_CLS.field}">
              <label>Result</label>
              <input type="text" data-role="u-out" readonly />
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
            <div class="${VM_CLS.field}">
              <label>From</label>
              <select data-role="u-from">
                ${cat.units.map((u) => `<option value="${u.key}" ${u.key === state.unitFrom ? 'selected' : ''}>${escapeHtml(u.label)}</option>`).join('')}
              </select>
            </div>
            <div class="${VM_CLS.field}">
              <label>To</label>
              <select data-role="u-to">
                ${cat.units.map((u) => `<option value="${u.key}" ${u.key === state.unitTo ? 'selected' : ''}>${escapeHtml(u.label)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="${VM_CLS.tinyNote}" data-role="u-note"></div>
        </div>
      `;

      const valEl = toolMountEl.querySelector('[data-role="u-val"]');
      const outEl = toolMountEl.querySelector('[data-role="u-out"]');
      const fromEl = toolMountEl.querySelector('[data-role="u-from"]');
      const toEl = toolMountEl.querySelector('[data-role="u-to"]');
      const noteEl = toolMountEl.querySelector('[data-role="u-note"]');

      const recalc = () => {
        const res = convertUnit(state.unitCat, state.unitFrom, state.unitTo, state.unitVal);
        if (!res.ok) {
          outEl.value = '';
          noteEl.textContent = res.error;
          return;
        }
        outEl.value = res.exact !== res.decimal ? `${res.exact}  (\u2248 ${res.decimal})` : res.decimal;
        noteEl.textContent = res.quip ? `${res.formula} \u00B7 ${res.quip}` : res.formula;
      };

      toolMountEl.querySelectorAll('[data-ucat]').forEach((b) => {
        b.addEventListener('click', () => {
          state.unitCat = b.dataset.ucat;
          clickSound();
          renderUnitsTool();
        });
      });
      valEl.addEventListener('input', (e) => { state.unitVal = e.target.value; recalc(); });
      fromEl.addEventListener('change', (e) => { state.unitFrom = e.target.value; recalc(); });
      toEl.addEventListener('change', (e) => { state.unitTo = e.target.value; recalc(); });
      toolMountEl.querySelector('[data-act="u-swap"]').addEventListener('click', () => {
        const tmp = state.unitFrom;
        state.unitFrom = state.unitTo;
        state.unitTo = tmp;
        clickSound();
        renderUnitsTool();
      });
      recalc();
    }

    // ── Formula Cheat Sheet ───────────────────────────────────────────────


  return {
    renderToolsPane,
    renderStatsTool,
    renderMatrixTool,
    renderUnitsTool,
  };
}
