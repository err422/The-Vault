/**
 * @fileoverview Upgraded Vault Notes Application for The Web Vault WebOS.
 *
 * Features:
 * - Split-pane Markdown & LaTeX Math editor (Write / Split / Preview modes)
 * - 100% client-side LaTeX math rendering ($...$ and $$...$$)
 * - One-click Study Templates (Cornell Notes, Lab Report, Essay Outline, Formula Sheet)
 * - 24-hour Ephemeral Share Codes (StudyShareService)
 * - Copy Rich Text for Google Docs / Word + Print / Save PDF export
 * - Per-app Light Paper reading mode toggle + VaultOS theme inheritance
 * - 300ms debounced autosave to VirtualFS (`/Documents/Notes/`)
 *
 * @module os/apps/NotesApp
 */

import virtualFS from '../core/VirtualFS.js';
import soundEngine from '../core/SoundEngine.js';
import { getUiIconSvg } from '../ui/IconRegistry.js';
import studyDataService from '../services/StudyDataService.js';
import { createStudyShare, fetchStudyShare, formatRemainingShareTime } from '../services/StudyShareService.js';
import {
  escapeHtml,
  renderMarkdownWithMath,
  copyRichText,
  printStudyDocument,
  injectStudyCommonStyles,
  showStudyToast
} from '../services/StudyExportService.js';

const NOTES_STYLE_ID = 'vault-notes-upgraded-styles';

const STUDY_TEMPLATES = {
  cornell: {
    name: 'Cornell Notes',
    fileBase: 'Cornell Notes',
    content: `# Cornell Notes — [Topic / Chapter]
**Course:** [Class Name]  
**Date:** ${new Date().toLocaleDateString()}

---

## Cues & Notes

| Key Questions & Cues | Main Lecture Notes & Examples |
| :--- | :--- |
| What is the core concept? | Summarize the central mechanism or argument in your own words. |
| Key formula / evidence | Example math: $a^2 + b^2 = c^2$ or cite primary evidence here. |
| Common misconception | Note what trips people up on exams. |

---

## Key Vocabulary
- **Term 1:** Concise definition
- **Term 2:** Concise definition

## 3-Sentence Summary
> Write a brief synthesis of the entire page in your own words after class.
`
  },
  lab: {
    name: 'Science Lab Report',
    fileBase: 'Lab Report',
    content: `# Lab Report: [Experiment Title]
**Course:** [Chemistry / Biology / Physics] · **Date:** ${new Date().toLocaleDateString()}

## 1. Purpose & Research Question
State what relationship or phenomenon this experiment investigates.

## 2. Hypothesis
If **[independent variable]** increases, then **[dependent variable]** will **[change]** because **[scientific reasoning]**.

## 3. Materials & Procedure
1. Measure initial mass/temperature with calibrated instruments.
2. Record 3 trials per condition to minimize random error.

## 4. Data Table

| Trial | Independent Var | Trial 1 | Trial 2 | Mean |
| :---: | :---: | :---: | :---: | :---: |
| 1 | 10 | 2.4 | 2.5 | 2.45 |
| 2 | 20 | 4.8 | 4.9 | 4.85 |

## 5. Calculations & Error Analysis
$$\\text{Percent Error} = \\frac{|\\text{Experimental} - \\text{Theoretical}|}{\\text{Theoretical}} \\times 100\\%$$

## 6. Conclusion
State whether the data supports or refutes your hypothesis and cite specific numerical results.
`
  },
  outline: {
    name: 'Essay Outline',
    fileBase: 'Essay Outline',
    content: `# Essay Outline: [Working Title]

## Introduction
- **Hook:** Opening observation, statistic, or historical context
- **Bridge:** Connect context to the prompt
- **Thesis Statement:** *Write a clear, defensible claim with 2–3 lines of reasoning.*

## Body Paragraph 1 — [Claim 1]
- **Topic Sentence:**
- **Evidence / Quote:**
- **Analysis:** Explain *how* and *why* this proves the thesis.

## Body Paragraph 2 — [Claim 2]
- **Topic Sentence:**
- **Evidence / Quote:**
- **Analysis:**

## Counterargument & Rebuttal
- **Opposing View:**
- **Rebuttal:**

## Conclusion
- Restate thesis freshly and state broader significance.
`
  },
  formula: {
    name: 'STEM Formula Sheet',
    fileBase: 'Formula Sheet',
    content: `# STEM Exam Formula Sheet

## Algebra & Calculus
- **Quadratic Formula:** $$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$
- **Derivative Power Rule:** $\\frac{d}{dx}(x^n) = n x^{n-1}$
- **Fundamental Theorem:** $$\\int_a^b f(x)\\,dx = F(b) - F(a)$$

## Physics Kinematics & Energy
- **Displacement:** $\\Delta x = v_0 t + \\frac{1}{2} a t^2$
- **Kinetic Energy:** $KE = \\frac{1}{2} m v^2$
- **Ohm's Law:** $V = I R$, Power $P = V I$

## Chemistry
- **Ideal Gas Law:** $P V = n R T$
- **Molarity:** $M = \\frac{\\text{mol solute}}{\\text{L solution}}$
`
  }
};

function injectNotesStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(NOTES_STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = NOTES_STYLE_ID;
  s.textContent = `
    .vn-layout { flex: 1; display: flex; min-height: 0; overflow: hidden; }
    .vn-sidebar {
      width: 224px;
      flex-shrink: 0;
      background: var(--st-sidebar);
      border-right: 1px solid var(--st-border);
      display: flex;
      flex-direction: column;
      padding: 11px;
      gap: 9px;
    }
    .vn-list { flex: 1; overflow-y: auto; display: flex; flex-direction: column; gap: 4px; }
    .vn-item {
      padding: 8px 10px;
      border-radius: 8px;
      cursor: pointer;
      border: 1px solid transparent;
      background: var(--st-surface);
      transition: background 140ms ease, border-color 140ms ease;
    }
    .vn-item:hover { background: var(--st-surface-2); }
    .vn-item.is-active { border-color: var(--st-accent); background: var(--st-accent-soft); }
    .vn-item-name { font-size: 12.5px; font-weight: 700; color: var(--st-text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .vn-item-date { font-size: 10.5px; color: var(--st-text-muted); margin-top: 2px; }
    .vn-pane { flex: 1; min-width: 0; display: flex; flex-direction: column; background: var(--st-bg); }
    .vn-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 8px 14px;
      border-bottom: 1px solid var(--st-border);
      background: var(--st-sidebar);
      flex-wrap: wrap;
    }
    .vn-work {
      flex: 1;
      min-height: 0;
      display: grid;
      grid-template-columns: 1fr;
      overflow: hidden;
    }
    .vn-work.is-split { grid-template-columns: 1fr 1fr; }
    .vn-editor {
      width: 100%;
      height: 100%;
      padding: 16px 18px;
      border: none;
      outline: none;
      resize: none;
      background: transparent;
      color: var(--st-text);
      font-family: var(--st-font-mono);
      font-size: 13px;
      line-height: 1.65;
    }
    .vn-preview {
      height: 100%;
      overflow-y: auto;
      padding: 16px 20px;
      border-left: 1px solid var(--st-border);
    }
    .vn-work:not(.is-split) .vn-preview { border-left: none; }
    .vn-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 5px 14px;
      border-top: 1px solid var(--st-border);
      background: var(--st-sidebar);
      font-size: 11px;
      color: var(--st-text-muted);
    }
    @media (max-width: 680px) {
      .vn-work.is-split { grid-template-columns: 1fr; grid-template-rows: 1fr 1fr; }
      .vn-preview { border-left: none; border-top: 1px solid var(--st-border); }
    }
  `;
  document.head.appendChild(s);
}

export const AppManifest = {
  id: 'notes',
  name: 'Vault Notes',
  icon: 'notes',
  category: 'Productivity',
  version: '3.0.0',
  singleton: false,
  defaultSize: { width: 880, height: 580 },
  minSize: { width: 480, height: 340 },
  menus: [
    {
      label: 'Note',
      items: [
        { label: 'New Note', action: 'note:new', shortcut: '⌘N' },
        { label: 'Save Note', action: 'note:save', shortcut: '⌘S' }
      ]
    }
  ],

  async mount(containerEl, context) {
    injectNotesStyles();

    const NOTES_DIR = '/Documents/Notes';
    await virtualFS.mkdir(NOTES_DIR);

    let notesList = [];
    let currentNotePath = context?.launchOptions?.filePath || null;
    let autosaveTimer = null;
    let viewMode = 'split'; // 'write' | 'split' | 'preview'
    let paperMode = studyDataService.getPaperMode('notes');

    containerEl.innerHTML = `
      <div class="vstudy-root notes-root ${paperMode ? 'is-paper' : ''}">
        <div class="vn-layout">
          <aside class="vn-sidebar notes-sidebar">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
              <span style="font-family:var(--st-font-display);font-size:14px;font-weight:800;">Vault Notes</span>
              <button type="button" id="notes-new-btn" class="vstudy-btn vstudy-btn--primary" title="Create New Note" style="padding:4px 9px;">+ New</button>
            </div>
            <input type="text" id="notes-search-input" class="vstudy-input" placeholder="Search notes..." style="padding:6px 9px;font-size:12px;">
            <select id="notes-template-select" class="vstudy-select" style="padding:6px 8px;font-size:12px;">
              <option value="">+ New from Study Template…</option>
              ${Object.entries(STUDY_TEMPLATES).map(([k, t]) => `<option value="${k}">${t.name}</option>`).join('')}
            </select>
            <div id="notes-items-list" class="vn-list"></div>
          </aside>

          <section class="vn-pane notes-editor-pane">
            <div class="vn-toolbar">
              <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:160px;">
                <button type="button" id="notes-mobile-back" class="notes-mobile-back vstudy-btn">&lsaquo; Notes</button>
                <input type="text" id="note-title-input" placeholder="Note Title" style="background:transparent;border:none;outline:none;font-family:var(--st-font-display);font-size:15.5px;font-weight:700;color:var(--st-text);flex:1;min-width:0;">
              </div>
              <div class="vstudy-actions">
                <div class="vstudy-tabs">
                  <button type="button" class="vstudy-tab" data-vmode="write">Write</button>
                  <button type="button" class="vstudy-tab is-active" data-vmode="split">Split</button>
                  <button type="button" class="vstudy-tab" data-vmode="preview">Preview</button>
                </div>
                <button type="button" class="vstudy-btn" id="note-share-btn" title="24-hour share code">Share 24h</button>
                <button type="button" class="vstudy-btn" id="note-copy-docs" title="Copy rich text for Google Docs / Word">Copy Docs</button>
                <button type="button" class="vstudy-btn" id="note-print-pdf" title="Print or Save PDF">Print PDF</button>
                <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="note-paper-btn">${paperMode ? 'Paper: On' : 'Paper'}</button>
                <span id="note-save-status" style="font-size:11px;font-weight:600;color:var(--st-ok);">Saved</span>
                <button type="button" id="note-delete-btn" title="Delete Note" class="vstudy-btn vstudy-btn--danger" style="padding:5px 7px;">${getUiIconSvg('trash', { size: 14 })}</button>
              </div>
            </div>

            <div class="vn-work is-split" id="vn-work">
              <textarea id="note-content-area" class="vn-editor" placeholder="Write in Markdown + LaTeX math ($a^2 + b^2 = c^2$ or $$\\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}$$)"></textarea>
              <div id="note-preview-pane" class="vn-preview vmd-preview"></div>
            </div>

            <footer class="vn-footer">
              <span id="note-word-count">0 words, 0 characters</span>
              <span>Markdown + LaTeX ($...$ / $$...$$)</span>
              <span id="note-path-display">/Documents/Notes</span>
            </footer>
          </section>
        </div>
      </div>
    `;

    const notesRoot = containerEl.querySelector('.notes-root');
    const mobileBackBtn = containerEl.querySelector('#notes-mobile-back');
    const itemsList = containerEl.querySelector('#notes-items-list');
    const titleInput = containerEl.querySelector('#note-title-input');
    const contentArea = containerEl.querySelector('#note-content-area');
    const previewPane = containerEl.querySelector('#note-preview-pane');
    const workArea = containerEl.querySelector('#vn-work');
    const saveStatus = containerEl.querySelector('#note-save-status');
    const wordCount = containerEl.querySelector('#note-word-count');
    const pathDisplay = containerEl.querySelector('#note-path-display');
    const searchInput = containerEl.querySelector('#notes-search-input');
    const templateSelect = containerEl.querySelector('#notes-template-select');
    const newBtn = containerEl.querySelector('#notes-new-btn');
    const deleteBtn = containerEl.querySelector('#note-delete-btn');
    const paperBtn = containerEl.querySelector('#note-paper-btn');
    const shareBtn = containerEl.querySelector('#note-share-btn');
    const copyDocsBtn = containerEl.querySelector('#note-copy-docs');
    const printPdfBtn = containerEl.querySelector('#note-print-pdf');

    mobileBackBtn?.addEventListener('click', () => {
      notesRoot?.classList.remove('notes-mobile-editing');
    });

    const updatePreview = () => {
      previewPane.innerHTML = renderMarkdownWithMath(contentArea.value || '');
    };

    const applyViewMode = (nextMode) => {
      viewMode = nextMode;
      containerEl.querySelectorAll('[data-vmode]').forEach((b) => {
        b.classList.toggle('is-active', b.dataset.vmode === viewMode);
      });
      workArea.classList.toggle('is-split', viewMode === 'split');
      contentArea.style.display = viewMode === 'preview' ? 'none' : 'block';
      previewPane.style.display = viewMode === 'write' ? 'none' : 'block';
      if (viewMode !== 'write') updatePreview();
    };

    containerEl.querySelectorAll('[data-vmode]').forEach((b) => {
      b.addEventListener('click', () => {
        soundEngine.playClick();
        applyViewMode(b.dataset.vmode);
      });
    });

    paperBtn.addEventListener('click', () => {
      paperMode = !paperMode;
      studyDataService.setPaperMode('notes', paperMode);
      notesRoot.classList.toggle('is-paper', paperMode);
      paperBtn.classList.toggle('is-on', paperMode);
      paperBtn.textContent = paperMode ? 'Paper: On' : 'Paper';
      soundEngine.playToggle(paperMode);
    });

    const updateWordCount = () => {
      const text = contentArea.value || '';
      const chars = text.length;
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      wordCount.textContent = `${words} word${words === 1 ? '' : 's'}, ${chars} char${chars === 1 ? '' : 's'}`;
    };

    const loadNotesList = async () => {
      try {
        const files = await virtualFS.list(NOTES_DIR);
        notesList = files.filter((f) => f.type === 'file');
      } catch {
        notesList = [];
      }
      renderNotesList();
    };

    const renderNotesList = () => {
      itemsList.innerHTML = '';
      const query = (searchInput.value || '').toLowerCase();
      const filtered = notesList.filter((n) => n.name.toLowerCase().includes(query));

      if (filtered.length === 0) {
        itemsList.innerHTML = '<div style="color:var(--st-text-muted);font-size:12px;text-align:center;padding:20px 0;">No notes found</div>';
        return;
      }

      for (const note of filtered) {
        const el = document.createElement('div');
        el.className = `vn-item${note.path === currentNotePath ? ' is-active' : ''}`;
        const nameClean = note.name.replace(/\.(md|txt)$/, '');
        const dateStr = note.mtime ? new Date(note.mtime).toLocaleDateString() : '';

        const titleDiv = document.createElement('div');
        titleDiv.className = 'vn-item-name';
        titleDiv.textContent = nameClean;

        const dateDiv = document.createElement('div');
        dateDiv.className = 'vn-item-date';
        dateDiv.textContent = dateStr;

        el.append(titleDiv, dateDiv);
        el.addEventListener('click', () => {
          notesRoot?.classList.add('notes-mobile-editing');
          openNote(note.path);
        });
        itemsList.appendChild(el);
      }
    };

    const openNote = async (path) => {
      currentNotePath = path;
      try {
        const content = await virtualFS.readFile(path);
        const fileName = path.split('/').pop();
        titleInput.value = fileName.replace(/\.(md|txt)$/, '');
        contentArea.value = content;
        pathDisplay.textContent = path;
        saveStatus.textContent = 'Saved';
        saveStatus.style.color = 'var(--st-ok)';
        updateWordCount();
        updatePreview();
        renderNotesList();
      } catch (err) {
        console.error('[NotesApp] Failed to read note:', err);
      }
    };

    const createUniqueNote = async (baseName, initialContent) => {
      const safeBase = String(baseName || 'Untitled').replace(/[\\/:*?"<>|]/g, '').trim() || 'Untitled';
      let counter = 0;
      let candidate = `${NOTES_DIR}/${safeBase}.md`;
      while (await virtualFS.stat(candidate)) {
        counter++;
        candidate = `${NOTES_DIR}/${safeBase} ${counter}.md`;
      }
      await virtualFS.writeFile(candidate, initialContent, 'text/markdown');
      await loadNotesList();
      notesRoot?.classList.add('notes-mobile-editing');
      await openNote(candidate);
      return candidate;
    };

    const saveCurrentNote = async () => {
      if (!currentNotePath && !titleInput.value.trim()) return;

      saveStatus.textContent = 'Saving...';
      saveStatus.style.color = 'var(--st-warn)';

      const title = titleInput.value.trim().replace(/[\\/:*?"<>|]/g, '') || 'Untitled Note';
      const ext = currentNotePath && currentNotePath.endsWith('.txt') ? '.txt' : '.md';
      const targetPath = `${NOTES_DIR}/${title}${ext}`;

      try {
        if (currentNotePath && currentNotePath !== targetPath) {
          await virtualFS.remove(currentNotePath);
        }
        await virtualFS.writeFile(targetPath, contentArea.value, 'text/markdown');
        currentNotePath = targetPath;
        pathDisplay.textContent = targetPath;
        saveStatus.textContent = 'Saved';
        saveStatus.style.color = 'var(--st-ok)';
        await loadNotesList();
      } catch {
        saveStatus.textContent = 'Save Error';
        saveStatus.style.color = 'var(--st-bad)';
      }
    };

    const scheduleAutosave = () => {
      saveStatus.textContent = 'Unsaved';
      saveStatus.style.color = 'var(--st-warn)';
      if (autosaveTimer) clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(saveCurrentNote, 300);
      updateWordCount();
      if (viewMode !== 'write') updatePreview();
    };

    contentArea.addEventListener('input', scheduleAutosave);
    titleInput.addEventListener('input', scheduleAutosave);
    searchInput.addEventListener('input', renderNotesList);

    newBtn.addEventListener('click', async () => {
      await createUniqueNote('Untitled Note', '# Untitled Note\n\n');
    });

    templateSelect.addEventListener('change', async () => {
      const key = templateSelect.value;
      if (!key || !STUDY_TEMPLATES[key]) return;
      const tpl = STUDY_TEMPLATES[key];
      templateSelect.value = '';
      soundEngine.playClick();
      await createUniqueNote(tpl.fileBase, tpl.content);
      showStudyToast(notesRoot, `Created "${tpl.name}" note`);
    });

    copyDocsBtn.addEventListener('click', async () => {
      const html = `<h1>${escapeHtml(titleInput.value || 'Note')}</h1>${renderMarkdownWithMath(contentArea.value || '')}`;
      const ok = await copyRichText(html, contentArea.value || '');
      showStudyToast(notesRoot, ok ? 'Copied formatted note for Docs/Word' : 'Clipboard copy unavailable');
    });

    printPdfBtn.addEventListener('click', () => {
      printStudyDocument({
        title: titleInput.value || 'Vault Note',
        subtitle: new Date().toLocaleDateString(),
        html: renderMarkdownWithMath(contentArea.value || '')
      });
    });

    shareBtn.addEventListener('click', () => {
      const modalBg = document.createElement('div');
      modalBg.className = 'vstudy-modal-bg';
      modalBg.innerHTML = `
        <div class="vstudy-modal" role="dialog" aria-modal="true">
          <h3>24-Hour Note Share Code</h3>
          <p style="margin:0;font-size:12.5px;color:var(--st-text-2);">
            Share codes automatically expire after 24 hours so shared notes stay lightweight in Firebase.
          </p>
          <div class="vstudy-card" style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:700;font-size:13px;">Share "${escapeHtml(titleInput.value || 'Current Note')}"</div>
            <div id="vn-share-out" style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vn-gen-code">Generate 24h Code</button>
            </div>
          </div>
          <div class="vstudy-card" style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:700;font-size:13px;">Import Shared Note by Code</div>
            <div style="display:flex;gap:8px;">
              <input type="text" id="vn-code-in" class="vstudy-input" maxlength="8" placeholder="6-char code" style="text-transform:uppercase;font-family:var(--st-font-mono);letter-spacing:0.1em;">
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vn-imp-code">Import</button>
            </div>
            <div id="vn-share-msg" style="font-size:12px;color:var(--st-text-2);"></div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="vstudy-btn" id="vn-share-close">Done</button>
          </div>
        </div>
      `;
      notesRoot.appendChild(modalBg);

      modalBg.querySelector('#vn-share-close').addEventListener('click', () => modalBg.remove());
      modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.remove(); });
      const msgEl = modalBg.querySelector('#vn-share-msg');

      modalBg.querySelector('#vn-gen-code').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        btn.disabled = true;
        btn.textContent = 'Creating...';
        try {
          const title = titleInput.value.trim() || 'Shared Note';
          const res = await createStudyShare('note', title, {
            title,
            content: contentArea.value || ''
          });
          const out = modalBg.querySelector('#vn-share-out');
          out.innerHTML = `
            <code style="font-family:var(--st-font-mono);font-size:18px;font-weight:800;letter-spacing:0.14em;padding:5px 11px;border-radius:8px;background:var(--st-accent-soft);color:var(--st-accent);">${escapeHtml(res.code)}</code>
            <button type="button" class="vstudy-btn" id="vn-copy-code">Copy</button>
            <span style="font-size:11px;color:var(--st-text-2);">${res.cloud ? formatRemainingShareTime(res.expiresAt) : 'Local device only (sign in to share online)'}</span>
          `;
          out.querySelector('#vn-copy-code')?.addEventListener('click', () => {
            navigator.clipboard?.writeText(res.code).catch(() => {});
            showStudyToast(notesRoot, `Copied code ${res.code}`);
          });
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Generate 24h Code';
          msgEl.textContent = err?.message || 'Could not generate share code.';
          msgEl.style.color = 'var(--st-bad)';
        }
      });

      modalBg.querySelector('#vn-imp-code').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        const rawCode = modalBg.querySelector('#vn-code-in').value;
        btn.disabled = true;
        btn.textContent = 'Loading...';
        try {
          const shared = await fetchStudyShare(rawCode, 'note');
          const title = shared.data?.title || shared.title || 'Shared Note';
          const body = String(shared.data?.content ?? '');
          modalBg.remove();
          await createUniqueNote(title, body);
          showStudyToast(notesRoot, `Imported shared note "${title}"`);
        } catch (err) {
          btn.disabled = false;
          btn.textContent = 'Import';
          msgEl.textContent = err?.message || 'Share code lookup failed.';
          msgEl.style.color = 'var(--st-bad)';
        }
      });
    });

    deleteBtn.addEventListener('click', async () => {
      if (!currentNotePath) return;
      await virtualFS.remove(currentNotePath);
      currentNotePath = null;
      titleInput.value = '';
      contentArea.value = '';
      updateWordCount();
      updatePreview();
      await loadNotesList();
      if (notesList.length > 0) openNote(notesList[0].path);
      showStudyToast(notesRoot, 'Note deleted');
    });

    await loadNotesList();
    if (currentNotePath) {
      await openNote(currentNotePath);
    } else if (notesList.length > 0) {
      await openNote(notesList[0].path);
    } else {
      await createUniqueNote('Welcome Study Note', STUDY_TEMPLATES.cornell.content);
    }
    applyViewMode('split');
  }
};

export default AppManifest;
