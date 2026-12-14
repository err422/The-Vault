import { formatDecimal } from '../MathParser.js';
import { solveTriangle, FORMULA_CATALOG } from '../MathUtilities.js';
import { escapeHtml, copyToClipboard, VM_CLS } from './constants.js';

export function createTriangleAndFormulas(ctx) {
  const {
    root, state, clickSound, triResultEl, formulaGridEl, formulaSearchEl, renderToolsPane, loadIntoSolver, switchTab,
  } = ctx;

    function renderTriangleDiagram(sol) {
      const { A, B, C } = sol.vertices;
      const mid = (p, q) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 });
      const mAB = mid(A, B);
      const mBC = mid(B, C);
      const mAC = mid(A, C);
      return `
        <div class="${VM_CLS.triSvgWrap}">
          <svg viewBox="0 0 280 190" width="280" height="190" aria-label="Solved triangle diagram">
            <polygon points="${A.x},${A.y} ${B.x},${B.y} ${C.x},${C.y}"
              fill="var(--vault-accent-soft, rgba(99,102,241,0.18))"
              stroke="var(--vault-accent-primary, #818cf8)" stroke-width="2.2" stroke-linejoin="round" />
            <circle cx="${A.x}" cy="${A.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <circle cx="${B.x}" cy="${B.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <circle cx="${C.x}" cy="${C.y}" r="3.2" fill="var(--vault-text-primary, #fff)" />
            <text x="${A.x - 12}" y="${A.y + 14}" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">A (${formatDecimal(sol.anglesDeg.A, 1)}&deg;)</text>
            <text x="${B.x - 16}" y="${B.y + 14}" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">B (${formatDecimal(sol.anglesDeg.B, 1)}&deg;)</text>
            <text x="${C.x}" y="${C.y - 10}" text-anchor="middle" fill="var(--vault-text-primary, #fff)" font-size="11" font-weight="700">C (${formatDecimal(sol.anglesDeg.C, 1)}&deg;)</text>
            <text x="${mAB.x}" y="${mAB.y + 13}" text-anchor="middle" fill="#38bdf8" font-size="10.5" font-family="monospace">c=${formatDecimal(sol.sides.c, 2)}</text>
            <text x="${mBC.x + 12}" y="${mBC.y}" fill="#f472b6" font-size="10.5" font-family="monospace">a=${formatDecimal(sol.sides.a, 2)}</text>
            <text x="${mAC.x - 12}" y="${mAC.y}" text-anchor="end" fill="#34d399" font-size="10.5" font-family="monospace">b=${formatDecimal(sol.sides.b, 2)}</text>
          </svg>
        </div>
      `;
    }

    function runTriangleSolver() {
      const vals = {};
      root.querySelectorAll('[data-tri]').forEach((inp) => {
        vals[inp.dataset.tri] = inp.value;
      });
      const res = solveTriangle(vals, state.angleMode);
      if (!res.ok) {
        triResultEl.innerHTML = `
          <div class="${VM_CLS.resultCard} is-error" style="padding:10px 12px;">
            <div style="color:#fb7185;font-weight:600;font-size:12.5px;">${escapeHtml(res.error)}</div>
            ${res.quip ? `<div class="${VM_CLS.quip}">${escapeHtml(res.quip)}</div>` : ''}
          </div>
        `;
        return;
      }

      triResultEl.innerHTML = `
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <span class="${VM_CLS.secLabel}">${escapeHtml(res.caseType)}</span>
            <button type="button" class="${VM_CLS.miniBtn} ${state.triStepsOpen ? 'is-active' : ''}" data-act="tri-steps">${state.triStepsOpen ? 'Hide Steps' : 'Show Steps'}</button>
          </div>
          ${res.solutions.map((sol) => `
            <div class="${VM_CLS.subBox}" style="gap:8px;padding:10px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <strong>${escapeHtml(sol.label)}</strong>
                <span class="${VM_CLS.tinyNote}">${escapeHtml(sol.classification)} &middot; Area ${formatDecimal(sol.area, 3)} &middot; P ${formatDecimal(sol.perimeter, 3)}</span>
              </div>
              ${renderTriangleDiagram(sol)}
              <div class="${VM_CLS.statsGrid}" style="grid-template-columns:repeat(3,1fr);">
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Side a</div><div class="${VM_CLS.statV}">${formatDecimal(sol.sides.a, 4)}</div></div>
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Side b</div><div class="${VM_CLS.statV}">${formatDecimal(sol.sides.b, 4)}</div></div>
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Side c</div><div class="${VM_CLS.statV}">${formatDecimal(sol.sides.c, 4)}</div></div>
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Angle A</div><div class="${VM_CLS.statV}">${formatDecimal(sol.anglesDeg.A, 2)}&deg;</div></div>
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Angle B</div><div class="${VM_CLS.statV}">${formatDecimal(sol.anglesDeg.B, 2)}&deg;</div></div>
                <div class="${VM_CLS.statCell}"><div class="${VM_CLS.statK}">Angle C</div><div class="${VM_CLS.statV}">${formatDecimal(sol.anglesDeg.C, 2)}&deg;</div></div>
              </div>
              ${state.triStepsOpen ? `
                <div class="${VM_CLS.stepsWrap}">
                  ${sol.steps.map((st, idx) => `
                    <div class="${VM_CLS.stepRow}">
                      <div class="${VM_CLS.stepNum}">${idx + 1}</div>
                      <div><div class="${VM_CLS.stepRule}">${escapeHtml(st.rule)}</div><div class="${VM_CLS.stepDetail}">${escapeHtml(st.detail)}</div></div>
                    </div>
                  `).join('')}
                </div>
              ` : ''}
            </div>
          `).join('')}
        </div>
      `;

      const stBtn = triResultEl.querySelector('[data-act="tri-steps"]');
      if (stBtn) {
        stBtn.addEventListener('click', () => {
          state.triStepsOpen = !state.triStepsOpen;
          clickSound();
          runTriangleSolver();
        });
      }
    }

    root.querySelector('[data-act="solve-tri"]').addEventListener('click', () => {
      clickSound();
      runTriangleSolver();
    });

    root.querySelectorAll('[data-tri-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clickSound();
        const preset = btn.dataset.triPreset;
        const map = preset === 'right'
          ? { a: '3', b: '4', c: '', A: '', B: '', C: state.angleMode === 'rad' ? 'pi/2' : '90' }
          : preset === 'ssa'
            ? { a: '7', b: '10', c: '', A: state.angleMode === 'rad' ? 'pi/6' : '30', B: '', C: '' }
            : { a: '', b: '', c: '', A: '', B: '', C: '' };
        root.querySelectorAll('[data-tri]').forEach((inp) => { inp.value = map[inp.dataset.tri] || ''; });
        if (preset !== 'clear') runTriangleSolver();
        else triResultEl.innerHTML = '';
      });
    });

    // ── Tools Pane (Statistics, Matrices, Unit Converter) ─────────────────

    root.querySelectorAll('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeTool = btn.dataset.tool;
        clickSound();
        root.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('is-active', b.dataset.tool === state.activeTool));
        renderToolsPane();
      });
    });


    function renderFormulas() {
      const q = state.formulaQuery.trim().toLowerCase();
      const filtered = FORMULA_CATALOG.filter((f) => {
        if (state.formulaCat !== 'All' && f.category !== state.formulaCat) return false;
        if (!q) return true;
        return (
          f.title.toLowerCase().includes(q) ||
          f.formula.toLowerCase().includes(q) ||
          f.note.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
        );
      });

      if (!filtered.length) {
        formulaGridEl.innerHTML = `<div class="${VM_CLS.tinyNote}">No formulas matched "${escapeHtml(state.formulaQuery)}".</div>`;
        return;
      }

      formulaGridEl.innerHTML = filtered.map((f) => `
        <article class="${VM_CLS.formulaCard}">
          <div class="${VM_CLS.formulaCat}">${escapeHtml(f.category)}</div>
          <div class="${VM_CLS.formulaTitle}">${escapeHtml(f.title)}</div>
          <div class="${VM_CLS.formulaExpr}">${escapeHtml(f.formula)}</div>
          <div class="${VM_CLS.formulaNote}">${escapeHtml(f.note)}</div>
          <div class="${VM_CLS.formulaFoot}">
            <button type="button" class="${VM_CLS.miniBtn}" data-flatex="${escapeHtml(f.id)}">Copy LaTeX</button>
            <button type="button" class="${VM_CLS.miniBtnAccent}" data-finsert="${escapeHtml(f.id)}">Insert into Solver</button>
          </div>
        </article>
      `).join('');

      formulaGridEl.querySelectorAll('[data-flatex]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = FORMULA_CATALOG.find((x) => x.id === b.dataset.flatex);
          if (!item) return;
          clickSound();
          copyToClipboard(item.latex, b);
        });
      });

      formulaGridEl.querySelectorAll('[data-finsert]').forEach((b) => {
        b.addEventListener('click', () => {
          const item = FORMULA_CATALOG.find((x) => x.id === b.dataset.finsert);
          if (!item) return;
          clickSound();
          loadIntoSolver(item.solverTemplate, item.solverMode || 'auto', item.solverOpts || {});
        });
      });
    }

    root.querySelectorAll('[data-fcat]').forEach((b) => {
      b.addEventListener('click', () => {
        state.formulaCat = b.dataset.fcat;
        clickSound();
        root.querySelectorAll('[data-fcat]').forEach((x) => x.classList.toggle('is-active', x.dataset.fcat === state.formulaCat));
        renderFormulas();
      });
    });

    formulaSearchEl.addEventListener('input', (e) => {
      state.formulaQuery = e.target.value;
      renderFormulas();
    });

  return {
    renderTriangleDiagram,
    runTriangleSolver,
    renderFormulas,
  };
}
