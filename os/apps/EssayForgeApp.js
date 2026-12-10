/**
 * ============================================================================
 *  EssayForgeApp.js — MLA / APA / Chicago Citation Builder & Essay Outliner
 * ============================================================================
 *  100% client-side, offline-ready writing studio:
 *   - Essay Outliner with section notes, drafts, live word goal progress,
 *     reading time, sentence stats, and Flesch-Kincaid grade level
 *   - Citation Studio supporting MLA 9, APA 7, and Chicago 17 for Websites,
 *     Books, Journals, and Videos with alphabetized bibliography
 *   - Copy Rich Text (preserves italics & hanging indents in Google Docs/Word)
 *   - Print / Save PDF & per-app Light Paper reading toggle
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

const STYLE_ID = 'vault-essayforge-styles';

function injectStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .ef-layout { flex: 1; display: flex; min-height: 0; overflow: hidden; }
    .ef-sidebar {
      width: 224px;
      flex-shrink: 0;
      background: var(--st-sidebar);
      border-right: 1px solid var(--st-border);
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow-y: auto;
    }
    .ef-main {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .ef-stats-row {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 8px;
    }
    .ef-stat {
      background: var(--st-surface);
      border: 1px solid var(--st-border);
      border-radius: 10px;
      padding: 9px 11px;
    }
    .ef-stat-lbl { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--st-text-muted); }
    .ef-stat-val { font-family: var(--st-font-display); font-size: 18px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .ef-bib-item {
      padding: 10px 12px 10px 34px;
      text-indent: -22px;
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 13.5px;
      line-height: 1.55;
      border-radius: 9px;
      border: 1px solid var(--st-border);
      background: var(--st-surface);
    }
    @media (max-width: 760px) {
      .ef-layout { flex-direction: column; }
      .ef-sidebar { width: 100%; max-height: 135px; border-right: none; border-bottom: 1px solid var(--st-border); }
      .ef-stats-row { grid-template-columns: repeat(2, 1fr); }
    }
  `;
  document.head.appendChild(s);
}

// ── Client-Side Readability & Flesch-Kincaid Engine ────────────────────────

function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const cleaned = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
  const groups = cleaned.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function analyzeReadability(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) {
    return { words: 0, chars: 0, sentences: 0, avgSentence: 0, readMin: 0, fkGrade: 0 };
  }
  const wordList = trimmed.split(/\s+/).filter(Boolean);
  const words = wordList.length;
  const chars = trimmed.length;
  const sentences = Math.max(1, (trimmed.match(/[.!?]+(?=\s|$)/g) || []).length);
  const syllables = wordList.reduce((acc, w) => acc + countSyllables(w), 0);
  const fkGrade = Math.max(0, 0.39 * (words / sentences) + 11.8 * (syllables / Math.max(1, words)) - 15.59);
  return {
    words,
    chars,
    sentences,
    avgSentence: words / sentences,
    readMin: Math.max(1, Math.ceil(words / 220)),
    fkGrade
  };
}

// ── MLA 9 / APA 7 / Chicago 17 Formatter ───────────────────────────────────

function formatCitationHtml(style, sourceType, f) {
  const last = String(f.authorLast || '').trim();
  const first = String(f.authorFirst || '').trim();
  const title = String(f.title || '').trim() || 'Untitled Source';
  const container = String(f.container || '').trim();
  const publisher = String(f.publisher || '').trim();
  const year = String(f.year || '').trim() || 'n.d.';
  const pages = String(f.pages || '').trim();
  const url = String(f.url || '').trim();
  const accessDate = String(f.accessDate || '').trim();

  const esc = escapeHtml;
  const initial = first ? `${first[0].toUpperCase()}.` : '';

  if (style === 'apa') {
    const author = last ? `${esc(last)}${initial ? `, ${esc(initial)}` : ''}` : '';
    const lead = author ? `${author} (${esc(year)}). ` : '';
    if (sourceType === 'book') {
      return `${lead}<em>${esc(title)}</em>.${publisher ? ` ${esc(publisher)}.` : ''}${url ? ` ${esc(url)}` : ''}`;
    }
    if (sourceType === 'journal') {
      return `${lead}${esc(title)}.${container ? ` <em>${esc(container)}</em>` : ''}${pages ? `, ${esc(pages)}` : ''}.${url ? ` ${esc(url)}` : ''}`;
    }
    if (sourceType === 'video') {
      return `${lead}<em>${esc(title)}</em> [Video].${container ? ` ${esc(container)}.` : ''}${url ? ` ${esc(url)}` : ''}`;
    }
    return `${lead}${esc(title)}.${container ? ` <em>${esc(container)}</em>.` : ''}${url ? ` ${esc(url)}` : ''}`;
  }

  if (style === 'chicago') {
    const author = last ? `${esc(last)}${first ? `, ${esc(first)}` : ''}. ` : '';
    if (sourceType === 'book') {
      return `${author}<em>${esc(title)}</em>.${publisher ? ` ${esc(publisher)},` : ''} ${esc(year)}.${url ? ` ${esc(url)}.` : ''}`;
    }
    if (sourceType === 'journal') {
      return `${author}“${esc(title)}.”${container ? ` <em>${esc(container)}</em>` : ''} (${esc(year)})${pages ? `: ${esc(pages)}` : ''}.${url ? ` ${esc(url)}.` : ''}`;
    }
    return `${author}“${esc(title)}.”${container ? ` <em>${esc(container)}</em>.` : ''} ${esc(year)}.${url ? ` ${esc(url)}.` : ''}`;
  }

  // Default: MLA 9
  const author = last ? `${esc(last)}${first ? `, ${esc(first)}` : ''}. ` : '';
  if (sourceType === 'book') {
    return `${author}<em>${esc(title)}</em>.${publisher ? ` ${esc(publisher)},` : ''} ${esc(year)}.`;
  }
  if (sourceType === 'journal') {
    return `${author}“${esc(title)}.”${container ? ` <em>${esc(container)}</em>,` : ''} ${esc(year)}${pages ? `, pp. ${esc(pages)}` : ''}.${url ? ` ${esc(url)}.` : ''}`;
  }
  return `${author}“${esc(title)}.”${container ? ` <em>${esc(container)}</em>,` : ''}${publisher ? ` ${esc(publisher)},` : ''} ${esc(year)}${url ? `, ${esc(url)}` : ''}.${accessDate ? ` Accessed ${esc(accessDate)}.` : ''}`;
}

export const AppManifest = {
  id: 'essay-forge',
  name: 'EssayForge',
  icon: 'essay-forge',
  category: 'Education',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 960, height: 640 },
  minSize: { width: 620, height: 440 },

  mount(containerEl) {
    injectStyles();

    let studyData = studyDataService.getData();
    let activeEssayId = studyData.essays[0]?.id || null;
    let tab = 'outline'; // 'outline' | 'citations'
    let paperMode = studyDataService.getPaperMode('essay-forge');

    // Citation builder draft state
    let citStyle = 'mla';
    let citType = 'website';
    let citFields = {
      authorLast: '', authorFirst: '', title: '', container: '',
      publisher: '', year: String(new Date().getFullYear()), pages: '', url: '',
      accessDate: new Date().toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
    };

    const root = document.createElement('div');
    root.className = `vstudy-root${paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const getActiveEssay = () => {
      const list = studyData.essays || [];
      let found = list.find((e) => e.id === activeEssayId);
      if (!found && list.length > 0) {
        activeEssayId = list[0].id;
        found = list[0];
      }
      return found || null;
    };

    const buildEssayExportHtml = (essay) => {
      const bodyHtml = (essay.sections || [])
        .map((s) => `<h2>${escapeHtml(s.heading)}</h2>${s.draft.trim() ? s.draft.trim().split(/\n\n+/).map((p) => `<p>${escapeHtml(p)}</p>`).join('') : `<p><em>${escapeHtml(s.notes || '(Draft pending)')}</em></p>`}`)
        .join('');
      const cits = (essay.citations || []).slice().sort((a, b) =>
        (a.fields?.authorLast || a.fields?.title || '').localeCompare(b.fields?.authorLast || b.fields?.title || '')
      );
      const bibHtml = cits.length > 0
        ? `<h2>${citStyle === 'apa' ? 'References' : citStyle === 'chicago' ? 'Bibliography' : 'Works Cited'}</h2>${cits.map((c) => `<p class="vbib-item">${formatCitationHtml(c.style, c.sourceType, c.fields || {})}</p>`).join('')}`
        : '';
      return `<h1>${escapeHtml(essay.title)}</h1>${bodyHtml}${bibHtml}`;
    };

    const renderOutlineTab = (essay) => {
      const fullDraft = (essay.sections || []).map((s) => s.draft || '').join('\n\n');
      const stats = analyzeReadability(fullDraft);
      const pct = Math.min(100, Math.round((stats.words / Math.max(1, essay.wordGoal || 800)) * 100));

      return `
        <div class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:grid;grid-template-columns:1fr 140px auto;gap:10px;align-items:end;">
            <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
              ESSAY TITLE
              <input type="text" id="ef-essay-title" class="vstudy-input" value="${escapeHtml(essay.title)}" style="margin-top:4px;font-weight:700;">
            </label>
            <label style="font-size:11px;font-weight:700;color:var(--st-text-muted);">
              WORD GOAL
              <input type="number" id="ef-word-goal" class="vstudy-input" min="50" max="25000" step="50" value="${essay.wordGoal || 800}" style="margin-top:4px;">
            </label>
            <button type="button" class="vstudy-btn vstudy-btn--primary" id="ef-add-sec">+ Section</button>
          </div>
          <div style="display:flex;align-items:center;gap:10px;">
            <div style="flex:1;height:7px;border-radius:99px;background:var(--st-border);overflow:hidden;">
              <div style="width:${pct}%;height:100%;background:${pct >= 100 ? 'var(--st-ok)' : 'var(--st-accent)'};transition:width 200ms ease;"></div>
            </div>
            <span class="vstudy-badge ${pct >= 100 ? 'vstudy-badge--ok' : 'vstudy-badge--info'}">${stats.words} / ${essay.wordGoal} words (${pct}%)</span>
          </div>
        </div>

        <section class="ef-stats-row">
          <div class="ef-stat"><div class="ef-stat-lbl">Words</div><div class="ef-stat-val">${stats.words}</div></div>
          <div class="ef-stat"><div class="ef-stat-lbl">Sentences</div><div class="ef-stat-val">${stats.sentences}</div></div>
          <div class="ef-stat"><div class="ef-stat-lbl">Avg Words/Sent</div><div class="ef-stat-val">${stats.avgSentence.toFixed(1)}</div></div>
          <div class="ef-stat"><div class="ef-stat-lbl">Read Time</div><div class="ef-stat-val">${stats.readMin}m</div></div>
          <div class="ef-stat"><div class="ef-stat-lbl">FK Grade Level</div><div class="ef-stat-val" style="color:var(--st-accent);">${stats.words >= 15 ? stats.fkGrade.toFixed(1) : '—'}</div></div>
        </section>

        <div style="display:flex;flex-direction:column;gap:12px;">
          ${(essay.sections || []).map((sec, idx) => {
            const secWords = (sec.draft || '').trim() ? sec.draft.trim().split(/\s+/).length : 0;
            return `
              <section class="vstudy-card" data-sec-id="${escapeHtml(sec.id)}" style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;align-items:center;gap:8px;">
                  <span style="font-size:11px;font-weight:800;color:var(--st-accent);">${idx + 1}.</span>
                  <input type="text" class="vstudy-input ef-sec-head" value="${escapeHtml(sec.heading)}" style="font-weight:700;">
                  <span style="font-size:11px;color:var(--st-text-muted);white-space:nowrap;">${secWords}w</span>
                  <button type="button" class="vstudy-btn vstudy-btn--danger ef-del-sec" style="padding:5px 9px;">×</button>
                </div>
                <input type="text" class="vstudy-input ef-sec-notes" placeholder="Outline notes / evidence cue..." value="${escapeHtml(sec.notes || '')}" style="font-size:12px;color:var(--st-text-2);">
                <textarea class="vstudy-textarea ef-sec-draft" rows="4" placeholder="Write this paragraph draft here...">${escapeHtml(sec.draft || '')}</textarea>
              </section>
            `;
          }).join('')}
        </div>
      `;
    };

    const renderCitationsTab = (essay) => {
      const previewHtml = formatCitationHtml(citStyle, citType, citFields);
      const sorted = (essay.citations || []).slice().sort((a, b) =>
        (a.fields?.authorLast || a.fields?.title || '').localeCompare(b.fields?.authorLast || b.fields?.title || '')
      );

      return `
        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:12px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span style="font-size:11.5px;font-weight:700;color:var(--st-text-muted);">FORMAT:</span>
              <div class="vstudy-tabs">
                ${[['mla', 'MLA 9'], ['apa', 'APA 7'], ['chicago', 'Chicago 17']].map(([id, lbl]) =>
                  `<button type="button" class="vstudy-tab ${citStyle === id ? 'is-active' : ''}" data-cstyle="${id}">${lbl}</button>`
                ).join('')}
              </div>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <span style="font-size:11.5px;font-weight:700;color:var(--st-text-muted);">SOURCE:</span>
              <div class="vstudy-tabs">
                ${[['website', 'Website'], ['book', 'Book'], ['journal', 'Journal'], ['video', 'Video']].map(([id, lbl]) =>
                  `<button type="button" class="vstudy-tab ${citType === id ? 'is-active' : ''}" data-ctype="${id}">${lbl}</button>`
                ).join('')}
              </div>
            </div>
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px;">
            <input type="text" class="vstudy-input ef-cf" data-cf="authorLast" placeholder="Author Last Name" value="${escapeHtml(citFields.authorLast)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="authorFirst" placeholder="Author First Name" value="${escapeHtml(citFields.authorFirst)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="title" placeholder="Article / Book / Video Title" value="${escapeHtml(citFields.title)}" style="grid-column:span 2;">
            <input type="text" class="vstudy-input ef-cf" data-cf="container" placeholder="${citType === 'journal' ? 'Journal Name' : citType === 'video' ? 'Platform (e.g. YouTube)' : 'Website / Container Name'}" value="${escapeHtml(citFields.container)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="publisher" placeholder="Publisher / Organization" value="${escapeHtml(citFields.publisher)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="year" placeholder="Year (e.g. 2025)" value="${escapeHtml(citFields.year)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="pages" placeholder="Pages (e.g. 42-58)" value="${escapeHtml(citFields.pages)}">
            <input type="text" class="vstudy-input ef-cf" data-cf="url" placeholder="URL or DOI" value="${escapeHtml(citFields.url)}" style="grid-column:span 2;">
          </div>

          <div class="ef-bib-item" id="ef-cit-preview">${previewHtml}</div>

          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="vstudy-btn" id="ef-copy-single-cit">Copy Citation</button>
            <button type="button" class="vstudy-btn vstudy-btn--primary" id="ef-add-cit">+ Add to Bibliography</button>
          </div>
        </section>

        <section class="vstudy-card" style="display:flex;flex-direction:column;gap:10px;">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
            <div style="font-weight:700;font-size:15px;">Saved Bibliography (${sorted.length} sources — Alphabetized)</div>
            ${sorted.length > 0 ? `<button type="button" class="vstudy-btn" id="ef-copy-all-bib">Copy Bibliography for Docs/Word</button>` : ''}
          </div>
          ${sorted.length === 0 ? `<div style="font-size:12.5px;color:var(--st-text-muted);padding:12px 0;">No citations saved for this essay yet. Build one above and click "+ Add to Bibliography".</div>` : sorted.map((c) => `
            <div style="display:flex;gap:8px;align-items:start;">
              <div class="ef-bib-item" style="flex:1;">
                <span class="vstudy-badge vstudy-badge--info" style="margin-right:6px;text-indent:0;">${c.style.toUpperCase()}</span>
                ${formatCitationHtml(c.style, c.sourceType, c.fields || {})}
              </div>
              <button type="button" class="vstudy-btn vstudy-btn--danger ef-del-cit" data-cid="${escapeHtml(c.id)}">×</button>
            </div>
          `).join('')}
        </section>
      `;
    };

    const render = () => {
      const essay = getActiveEssay();
      root.classList.toggle('is-paper', paperMode);

      root.innerHTML = `
        <header class="vstudy-topbar">
          <div class="vstudy-brand">
            <h1 class="vstudy-title">EssayForge</h1>
            <div class="vstudy-tabs">
              <button type="button" class="vstudy-tab ${tab === 'outline' ? 'is-active' : ''}" data-tab="outline">Essay Outliner</button>
              <button type="button" class="vstudy-tab ${tab === 'citations' ? 'is-active' : ''}" data-tab="citations">Citation Studio</button>
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn" id="ef-copy-docs">Copy Docs</button>
            <button type="button" class="vstudy-btn" id="ef-print-pdf">Print PDF</button>
            <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="ef-paper-btn">${paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>

        <div class="ef-layout">
          <aside class="ef-sidebar">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--st-text-muted);">Essays (${studyData.essays.length})</span>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="ef-new-essay" style="padding:4px 8px;font-size:11px;">+ New</button>
            </div>
            ${studyData.essays.map((e) => {
              const wCount = (e.sections || []).map((s) => s.draft || '').join(' ').trim().split(/\s+/).filter(Boolean).length;
              return `<button type="button" class="vstudy-btn ${e.id === essay?.id ? 'vstudy-btn--primary' : ''}" data-essay-id="${escapeHtml(e.id)}" style="width:100%;justify-content:space-between;text-align:left;padding:8px 10px;">
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(e.title)}</span>
                <span style="font-size:10.5px;opacity:0.8;">${wCount}w</span>
              </button>`;
            }).join('')}
          </aside>
          <main class="ef-main">
            ${essay ? (tab === 'outline' ? renderOutlineTab(essay) : renderCitationsTab(essay)) : '<div class="vstudy-card">Create an essay project to get started.</div>'}
          </main>
        </div>
      `;

      root.querySelectorAll('[data-tab]').forEach((b) => {
        b.addEventListener('click', () => { tab = b.dataset.tab; soundEngine.playClick(); render(); });
      });

      root.querySelector('#ef-paper-btn')?.addEventListener('click', () => {
        paperMode = !paperMode;
        studyDataService.setPaperMode('essay-forge', paperMode);
        soundEngine.playToggle(paperMode);
        render();
      });

      root.querySelector('#ef-new-essay')?.addEventListener('click', () => {
        const id = studyDataService.makeId('essay');
        studyData = studyDataService.update((d) => {
          d.essays.unshift({
            id,
            title: `Essay Project ${d.essays.length + 1}`,
            wordGoal: 800,
            updatedAt: Date.now(),
            sections: [
              { id: studyDataService.makeId('sec'), heading: 'Introduction & Thesis', notes: 'Hook + thesis statement', draft: '' },
              { id: studyDataService.makeId('sec'), heading: 'Body Paragraph 1', notes: 'Claim + evidence + analysis', draft: '' },
              { id: studyDataService.makeId('sec'), heading: 'Conclusion', notes: 'Synthesis & takeaway', draft: '' }
            ],
            citations: []
          });
        });
        activeEssayId = id;
        render();
      });

      root.querySelectorAll('[data-essay-id]').forEach((b) => {
        b.addEventListener('click', () => { activeEssayId = b.dataset.essayId; render(); });
      });

      root.querySelector('#ef-copy-docs')?.addEventListener('click', async () => {
        if (!essay) return;
        const ok = await copyRichText(buildEssayExportHtml(essay), essay.title);
        showStudyToast(root, ok ? 'Copied formatted essay + bibliography for Docs/Word' : 'Copy unavailable');
      });

      root.querySelector('#ef-print-pdf')?.addEventListener('click', () => {
        if (!essay) return;
        printStudyDocument({
          title: essay.title,
          subtitle: `EssayForge · ${new Date().toLocaleDateString()}`,
          html: buildEssayExportHtml(essay)
        });
      });

      if (essay && tab === 'outline') {
        root.querySelector('#ef-essay-title')?.addEventListener('change', (e) => {
          studyData = studyDataService.update((d) => {
            const target = d.essays.find((x) => x.id === essay.id);
            if (target) target.title = e.target.value.trim().slice(0, 96) || 'Untitled Essay';
          });
          render();
        });
        root.querySelector('#ef-word-goal')?.addEventListener('change', (e) => {
          studyData = studyDataService.update((d) => {
            const target = d.essays.find((x) => x.id === essay.id);
            if (target) target.wordGoal = Math.max(50, Math.round(Number(e.target.value) || 800));
          });
          render();
        });
        root.querySelector('#ef-add-sec')?.addEventListener('click', () => {
          studyData = studyDataService.update((d) => {
            const target = d.essays.find((x) => x.id === essay.id);
            target?.sections.push({
              id: studyDataService.makeId('sec'),
              heading: `Body Paragraph ${target.sections.length}`,
              notes: '',
              draft: ''
            });
          });
          render();
        });
        root.querySelectorAll('[data-sec-id]').forEach((el) => {
          const sid = el.dataset.secId;
          el.querySelector('.ef-sec-head')?.addEventListener('change', (e) => {
            studyData = studyDataService.update((d) => {
              const s = d.essays.find((x) => x.id === essay.id)?.sections.find((y) => y.id === sid);
              if (s) s.heading = e.target.value.slice(0, 80);
            });
          });
          el.querySelector('.ef-sec-notes')?.addEventListener('change', (e) => {
            studyData = studyDataService.update((d) => {
              const s = d.essays.find((x) => x.id === essay.id)?.sections.find((y) => y.id === sid);
              if (s) s.notes = e.target.value.slice(0, 1000);
            });
          });
          let draftTimer = null;
          el.querySelector('.ef-sec-draft')?.addEventListener('input', (e) => {
            const val = e.target.value;
            if (draftTimer) clearTimeout(draftTimer);
            draftTimer = setTimeout(() => {
              studyData = studyDataService.update((d) => {
                const s = d.essays.find((x) => x.id === essay.id)?.sections.find((y) => y.id === sid);
                if (s) s.draft = val;
              });
              // Live update stats without losing textarea focus
              const full = (getActiveEssay()?.sections || []).map((s) => s.draft || '').join('\n\n');
              const st = analyzeReadability(full);
              const vals = root.querySelectorAll('.ef-stat-val');
              if (vals.length >= 5) {
                vals[0].textContent = String(st.words);
                vals[1].textContent = String(st.sentences);
                vals[2].textContent = st.avgSentence.toFixed(1);
                vals[3].textContent = `${st.readMin}m`;
                vals[4].textContent = st.words >= 15 ? st.fkGrade.toFixed(1) : '—';
              }
            }, 220);
          });
          el.querySelector('.ef-del-sec')?.addEventListener('click', () => {
            studyData = studyDataService.update((d) => {
              const target = d.essays.find((x) => x.id === essay.id);
              if (target) target.sections = target.sections.filter((y) => y.id !== sid);
            });
            render();
          });
        });
      }

      if (essay && tab === 'citations') {
        root.querySelectorAll('[data-cstyle]').forEach((b) => {
          b.addEventListener('click', () => { citStyle = b.dataset.cstyle; render(); });
        });
        root.querySelectorAll('[data-ctype]').forEach((b) => {
          b.addEventListener('click', () => { citType = b.dataset.ctype; render(); });
        });
        root.querySelectorAll('.ef-cf').forEach((inp) => {
          inp.addEventListener('input', (e) => {
            citFields[inp.dataset.cf] = e.target.value;
            const prev = root.querySelector('#ef-cit-preview');
            if (prev) prev.innerHTML = formatCitationHtml(citStyle, citType, citFields);
          });
        });
        root.querySelector('#ef-copy-single-cit')?.addEventListener('click', async () => {
          const html = `<p class="vbib-item">${formatCitationHtml(citStyle, citType, citFields)}</p>`;
          const ok = await copyRichText(html);
          showStudyToast(root, ok ? 'Copied formatted citation' : 'Copy unavailable');
        });
        root.querySelector('#ef-add-cit')?.addEventListener('click', () => {
          if (!citFields.title.trim()) {
            showStudyToast(root, 'Enter a source title first.');
            return;
          }
          studyData = studyDataService.update((d) => {
            const target = d.essays.find((x) => x.id === essay.id);
            target?.citations.push({
              id: studyDataService.makeId('cit'),
              style: citStyle,
              sourceType: citType,
              fields: { ...citFields }
            });
          });
          citFields = { ...citFields, authorLast: '', authorFirst: '', title: '', pages: '', url: '' };
          soundEngine.playClick();
          render();
          showStudyToast(root, 'Added citation to bibliography');
        });
        root.querySelector('#ef-copy-all-bib')?.addEventListener('click', async () => {
          const sorted = (essay.citations || []).slice().sort((a, b) =>
            (a.fields?.authorLast || a.fields?.title || '').localeCompare(b.fields?.authorLast || b.fields?.title || '')
          );
          const html = sorted.map((c) => `<p class="vbib-item">${formatCitationHtml(c.style, c.sourceType, c.fields || {})}</p>`).join('');
          const ok = await copyRichText(html);
          showStudyToast(root, ok ? 'Copied hanging-indent bibliography for Docs/Word' : 'Copy unavailable');
        });
        root.querySelectorAll('.ef-del-cit').forEach((b) => {
          b.addEventListener('click', () => {
            const cid = b.dataset.cid;
            studyData = studyDataService.update((d) => {
              const target = d.essays.find((x) => x.id === essay.id);
              if (target) target.citations = target.citations.filter((x) => x.id !== cid);
            });
            render();
          });
        });
      }
    };

    const unsub = studyDataService.subscribe((next, reason) => {
      studyData = next;
      if (reason === 'cloud-hydrate') {
        paperMode = Boolean(next.paperModes?.['essay-forge']);
        render();
      }
    });

    render();
    return () => unsub();
  }
};

export default AppManifest;
