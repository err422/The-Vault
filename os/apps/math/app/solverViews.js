import { parseExpression, astToPretty, astToLatex, formatExactScalar } from '../MathParser.js';
import { solveExpression } from '../MathCAS.js';
import {
  CLASS_CLOWN_QUIPS,
  SOLVER_MODES,
  STARTER_EXAMPLES,
  KEYPAD_GROUPS,
  escapeHtml,
  saveHistory,
  copyToClipboard,
  VM_CLS,
} from './constants.js';

export function createSolverViews(ctx) {
  const {
    root, state, clickSound, exprInput, livePreviewEl, liveHintEl, modeStripEl, suboptsEl,
    resultMountEl, keypadGridEl, historyListEl, ansValEl, switchTab, ensureGraphMounted,
  } = ctx;

    function renderModeStrip() {
      modeStripEl.innerHTML = SOLVER_MODES.map((m) => `
        <button type="button" class="${VM_CLS.modeBtn} ${state.solverMode === m.id ? 'is-active' : ''}" data-mode="${m.id}">${m.label}</button>
      `).join('');
      modeStripEl.querySelectorAll('.vm-mode-btn').forEach((b) => {
        b.addEventListener('click', () => {
          state.solverMode = b.dataset.mode;
          clickSound();
          renderModeStrip();
          renderSubopts();
        });
      });
    }

    function renderSubopts() {
      const m = state.solverMode;
      if (m === 'derivative') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Order
            <select class="${VM_CLS.smallIn}" data-opt="derivOrder">
              <option value="1" ${state.derivOrder === 1 ? 'selected' : ''}>1st (f')</option>
              <option value="2" ${state.derivOrder === 2 ? 'selected' : ''}>2nd (f'')</option>
              <option value="3" ${state.derivOrder === 3 ? 'selected' : ''}>3rd (f''')</option>
              <option value="4" ${state.derivOrder === 4 ? 'selected' : ''}>4th</option>
            </select>
          </label>
          <label>With respect to <input type="text" class="${VM_CLS.smallIn}" style="width:44px;" data-opt="derivVar" value="${escapeHtml(state.derivVar)}" /></label>
        `;
      } else if (m === 'integral') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Lower a <input type="text" class="${VM_CLS.smallIn}" data-opt="intLower" value="${escapeHtml(state.intLower)}" placeholder="blank = +C" /></label>
          <label>Upper b <input type="text" class="${VM_CLS.smallIn}" data-opt="intUpper" value="${escapeHtml(state.intUpper)}" placeholder="blank = +C" /></label>
        `;
      } else if (m === 'limit') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>x &rarr; <input type="text" class="${VM_CLS.smallIn}" data-opt="limitTarget" value="${escapeHtml(state.limitTarget)}" placeholder="0, inf, -inf" /></label>
          <label>Direction
            <select class="${VM_CLS.smallIn}" style="width:105px;" data-opt="limitDir">
              <option value="both" ${state.limitDir === 'both' ? 'selected' : ''}>Two-sided</option>
              <option value="left" ${state.limitDir === 'left' ? 'selected' : ''}>Left (-)</option>
              <option value="right" ${state.limitDir === 'right' ? 'selected' : ''}>Right (+)</option>
            </select>
          </label>
        `;
      } else if (m === 'analyze') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Tangent point x&#8320; <input type="text" class="${VM_CLS.smallIn}" data-opt="tangentX" value="${escapeHtml(state.tangentX)}" /></label>
          <span>Computes tangent line, critical points &amp; inflection points.</span>
        `;
      } else if (m === 'taylor') {
        suboptsEl.style.display = '';
        suboptsEl.innerHTML = `
          <label>Center a <input type="text" class="${VM_CLS.smallIn}" data-opt="taylorCenter" value="${escapeHtml(state.taylorCenter)}" /></label>
          <label>Degree N <input type="number" min="1" max="10" class="${VM_CLS.smallIn}" style="width:58px;" data-opt="taylorDegree" value="${state.taylorDegree}" /></label>
        `;
      } else {
        suboptsEl.style.display = 'none';
        suboptsEl.innerHTML = '';
        return;
      }

      suboptsEl.querySelectorAll('[data-opt]').forEach((el) => {
        el.addEventListener('input', (e) => {
          const key = e.target.dataset.opt;
          state[key] = (key === 'derivOrder' || key === 'taylorDegree') ? Number(e.target.value) : e.target.value;
        });
      });
    }

    // ── Live Formatted Preview ────────────────────────────────────────────

    function updateLivePreview() {
      const raw = exprInput.value.trim();
      if (!raw) {
        livePreviewEl.textContent = 'Live math preview will appear as you type';
        liveHintEl.textContent = '';
        return;
      }
      if (raw.includes(';') || raw.includes('\n')) {
        const parts = raw.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
        livePreviewEl.textContent = `System (${parts.length} equations): ${parts.join('  |  ')}`;
        liveHintEl.textContent = 'Press Enter to solve system';
        return;
      }
      const relMatch = raw.match(/^(.+?)(<=|>=|<|>|=)(.+)$/);
      if (relMatch) {
        try {
          const pL = parseExpression(relMatch[1]);
          const pR = parseExpression(relMatch[3]);
          const sym = relMatch[2] === '<=' ? '\u2264' : relMatch[2] === '>=' ? '\u2265' : relMatch[2];
          livePreviewEl.textContent = `${astToPretty(pL.ast)} ${sym} ${astToPretty(pR.ast)}`;
          const hints = [...pL.hints, ...pR.hints];
          liveHintEl.textContent = hints[0] || '';
          return;
        } catch {
          livePreviewEl.textContent = raw;
          liveHintEl.textContent = '';
          return;
        }
      }
      try {
        const parsed = parseExpression(raw);
        livePreviewEl.textContent = astToPretty(parsed.ast);
        liveHintEl.textContent = parsed.hints[0] || '';
      } catch {
        livePreviewEl.textContent = raw;
        liveHintEl.textContent = '';
      }
    }

    exprInput.addEventListener('input', updateLivePreview);
    exprInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        runSolver(true);
      }
    });

    // ── Solver Execution & Final-Answer-First Result Card ─────────────────

    function renderEmptySolverState() {
      const quip = CLASS_CLOWN_QUIPS[Math.floor(Math.random() * CLASS_CLOWN_QUIPS.length)];
      resultMountEl.innerHTML = `
        <div class="${VM_CLS.emptyCard}">
          <div class="${VM_CLS.quip}">${escapeHtml(quip)}</div>
          <div class="${VM_CLS.secLabel}">Quick Starter Problems</div>
          <div class="${VM_CLS.examplesGrid}">
            ${STARTER_EXAMPLES.map((ex, i) => `<button type="button" class="${VM_CLS.miniBtn}" data-ex-idx="${i}">${escapeHtml(ex.label)}</button>`).join('')}
          </div>
        </div>
      `;
      resultMountEl.querySelectorAll('[data-ex-idx]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const ex = STARTER_EXAMPLES[Number(btn.dataset.exIdx)];
          clickSound();
          loadIntoSolver(ex.expr, ex.mode, ex.opts || {});
        });
      });
    }

    function renderSolverResult() {
      const res = state.lastResult;
      if (!res) {
        renderEmptySolverState();
        return;
      }

      if (!res.ok) {
        resultMountEl.innerHTML = `
          <div class="${VM_CLS.resultCard} is-error">
            <div class="${VM_CLS.resultHead}">
              <span class="${VM_CLS.resultTitle}">Could Not Solve That Yet</span>
            </div>
            <div class="${VM_CLS.answerValue}" style="font-size:14.5px;color:#fb7185;">${escapeHtml(res.error)}</div>
            ${res.quip ? `<div class="${VM_CLS.quip}">${escapeHtml(res.quip)}</div>` : ''}
          </div>
        `;
        return;
      }

      const showExact = state.displayFormat === 'exact';
      const displayVal = showExact ? res.exact : (res.decimal || res.exact);
      const hasBothForms = res.decimal && res.decimal !== res.exact;
      const steps = Array.isArray(res.steps) ? res.steps : [];

      resultMountEl.innerHTML = `
        <div class="${VM_CLS.resultCard}">
          <div class="${VM_CLS.resultHead}">
            <span class="${VM_CLS.resultTitle}">${escapeHtml(res.title || 'Solution')}</span>
            <div class="${VM_CLS.resultActions}">
              ${hasBothForms ? `
                <div class="${VM_CLS.seg}">
                  <button type="button" data-fmt="exact" class="${showExact ? 'is-active' : ''}">Exact</button>
                  <button type="button" data-fmt="decimal" class="${!showExact ? 'is-active' : ''}">Decimal</button>
                </div>
              ` : ''}
              <button type="button" class="${VM_CLS.miniBtn}" data-act="copy-text">Copy Text</button>
              <button type="button" class="${VM_CLS.miniBtn}" data-act="copy-latex">Copy LaTeX</button>
              ${res.plotSpec ? `<button type="button" class="${VM_CLS.miniBtnAccent}" data-act="plot-res">Plot on Graph</button>` : ''}
              ${steps.length ? `<button type="button" class="${VM_CLS.miniBtn} ${state.stepsOpen ? 'is-active' : ''}" data-act="toggle-steps">${state.stepsOpen ? 'Hide Steps' : `Show Steps (${steps.length})`}</button>` : ''}
            </div>
          </div>

          <div class="${VM_CLS.answerValue}">${escapeHtml(displayVal)}</div>

          ${res.quip ? `<div class="${VM_CLS.quip}">${escapeHtml(res.quip)}</div>` : ''}
          ${res.hints && res.hints.length ? `<div class="${VM_CLS.tinyNote}">Auto-understood: ${escapeHtml(res.hints.join(' \u00B7 '))}</div>` : ''}

          ${state.stepsOpen && steps.length ? `
            <div class="${VM_CLS.stepsWrap}">
              ${steps.map((st, idx) => `
                <div class="${VM_CLS.stepRow}">
                  <div class="${VM_CLS.stepNum}">${idx + 1}</div>
                  <div>
                    <div class="${VM_CLS.stepRule}">${escapeHtml(st.rule)}</div>
                    <div class="${VM_CLS.stepDetail}">${escapeHtml(st.detail)}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;

      resultMountEl.querySelectorAll('[data-fmt]').forEach((b) => {
        b.addEventListener('click', () => {
          state.displayFormat = b.dataset.fmt;
          clickSound();
          renderSolverResult();
        });
      });

      const copyTextBtn = resultMountEl.querySelector('[data-act="copy-text"]');
      if (copyTextBtn) {
        copyTextBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(displayVal, copyTextBtn);
        });
      }
      const copyLatexBtn = resultMountEl.querySelector('[data-act="copy-latex"]');
      if (copyLatexBtn) {
        copyLatexBtn.addEventListener('click', () => {
          clickSound();
          copyToClipboard(res.latex || displayVal, copyLatexBtn);
        });
      }
      const plotBtn = resultMountEl.querySelector('[data-act="plot-res"]');
      if (plotBtn && res.plotSpec) {
        plotBtn.addEventListener('click', () => {
          clickSound();
          switchTab('graph');
          const g = ensureGraphMounted();
          g.loadFromSolver(res.plotSpec);
        });
      }
      const stepsBtn = resultMountEl.querySelector('[data-act="toggle-steps"]');
      if (stepsBtn) {
        stepsBtn.addEventListener('click', () => {
          state.stepsOpen = !state.stepsOpen;
          clickSound();
          renderSolverResult();
        });
      }
    }

    function runSolver(recordHistory = true) {
      const raw = exprInput.value.trim();
      if (!raw) {
        state.lastResult = null;
        renderEmptySolverState();
        return;
      }

      try {
        const res = solveExpression(raw, state.solverMode, {
          angleMode: state.angleMode,
          ansValue: state.ansValue,
          derivOrder: state.derivOrder,
          varName: state.derivVar || 'x',
          lower: state.intLower,
          upper: state.intUpper,
          limitTarget: state.limitTarget,
          limitDir: state.limitDir,
          tangentX: state.tangentX,
          taylorCenter: state.taylorCenter,
          taylorDegree: state.taylorDegree
        });
        state.lastResult = res;
        state.stepsOpen = false;
        if (Number.isFinite(res.numericValue)) {
          state.ansValue = res.numericValue;
          ansValEl.textContent = formatExactScalar(res.numericValue).pretty;
        }
        if (recordHistory) {
          pushHistory({
            id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            expr: raw,
            mode: state.solverMode,
            answer: res.exact,
            pinned: false
          });
        }
      } catch (err) {
        state.lastResult = {
          ok: false,
          error: err.message || 'Could not parse that expression.',
          quip: 'Even Einstein occasionally forgot a closing parenthesis. Double-check your syntax!'
        };
      }
      renderSolverResult();
    }

    function loadIntoSolver(expr, mode = 'auto', opts = {}) {
      switchTab('solver');
      state.solverMode = mode || 'auto';
      if (opts.lower !== undefined) state.intLower = opts.lower;
      if (opts.upper !== undefined) state.intUpper = opts.upper;
      if (opts.limitTarget !== undefined) state.limitTarget = opts.limitTarget;
      if (opts.limitDir !== undefined) state.limitDir = opts.limitDir;
      if (opts.tangentX !== undefined) state.tangentX = opts.tangentX;
      if (opts.taylorCenter !== undefined) state.taylorCenter = opts.taylorCenter;
      if (opts.taylorDegree !== undefined) state.taylorDegree = opts.taylorDegree;
      renderModeStrip();
      renderSubopts();
      exprInput.value = expr;
      updateLivePreview();
      runSolver(true);
      exprInput.focus();
    }

    root.querySelector('[data-act="run-solve"]').addEventListener('click', () => {
      clickSound();
      runSolver(true);
    });

    // ── Clickable Math Keypad ─────────────────────────────────────────────

    function insertAtCursor(text, cursorBack = 0) {
      const start = exprInput.selectionStart ?? exprInput.value.length;
      const end = exprInput.selectionEnd ?? exprInput.value.length;
      const val = exprInput.value;
      exprInput.value = val.slice(0, start) + text + val.slice(end);
      const pos = start + text.length - cursorBack;
      exprInput.setSelectionRange(pos, pos);
      exprInput.focus();
      updateLivePreview();
    }

    function renderKeypad() {
      const keys = KEYPAD_GROUPS[state.keypadTab] || KEYPAD_GROUPS.algebra;
      keypadGridEl.style.display = state.keypadOpen ? '' : 'none';
      keypadGridEl.innerHTML = keys.map((k, idx) => `
        <button type="button" class="${VM_CLS.keyBtn}" data-kidx="${idx}">${escapeHtml(k.label)}</button>
      `).join('');
      keypadGridEl.querySelectorAll('.vm-key-btn').forEach((b) => {
        b.addEventListener('click', () => {
          const item = keys[Number(b.dataset.kidx)];
          clickSound();
          insertAtCursor(item.insert, item.cursorBack || 0);
        });
      });
    }

    root.querySelectorAll('[data-kptab]').forEach((b) => {
      b.addEventListener('click', () => {
        state.keypadTab = b.dataset.kptab;
        clickSound();
        root.querySelectorAll('[data-kptab]').forEach((x) => x.classList.toggle('is-active', x.dataset.kptab === state.keypadTab));
        if (!state.keypadOpen) {
          state.keypadOpen = true;
          root.querySelector('[data-act="toggle-keypad"]').textContent = 'Hide Keypad';
        }
        renderKeypad();
      });
    });

    root.querySelector('[data-act="toggle-keypad"]').addEventListener('click', (e) => {
      state.keypadOpen = !state.keypadOpen;
      clickSound();
      e.currentTarget.textContent = state.keypadOpen ? 'Hide Keypad' : 'Show Keypad';
      renderKeypad();
    });

    // ── History Tape ──────────────────────────────────────────────────────

    function pushHistory(entry) {
      // Avoid duplicating identical consecutive entry
      if (state.history.length && state.history[0].expr === entry.expr && state.history[0].mode === entry.mode) {
        state.history[0].answer = entry.answer;
      } else {
        state.history.unshift(entry);
      }
      saveHistory(state.history);
      renderHistory();
    }

    function renderHistory() {
      const sorted = [
        ...state.history.filter((h) => h.pinned),
        ...state.history.filter((h) => !h.pinned)
      ];
      if (!sorted.length) {
        historyListEl.innerHTML = `<div class="${VM_CLS.tinyNote}" style="padding:12px 6px;">Solved problems will appear here. Pin important homework steps to keep them at the top.</div>`;
        return;
      }
      historyListEl.innerHTML = sorted.map((h) => `
        <div class="${VM_CLS.histItem} ${h.pinned ? 'is-pinned' : ''}" data-hid="${escapeHtml(h.id)}">
          <div class="${VM_CLS.histTop}">
            <span class="${VM_CLS.histMeta}">${escapeHtml(h.mode)}</span>
            <button type="button" class="${VM_CLS.pinBtn} ${h.pinned ? 'is-pinned' : ''}" data-act="pin" title="${h.pinned ? 'Unpin' : 'Pin'}">${h.pinned ? 'Pinned' : 'Pin'}</button>
          </div>
          <div class="${VM_CLS.histExpr}">${escapeHtml(h.expr)}</div>
          <div class="${VM_CLS.histAns}">${escapeHtml(h.answer)}</div>
        </div>
      `).join('');

      historyListEl.querySelectorAll('.vm-hist-item').forEach((el) => {
        const id = el.dataset.hid;
        el.addEventListener('click', (e) => {
          if (e.target.closest('[data-act="pin"]')) return;
          const item = state.history.find((x) => x.id === id);
          if (!item) return;
          clickSound();
          loadIntoSolver(item.expr, item.mode);
        });
        el.querySelector('[data-act="pin"]').addEventListener('click', (e) => {
          e.stopPropagation();
          const item = state.history.find((x) => x.id === id);
          if (!item) return;
          item.pinned = !item.pinned;
          clickSound();
          saveHistory(state.history);
          renderHistory();
        });
      });
    }

    root.querySelector('[data-act="clear-history"]').addEventListener('click', () => {
      state.history = state.history.filter((h) => h.pinned);
      clickSound();
      saveHistory(state.history);
      renderHistory();
    });

    root.querySelector('[data-act="insert-ans"]').addEventListener('click', () => {
      clickSound();
      switchTab('solver');
      insertAtCursor('ans');
    });

    // ── Triangle Solver Wiring ────────────────────────────────────────────


  return {
    renderModeStrip,
    renderSubopts,
    updateLivePreview,
    renderEmptySolverState,
    renderSolverResult,
    runSolver,
    loadIntoSolver,
    insertAtCursor,
    renderKeypad,
    pushHistory,
    renderHistory,
  };
}
