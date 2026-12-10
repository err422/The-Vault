/**
 * ============================================================================
 *  VaultCardsApp.js — Flashcards & Spaced Repetition Studio
 * ============================================================================
 *  100% client-side, offline-ready study app with:
 *   - Preloaded starter decks (AP Core Terms, SAT Vocab, Periodic Elements)
 *   - Flip Cards with 5-box Leitner spaced repetition mastery
 *   - Multiple-Choice Quiz, Timed Match Grid, and Written Recall modes
 *   - Paste-Import from Quizlet (Tab) or CSV / custom delimiter
 *   - 24-Hour Ephemeral Share Codes (StudyShareService)
 *   - Print/PDF Study Guide & Copy Rich Text for Google Docs / Word
 *   - Per-app Light Paper reading mode toggle
 * ============================================================================
 */

import studyDataService from '../services/StudyDataService.js';
import { createStudyShare, fetchStudyShare, formatRemainingShareTime } from '../services/StudyShareService.js';
import {
  escapeHtml,
  copyRichText,
  printStudyDocument,
  injectStudyCommonStyles,
  showStudyToast
} from '../services/StudyExportService.js';
import soundEngine from '../core/SoundEngine.js';

const STYLE_ID = 'vault-cards-app-styles';

function injectStyles() {
  injectStudyCommonStyles();
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .vc-layout {
      flex: 1;
      display: flex;
      min-height: 0;
      overflow: hidden;
    }
    .vc-sidebar {
      width: 236px;
      flex-shrink: 0;
      background: var(--st-sidebar);
      border-right: 1px solid var(--st-border);
      display: flex;
      flex-direction: column;
      padding: 12px;
      gap: 10px;
      overflow: hidden;
    }
    .vc-deck-list {
      flex: 1;
      overflow-y: auto;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .vc-deck-item {
      text-align: left;
      width: 100%;
      padding: 10px 11px;
      border-radius: 10px;
      border: 1px solid var(--st-border);
      background: var(--st-surface);
      color: var(--st-text);
      cursor: pointer;
      font-family: inherit;
      display: flex;
      flex-direction: column;
      gap: 4px;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vc-deck-item:hover { background: var(--st-surface-2); }
    .vc-deck-item.is-active {
      border-color: var(--st-accent);
      background: var(--st-accent-soft);
    }
    .vc-deck-title {
      font-weight: 700;
      font-size: 13px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vc-deck-meta {
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: var(--st-text-2);
    }
    .vc-bar {
      height: 4px;
      border-radius: 99px;
      background: var(--st-border);
      overflow: hidden;
    }
    .vc-bar > span {
      display: block;
      height: 100%;
      background: var(--st-ok);
      transition: width 220ms ease;
    }
    .vc-main {
      flex: 1;
      min-width: 0;
      overflow-y: auto;
      padding: 18px 20px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .vc-flip-stage {
      perspective: 1100px;
      width: min(620px, 100%);
      margin: 6px auto 0;
    }
    .vc-flip-card {
      position: relative;
      min-height: 250px;
      width: 100%;
      transform-style: preserve-3d;
      transition: transform 340ms cubic-bezier(0.22, 1, 0.36, 1);
      cursor: pointer;
    }
    .vc-flip-card.is-flipped { transform: rotateY(180deg); }
    .vc-flip-face {
      position: absolute;
      inset: 0;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
      background: var(--st-surface);
      border: 1.5px solid var(--st-border-strong);
      border-radius: 16px;
      padding: 24px 28px;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      gap: 12px;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.22);
    }
    .vc-flip-face--back {
      transform: rotateY(180deg);
      border-color: var(--st-accent-border);
    }
    .vc-flip-kicker {
      position: absolute;
      top: 12px;
      left: 16px;
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      color: var(--st-text-muted);
    }
    .vc-flip-box {
      position: absolute;
      top: 12px;
      right: 16px;
      font-size: 11px;
      font-weight: 700;
      color: var(--st-accent);
    }
    .vc-flip-text {
      font-family: var(--st-font-display);
      font-size: 22px;
      font-weight: 700;
      line-height: 1.38;
      color: var(--st-text);
      max-height: 175px;
      overflow-y: auto;
    }
    .vc-flip-face--back .vc-flip-text {
      font-family: var(--st-font-body);
      font-size: 16.5px;
      font-weight: 500;
    }
    .vc-srs-row {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      width: min(620px, 100%);
      margin: 0 auto;
    }
    .vc-srs-btn {
      padding: 10px 8px;
      border-radius: 10px;
      border: 1px solid var(--st-border-strong);
      background: var(--st-surface);
      color: var(--st-text);
      font-family: inherit;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 2px;
      font-weight: 700;
      font-size: 12.5px;
      transition: transform 110ms ease, border-color 140ms ease;
    }
    .vc-srs-btn span { font-size: 10.5px; font-weight: 500; color: var(--st-text-2); }
    .vc-srs-btn:hover { transform: translateY(-1px); }
    .vc-srs-btn[data-rate="again"] { border-color: rgba(239,68,68,0.45); color: var(--st-bad); }
    .vc-srs-btn[data-rate="hard"] { border-color: rgba(245,158,11,0.45); color: var(--st-warn); }
    .vc-srs-btn[data-rate="good"] { border-color: rgba(14,165,233,0.45); color: var(--st-info); }
    .vc-srs-btn[data-rate="easy"] { border-color: rgba(16,185,129,0.45); color: var(--st-ok); }

    .vc-quiz-opts {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      width: min(680px, 100%);
      margin: 0 auto;
    }
    .vc-quiz-opt {
      padding: 14px 15px;
      border-radius: 11px;
      border: 1.5px solid var(--st-border-strong);
      background: var(--st-surface);
      color: var(--st-text);
      text-align: left;
      font-family: inherit;
      font-size: 13.5px;
      cursor: pointer;
      transition: border-color 140ms ease, background 140ms ease;
    }
    .vc-quiz-opt:hover:not(:disabled) { border-color: var(--st-accent); background: var(--st-surface-2); }
    .vc-quiz-opt.is-correct { border-color: var(--st-ok); background: var(--st-ok-bg); }
    .vc-quiz-opt.is-wrong { border-color: var(--st-bad); background: var(--st-bad-bg); }

    .vc-match-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(155px, 1fr));
      gap: 10px;
      width: min(760px, 100%);
      margin: 0 auto;
    }
    .vc-match-tile {
      min-height: 92px;
      padding: 12px;
      border-radius: 11px;
      border: 1.5px solid var(--st-border-strong);
      background: var(--st-surface);
      color: var(--st-text);
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      text-align: center;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 120ms ease, border-color 140ms ease, opacity 220ms ease;
    }
    .vc-match-tile:hover:not(:disabled) { border-color: var(--st-accent); transform: translateY(-1px); }
    .vc-match-tile.is-selected { border-color: var(--st-accent); background: var(--st-accent-soft); }
    .vc-match-tile.is-matched { opacity: 0.22; pointer-events: none; border-color: var(--st-ok); }
    .vc-match-tile.is-miss { border-color: var(--st-bad); background: var(--st-bad-bg); }

    .vc-card-row {
      display: grid;
      grid-template-columns: 1fr 1.4fr auto;
      gap: 8px;
      align-items: start;
      padding: 10px;
      border-radius: 10px;
      border: 1px solid var(--st-border);
      background: var(--st-surface);
    }

    @media (max-width: 720px) {
      .vc-layout { flex-direction: column; }
      .vc-sidebar { width: 100%; max-height: 155px; border-right: none; border-bottom: 1px solid var(--st-border); }
      .vc-quiz-opts { grid-template-columns: 1fr; }
      .vc-card-row { grid-template-columns: 1fr; }
    }
  `;
  document.head.appendChild(s);
}

function deckMasteryPct(deck) {
  const cards = deck?.cards || [];
  if (cards.length === 0) return 0;
  const total = cards.reduce((acc, c) => acc + Math.max(0, Math.min(4, (Number(c.box) || 1) - 1)), 0);
  return Math.round((total / (cards.length * 4)) * 100);
}

function shuffleArr(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function normalizeAnswer(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isFuzzyMatch(guess, expected) {
  const a = normalizeAnswer(guess);
  const b = normalizeAnswer(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.length >= 6 && (b.includes(a) && a.length >= Math.max(4, b.length * 0.55))) return true;
  // Simple 1-edit distance tolerance for short terms
  if (Math.abs(a.length - b.length) <= 1 && Math.min(a.length, b.length) >= 4) {
    let diffs = 0;
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] !== b[j]) {
        diffs++;
        if (diffs > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else { i++; j++; }
      } else { i++; j++; }
    }
    return true;
  }
  return false;
}

function parseImportedCards(text, delimiterMode = 'auto') {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const cards = [];
  for (const line of lines) {
    let sep = '\t';
    if (delimiterMode === 'tab') sep = '\t';
    else if (delimiterMode === 'comma') sep = ',';
    else if (delimiterMode === 'semicolon') sep = ';';
    else if (delimiterMode === 'dash') sep = ' - ';
    else {
      if (line.includes('\t')) sep = '\t';
      else if (line.includes(' - ')) sep = ' - ';
      else if (line.includes(';')) sep = ';';
      else if (line.includes(',')) sep = ',';
      else if (line.includes(':')) sep = ':';
      else continue;
    }
    const idx = line.indexOf(sep);
    if (idx === -1) continue;
    const front = line.slice(0, idx).trim().replace(/^["']|["']$/g, '');
    const back = line.slice(idx + sep.length).trim().replace(/^["']|["']$/g, '');
    if (front && back) {
      cards.push({
        id: studyDataService.makeId('card'),
        front: front.slice(0, 500),
        back: back.slice(0, 800),
        box: 1,
        nextReviewAt: 0,
        correct: 0,
        wrong: 0
      });
    }
  }
  return cards;
}

export const AppManifest = {
  id: 'vault-cards',
  name: 'VaultCards',
  icon: 'vault-cards',
  category: 'Education',
  version: '1.0.0',
  singleton: true,
  defaultSize: { width: 920, height: 620 },
  minSize: { width: 580, height: 420 },

  mount(containerEl) {
    injectStyles();

    let studyData = studyDataService.getData();
    let activeDeckId = studyData.flashcardDecks[0]?.id || null;
    let mode = 'flip'; // 'flip' | 'quiz' | 'match' | 'written' | 'manage'
    let paperMode = studyDataService.getPaperMode('vault-cards');

    // Mode session states
    let flipIndex = 0;
    let isFlipped = false;
    let flipQueue = [];

    let quizState = null;
    let matchState = null;
    let matchTimerId = null;
    let writtenState = null;

    const root = document.createElement('div');
    root.className = `vstudy-root${paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const getActiveDeck = () => {
      const decks = studyData.flashcardDecks || [];
      let found = decks.find((d) => d.id === activeDeckId);
      if (!found && decks.length > 0) {
        activeDeckId = decks[0].id;
        found = decks[0];
      }
      return found || null;
    };

    const resetFlipQueue = () => {
      const deck = getActiveDeck();
      if (!deck) { flipQueue = []; flipIndex = 0; isFlipped = false; return; }
      // Prioritize lower boxes (cards that need review) first
      flipQueue = deck.cards
        .slice()
        .sort((a, b) => (a.box || 1) - (b.box || 1))
        .map((c) => c.id);
      flipIndex = 0;
      isFlipped = false;
    };

    const startQuiz = () => {
      const deck = getActiveDeck();
      if (!deck || deck.cards.length < 2) {
        quizState = null;
        return;
      }
      const order = shuffleArr(deck.cards);
      quizState = {
        cards: order,
        idx: 0,
        score: 0,
        answered: null, // { chosenIdx, correctIdx }
        options: [],
        done: false
      };
      buildQuizOptions();
    };

    const buildQuizOptions = () => {
      const deck = getActiveDeck();
      if (!quizState || !deck) return;
      const current = quizState.cards[quizState.idx];
      const others = shuffleArr(deck.cards.filter((c) => c.id !== current.id)).slice(0, 3);
      const opts = shuffleArr([current, ...others]).map((c) => ({ id: c.id, text: c.back }));
      quizState.options = opts;
      quizState.answered = null;
    };

    const stopMatchTimer = () => {
      if (matchTimerId) {
        clearInterval(matchTimerId);
        matchTimerId = null;
      }
    };

    const startMatch = () => {
      stopMatchTimer();
      const deck = getActiveDeck();
      if (!deck || deck.cards.length < 2) {
        matchState = null;
        return;
      }
      const sample = shuffleArr(deck.cards).slice(0, Math.min(6, deck.cards.length));
      const tiles = [];
      for (const c of sample) {
        tiles.push({ tid: `f_${c.id}`, cardId: c.id, side: 'front', text: c.front, matched: false });
        tiles.push({ tid: `b_${c.id}`, cardId: c.id, side: 'back', text: c.back, matched: false });
      }
      matchState = {
        tiles: shuffleArr(tiles),
        selectedTid: null,
        missTids: [],
        startedAt: Date.now(),
        elapsedSec: 0,
        done: false
      };
      matchTimerId = setInterval(() => {
        if (!matchState || matchState.done) return;
        matchState.elapsedSec = ((Date.now() - matchState.startedAt) / 1000).toFixed(1);
        const tEl = root.querySelector('#vc-match-clock');
        if (tEl) tEl.textContent = `${matchState.elapsedSec}s`;
      }, 150);
    };

    const startWritten = () => {
      const deck = getActiveDeck();
      if (!deck || deck.cards.length === 0) {
        writtenState = null;
        return;
      }
      writtenState = {
        cards: shuffleArr(deck.cards),
        idx: 0,
        score: 0,
        checked: null, // { ok, guess }
        done: false
      };
    };

    const buildExportHtml = (deck) => {
      const rows = (deck.cards || [])
        .map((c, i) => `<tr><td style="width:36px;">${i + 1}</td><td><strong>${escapeHtml(c.front)}</strong></td><td>${escapeHtml(c.back)}</td></tr>`)
        .join('');
      return `<h2>${escapeHtml(deck.title)} (${deck.cards.length} terms)</h2>
        <table><thead><tr><th>#</th><th>Term</th><th>Definition</th></tr></thead><tbody>${rows}</tbody></table>`;
    };

    const openImportModal = () => {
      const modalBg = document.createElement('div');
      modalBg.className = 'vstudy-modal-bg';
      modalBg.innerHTML = `
        <div class="vstudy-modal" role="dialog" aria-modal="true">
          <h3>Import from Quizlet or CSV</h3>
          <p style="margin:0;font-size:12.5px;color:var(--st-text-2);">
            Paste lines copied from Quizlet Export (Tab-separated) or CSV text — one card per line.
          </p>
          <div style="display:grid;grid-template-columns:1fr 140px;gap:8px;">
            <input type="text" id="vc-imp-title" class="vstudy-input" placeholder="New deck title (e.g., AP Bio Unit 3)" value="Imported Study Deck">
            <select id="vc-imp-delim" class="vstudy-select">
              <option value="auto">Auto delimiter</option>
              <option value="tab">Tab (Quizlet)</option>
              <option value="comma">Comma (CSV)</option>
              <option value="semicolon">Semicolon</option>
              <option value="dash">Dash ( - )</option>
            </select>
          </div>
          <textarea id="vc-imp-text" class="vstudy-textarea" rows="7" placeholder="Mitochondria&#9;Site of cellular respiration and ATP production&#10;Ribosome&#9;Synthesizes proteins from mRNA"></textarea>
          <div id="vc-imp-preview" style="font-size:12px;color:var(--st-ok);font-weight:600;">0 cards detected</div>
          <div style="display:flex;justify-content:flex-end;gap:8px;">
            <button type="button" class="vstudy-btn" id="vc-imp-cancel">Cancel</button>
            <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-imp-confirm">Create Deck</button>
          </div>
        </div>
      `;
      root.appendChild(modalBg);

      const textEl = modalBg.querySelector('#vc-imp-text');
      const delimEl = modalBg.querySelector('#vc-imp-delim');
      const titleEl = modalBg.querySelector('#vc-imp-title');
      const prevEl = modalBg.querySelector('#vc-imp-preview');

      const updatePrev = () => {
        const parsed = parseImportedCards(textEl.value, delimEl.value);
        prevEl.textContent = `${parsed.length} card${parsed.length === 1 ? '' : 's'} detected`;
        prevEl.style.color = parsed.length > 0 ? 'var(--st-ok)' : 'var(--st-text-muted)';
      };
      textEl.addEventListener('input', updatePrev);
      delimEl.addEventListener('change', updatePrev);
      modalBg.querySelector('#vc-imp-cancel').addEventListener('click', () => modalBg.remove());
      modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.remove(); });
      modalBg.querySelector('#vc-imp-confirm').addEventListener('click', () => {
        const cards = parseImportedCards(textEl.value, delimEl.value);
        if (cards.length === 0) {
          showStudyToast(root, 'No valid term/definition pairs found.');
          return;
        }
        const newId = studyDataService.makeId('deck');
        const title = titleEl.value.trim().slice(0, 80) || 'Imported Deck';
        studyData = studyDataService.update((d) => {
          d.flashcardDecks.unshift({
            id: newId,
            title,
            subject: 'Imported',
            starter: false,
            updatedAt: Date.now(),
            cards
          });
        });
        activeDeckId = newId;
        mode = 'flip';
        resetFlipQueue();
        modalBg.remove();
        render();
        showStudyToast(root, `Imported ${cards.length} cards into "${title}"`);
      });
    };

    const openShareModal = () => {
      const deck = getActiveDeck();
      const modalBg = document.createElement('div');
      modalBg.className = 'vstudy-modal-bg';
      modalBg.innerHTML = `
        <div class="vstudy-modal" role="dialog" aria-modal="true">
          <h3>24-Hour Deck Share Code</h3>
          <p style="margin:0;font-size:12.5px;color:var(--st-text-2);">
            Share codes automatically expire and get cleaned up after 24 hours so Firebase stays lightweight.
          </p>
          ${deck ? `
            <div class="vstudy-card" style="display:flex;flex-direction:column;gap:8px;">
              <div style="font-weight:700;font-size:13px;">Share "${escapeHtml(deck.title)}" (${deck.cards.length} cards)</div>
              <div id="vc-share-out" style="display:flex;align-items:center;gap:8px;">
                <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-gen-code">Generate 24h Code</button>
              </div>
            </div>
          ` : ''}
          <div class="vstudy-card" style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-weight:700;font-size:13px;">Import a Classmate's Share Code</div>
            <div style="display:flex;gap:8px;">
              <input type="text" id="vc-code-input" class="vstudy-input" maxlength="8" placeholder="Enter 6-char code (e.g. K7M4PQ)" style="text-transform:uppercase;font-family:var(--st-font-mono);letter-spacing:0.1em;">
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-import-code-btn">Import</button>
            </div>
            <div id="vc-share-msg" style="font-size:12px;color:var(--st-text-2);"></div>
          </div>
          <div style="display:flex;justify-content:flex-end;">
            <button type="button" class="vstudy-btn" id="vc-share-close">Done</button>
          </div>
        </div>
      `;
      root.appendChild(modalBg);

      modalBg.querySelector('#vc-share-close').addEventListener('click', () => modalBg.remove());
      modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.remove(); });

      const genBtn = modalBg.querySelector('#vc-gen-code');
      const outEl = modalBg.querySelector('#vc-share-out');
      const msgEl = modalBg.querySelector('#vc-share-msg');

      genBtn?.addEventListener('click', async () => {
        genBtn.disabled = true;
        genBtn.textContent = 'Creating...';
        try {
          const payload = {
            title: deck.title,
            subject: deck.subject,
            cards: deck.cards.map((c) => ({ front: c.front, back: c.back }))
          };
          const res = await createStudyShare('deck', deck.title, payload);
          outEl.innerHTML = `
            <code style="font-family:var(--st-font-mono);font-size:19px;font-weight:800;letter-spacing:0.14em;padding:6px 12px;border-radius:8px;background:var(--st-accent-soft);color:var(--st-accent);">${escapeHtml(res.code)}</code>
            <button type="button" class="vstudy-btn" id="vc-copy-code">Copy</button>
            <span style="font-size:11px;color:var(--st-text-2);">${res.cloud ? formatRemainingShareTime(res.expiresAt) : 'Local device only (sign in to share online)'}</span>
          `;
          outEl.querySelector('#vc-copy-code')?.addEventListener('click', () => {
            navigator.clipboard?.writeText(res.code).catch(() => {});
            showStudyToast(root, `Copied share code ${res.code}`);
          });
        } catch (err) {
          genBtn.disabled = false;
          genBtn.textContent = 'Generate 24h Code';
          msgEl.textContent = err?.message || 'Could not create share code.';
          msgEl.style.color = 'var(--st-bad)';
        }
      });

      const importBtn = modalBg.querySelector('#vc-import-code-btn');
      const codeInput = modalBg.querySelector('#vc-code-input');
      importBtn?.addEventListener('click', async () => {
        importBtn.disabled = true;
        importBtn.textContent = 'Loading...';
        msgEl.textContent = '';
        try {
          const shared = await fetchStudyShare(codeInput.value, 'deck');
          const rawCards = Array.isArray(shared.data?.cards) ? shared.data.cards : [];
          if (rawCards.length === 0) throw new Error('Shared deck contains no cards.');
          const newId = studyDataService.makeId('deck');
          studyData = studyDataService.update((d) => {
            d.flashcardDecks.unshift({
              id: newId,
              title: shared.data.title || shared.title,
              subject: shared.data.subject || 'Shared',
              starter: false,
              updatedAt: Date.now(),
              cards: rawCards.map((c) => ({
                id: studyDataService.makeId('card'),
                front: String(c.front || '').slice(0, 500),
                back: String(c.back || '').slice(0, 800),
                box: 1,
                nextReviewAt: 0,
                correct: 0,
                wrong: 0
              }))
            });
          });
          activeDeckId = newId;
          mode = 'flip';
          resetFlipQueue();
          modalBg.remove();
          render();
          showStudyToast(root, `Imported "${shared.title}" (${rawCards.length} cards)`);
        } catch (err) {
          importBtn.disabled = false;
          importBtn.textContent = 'Import';
          msgEl.textContent = err?.message || 'Code lookup failed.';
          msgEl.style.color = 'var(--st-bad)';
        }
      });
    };

    const rateFlipCard = (rating) => {
      const deck = getActiveDeck();
      if (!deck || flipQueue.length === 0) return;
      const cardId = flipQueue[flipIndex];
      const boxDelta = { again: -4, hard: 0, good: 1, easy: 2 }[rating] ?? 1;
      const intervals = { 1: 0, 2: 3600000, 3: 86400000, 4: 259200000, 5: 604800000 };

      studyData = studyDataService.update((d) => {
        const targetDeck = d.flashcardDecks.find((x) => x.id === deck.id);
        const card = targetDeck?.cards.find((c) => c.id === cardId);
        if (!card) return;
        const nextBox = rating === 'again' ? 1 : Math.max(1, Math.min(5, (card.box || 1) + boxDelta));
        card.box = nextBox;
        card.nextReviewAt = Date.now() + (intervals[nextBox] || 0);
        if (rating === 'again') card.wrong = (card.wrong || 0) + 1;
        else card.correct = (card.correct || 0) + 1;
      });

      soundEngine.playClick();
      isFlipped = false;
      flipIndex = (flipIndex + 1) % flipQueue.length;
      render();
    };

    const renderMainBody = (deck) => {
      if (!deck) {
        return `<div class="vstudy-card" style="text-align:center;padding:36px;">
          <h3 style="margin:0 0 8px;">No flashcard decks yet</h3>
          <p style="margin:0 0 14px;color:var(--st-text-2);">Create your first deck or paste terms directly from Quizlet or CSV.</p>
          <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-empty-new">+ New Deck</button>
        </div>`;
      }

      const mastery = deckMasteryPct(deck);

      if (mode === 'flip') {
        if (deck.cards.length === 0) {
          return `<div class="vstudy-card" style="text-align:center;padding:32px;">
            <p style="margin:0 0 12px;color:var(--st-text-2);">This deck has no cards yet. Switch to Manage to add cards.</p>
            <button type="button" class="vstudy-btn vstudy-btn--primary" data-go-mode="manage">Add Cards</button>
          </div>`;
        }
        if (flipQueue.length === 0) resetFlipQueue();
        const cardId = flipQueue[flipIndex] || deck.cards[0].id;
        const card = deck.cards.find((c) => c.id === cardId) || deck.cards[0];

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:15px;">${escapeHtml(deck.title)}</div>
              <div style="font-size:12px;color:var(--st-text-2);">Card ${flipIndex + 1} of ${deck.cards.length} · Mastery ${mastery}% · Click card or press Space to flip</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="vstudy-btn" id="vc-prev-card">← Prev</button>
              <button type="button" class="vstudy-btn" id="vc-shuffle-cards">Shuffle</button>
              <button type="button" class="vstudy-btn" id="vc-next-card">Next →</button>
            </div>
          </div>

          <div class="vc-flip-stage">
            <div class="vc-flip-card ${isFlipped ? 'is-flipped' : ''}" id="vc-flip-card" tabindex="0" role="button" aria-label="Flip flashcard">
              <div class="vc-flip-face vc-flip-face--front">
                <span class="vc-flip-kicker">Term / Prompt</span>
                <span class="vc-flip-box">Box ${card.box || 1}/5</span>
                <div class="vc-flip-text">${escapeHtml(card.front)}</div>
                <div style="font-size:11px;color:var(--st-text-muted);">Tap to reveal definition</div>
              </div>
              <div class="vc-flip-face vc-flip-face--back">
                <span class="vc-flip-kicker">Definition / Answer</span>
                <span class="vc-flip-box">Box ${card.box || 1}/5</span>
                <div class="vc-flip-text">${escapeHtml(card.back)}</div>
                <div style="font-size:11px;color:var(--st-text-muted);">Rate how well you knew it below</div>
              </div>
            </div>
          </div>

          <div class="vc-srs-row">
            <button type="button" class="vc-srs-btn" data-rate="again">Again<span>Reset Box 1</span></button>
            <button type="button" class="vc-srs-btn" data-rate="hard">Hard<span>Keep Box ${card.box || 1}</span></button>
            <button type="button" class="vc-srs-btn" data-rate="good">Good<span>Box ${Math.min(5, (card.box || 1) + 1)}</span></button>
            <button type="button" class="vc-srs-btn" data-rate="easy">Easy<span>Box ${Math.min(5, (card.box || 1) + 2)}</span></button>
          </div>
        `;
      }

      if (mode === 'quiz') {
        if (!quizState) startQuiz();
        if (!quizState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add at least 2 cards to start a Multiple-Choice Quiz.</div>`;
        }
        if (quizState.done) {
          const pct = Math.round((quizState.score / quizState.cards.length) * 100);
          return `
            <div class="vstudy-card" style="max-width:520px;margin:20px auto;text-align:center;padding:28px;">
              <span class="vstudy-badge ${pct >= 80 ? 'vstudy-badge--ok' : 'vstudy-badge--warn'}">${pct >= 80 ? '● STRONG MASTERY' : '▲ KEEP PRACTICING'}</span>
              <h2 style="margin:12px 0 4px;font-family:var(--st-font-display);font-size:28px;">${quizState.score} / ${quizState.cards.length} (${pct}%)</h2>
              <p style="margin:0 0 18px;color:var(--st-text-2);">Multiple-Choice Quiz complete for ${escapeHtml(deck.title)}.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-quiz-restart">Play Again</button>
            </div>
          `;
        }
        const cur = quizState.cards[quizState.idx];
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;max-width:680px;width:100%;margin:0 auto;">
            <span style="font-size:12.5px;color:var(--st-text-2);font-weight:600;">Question ${quizState.idx + 1} of ${quizState.cards.length}</span>
            <span class="vstudy-badge vstudy-badge--info">Score: ${quizState.score}</span>
          </div>
          <div class="vstudy-card" style="max-width:680px;width:100%;margin:0 auto;padding:22px;text-align:center;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--st-text-muted);font-weight:700;margin-bottom:6px;">Choose the matching definition</div>
            <div style="font-family:var(--st-font-display);font-size:21px;font-weight:700;">${escapeHtml(cur.front)}</div>
          </div>
          <div class="vc-quiz-opts">
            ${quizState.options.map((opt, idx) => {
              let cls = '';
              if (quizState.answered) {
                if (opt.id === cur.id) cls = 'is-correct';
                else if (idx === quizState.answered.chosenIdx) cls = 'is-wrong';
              }
              return `<button type="button" class="vc-quiz-opt ${cls}" data-quiz-opt="${idx}" ${quizState.answered ? 'disabled' : ''}>
                <strong style="color:var(--st-accent);margin-right:6px;">${String.fromCharCode(65 + idx)}.</strong>${escapeHtml(opt.text)}
              </button>`;
            }).join('')}
          </div>
          ${quizState.answered ? `
            <div style="text-align:center;margin-top:6px;">
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-quiz-next">
                ${quizState.idx + 1 < quizState.cards.length ? 'Next Question →' : 'See Results'}
              </button>
            </div>
          ` : ''}
        `;
      }

      if (mode === 'match') {
        if (!matchState) startMatch();
        if (!matchState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add at least 2 cards to play Match Grid.</div>`;
        }
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;max-width:760px;width:100%;margin:0 auto;">
            <div>
              <div style="font-weight:700;">Match Terms & Definitions</div>
              <div style="font-size:12px;color:var(--st-text-2);">Click any term and its matching definition to clear the board.</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="vstudy-badge vstudy-badge--info" id="vc-match-clock">${matchState.elapsedSec}s</span>
              <button type="button" class="vstudy-btn" id="vc-match-reset">New Board</button>
            </div>
          </div>
          ${matchState.done ? `
            <div class="vstudy-card" style="max-width:460px;margin:20px auto;text-align:center;padding:24px;">
              <span class="vstudy-badge vstudy-badge--ok">● BOARD CLEARED</span>
              <h2 style="margin:10px 0 4px;font-family:var(--st-font-display);">Finished in ${matchState.elapsedSec}s</h2>
              <p style="margin:0 0 14px;color:var(--st-text-2);">All pairs matched accurately.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-match-again">Play Another Round</button>
            </div>
          ` : `
            <div class="vc-match-grid">
              ${matchState.tiles.map((t) => {
                const isSel = matchState.selectedTid === t.tid;
                const isMiss = matchState.missTids.includes(t.tid);
                return `<button type="button" class="vc-match-tile${t.matched ? ' is-matched' : ''}${isSel ? ' is-selected' : ''}${isMiss ? ' is-miss' : ''}" data-tile-id="${escapeHtml(t.tid)}" ${t.matched ? 'disabled' : ''}>
                  ${escapeHtml(t.text.length > 96 ? t.text.slice(0, 93) + '…' : t.text)}
                </button>`;
              }).join('')}
            </div>
          `}
        `;
      }

      if (mode === 'written') {
        if (!writtenState) startWritten();
        if (!writtenState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add cards to practice Written Recall.</div>`;
        }
        if (writtenState.done) {
          const pct = Math.round((writtenState.score / writtenState.cards.length) * 100);
          return `
            <div class="vstudy-card" style="max-width:500px;margin:20px auto;text-align:center;padding:26px;">
              <span class="vstudy-badge ${pct >= 80 ? 'vstudy-badge--ok' : 'vstudy-badge--warn'}">${pct >= 80 ? '● MASTERED' : '▲ REVIEW COMPLETE'}</span>
              <h2 style="margin:10px 0 4px;">${writtenState.score} / ${writtenState.cards.length} (${pct}%)</h2>
              <p style="margin:0 0 16px;color:var(--st-text-2);">Written recall session complete.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-wr-restart">Practice Again</button>
            </div>
          `;
        }
        const cur = writtenState.cards[writtenState.idx];
        return `
          <div style="display:flex;justify-content:space-between;max-width:620px;width:100%;margin:0 auto;">
            <span style="font-size:12.5px;color:var(--st-text-2);font-weight:600;">Prompt ${writtenState.idx + 1} of ${writtenState.cards.length}</span>
            <span class="vstudy-badge vstudy-badge--info">Score: ${writtenState.score}</span>
          </div>
          <div class="vstudy-card" style="max-width:620px;width:100%;margin:0 auto;padding:22px;display:flex;flex-direction:column;gap:14px;">
            <div>
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--st-text-muted);font-weight:700;">Type the matching term</div>
              <div style="font-size:16px;font-weight:600;margin-top:6px;">${escapeHtml(cur.back)}</div>
            </div>
            <form id="vc-wr-form" style="display:flex;gap:8px;">
              <input type="text" id="vc-wr-input" class="vstudy-input" placeholder="Type your answer..." value="${escapeHtml(writtenState.checked?.guess || '')}" ${writtenState.checked ? 'disabled' : ''}>
              ${!writtenState.checked ? `<button type="submit" class="vstudy-btn vstudy-btn--primary">Check</button>` : ''}
            </form>
            ${writtenState.checked ? `
              <div style="padding:10px 12px;border-radius:9px;background:${writtenState.checked.ok ? 'var(--st-ok-bg)' : 'var(--st-bad-bg)'};color:${writtenState.checked.ok ? 'var(--st-ok)' : 'var(--st-bad)'};font-weight:600;font-size:13px;">
                ${writtenState.checked.ok ? '● Correct!' : `▲ Expected: ${escapeHtml(cur.front)}`}
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px;">
                ${!writtenState.checked.ok ? `<button type="button" class="vstudy-btn" id="vc-wr-override">Override: I was right</button>` : '<span></span>'}
                <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-wr-next">
                  ${writtenState.idx + 1 < writtenState.cards.length ? 'Next Card →' : 'Finish'}
                </button>
              </div>
            ` : ''}
          </div>
        `;
      }

      // Manage Deck view
      return `
        <div class="vstudy-card" style="display:grid;grid-template-columns:1.5fr 1fr auto;gap:10px;align-items:end;">
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--st-text-muted);margin-bottom:4px;">DECK TITLE</label>
            <input type="text" id="vc-deck-title-in" class="vstudy-input" value="${escapeHtml(deck.title)}">
          </div>
          <div>
            <label style="display:block;font-size:11px;font-weight:700;color:var(--st-text-muted);margin-bottom:4px;">SUBJECT</label>
            <input type="text" id="vc-deck-subj-in" class="vstudy-input" value="${escapeHtml(deck.subject || '')}">
          </div>
          <button type="button" class="vstudy-btn vstudy-btn--danger" id="vc-delete-deck">Delete Deck</button>
        </div>

        <form id="vc-add-card-form" class="vstudy-card" style="display:grid;grid-template-columns:1fr 1.4fr auto;gap:8px;align-items:center;">
          <input type="text" id="vc-new-front" class="vstudy-input" placeholder="New term or question...">
          <input type="text" id="vc-new-back" class="vstudy-input" placeholder="Definition or answer...">
          <button type="submit" class="vstudy-btn vstudy-btn--primary">+ Add Card</button>
        </form>

        <div style="display:flex;flex-direction:column;gap:8px;">
          ${deck.cards.map((c) => `
            <div class="vc-card-row" data-card-row="${escapeHtml(c.id)}">
              <input type="text" class="vstudy-input vc-edit-front" value="${escapeHtml(c.front)}" aria-label="Term">
              <input type="text" class="vstudy-input vc-edit-back" value="${escapeHtml(c.back)}" aria-label="Definition">
              <button type="button" class="vstudy-btn vstudy-btn--danger vc-del-card" title="Delete card">×</button>
            </div>
          `).join('')}
        </div>
      `;
    };

    const render = () => {
      const deck = getActiveDeck();
      root.classList.toggle('is-paper', paperMode);

      root.innerHTML = `
        <header class="vstudy-topbar">
          <div class="vstudy-brand">
            <h1 class="vstudy-title">VaultCards</h1>
            <div class="vstudy-tabs" role="tablist">
              ${[
                ['flip', 'Flip (SRS)'],
                ['quiz', 'Quiz'],
                ['match', 'Match'],
                ['written', 'Written'],
                ['manage', 'Manage']
              ].map(([id, lbl]) => `<button type="button" class="vstudy-tab ${mode === id ? 'is-active' : ''}" data-mode="${id}">${lbl}</button>`).join('')}
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn" id="vc-btn-import">Import</button>
            <button type="button" class="vstudy-btn" id="vc-btn-share">Share 24h</button>
            <button type="button" class="vstudy-btn" id="vc-btn-copy" title="Copy rich text for Google Docs / Word">Copy Docs</button>
            <button type="button" class="vstudy-btn" id="vc-btn-print" title="Print or save PDF study guide">Print PDF</button>
            <button type="button" class="vstudy-btn vstudy-btn--paper ${paperMode ? 'is-on' : ''}" id="vc-btn-paper">${paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>

        <div class="vc-layout">
          <aside class="vc-sidebar">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--st-text-muted);">Decks (${studyData.flashcardDecks.length})</span>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-new-deck-btn" style="padding:4px 9px;font-size:11.5px;">+ New</button>
            </div>
            <div class="vc-deck-list">
              ${studyData.flashcardDecks.map((d) => {
                const m = deckMasteryPct(d);
                return `<button type="button" class="vc-deck-item ${d.id === deck?.id ? 'is-active' : ''}" data-deck-id="${escapeHtml(d.id)}">
                  <div class="vc-deck-title">${escapeHtml(d.title)}</div>
                  <div class="vc-deck-meta"><span>${d.cards.length} cards</span><span>${m}% mastered</span></div>
                  <div class="vc-bar"><span style="width:${m}%;"></span></div>
                </button>`;
              }).join('')}
            </div>
          </aside>
          <main class="vc-main">${renderMainBody(deck)}</main>
        </div>
      `;

      // Bind topbar controls
      root.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopMatchTimer();
          mode = btn.dataset.mode;
          if (mode === 'flip') resetFlipQueue();
          else if (mode === 'quiz') startQuiz();
          else if (mode === 'match') startMatch();
          else if (mode === 'written') startWritten();
          soundEngine.playClick();
          render();
        });
      });

      root.querySelector('#vc-btn-import')?.addEventListener('click', openImportModal);
      root.querySelector('#vc-btn-share')?.addEventListener('click', openShareModal);
      root.querySelector('#vc-btn-paper')?.addEventListener('click', () => {
        paperMode = !paperMode;
        studyDataService.setPaperMode('vault-cards', paperMode);
        soundEngine.playToggle(paperMode);
        render();
      });

      root.querySelector('#vc-btn-copy')?.addEventListener('click', async () => {
        if (!deck) return;
        const ok = await copyRichText(
          buildExportHtml(deck),
          deck.cards.map((c, i) => `${i + 1}. ${c.front} — ${c.back}`).join('\n')
        );
        showStudyToast(root, ok ? 'Copied formatted study table for Docs/Word' : 'Clipboard copy unavailable');
      });

      root.querySelector('#vc-btn-print')?.addEventListener('click', () => {
        if (!deck) return;
        printStudyDocument({
          title: deck.title,
          subtitle: `${deck.subject || 'VaultCards'} · ${deck.cards.length} Terms`,
          html: buildExportHtml(deck)
        });
      });

      const createBlankDeck = () => {
        const newId = studyDataService.makeId('deck');
        studyData = studyDataService.update((d) => {
          d.flashcardDecks.unshift({
            id: newId,
            title: `Study Deck ${d.flashcardDecks.length + 1}`,
            subject: 'General',
            starter: false,
            updatedAt: Date.now(),
            cards: [
              { id: studyDataService.makeId('card'), front: 'Sample Term', back: 'Edit or add your own cards in Manage view.', box: 1, nextReviewAt: 0, correct: 0, wrong: 0 }
            ]
          });
        });
        activeDeckId = newId;
        mode = 'manage';
        render();
      };

      root.querySelector('#vc-new-deck-btn')?.addEventListener('click', createBlankDeck);
      root.querySelector('#vc-empty-new')?.addEventListener('click', createBlankDeck);

      root.querySelectorAll('[data-deck-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopMatchTimer();
          activeDeckId = btn.dataset.deckId;
          resetFlipQueue();
          if (mode === 'quiz') startQuiz();
          if (mode === 'match') startMatch();
          if (mode === 'written') startWritten();
          soundEngine.playClick();
          render();
        });
      });

      root.querySelectorAll('[data-go-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          mode = btn.dataset.goMode;
          render();
        });
      });

      // Flip mode bindings
      const flipEl = root.querySelector('#vc-flip-card');
      flipEl?.addEventListener('click', () => {
        isFlipped = !isFlipped;
        soundEngine.playClick();
        flipEl.classList.toggle('is-flipped', isFlipped);
      });
      root.querySelector('#vc-prev-card')?.addEventListener('click', () => {
        if (!flipQueue.length) return;
        isFlipped = false;
        flipIndex = (flipIndex - 1 + flipQueue.length) % flipQueue.length;
        render();
      });
      root.querySelector('#vc-next-card')?.addEventListener('click', () => {
        if (!flipQueue.length) return;
        isFlipped = false;
        flipIndex = (flipIndex + 1) % flipQueue.length;
        render();
      });
      root.querySelector('#vc-shuffle-cards')?.addEventListener('click', () => {
        flipQueue = shuffleArr(flipQueue);
        flipIndex = 0;
        isFlipped = false;
        render();
        showStudyToast(root, 'Shuffled cards');
      });
      root.querySelectorAll('[data-rate]').forEach((btn) => {
        btn.addEventListener('click', () => rateFlipCard(btn.dataset.rate));
      });

      // Quiz bindings
      root.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!quizState || quizState.answered) return;
          const idx = Number(btn.dataset.quizOpt);
          const cur = quizState.cards[quizState.idx];
          const chosen = quizState.options[idx];
          const correct = chosen.id === cur.id;
          if (correct) quizState.score += 1;
          quizState.answered = { chosenIdx: idx };
          soundEngine.playToggle(correct);
          render();
        });
      });
      root.querySelector('#vc-quiz-next')?.addEventListener('click', () => {
        if (!quizState) return;
        quizState.idx += 1;
        if (quizState.idx >= quizState.cards.length) quizState.done = true;
        else buildQuizOptions();
        render();
      });
      root.querySelector('#vc-quiz-restart')?.addEventListener('click', () => {
        startQuiz();
        render();
      });

      // Match bindings
      root.querySelector('#vc-match-reset')?.addEventListener('click', () => { startMatch(); render(); });
      root.querySelector('#vc-match-again')?.addEventListener('click', () => { startMatch(); render(); });
      root.querySelectorAll('[data-tile-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!matchState || matchState.done) return;
          const tid = btn.dataset.tileId;
          const tile = matchState.tiles.find((t) => t.tid === tid);
          if (!tile || tile.matched) return;
          if (!matchState.selectedTid) {
            matchState.selectedTid = tid;
            matchState.missTids = [];
            render();
            return;
          }
          if (matchState.selectedTid === tid) {
            matchState.selectedTid = null;
            render();
            return;
          }
          const prev = matchState.tiles.find((t) => t.tid === matchState.selectedTid);
          if (prev && prev.cardId === tile.cardId && prev.side !== tile.side) {
            prev.matched = true;
            tile.matched = true;
            matchState.selectedTid = null;
            matchState.missTids = [];
            soundEngine.playToggle(true);
            if (matchState.tiles.every((t) => t.matched)) {
              matchState.done = true;
              matchState.elapsedSec = ((Date.now() - matchState.startedAt) / 1000).toFixed(1);
              stopMatchTimer();
              soundEngine.playUnlock();
            }
            render();
          } else {
            matchState.missTids = [matchState.selectedTid, tid];
            matchState.selectedTid = null;
            soundEngine.playToggle(false);
            render();
            setTimeout(() => {
              if (matchState) {
                matchState.missTids = [];
                render();
              }
            }, 420);
          }
        });
      });

      // Written bindings
      const wrForm = root.querySelector('#vc-wr-form');
      wrForm?.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!writtenState || writtenState.checked) return;
        const guess = root.querySelector('#vc-wr-input')?.value || '';
        const cur = writtenState.cards[writtenState.idx];
        const ok = isFuzzyMatch(guess, cur.front);
        if (ok) writtenState.score += 1;
        writtenState.checked = { ok, guess };
        soundEngine.playToggle(ok);
        render();
      });
      root.querySelector('#vc-wr-override')?.addEventListener('click', () => {
        if (!writtenState || !writtenState.checked || writtenState.checked.ok) return;
        writtenState.checked.ok = true;
        writtenState.score += 1;
        render();
      });
      root.querySelector('#vc-wr-next')?.addEventListener('click', () => {
        if (!writtenState) return;
        writtenState.idx += 1;
        writtenState.checked = null;
        if (writtenState.idx >= writtenState.cards.length) writtenState.done = true;
        render();
        root.querySelector('#vc-wr-input')?.focus();
      });
      root.querySelector('#vc-wr-restart')?.addEventListener('click', () => { startWritten(); render(); });

      // Manage bindings
      if (mode === 'manage' && deck) {
        root.querySelector('#vc-deck-title-in')?.addEventListener('change', (e) => {
          const val = e.target.value.trim().slice(0, 80) || 'Untitled Deck';
          studyData = studyDataService.update((d) => {
            const target = d.flashcardDecks.find((x) => x.id === deck.id);
            if (target) target.title = val;
          });
          render();
        });
        root.querySelector('#vc-deck-subj-in')?.addEventListener('change', (e) => {
          const val = e.target.value.trim().slice(0, 36);
          studyData = studyDataService.update((d) => {
            const target = d.flashcardDecks.find((x) => x.id === deck.id);
            if (target) target.subject = val;
          });
        });
        root.querySelector('#vc-delete-deck')?.addEventListener('click', () => {
          studyData = studyDataService.update((d) => {
            d.flashcardDecks = d.flashcardDecks.filter((x) => x.id !== deck.id);
          });
          activeDeckId = studyData.flashcardDecks[0]?.id || null;
          resetFlipQueue();
          render();
          showStudyToast(root, 'Deck deleted');
        });
        root.querySelector('#vc-add-card-form')?.addEventListener('submit', (e) => {
          e.preventDefault();
          const fIn = root.querySelector('#vc-new-front');
          const bIn = root.querySelector('#vc-new-back');
          const front = fIn.value.trim();
          const back = bIn.value.trim();
          if (!front || !back) return;
          studyData = studyDataService.update((d) => {
            const target = d.flashcardDecks.find((x) => x.id === deck.id);
            target?.cards.push({
              id: studyDataService.makeId('card'),
              front: front.slice(0, 500),
              back: back.slice(0, 800),
              box: 1,
              nextReviewAt: 0,
              correct: 0,
              wrong: 0
            });
          });
          render();
          root.querySelector('#vc-new-front')?.focus();
        });
        root.querySelectorAll('[data-card-row]').forEach((row) => {
          const cid = row.dataset.cardRow;
          row.querySelector('.vc-edit-front')?.addEventListener('change', (e) => {
            studyData = studyDataService.update((d) => {
              const c = d.flashcardDecks.find((x) => x.id === deck.id)?.cards.find((y) => y.id === cid);
              if (c) c.front = e.target.value.slice(0, 500);
            });
          });
          row.querySelector('.vc-edit-back')?.addEventListener('change', (e) => {
            studyData = studyDataService.update((d) => {
              const c = d.flashcardDecks.find((x) => x.id === deck.id)?.cards.find((y) => y.id === cid);
              if (c) c.back = e.target.value.slice(0, 800);
            });
          });
          row.querySelector('.vc-del-card')?.addEventListener('click', () => {
            studyData = studyDataService.update((d) => {
              const target = d.flashcardDecks.find((x) => x.id === deck.id);
              if (target) target.cards = target.cards.filter((y) => y.id !== cid);
            });
            render();
          });
        });
      }
    };

    const onKeyDown = (e) => {
      if (!containerEl.contains(document.activeElement) && document.activeElement !== document.body) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (mode === 'flip' && e.code === 'Space') {
        e.preventDefault();
        isFlipped = !isFlipped;
        root.querySelector('#vc-flip-card')?.classList.toggle('is-flipped', isFlipped);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const unsub = studyDataService.subscribe((next, reason) => {
      studyData = next;
      if (reason === 'cloud-hydrate') {
        paperMode = Boolean(next.paperModes?.['vault-cards']);
        resetFlipQueue();
        render();
      }
    });

    resetFlipQueue();
    render();

    return () => {
      stopMatchTimer();
      window.removeEventListener('keydown', onKeyDown);
      unsub();
    };
  }
};

export default AppManifest;
