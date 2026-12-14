import store from '../../../core/Store.js';
import windowManager from '../../../core/WindowManager.js';
import soundEngine from '../../../core/SoundEngine.js';
import { mountGraphStudio, mountUnitCircle } from '../GraphStudio.js';
import { loadHistory, saveHistory, VM_CLS } from './constants.js';
import { createSolverViews } from './solverViews.js';
import { createTriangleAndFormulas } from './triangleAndFormulas.js';
import { createToolsViews } from './statsMatrixUnits.js';

export const AppManifest = {
  id: 'vault-math',
  name: 'VaultMath Studio',
  icon: 'vault-math',
  category: 'Education',
  singleton: false,
  defaultSize: { width: 1060, height: 680 },
  minSize: { width: 420, height: 520 },

  mount(container, context = {}) {

    const state = {
      activeTab: 'solver',
      angleMode: 'rad',
      compactMode: false,
      historyOpen: true,
      solverMode: 'auto',
      keypadOpen: true,
      keypadTab: 'algebra',
      displayFormat: 'exact', // 'exact' | 'decimal'
      stepsOpen: false,
      lastResult: null,
      ansValue: 0,
      history: loadHistory(),
      // Solver contextual options
      derivOrder: 1,
      derivVar: 'x',
      intLower: '',
      intUpper: '',
      limitTarget: '0',
      limitDir: 'both',
      tangentX: '1',
      taylorCenter: '0',
      taylorDegree: 5,
      // Tools tab state
      activeTool: 'stats',
      matrixSize: 2,
      matrixFormat: 'exact',
      matrixStepsOpen: false,
      matA: [['2', '1', '0'], ['5', '3', '1'], ['1', '0', '2']],
      matB: [['1', '2', '0'], ['0', '1', '3'], ['2', '1', '1']],
      lastMatrixRes: null,
      unitCat: 'length',
      unitFrom: 'm',
      unitTo: 'ft',
      unitVal: '10',
      // Formulas filter
      formulaCat: 'All',
      formulaQuery: '',
      // Triangle state
      triStepsOpen: false
    };

    const clickSound = () => {
      try { soundEngine.playClick(); } catch {}
    };

    const root = document.createElement('div');
    root.className = VM_CLS.root;
    root.innerHTML = `
      <header class="${VM_CLS.topbar}">
        <div class="${VM_CLS.tabs}" role="tablist">
          <button type="button" class="${VM_CLS.tab} is-active" data-tab="solver">Solver</button>
          <button type="button" class="${VM_CLS.tab}" data-tab="graph">Graph</button>
          <button type="button" class="${VM_CLS.tab}" data-tab="trig">Trig</button>
          <button type="button" class="${VM_CLS.tab}" data-tab="tools">Tools</button>
          <button type="button" class="${VM_CLS.tab}" data-tab="formulas">Formulas</button>
        </div>
        <div class="${VM_CLS.topbarRight}">
          <div class="${VM_CLS.seg}" title="Angle Mode (Radians / Degrees)">
            <button type="button" data-angle="rad" class="is-active">RAD</button>
            <button type="button" data-angle="deg">DEG</button>
          </div>
          <button type="button" class="${VM_CLS.topBtn} is-active" data-act="toggle-history" title="Toggle History Tape">History</button>
          <button type="button" class="${VM_CLS.topBtn}" data-act="toggle-compact" title="Toggle Compact Split-Screen Size">Compact</button>
        </div>
      </header>

      <div class="${VM_CLS.body}">
        <main class="${VM_CLS.main}">
          <!-- SOLVER PANE -->
          <section class="${VM_CLS.pane} is-active" data-pane="solver">
            <div class="${VM_CLS.modeStrip}" data-role="mode-strip"></div>

            <div class="${VM_CLS.solverBox}">
              <div class="${VM_CLS.inputRow}">
                <input type="text" class="${VM_CLS.exprInput}" data-role="expr-input" spellcheck="false" autocomplete="off"
                  placeholder="Try: 2x^2 - 5x - 3 = 0, sin(x)/x, |2x - 5| = 9, or 2x + y = 7; x - y = 2" />
                <button type="button" class="${VM_CLS.primaryBtn}" data-act="run-solve">Solve</button>
              </div>
              <div class="${VM_CLS.subopts}" data-role="subopts" style="display:none;"></div>
              <div class="${VM_CLS.previewBar}">
                <span class="${VM_CLS.previewMath}" data-role="live-preview">Live math preview will appear as you type</span>
                <span class="${VM_CLS.hintLine}" data-role="live-hint"></span>
              </div>
            </div>

            <div data-role="result-mount"></div>

            <div class="${VM_CLS.keypadBox}" data-role="keypad-box">
              <div class="${VM_CLS.keypadHead}">
                <div class="${VM_CLS.seg}" data-role="keypad-tabs">
                  <button type="button" data-kptab="algebra" class="is-active">Algebra</button>
                  <button type="button" data-kptab="trig">Trig</button>
                  <button type="button" data-kptab="calc">Calculus</button>
                </div>
                <button type="button" class="${VM_CLS.miniBtn}" data-act="toggle-keypad">Hide Keypad</button>
              </div>
              <div class="${VM_CLS.keypadGrid}" data-role="keypad-grid"></div>
            </div>
          </section>

          <!-- GRAPH STUDIO PANE -->
          <section class="${VM_CLS.paneGraph}" data-pane="graph" data-role="graph-mount"></section>

          <!-- TRIG PANE (Unit Circle + Triangle Solver) -->
          <section class="${VM_CLS.pane}" data-pane="trig">
            <div class="${VM_CLS.trigGrid}">
              <div class="${VM_CLS.panelCard}">
                <div class="${VM_CLS.graphSecHead}">
                  <span class="${VM_CLS.secLabel}">Interactive Unit Circle</span>
                  <span class="${VM_CLS.tinyNote}">Drag dot or click special angles</span>
                </div>
                <div data-role="uc-mount"></div>
              </div>

              <div class="${VM_CLS.panelCard}">
                <div class="${VM_CLS.graphSecHead}">
                  <span class="${VM_CLS.secLabel}">Right &amp; General Triangle Solver</span>
                  <div style="display:flex;gap:4px;">
                    <button type="button" class="${VM_CLS.miniBtn}" data-tri-preset="right">3-4-5</button>
                    <button type="button" class="${VM_CLS.miniBtn}" data-tri-preset="ssa">SSA (2)</button>
                    <button type="button" class="${VM_CLS.miniBtn}" data-tri-preset="clear">Clear</button>
                  </div>
                </div>
                <div class="${VM_CLS.tinyNote}">Enter any 3 values (at least 1 side). Angles use active <strong data-role="tri-angle-badge">RAD</strong> mode.</div>
                <div class="${VM_CLS.triInputs}">
                  <div class="${VM_CLS.field}"><label>Side a</label><input type="text" data-tri="a" placeholder="e.g. 7" /></div>
                  <div class="${VM_CLS.field}"><label>Side b</label><input type="text" data-tri="b" placeholder="e.g. 10" /></div>
                  <div class="${VM_CLS.field}"><label>Side c</label><input type="text" data-tri="c" placeholder="e.g. 5" /></div>
                  <div class="${VM_CLS.field}"><label>Angle A</label><input type="text" data-tri="A" placeholder="opp a" /></div>
                  <div class="${VM_CLS.field}"><label>Angle B</label><input type="text" data-tri="B" placeholder="opp b" /></div>
                  <div class="${VM_CLS.field}"><label>Angle C</label><input type="text" data-tri="C" placeholder="opp c" /></div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  <button type="button" class="${VM_CLS.primaryBtn}" data-act="solve-tri">Solve Triangle</button>
                  <span class="${VM_CLS.tinyNote}">SOHCAHTOA &middot; Law of Sines &middot; Law of Cosines</span>
                </div>
                <div data-role="tri-result"></div>
              </div>
            </div>
          </section>

          <!-- TOOLS PANE (Stats, Matrices, Unit Converter) -->
          <section class="${VM_CLS.pane}" data-pane="tools">
            <div class="${VM_CLS.subnav}" data-role="tool-tabs">
              <button type="button" class="${VM_CLS.modeBtn} is-active" data-tool="stats">Statistics &amp; Regression</button>
              <button type="button" class="${VM_CLS.modeBtn}" data-tool="matrix">Matrix Calculator</button>
              <button type="button" class="${VM_CLS.modeBtn}" data-tool="units">Unit Converter</button>
            </div>
            <div data-role="tool-mount"></div>
          </section>

          <!-- FORMULAS PANE -->
          <section class="${VM_CLS.pane}" data-pane="formulas">
            <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;">
              <div class="${VM_CLS.subnav}" data-role="formula-cats">
                <button type="button" class="${VM_CLS.modeBtn} is-active" data-fcat="All">All</button>
                <button type="button" class="${VM_CLS.modeBtn}" data-fcat="Algebra">Algebra</button>
                <button type="button" class="${VM_CLS.modeBtn}" data-fcat="Trigonometry">Trigonometry</button>
                <button type="button" class="${VM_CLS.modeBtn}" data-fcat="Calculus">Calculus</button>
              </div>
              <input type="text" class="${VM_CLS.smallIn}" style="width:210px;" data-role="formula-search" placeholder="Search formulas..." />
            </div>
            <div class="${VM_CLS.formulaGrid}" data-role="formula-grid"></div>
          </section>
        </main>

        <!-- HISTORY TAPE SIDEBAR -->
        <aside class="${VM_CLS.history}" data-role="history-rail">
          <div class="${VM_CLS.historyHead}">
            <span class="${VM_CLS.secLabel}">History Tape</span>
            <button type="button" class="${VM_CLS.miniBtn}" data-act="clear-history" title="Clear unpinned items">Clear</button>
          </div>
          <div class="${VM_CLS.ansBar}">
            <span class="${VM_CLS.mono}">Ans = <strong data-role="ans-val">0</strong></span>
            <button type="button" class="${VM_CLS.miniBtn}" data-act="insert-ans">Insert Ans</button>
          </div>
          <div class="${VM_CLS.historyList}" data-role="history-list"></div>
        </aside>
      </div>
    `;

    container.innerHTML = '';
    container.appendChild(root);

    // Query key DOM references
    const modeStripEl = root.querySelector('[data-role="mode-strip"]');
    const exprInput = root.querySelector('[data-role="expr-input"]');
    const suboptsEl = root.querySelector('[data-role="subopts"]');
    const livePreviewEl = root.querySelector('[data-role="live-preview"]');
    const liveHintEl = root.querySelector('[data-role="live-hint"]');
    const resultMountEl = root.querySelector('[data-role="result-mount"]');
    const keypadGridEl = root.querySelector('[data-role="keypad-grid"]');
    const graphMountEl = root.querySelector('[data-role="graph-mount"]');
    const ucMountEl = root.querySelector('[data-role="uc-mount"]');
    const triResultEl = root.querySelector('[data-role="tri-result"]');
    const triAngleBadgeEl = root.querySelector('[data-role="tri-angle-badge"]');
    const toolMountEl = root.querySelector('[data-role="tool-mount"]');
    const formulaGridEl = root.querySelector('[data-role="formula-grid"]');
    const formulaSearchEl = root.querySelector('[data-role="formula-search"]');
    const historyRailEl = root.querySelector('[data-role="history-rail"]');
    const historyListEl = root.querySelector('[data-role="history-list"]');
    const ansValEl = root.querySelector('[data-role="ans-val"]');

    let graphController = null;
    let unitCircleController = null;

    function ensureGraphMounted() {
      if (!graphController) {
        graphController = mountGraphStudio(graphMountEl, {
          angleMode: state.angleMode,
          onSound: clickSound
        });
      }
      return graphController;
    }

    function ensureUnitCircleMounted() {
      if (!unitCircleController) {
        unitCircleController = mountUnitCircle(ucMountEl, { onSound: clickSound });
      }
      return unitCircleController;
    }

    // ── Top Tabs & Window Sizing ──────────────────────────────────────────

    function switchTab(tabId) {
      state.activeTab = tabId;
      root.querySelectorAll('.vm-tab').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.tab === tabId);
      });
      root.querySelectorAll('.vm-pane').forEach((p) => {
        p.classList.toggle('is-active', p.dataset.pane === tabId);
      });
      if (tabId === 'graph') {
        const g = ensureGraphMounted();
        requestAnimationFrame(() => g.redraw());
      } else if (tabId === 'trig') {
        const uc = ensureUnitCircleMounted();
        requestAnimationFrame(() => uc.redraw());
      } else if (tabId === 'tools') {
        renderToolsPane();
      } else if (tabId === 'formulas') {
        renderFormulas();
      }
    }

    root.querySelectorAll('.vm-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        clickSound();
        switchTab(btn.dataset.tab);
      });
    });

    root.querySelectorAll('[data-angle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.angleMode = btn.dataset.angle;
        clickSound();
        root.querySelectorAll('[data-angle]').forEach((b) => {
          b.classList.toggle('is-active', b.dataset.angle === state.angleMode);
        });
        triAngleBadgeEl.textContent = state.angleMode.toUpperCase();
        if (graphController) graphController.setAngleMode(state.angleMode);
        if (state.lastResult && exprInput.value.trim()) runSolver(false);
      });
    });

    const histBtn = root.querySelector('[data-act="toggle-history"]');
    histBtn.addEventListener('click', () => {
      state.historyOpen = !state.historyOpen;
      clickSound();
      histBtn.classList.toggle('is-active', state.historyOpen);
      historyRailEl.classList.toggle('is-hidden', !state.historyOpen);
      if (graphController) requestAnimationFrame(() => graphController.redraw());
    });

    const compactBtn = root.querySelector('[data-act="toggle-compact"]');
    compactBtn.addEventListener('click', () => {
      state.compactMode = !state.compactMode;
      clickSound();
      compactBtn.classList.toggle('is-active', state.compactMode);
      compactBtn.textContent = state.compactMode ? 'Wide' : 'Compact';

      const instanceId = context.instanceId || root.closest('.vault-window')?.dataset?.instanceId;
      if (instanceId) {
        const targetW = state.compactMode ? 448 : 1060;
        const targetH = state.compactMode ? 650 : 680;
        const clampedW = Math.min(targetW, window.innerWidth - 28);
        const clampedH = Math.min(targetH, window.innerHeight - 90);
        windowManager.updateBounds(instanceId, { width: clampedW, height: clampedH });
      }
      if (state.compactMode && state.historyOpen) {
        state.historyOpen = false;
        histBtn.classList.remove('is-active');
        historyRailEl.classList.add('is-hidden');
      }
    });

    // Responsive compact layout detection via ResizeObserver
    const layoutRo = new ResizeObserver((entries) => {
      const w = entries[0]?.contentRect?.width || 900;
      root.classList.toggle('is-compact', w < 680);
    });
    layoutRo.observe(root);

    // ── Solver Mode Strip & Contextual Sub-Options ────────────────────────


    const appCtx = {
      root,
      state,
      clickSound,
      exprInput,
      livePreviewEl,
      liveHintEl,
      modeStripEl,
      suboptsEl,
      resultMountEl,
      keypadGridEl,
      historyListEl,
      ansValEl,
      triResultEl,
      formulaGridEl,
      formulaSearchEl,
      toolMountEl,
      switchTab,
      ensureGraphMounted,
      renderToolsPane: () => renderToolsPane(),
      loadIntoSolver: (...args) => solverViews.loadIntoSolver(...args),
    };

    const solverViews = createSolverViews(appCtx);
    const {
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
    } = solverViews;

    const { renderTriangleDiagram, runTriangleSolver, renderFormulas } = createTriangleAndFormulas(appCtx);
    const { renderToolsPane, renderStatsTool, renderMatrixTool, renderUnitsTool } = createToolsViews(appCtx);

    const unsubSettings = store.on('settings:changed', () => {
      requestAnimationFrame(() => {
        if (graphController) graphController.redraw();
        if (unitCircleController) unitCircleController.redraw();
      });
    });

    // Initial render
    renderModeStrip();
    renderSubopts();
    renderKeypad();
    renderEmptySolverState();
    renderHistory();

    return {
      unmount() {
        layoutRo.disconnect();
        if (typeof unsubSettings === 'function') unsubSettings();
        if (graphController) graphController.destroy();
        if (unitCircleController) unitCircleController.destroy();
      }
    };
  }
};

export default AppManifest;

