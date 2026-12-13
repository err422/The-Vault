import { escapeHtml } from '../../services/StudyExportService.js';
import { deckMasteryPct } from './helpers.js';

const VC_FLIP_FACE_BASE =
  'vc-flip-face absolute inset-0 [backface-visibility:hidden] [-webkit-backface-visibility:hidden] bg-[var(--st-surface)] border-[1.5px] border-solid rounded-[16px] py-[24px] px-[28px] flex flex-col justify-center items-center text-center gap-[12px] shadow-[0_14px_36px_rgba(0,0,0,0.22)]';
const VC_FLIP_KICKER_CLASS =
  'vc-flip-kicker absolute top-[12px] left-[16px] text-[10.5px] font-bold uppercase tracking-[0.08em] text-[var(--st-text-muted)]';
const VC_FLIP_BOX_CLASS =
  'vc-flip-box absolute top-[12px] right-[16px] text-[11px] font-bold text-[var(--st-accent)]';
const VC_SRS_BTN_CLASS =
  'vc-srs-btn py-[10px] px-[8px] rounded-[10px] border border-solid border-[var(--st-border-strong)] bg-[var(--st-surface)] text-[var(--st-text)] [font-family:inherit] cursor-pointer flex flex-col items-center gap-[2px] font-bold text-[12.5px] [transition:transform_110ms_ease,border-color_140ms_ease] hover:[transform:translateY(-1px)] [&_span]:text-[10.5px] [&_span]:font-medium [&_span]:text-[var(--st-text-2)]';
const VC_QUIZ_OPT_CLASS =
  'vc-quiz-opt py-[14px] px-[15px] rounded-[11px] border-[1.5px] border-solid border-[var(--st-border-strong)] bg-[var(--st-surface)] text-[var(--st-text)] text-left [font-family:inherit] text-[13.5px] cursor-pointer [transition:border-color_140ms_ease,background_140ms_ease] hover:not-disabled:border-[var(--st-accent)] hover:not-disabled:bg-[var(--st-surface-2)] [&.is-correct]:border-[var(--st-ok)] [&.is-correct]:bg-[var(--st-ok-bg)] [&.is-wrong]:border-[var(--st-bad)] [&.is-wrong]:bg-[var(--st-bad-bg)]';
const VC_MATCH_TILE_CLASS =
  'vc-match-tile min-h-[92px] p-[12px] rounded-[11px] border-[1.5px] border-solid border-[var(--st-border-strong)] bg-[var(--st-surface)] text-[var(--st-text)] [font-family:inherit] text-[12.5px] font-semibold text-center flex items-center justify-center cursor-pointer [transition:transform_120ms_ease,border-color_140ms_ease,opacity_220ms_ease] hover:not-disabled:border-[var(--st-accent)] hover:not-disabled:[transform:translateY(-1px)] [&.is-selected]:border-[var(--st-accent)] [&.is-selected]:bg-[var(--st-accent-soft)] [&.is-matched]:opacity-[0.22] [&.is-matched]:pointer-events-none [&.is-matched]:border-[var(--st-ok)] [&.is-miss]:border-[var(--st-bad)] [&.is-miss]:bg-[var(--st-bad-bg)]';

export function renderMainBody(ctx, deck) {
  const { state, resetFlipQueue, startQuiz, startMatch, startWritten } = ctx;
      if (!deck) {
        return `<div class="vstudy-card" style="text-align:center;padding:36px;">
          <h3 style="margin:0 0 8px;">No flashcard decks yet</h3>
          <p style="margin:0 0 14px;color:var(--st-text-2);">Create your first deck or paste terms directly from Quizlet or CSV.</p>
          <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-empty-new">+ New Deck</button>
        </div>`;
      }

      const mastery = deckMasteryPct(deck);

      if (state.mode === 'flip') {
        if (deck.cards.length === 0) {
          return `<div class="vstudy-card" style="text-align:center;padding:32px;">
            <p style="margin:0 0 12px;color:var(--st-text-2);">This deck has no cards yet. Switch to Manage to add cards.</p>
            <button type="button" class="vstudy-btn vstudy-btn--primary" data-go-mode="manage">Add Cards</button>
          </div>`;
        }
        if (state.flipQueue.length === 0) resetFlipQueue();
        const cardId = state.flipQueue[state.flipIndex] || deck.cards[0].id;
        const card = deck.cards.find((c) => c.id === cardId) || deck.cards[0];

        return `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
            <div>
              <div style="font-weight:700;font-size:15px;">${escapeHtml(deck.title)}</div>
              <div style="font-size:12px;color:var(--st-text-2);">Card ${state.flipIndex + 1} of ${deck.cards.length} · Mastery ${mastery}% · Click card or press Space to flip</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="vstudy-btn" id="vc-prev-card">← Prev</button>
              <button type="button" class="vstudy-btn" id="vc-shuffle-cards">Shuffle</button>
              <button type="button" class="vstudy-btn" id="vc-next-card">Next →</button>
            </div>
          </div>

          <div class="vc-flip-stage [perspective:1100px] w-[min(620px,100%)] mt-[6px] mx-auto">
            <div class="vc-flip-card relative min-h-[250px] w-full [transform-style:preserve-3d] [transition:transform_340ms_cubic-bezier(0.22,1,0.36,1)] cursor-pointer [&.is-flipped]:[transform:rotateY(180deg)] ${state.isFlipped ? 'is-flipped' : ''}" id="vc-flip-card" tabindex="0" role="button" aria-label="Flip flashcard">
              <div class="${VC_FLIP_FACE_BASE} vc-flip-face--front border-[var(--st-border-strong)]">
                <span class="${VC_FLIP_KICKER_CLASS}">Term / Prompt</span>
                <span class="${VC_FLIP_BOX_CLASS}">Box ${card.box || 1}/5</span>
                <div class="vc-flip-text [font-family:var(--st-font-display)] text-[22px] font-bold leading-[1.38] text-[var(--st-text)] max-h-[175px] overflow-y-auto">${escapeHtml(card.front)}</div>
                <div style="font-size:11px;color:var(--st-text-muted);">Tap to reveal definition</div>
              </div>
              <div class="${VC_FLIP_FACE_BASE} vc-flip-face--back [transform:rotateY(180deg)] border-[var(--st-accent-border)]">
                <span class="${VC_FLIP_KICKER_CLASS}">Definition / Answer</span>
                <span class="${VC_FLIP_BOX_CLASS}">Box ${card.box || 1}/5</span>
                <div class="vc-flip-text [font-family:var(--st-font-body)] text-[16.5px] font-medium leading-[1.38] text-[var(--st-text)] max-h-[175px] overflow-y-auto">${escapeHtml(card.back)}</div>
                <div style="font-size:11px;color:var(--st-text-muted);">Rate how well you knew it below</div>
              </div>
            </div>
          </div>

          <div class="vc-srs-row grid grid-cols-4 gap-[8px] w-[min(620px,100%)] mx-auto">
            <button type="button" class="${VC_SRS_BTN_CLASS} border-[rgba(239,68,68,0.45)] text-[var(--st-bad)]" data-rate="again">Again<span>Reset Box 1</span></button>
            <button type="button" class="${VC_SRS_BTN_CLASS} border-[rgba(245,158,11,0.45)] text-[var(--st-warn)]" data-rate="hard">Hard<span>Keep Box ${card.box || 1}</span></button>
            <button type="button" class="${VC_SRS_BTN_CLASS} border-[rgba(14,165,233,0.45)] text-[var(--st-info)]" data-rate="good">Good<span>Box ${Math.min(5, (card.box || 1) + 1)}</span></button>
            <button type="button" class="${VC_SRS_BTN_CLASS} border-[rgba(16,185,129,0.45)] text-[var(--st-ok)]" data-rate="easy">Easy<span>Box ${Math.min(5, (card.box || 1) + 2)}</span></button>
          </div>
        `;
      }

      if (state.mode === 'quiz') {
        if (!state.quizState) startQuiz();
        if (!state.quizState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add at least 2 cards to start a Multiple-Choice Quiz.</div>`;
        }
        if (state.quizState.done) {
          const pct = Math.round((state.quizState.score / state.quizState.cards.length) * 100);
          return `
            <div class="vstudy-card" style="max-width:520px;margin:20px auto;text-align:center;padding:28px;">
              <span class="vstudy-badge ${pct >= 80 ? 'vstudy-badge--ok' : 'vstudy-badge--warn'}">${pct >= 80 ? '● STRONG MASTERY' : '▲ KEEP PRACTICING'}</span>
              <h2 style="margin:12px 0 4px;font-family:var(--st-font-display);font-size:28px;">${state.quizState.score} / ${state.quizState.cards.length} (${pct}%)</h2>
              <p style="margin:0 0 18px;color:var(--st-text-2);">Multiple-Choice Quiz complete for ${escapeHtml(deck.title)}.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-quiz-restart">Play Again</button>
            </div>
          `;
        }
        const cur = state.quizState.cards[state.quizState.idx];
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;max-width:680px;width:100%;margin:0 auto;">
            <span style="font-size:12.5px;color:var(--st-text-2);font-weight:600;">Question ${state.quizState.idx + 1} of ${state.quizState.cards.length}</span>
            <span class="vstudy-badge vstudy-badge--info">Score: ${state.quizState.score}</span>
          </div>
          <div class="vstudy-card" style="max-width:680px;width:100%;margin:0 auto;padding:22px;text-align:center;">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--st-text-muted);font-weight:700;margin-bottom:6px;">Choose the matching definition</div>
            <div style="font-family:var(--st-font-display);font-size:21px;font-weight:700;">${escapeHtml(cur.front)}</div>
          </div>
          <div class="vc-quiz-opts grid grid-cols-2 max-[720px]:grid-cols-1 gap-[10px] w-[min(680px,100%)] mx-auto">
            ${state.quizState.options.map((opt, idx) => {
              let cls = '';
              if (state.quizState.answered) {
                if (opt.id === cur.id) cls = 'is-correct';
                else if (idx === state.quizState.answered.chosenIdx) cls = 'is-wrong';
              }
              return `<button type="button" class="${VC_QUIZ_OPT_CLASS} ${cls}" data-quiz-opt="${idx}" ${state.quizState.answered ? 'disabled' : ''}>
                <strong style="color:var(--st-accent);margin-right:6px;">${String.fromCharCode(65 + idx)}.</strong>${escapeHtml(opt.text)}
              </button>`;
            }).join('')}
          </div>
          ${state.quizState.answered ? `
            <div style="text-align:center;margin-top:6px;">
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-quiz-next">
                ${state.quizState.idx + 1 < state.quizState.cards.length ? 'Next Question →' : 'See Results'}
              </button>
            </div>
          ` : ''}
        `;
      }

      if (state.mode === 'match') {
        if (!state.matchState) startMatch();
        if (!state.matchState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add at least 2 cards to play Match Grid.</div>`;
        }
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;max-width:760px;width:100%;margin:0 auto;">
            <div>
              <div style="font-weight:700;">Match Terms & Definitions</div>
              <div style="font-size:12px;color:var(--st-text-2);">Click any term and its matching definition to clear the board.</div>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="vstudy-badge vstudy-badge--info" id="vc-match-clock">${state.matchState.elapsedSec}s</span>
              <button type="button" class="vstudy-btn" id="vc-match-reset">New Board</button>
            </div>
          </div>
          ${state.matchState.done ? `
            <div class="vstudy-card" style="max-width:460px;margin:20px auto;text-align:center;padding:24px;">
              <span class="vstudy-badge vstudy-badge--ok">● BOARD CLEARED</span>
              <h2 style="margin:10px 0 4px;font-family:var(--st-font-display);">Finished in ${state.matchState.elapsedSec}s</h2>
              <p style="margin:0 0 14px;color:var(--st-text-2);">All pairs matched accurately.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-match-again">Play Another Round</button>
            </div>
          ` : `
            <div class="vc-match-grid grid grid-cols-[repeat(auto-fill,minmax(155px,1fr))] gap-[10px] w-[min(760px,100%)] mx-auto">
              ${state.matchState.tiles.map((t) => {
                const isSel = state.matchState.selectedTid === t.tid;
                const isMiss = state.matchState.missTids.includes(t.tid);
                return `<button type="button" class="${VC_MATCH_TILE_CLASS}${t.matched ? ' is-matched' : ''}${isSel ? ' is-selected' : ''}${isMiss ? ' is-miss' : ''}" data-tile-id="${escapeHtml(t.tid)}" ${t.matched ? 'disabled' : ''}>
                  ${escapeHtml(t.text.length > 96 ? t.text.slice(0, 93) + '…' : t.text)}
                </button>`;
              }).join('')}
            </div>
          `}
        `;
      }

      if (state.mode === 'written') {
        if (!state.writtenState) startWritten();
        if (!state.writtenState) {
          return `<div class="vstudy-card" style="text-align:center;padding:30px;">Add cards to practice Written Recall.</div>`;
        }
        if (state.writtenState.done) {
          const pct = Math.round((state.writtenState.score / state.writtenState.cards.length) * 100);
          return `
            <div class="vstudy-card" style="max-width:500px;margin:20px auto;text-align:center;padding:26px;">
              <span class="vstudy-badge ${pct >= 80 ? 'vstudy-badge--ok' : 'vstudy-badge--warn'}">${pct >= 80 ? '● MASTERED' : '▲ REVIEW COMPLETE'}</span>
              <h2 style="margin:10px 0 4px;">${state.writtenState.score} / ${state.writtenState.cards.length} (${pct}%)</h2>
              <p style="margin:0 0 16px;color:var(--st-text-2);">Written recall session complete.</p>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-wr-restart">Practice Again</button>
            </div>
          `;
        }
        const cur = state.writtenState.cards[state.writtenState.idx];
        return `
          <div style="display:flex;justify-content:space-between;max-width:620px;width:100%;margin:0 auto;">
            <span style="font-size:12.5px;color:var(--st-text-2);font-weight:600;">Prompt ${state.writtenState.idx + 1} of ${state.writtenState.cards.length}</span>
            <span class="vstudy-badge vstudy-badge--info">Score: ${state.writtenState.score}</span>
          </div>
          <div class="vstudy-card" style="max-width:620px;width:100%;margin:0 auto;padding:22px;display:flex;flex-direction:column;gap:14px;">
            <div>
              <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:var(--st-text-muted);font-weight:700;">Type the matching term</div>
              <div style="font-size:16px;font-weight:600;margin-top:6px;">${escapeHtml(cur.back)}</div>
            </div>
            <form id="vc-wr-form" style="display:flex;gap:8px;">
              <input type="text" id="vc-wr-input" class="vstudy-input" placeholder="Type your answer..." value="${escapeHtml(state.writtenState.checked?.guess || '')}" ${state.writtenState.checked ? 'disabled' : ''}>
              ${!state.writtenState.checked ? `<button type="submit" class="vstudy-btn vstudy-btn--primary">Check</button>` : ''}
            </form>
            ${state.writtenState.checked ? `
              <div style="padding:10px 12px;border-radius:9px;background:${state.writtenState.checked.ok ? 'var(--st-ok-bg)' : 'var(--st-bad-bg)'};color:${state.writtenState.checked.ok ? 'var(--st-ok)' : 'var(--st-bad)'};font-weight:600;font-size:13px;">
                ${state.writtenState.checked.ok ? '● Correct!' : `▲ Expected: ${escapeHtml(cur.front)}`}
              </div>
              <div style="display:flex;justify-content:space-between;gap:8px;">
                ${!state.writtenState.checked.ok ? `<button type="button" class="vstudy-btn" id="vc-wr-override">Override: I was right</button>` : '<span></span>'}
                <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-wr-next">
                  ${state.writtenState.idx + 1 < state.writtenState.cards.length ? 'Next Card →' : 'Finish'}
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
            <div class="vc-card-row grid grid-cols-[1fr_1.4fr_auto] max-[720px]:grid-cols-1 gap-[8px] items-start p-[10px] rounded-[10px] border border-solid border-[var(--st-border)] bg-[var(--st-surface)]" data-card-row="${escapeHtml(c.id)}">
              <input type="text" class="vstudy-input vc-edit-front" value="${escapeHtml(c.front)}" aria-label="Term">
              <input type="text" class="vstudy-input vc-edit-back" value="${escapeHtml(c.back)}" aria-label="Definition">
              <button type="button" class="vstudy-btn vstudy-btn--danger vc-del-card" title="Delete card">×</button>
            </div>
          `).join('')}
        </div>
      `;
    };

