/**
 * ============================================================================
 *  GradeLabApp.js — Weighted/Unweighted GPA & Final Exam Grade Calculator
 * ============================================================================
 *  100% client-side, offline-ready academic grade studio:
 *   - Multi-semester Unweighted (4.0) & Weighted (4.5 Honors / 5.0 AP-IB) GPA
 *   - "What do I need on the final?" calculator with sliders & What-If table
 *   - Firebase RTDB sync with localStorage guest fallback via StudyDataService
 *   - Copy Rich Text for Docs/Word, Print/PDF GPA Report & Light Paper toggle
 * ============================================================================
 */

import studyDataService from '../services/StudyDataService.js';
import {
  escapeHtml,
  copyRichText,
  printStudyDocument,
  injectStudyCommonStyles,
  showStudyToast
} from '../services/StudyExportService.js';
import soundEngine from '../core/SoundEngine.js';

const STYLE_ID = 'vault-gradelab-styles';

const GRADE_POINTS = {
  'A+': 4.0, 'A': 4.0, 'A-': 3.7,
  'B+': 3.3, 'B': 3.0, 'B-': 2.7,
  'C+': 2.3, 'C': 2.0, 'C-': 1.7,
  'D+': 1.3, 'D': 1.0, 'D-': 0.7,
  'F': 0.0
};

const LEVEL_BOOST = {
  regular: 0.0,
  honors: 0.5,
  ap: 1.0
};

function injectStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .gl-body {
      flex: 1;
      overflow-y: auto;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .gl-kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    .gl-kpi {
      background: var(--st-surface);
      border: 1px solid var(--st-border);
      border-radius: 12px;
      padding: 13px 15px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .gl-kpi-lbl {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--st-text-muted);
    }
    .gl-kpi-val {
      font-family: var(--st-font-display);
      font-size: 26px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.02em;
      color: var(--st-text);
    }
    .gl-kpi-sub { font-size: 11.5px; color: var(--st-text-2); }

    .gl-course-row {
      display: grid;
      grid-template-columns: 2fr 92px 135px 96px 34px;
      gap: 8px;
      align-items: center;
      margin-bottom: 8px;
    }
    .gl-final-grid {
      display: grid;
      grid-template-columns: 1.1fr 1fr;
      gap: 16px;
      align-items: start;
    }
    .gl-big-score {
      font-family: var(--st-font-display);
      font-size: 46px;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      letter-spacing: -0.03em;
      line-height: 1.05;
      margin: 8px 0;
    }
    .gl-whatif-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      font-variant-numeric: tabular-nums;
    }
    .gl-whatif-table th, .gl-whatif-table td {
      padding: 7px 10px;
      border-bottom: 1px solid var(--st-border);
      text-align: left;
    }
    .gl-whatif-table th {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--st-text-muted);
    }

    @media (max-width: 720px) {
      .gl-kpi-grid { grid-template-columns: repeat(2, 1fr); }
      .gl-course-row { grid-template-columns: 1fr 1fr; }
      .gl-final-grid { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(s);
}

function calcTermGpa(courses = []) {
  let uwSum = 0;
  let wSum = 0;
  let creds = 0;
  for (const c of courses) {
    const cr = Math.max(0.25, Number(c.credits) || 1);
    const base = GRADE_POINTS[c.grade] ?? 0;
    const boost = base > 0 ? (LEVEL_BOOST[c.level] ?? 0) : 0;
    uwSum += base * cr;
    wSum += (base + boost) * cr;
    creds += cr;
  }
  return {
    credits: creds,
    unweighted: creds > 0 ? uwSum / creds : 0,
    weighted: creds > 0 ? wSum / creds : 0
  };
}

function calcCumulativeGpa(terms = []) {
  const all = terms.flatMap((t) => t.courses || []);
  return calcTermGpa(all);
}

function pctToLetter(pct) {
  if (pct >= 93) return 'A';
  if (pct >= 90) return 'A-';
  if (pct >= 87) return 'B+';
  if (pct >= 83) return 'B';
  if (pct >= 80) return 'B-';
  if (pct >= 77) return 'C+';
  if (pct >= 73) return 'C';
  if (pct >= 70) return 'C-';
  if (pct >= 67) return 'D+';
  if (pct >= 63) return 'D';
  if (pct >= 60) return 'D-';
  return 'F';
}

export const AppManifest = {
  id: 'grade-lab',
  name: 'GradeLab',
  icon: 'grade-lab',
  category: 'Education',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 880, height: 610 },
  minSize: { width: 560, height: 420 },

  mount(containerEl) {
    injectStyles();

    let studyData = studyDataService.getData();
    let tab = 'gpa'; // 'gpa' | 'final'
    let paperMode = studyDataService.getPaperMode('grade-lab');

    const root = document.createElement('div');
    root.className = `vstudy-root${paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const buildGpaExportHtml = () => {
      const cum = calcCumulativeGpa(studyData.gpaTerms);
      const termSections = studyData.gpaTerms.map((t) => {
        const res = calcTermGpa(t.courses);
        const rows = t.courses.map((c) => `
          <tr>
            <td>${escapeHtml(c.name || 'Untitled Course')}</td>
            <td>${c.credits}</td>
            <td>${c.level === 'ap' ? 'AP / IB (+1.0)' : c.level === 'honors' ? 'Honors (+0.5)' : 'Regular'}</td>
            <td><strong>${escapeHtml(c.grade)}</strong></td>
          </tr>`).join('');
        return `
          <h2>${escapeHtml(t.name)} — Unweighted: ${res.unweighted.toFixed(2)} | Weighted: ${res.weighted.toFixed(2)}</h2>
          <table><thead><tr><th>Course</th><th>Credits</th><th>Level</th><th>Grade</th></tr></thead><tbody>${rows}</tbody></table>
        `;
      }).join('');
      return `
        <p><strong>Cumulative Unweighted GPA:</strong> ${cum.unweighted.toFixed(3)} / 4.000 &nbsp;|&nbsp;
        <strong>Cumulative Weighted GPA:</strong> ${cum.weighted.toFixed(3)} / 5.000 &nbsp;|&nbsp;
        <strong>Total Credits:</strong> ${cum.credits.toFixed(1)}</p>
        ${termSections}
      `;
    };

    const renderGpaTab = () => {
      const cum = calcCumulativeGpa(studyData.gpaTerms);
      const standing = cum.unweighted >= 3.8 ? 'High Honors' : cum.unweighted >= 3.5 ? 'Honor Roll' : cum.unweighted >= 3.0 ? 'Good Standing' : 'Building Up';

      return `
        <section class="gl-kpi-grid">
          <div class="gl-kpi">
            <span class="gl-kpi-lbl">Unweighted GPA</span>
            <span class="gl-kpi-val" style="color:var(--st-accent);">${cum.unweighted.toFixed(2)}</span>
            <span class="gl-kpi-sub">4.00 standard scale</span>
          </div>
          <div class="gl-kpi">
            <span class="gl-kpi-lbl">Weighted GPA</span>
            <span class="gl-kpi-val" style="color:var(--st-ok);">${cum.weighted.toFixed(2)}</span>
            <span class="gl-kpi-sub">+0.5 Honors · +1.0 AP/IB</span>
          </div>
          <div class="gl-kpi">
            <span class="gl-kpi-lbl">Total Credits</span>
            <span class="gl-kpi-val">${cum.credits.toFixed(1)}</span>
            <span class="gl-kpi-sub">${studyData.gpaTerms.reduce((n, t) => n + t.courses.length, 0)} courses tracked</span>
          </div>
          <div class="gl-kpi">
            <span class="gl-kpi-lbl">Standing</span>
            <span class="gl-kpi-val" style="font-size:20px;margin-top:4px;">${standing}</span>
            <span class="gl-kpi-sub">Synced automatically</span>
          </div>
        </section>

        ${studyData.gpaTerms.map((term) => {
          const tRes = calcTermGpa(term.courses);
          return `
            <section class="vstudy-card" data-term-id="${escapeHtml(term.id)}">
              <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap;">
                <input type="text" class="vstudy-input gl-term-name" value="${escapeHtml(term.name)}" style="max-width:260px;font-weight:700;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="vstudy-badge vstudy-badge--info">UW ${tRes.unweighted.toFixed(2)}</span>
                  <span class="vstudy-badge vstudy-badge--ok">W ${tRes.weighted.toFixed(2)}</span>
                  <button type="button" class="vstudy-btn gl-add-course">+ Course</button>
                  ${studyData.gpaTerms.length > 1 ? `<button type="button" class="vstudy-btn vstudy-btn--danger gl-del-term">Remove Term</button>` : ''}
                </div>
              </div>

              <div class="gl-course-row" style="font-size:11px;font-weight:700;color:var(--st-text-muted);text-transform:uppercase;margin-bottom:4px;">
                <span>Course Name</span><span>Credits</span><span>Weight Level</span><span>Grade</span><span></span>
              </div>

              ${term.courses.map((c) => `
                <div class="gl-course-row" data-course-id="${escapeHtml(c.id)}">
                  <input type="text" class="vstudy-input gl-c-name" placeholder="Course name..." value="${escapeHtml(c.name)}">
                  <input type="number" class="vstudy-input gl-c-credits" min="0.25" max="10" step="0.5" value="${c.credits}">
                  <select class="vstudy-select gl-c-level">
                    <option value="regular" ${c.level === 'regular' ? 'selected' : ''}>Regular (+0.0)</option>
                    <option value="honors" ${c.level === 'honors' ? 'selected' : ''}>Honors (+0.5)</option>
                    <option value="ap" ${c.level === 'ap' ? 'selected' : ''}>AP / IB (+1.0)</option>
                  </select>
                  <select class="vstudy-select gl-c-grade">
                    ${Object.keys(GRADE_POINTS).map((g) => `<option value="${g}" ${c.grade === g ? 'selected' : ''}>${g} (${GRADE_POINTS[g].toFixed(1)})</option>`).join('')}
                  </select>
                  <button type="button" class="vstudy-btn vstudy-btn--danger gl-del-course" style="padding:7px 0;justify-content:center;" title="Remove course">×</button>
                </div>
              `).join('')}
            </section>
          `;
        }).join('')}

        <div>
          <button type="button" class="vstudy-btn vstudy-btn--primary" id="gl-add-term">+ Add Semester / Term</button>
        </div>
      `;
    };

    const renderFinalTab = () => {
      const fc = studyData.finalCalc || { currentGrade: 88.5, targetGrade: 90, finalWeight: 20 };
      const cur = Number(fc.currentGrade) || 0;
      const target = Number(fc.targetGrade) || 0;
      const w = Math.max(1, Math.min(99, Number(fc.finalWeight) || 20));
      const needed = (target - cur * (1 - w / 100)) / (w / 100);

      let badgeCls = 'vstudy-badge--ok';
      let badgeTxt = '● ACHIEVABLE';
      let hint = `You need ${needed.toFixed(1)}% on the final to finish with ${target.toFixed(1)}%.`;

      if (needed <= 0) {
        badgeCls = 'vstudy-badge--ok';
        badgeTxt = '● ALREADY SECURED';
        hint = `Even a 0% on the final keeps your course grade at ${(cur * (1 - w / 100)).toFixed(1)}%.`;
      } else if (needed > 100) {
        badgeCls = 'vstudy-badge--bad';
        badgeTxt = '■ EXTRA CREDIT NEEDED';
        const maxPossible = cur * (1 - w / 100) + w;
        hint = `Max possible without extra credit (scoring 100%) is ${maxPossible.toFixed(1)}% (${pctToLetter(maxPossible)}).`;
      } else if (needed >= 92) {
        badgeCls = 'vstudy-badge--warn';
        badgeTxt = '▲ STRETCH GOAL';
        hint = `Tough but doable — focus your review on the heaviest exam units.`;
      }

      const whatIfScores = [100, 95, 90, 85, 80, 75, 70, 60];

      return `
        <div class="gl-final-grid">
          <section class="vstudy-card" style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <h2 style="margin:0 0 2px;font-family:var(--st-font-display);font-size:16px;">Final Exam Inputs</h2>
              <p style="margin:0;font-size:12px;color:var(--st-text-2);">Adjust sliders or type exact percentages — updates live.</p>
            </div>

            <label style="display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;">
                <span>Current Course Grade</span>
                <strong style="font-variant-numeric:tabular-nums;">${cur.toFixed(1)}%</strong>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="range" id="gl-f-cur-r" min="0" max="110" step="0.5" value="${cur}" style="flex:1;accent-color:var(--st-accent);">
                <input type="number" id="gl-f-cur" class="vstudy-input" step="0.1" value="${cur}" style="width:84px;">
              </div>
            </label>

            <label style="display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;">
                <span>Desired Course Grade</span>
                <strong style="font-variant-numeric:tabular-nums;">${target.toFixed(1)}% (${pctToLetter(target)})</strong>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="range" id="gl-f-tgt-r" min="50" max="100" step="0.5" value="${target}" style="flex:1;accent-color:var(--st-accent);">
                <input type="number" id="gl-f-tgt" class="vstudy-input" step="0.1" value="${target}" style="width:84px;">
              </div>
              <div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:2px;">
                ${[['A', 93], ['A-', 90], ['B+', 87], ['B', 83], ['C', 73], ['Pass', 70]].map(([lbl, val]) =>
                  `<button type="button" class="vstudy-btn" data-tgt-preset="${val}" style="padding:4px 8px;font-size:11px;">${lbl} (${val}%)</button>`
                ).join('')}
              </div>
            </label>

            <label style="display:flex;flex-direction:column;gap:5px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;">
                <span>Final Exam Weight</span>
                <strong style="font-variant-numeric:tabular-nums;">${w}% of course</strong>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <input type="range" id="gl-f-wt-r" min="5" max="60" step="1" value="${w}" style="flex:1;accent-color:var(--st-accent);">
                <input type="number" id="gl-f-wt" class="vstudy-input" min="1" max="99" step="1" value="${w}" style="width:84px;">
              </div>
            </label>
          </section>

          <section style="display:flex;flex-direction:column;gap:12px;">
            <div class="vstudy-card" style="text-align:center;padding:20px;">
              <span class="vstudy-badge ${badgeCls}">${badgeTxt}</span>
              <div style="font-size:12px;color:var(--st-text-2);margin-top:10px;">Minimum Score Needed on Final</div>
              <div class="gl-big-score" style="color:${needed > 100 ? 'var(--st-bad)' : needed >= 92 ? 'var(--st-warn)' : 'var(--st-ok)'};">
                ${needed <= 0 ? '0.0%' : `${needed.toFixed(1)}%`}
              </div>
              <p style="margin:0;font-size:12.5px;color:var(--st-text-2);">${hint}</p>
            </div>

            <div class="vstudy-card">
              <div style="font-size:12px;font-weight:700;margin-bottom:8px;">What-If Score Projection</div>
              <table class="gl-whatif-table">
                <thead><tr><th>If Final Score Is</th><th>Final Course Grade</th><th>Letter</th></tr></thead>
                <tbody>
                  ${whatIfScores.map((s) => {
                    const finalCourse = cur * (1 - w / 100) + s * (w / 100);
                    return `<tr>
                      <td><strong>${s}%</strong></td>
                      <td>${finalCourse.toFixed(1)}%</td>
                      <td><span class="vstudy-badge ${finalCourse >= target ? 'vstudy-badge--ok' : 'vstudy-badge--info'}">${pctToLetter(finalCourse)}</span></td>
                    </tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      `;
    };

    const render = () => {
      root.classList.toggle('is-paper', paperMode);
      root.innerHTML = `
        <header class="vstudy-topbar">
          <div class="vstudy-brand">
            <h1 class="vstudy-title">GradeLab</h1>
            <div class="vstudy-tabs">
              <button type="button" class="vstudy-tab ${tab === 'gpa' ? 'is-active' : ''}" data-tab="gpa">GPA Calculator</button>
              <button type="button" class="vstudy-tab ${tab === 'final' ? 'is-active' : ''}" data-tab="final">Final Exam Needed</button>
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn" id="gl-copy-btn">Copy Docs</button>
            <button type="button" class="vstudy-btn" id="gl-print-btn">Print PDF</button>
            <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="gl-paper-btn">${paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>
        <main class="gl-body">${tab === 'gpa' ? renderGpaTab() : renderFinalTab()}</main>
      `;

      root.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          tab = btn.dataset.tab;
          soundEngine.playClick();
          render();
        });
      });

      root.querySelector('#gl-paper-btn')?.addEventListener('click', () => {
        paperMode = !paperMode;
        studyDataService.setPaperMode('grade-lab', paperMode);
        soundEngine.playToggle(paperMode);
        render();
      });

      root.querySelector('#gl-copy-btn')?.addEventListener('click', async () => {
        const html = buildGpaExportHtml();
        const cum = calcCumulativeGpa(studyData.gpaTerms);
        const ok = await copyRichText(html, `Unweighted GPA: ${cum.unweighted.toFixed(2)} | Weighted GPA: ${cum.weighted.toFixed(2)}`);
        showStudyToast(root, ok ? 'Copied GPA report for Docs/Word' : 'Copy unavailable');
      });

      root.querySelector('#gl-print-btn')?.addEventListener('click', () => {
        printStudyDocument({
          title: 'GradeLab Academic GPA Report',
          subtitle: new Date().toLocaleDateString(),
          html: buildGpaExportHtml()
        });
      });

      if (tab === 'gpa') {
        root.querySelector('#gl-add-term')?.addEventListener('click', () => {
          studyData = studyDataService.update((d) => {
            d.gpaTerms.push({
              id: studyDataService.makeId('term'),
              name: `Semester ${d.gpaTerms.length + 1}`,
              courses: [
                { id: studyDataService.makeId('course'), name: 'New Course', credits: 1, level: 'regular', grade: 'A' }
              ]
            });
          });
          soundEngine.playClick();
          render();
        });

        root.querySelectorAll('[data-term-id]').forEach((termEl) => {
          const termId = termEl.dataset.termId;
          termEl.querySelector('.gl-term-name')?.addEventListener('change', (e) => {
            studyData = studyDataService.update((d) => {
              const t = d.gpaTerms.find((x) => x.id === termId);
              if (t) t.name = e.target.value.trim().slice(0, 48) || 'Semester';
            });
          });
          termEl.querySelector('.gl-add-course')?.addEventListener('click', () => {
            studyData = studyDataService.update((d) => {
              const t = d.gpaTerms.find((x) => x.id === termId);
              t?.courses.push({
                id: studyDataService.makeId('course'),
                name: '',
                credits: 1,
                level: 'regular',
                grade: 'A'
              });
            });
            soundEngine.playClick();
            render();
          });
          termEl.querySelector('.gl-del-term')?.addEventListener('click', () => {
            studyData = studyDataService.update((d) => {
              d.gpaTerms = d.gpaTerms.filter((x) => x.id !== termId);
            });
            render();
          });

          termEl.querySelectorAll('[data-course-id]').forEach((row) => {
            const cid = row.dataset.courseId;
            const patchCourse = (fn, rerender = false) => {
              studyData = studyDataService.update((d) => {
                const c = d.gpaTerms.find((x) => x.id === termId)?.courses.find((y) => y.id === cid);
                if (c) fn(c);
              });
              if (rerender) render();
            };
            row.querySelector('.gl-c-name')?.addEventListener('change', (e) => patchCourse((c) => { c.name = e.target.value.slice(0, 60); }));
            row.querySelector('.gl-c-credits')?.addEventListener('change', (e) => patchCourse((c) => { c.credits = Math.max(0.25, Number(e.target.value) || 1); }, true));
            row.querySelector('.gl-c-level')?.addEventListener('change', (e) => patchCourse((c) => { c.level = e.target.value; }, true));
            row.querySelector('.gl-c-grade')?.addEventListener('change', (e) => patchCourse((c) => { c.grade = e.target.value; }, true));
            row.querySelector('.gl-del-course')?.addEventListener('click', () => {
              studyData = studyDataService.update((d) => {
                const t = d.gpaTerms.find((x) => x.id === termId);
                if (t) t.courses = t.courses.filter((y) => y.id !== cid);
              });
              render();
            });
          });
        });
      } else {
        const updateFinal = (patch) => {
          studyData = studyDataService.update((d) => {
            d.finalCalc = { ...(d.finalCalc || {}), ...patch };
          });
          render();
        };
        const bindPair = (rangeSel, numSel, key) => {
          root.querySelector(rangeSel)?.addEventListener('input', (e) => updateFinal({ [key]: Number(e.target.value) }));
          root.querySelector(numSel)?.addEventListener('change', (e) => updateFinal({ [key]: Number(e.target.value) }));
        };
        bindPair('#gl-f-cur-r', '#gl-f-cur', 'currentGrade');
        bindPair('#gl-f-tgt-r', '#gl-f-tgt', 'targetGrade');
        bindPair('#gl-f-wt-r', '#gl-f-wt', 'finalWeight');
        root.querySelectorAll('[data-tgt-preset]').forEach((btn) => {
          btn.addEventListener('click', () => {
            soundEngine.playClick();
            updateFinal({ targetGrade: Number(btn.dataset.tgtPreset) });
          });
        });
      }
    };

    const unsub = studyDataService.subscribe((next, reason) => {
      studyData = next;
      if (reason === 'cloud-hydrate') {
        paperMode = Boolean(next.paperModes?.['grade-lab']);
        render();
      }
    });

    render();
    return () => unsub();
  }
};

export default AppManifest;
