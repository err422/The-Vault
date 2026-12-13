import soundEngine from '../../core/SoundEngine.js';
import studyDataService from '../../services/StudyDataService.js';
import { escapeHtml, showStudyToast } from '../../services/StudyExportService.js';
import { createStudyShare, fetchStudyShare, formatRemainingShareTime } from '../../services/StudyShareService.js';
import { parseImportedCards } from './helpers.js';

export function openImportModal(ctx) {
  const { root, state, getActiveDeck, resetFlipQueue, render } = ctx;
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
        state.studyData = studyDataService.update((d) => {
          d.flashcardDecks.unshift({
            id: newId,
            title,
            subject: 'Imported',
            starter: false,
            updatedAt: Date.now(),
            cards
          });
        });
        state.activeDeckId = newId;
        state.mode = 'flip';
        resetFlipQueue();
        modalBg.remove();
        render();
        showStudyToast(root, `Imported ${cards.length} cards into "${title}"`);
      });
    };

export function openShareModal(ctx) {
  const { root, state, getActiveDeck, render } = ctx;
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
          state.studyData = studyDataService.update((d) => {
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
          state.activeDeckId = newId;
          state.mode = 'flip';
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
}
