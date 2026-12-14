import soundEngine from '../../core/SoundEngine.js';
import studyDataService from '../../services/StudyDataService.js';
import {
  copyRichText,
  printStudyDocument,
  showStudyToast,
  escapeHtml,
} from '../../services/StudyExportService.js';
import {
  deckMasteryPct,
  shuffleArr,
  isFuzzyMatch,
  buildExportHtml,
} from './helpers.js';
import { openImportModal, openShareModal } from './modals.js';
import { renderMainBody } from './views.js';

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

    const state = {
      studyData: studyDataService.getData(),
      activeDeckId: null,
      mode: 'flip',
      paperMode: studyDataService.getPaperMode('vault-cards'),
      flipIndex: 0,
      isFlipped: false,
      flipQueue: [],
      quizState: null,
      matchState: null,
      matchTimerId: null,
      writtenState: null,
    };
    state.activeDeckId = state.studyData.flashcardDecks[0]?.id || null;

    const root = document.createElement('div');
    root.className = `vstudy-root${state.paperMode ? ' is-paper' : ''}`;
    containerEl.replaceChildren(root);

    const getActiveDeck = () => {
      const decks = state.studyData.flashcardDecks || [];
      let found = decks.find((d) => d.id === state.activeDeckId);
      if (!found && decks.length > 0) {
        state.activeDeckId = decks[0].id;
        found = decks[0];
      }
      return found || null;
    };

    const resetFlipQueue = () => {
      const deck = getActiveDeck();
      if (!deck) { state.flipQueue = []; state.flipIndex = 0; state.isFlipped = false; return; }
      // Prioritize lower boxes (cards that need review) first
      state.flipQueue = deck.cards
        .slice()
        .sort((a, b) => (a.box || 1) - (b.box || 1))
        .map((c) => c.id);
      state.flipIndex = 0;
      state.isFlipped = false;
    };

    const startQuiz = () => {
      const deck = getActiveDeck();
      if (!deck || deck.cards.length < 2) {
        state.quizState = null;
        return;
      }
      const order = shuffleArr(deck.cards);
      state.quizState = {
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
      if (!state.quizState || !deck) return;
      const current = state.quizState.cards[state.quizState.idx];
      const others = shuffleArr(deck.cards.filter((c) => c.id !== current.id)).slice(0, 3);
      const opts = shuffleArr([current, ...others]).map((c) => ({ id: c.id, text: c.back }));
      state.quizState.options = opts;
      state.quizState.answered = null;
    };

    const stopMatchTimer = () => {
      if (state.matchTimerId) {
        clearInterval(state.matchTimerId);
        state.matchTimerId = null;
      }
    };

    const startMatch = () => {
      stopMatchTimer();
      const deck = getActiveDeck();
      if (!deck || deck.cards.length < 2) {
        state.matchState = null;
        return;
      }
      const sample = shuffleArr(deck.cards).slice(0, Math.min(6, deck.cards.length));
      const tiles = [];
      for (const c of sample) {
        tiles.push({ tid: `f_${c.id}`, cardId: c.id, side: 'front', text: c.front, matched: false });
        tiles.push({ tid: `b_${c.id}`, cardId: c.id, side: 'back', text: c.back, matched: false });
      }
      state.matchState = {
        tiles: shuffleArr(tiles),
        selectedTid: null,
        missTids: [],
        startedAt: Date.now(),
        elapsedSec: 0,
        done: false
      };
      state.matchTimerId = setInterval(() => {
        if (!state.matchState || state.matchState.done) return;
        state.matchState.elapsedSec = ((Date.now() - state.matchState.startedAt) / 1000).toFixed(1);
        const tEl = root.querySelector('#vc-match-clock');
        if (tEl) tEl.textContent = `${state.matchState.elapsedSec}s`;
      }, 150);
    };

    const startWritten = () => {
      const deck = getActiveDeck();
      if (!deck || deck.cards.length === 0) {
        state.writtenState = null;
        return;
      }
      state.writtenState = {
        cards: shuffleArr(deck.cards),
        idx: 0,
        score: 0,
        checked: null, // { ok, guess }
        done: false
      };
    };

    const rateFlipCard = (rating) => {
      const deck = getActiveDeck();
      if (!deck || state.flipQueue.length === 0) return;
      const cardId = state.flipQueue[state.flipIndex];
      const boxDelta = { again: -4, hard: 0, good: 1, easy: 2 }[rating] ?? 1;
      const intervals = { 1: 0, 2: 3600000, 3: 86400000, 4: 259200000, 5: 604800000 };

      state.studyData = studyDataService.update((d) => {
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
      state.isFlipped = false;
      state.flipIndex = (state.flipIndex + 1) % state.flipQueue.length;
      render();
    };


    const ctx = {
      root,
      state,
      getActiveDeck,
      resetFlipQueue,
      startQuiz,
      startMatch,
      startWritten,
      render: () => render(),
    };

    const render = () => {
      const deck = getActiveDeck();
      root.classList.toggle('is-paper', state.paperMode);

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
              ].map(([id, lbl]) => `<button type="button" class="vstudy-tab ${state.mode === id ? 'is-active' : ''}" data-mode="${id}">${lbl}</button>`).join('')}
            </div>
          </div>
          <div class="vstudy-actions">
            <button type="button" class="vstudy-btn" id="vc-btn-import">Import</button>
            <button type="button" class="vstudy-btn" id="vc-btn-share">Share 24h</button>
            <button type="button" class="vstudy-btn" id="vc-btn-copy" title="Copy rich text for Google Docs / Word">Copy Docs</button>
            <button type="button" class="vstudy-btn" id="vc-btn-print" title="Print or save PDF study guide">Print PDF</button>
            <button type="button" class="vstudy-btn vstudy-btn--paper ${state.paperMode ? 'is-on' : ''}" id="vc-btn-paper">${state.paperMode ? 'Paper: On' : 'Paper'}</button>
          </div>
        </header>

        <div class="vc-layout flex-1 flex min-h-0 overflow-hidden max-[720px]:flex-col">
          <aside class="vc-sidebar w-[236px] shrink-0 bg-[var(--st-sidebar)] border-r border-solid border-[var(--st-border)] flex flex-col p-[12px] gap-[10px] overflow-hidden max-[720px]:w-full max-[720px]:max-h-[155px] max-[720px]:border-r-0 max-[720px]:border-b">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <span style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--st-text-muted);">Decks (${state.studyData.flashcardDecks.length})</span>
              <button type="button" class="vstudy-btn vstudy-btn--primary" id="vc-new-deck-btn" style="padding:4px 9px;font-size:11.5px;">+ New</button>
            </div>
            <div class="vc-deck-list flex-1 overflow-y-auto flex flex-col gap-[6px]">
              ${state.studyData.flashcardDecks.map((d) => {
                const m = deckMasteryPct(d);
                return `<button type="button" class="vc-deck-item text-left w-full py-[10px] px-[11px] rounded-[10px] border border-solid border-[var(--st-border)] bg-[var(--st-surface)] text-[var(--st-text)] cursor-pointer [font-family:inherit] flex flex-col gap-[4px] [transition:border-color_140ms_ease,background_140ms_ease] hover:bg-[var(--st-surface-2)] [&.is-active]:border-[var(--st-accent)] [&.is-active]:bg-[var(--st-accent-soft)] ${d.id === deck?.id ? 'is-active' : ''}" data-deck-id="${escapeHtml(d.id)}">
                  <div class="vc-deck-title font-bold text-[13px] overflow-hidden text-ellipsis whitespace-nowrap">${escapeHtml(d.title)}</div>
                  <div class="vc-deck-meta flex justify-between text-[11px] text-[var(--st-text-2)]"><span>${d.cards.length} cards</span><span>${m}% mastered</span></div>
                  <div class="vc-bar h-[4px] rounded-[99px] bg-[var(--st-border)] overflow-hidden [&>span]:block [&>span]:h-full [&>span]:bg-[var(--st-ok)] [&>span]:[transition:width_220ms_ease]"><span style="width:${m}%;"></span></div>
                </button>`;
              }).join('')}
            </div>
          </aside>
          <main class="vc-main flex-1 min-w-0 overflow-y-auto py-[18px] px-[20px] flex flex-col gap-[14px]">${renderMainBody(ctx, deck)}</main>
        </div>
      `;

      // Bind topbar controls
      root.querySelectorAll('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopMatchTimer();
          state.mode = btn.dataset.mode;
          if (state.mode === 'flip') resetFlipQueue();
          else if (state.mode === 'quiz') startQuiz();
          else if (state.mode === 'match') startMatch();
          else if (state.mode === 'written') startWritten();
          soundEngine.playClick();
          render();
        });
      });

      root.querySelector('#vc-btn-import')?.addEventListener('click', openImportModal);
      root.querySelector('#vc-btn-share')?.addEventListener('click', openShareModal);
      root.querySelector('#vc-btn-paper')?.addEventListener('click', () => {
        state.paperMode = !state.paperMode;
        studyDataService.setPaperMode('vault-cards', state.paperMode);
        soundEngine.playToggle(state.paperMode);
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
        state.studyData = studyDataService.update((d) => {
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
        state.activeDeckId = newId;
        state.mode = 'manage';
        render();
      };

      root.querySelector('#vc-new-deck-btn')?.addEventListener('click', createBlankDeck);
      root.querySelector('#vc-empty-new')?.addEventListener('click', createBlankDeck);

      root.querySelectorAll('[data-deck-id]').forEach((btn) => {
        btn.addEventListener('click', () => {
          stopMatchTimer();
          state.activeDeckId = btn.dataset.deckId;
          resetFlipQueue();
          if (state.mode === 'quiz') startQuiz();
          if (state.mode === 'match') startMatch();
          if (state.mode === 'written') startWritten();
          soundEngine.playClick();
          render();
        });
      });

      root.querySelectorAll('[data-go-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.mode = btn.dataset.goMode;
          render();
        });
      });

      // Flip mode bindings
      const flipEl = root.querySelector('#vc-flip-card');
      flipEl?.addEventListener('click', () => {
        state.isFlipped = !state.isFlipped;
        soundEngine.playClick();
        flipEl.classList.toggle('is-flipped', state.isFlipped);
      });
      root.querySelector('#vc-prev-card')?.addEventListener('click', () => {
        if (!state.flipQueue.length) return;
        state.isFlipped = false;
        state.flipIndex = (state.flipIndex - 1 + state.flipQueue.length) % state.flipQueue.length;
        render();
      });
      root.querySelector('#vc-next-card')?.addEventListener('click', () => {
        if (!state.flipQueue.length) return;
        state.isFlipped = false;
        state.flipIndex = (state.flipIndex + 1) % state.flipQueue.length;
        render();
      });
      root.querySelector('#vc-shuffle-cards')?.addEventListener('click', () => {
        state.flipQueue = shuffleArr(state.flipQueue);
        state.flipIndex = 0;
        state.isFlipped = false;
        render();
        showStudyToast(root, 'Shuffled cards');
      });
      root.querySelectorAll('[data-rate]').forEach((btn) => {
        btn.addEventListener('click', () => rateFlipCard(btn.dataset.rate));
      });

      // Quiz bindings
      root.querySelectorAll('[data-quiz-opt]').forEach((btn) => {
        btn.addEventListener('click', () => {
          if (!state.quizState || state.quizState.answered) return;
          const idx = Number(btn.dataset.quizOpt);
          const cur = state.quizState.cards[state.quizState.idx];
          const chosen = state.quizState.options[idx];
          const correct = chosen.id === cur.id;
          if (correct) state.quizState.score += 1;
          state.quizState.answered = { chosenIdx: idx };
          soundEngine.playToggle(correct);
          render();
        });
      });
      root.querySelector('#vc-quiz-next')?.addEventListener('click', () => {
        if (!state.quizState) return;
        state.quizState.idx += 1;
        if (state.quizState.idx >= state.quizState.cards.length) state.quizState.done = true;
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
          if (!state.matchState || state.matchState.done) return;
          const tid = btn.dataset.tileId;
          const tile = state.matchState.tiles.find((t) => t.tid === tid);
          if (!tile || tile.matched) return;
          if (!state.matchState.selectedTid) {
            state.matchState.selectedTid = tid;
            state.matchState.missTids = [];
            render();
            return;
          }
          if (state.matchState.selectedTid === tid) {
            state.matchState.selectedTid = null;
            render();
            return;
          }
          const prev = state.matchState.tiles.find((t) => t.tid === state.matchState.selectedTid);
          if (prev && prev.cardId === tile.cardId && prev.side !== tile.side) {
            prev.matched = true;
            tile.matched = true;
            state.matchState.selectedTid = null;
            state.matchState.missTids = [];
            soundEngine.playToggle(true);
            if (state.matchState.tiles.every((t) => t.matched)) {
              state.matchState.done = true;
              state.matchState.elapsedSec = ((Date.now() - state.matchState.startedAt) / 1000).toFixed(1);
              stopMatchTimer();
              soundEngine.playUnlock();
            }
            render();
          } else {
            state.matchState.missTids = [state.matchState.selectedTid, tid];
            state.matchState.selectedTid = null;
            soundEngine.playToggle(false);
            render();
            setTimeout(() => {
              if (state.matchState) {
                state.matchState.missTids = [];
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
        if (!state.writtenState || state.writtenState.checked) return;
        const guess = root.querySelector('#vc-wr-input')?.value || '';
        const cur = state.writtenState.cards[state.writtenState.idx];
        const ok = isFuzzyMatch(guess, cur.front);
        if (ok) state.writtenState.score += 1;
        state.writtenState.checked = { ok, guess };
        soundEngine.playToggle(ok);
        render();
      });
      root.querySelector('#vc-wr-override')?.addEventListener('click', () => {
        if (!state.writtenState || !state.writtenState.checked || state.writtenState.checked.ok) return;
        state.writtenState.checked.ok = true;
        state.writtenState.score += 1;
        render();
      });
      root.querySelector('#vc-wr-next')?.addEventListener('click', () => {
        if (!state.writtenState) return;
        state.writtenState.idx += 1;
        state.writtenState.checked = null;
        if (state.writtenState.idx >= state.writtenState.cards.length) state.writtenState.done = true;
        render();
        root.querySelector('#vc-wr-input')?.focus();
      });
      root.querySelector('#vc-wr-restart')?.addEventListener('click', () => { startWritten(); render(); });

      // Manage bindings
      if (state.mode === 'manage' && deck) {
        root.querySelector('#vc-deck-title-in')?.addEventListener('change', (e) => {
          const val = e.target.value.trim().slice(0, 80) || 'Untitled Deck';
          state.studyData = studyDataService.update((d) => {
            const target = d.flashcardDecks.find((x) => x.id === deck.id);
            if (target) target.title = val;
          });
          render();
        });
        root.querySelector('#vc-deck-subj-in')?.addEventListener('change', (e) => {
          const val = e.target.value.trim().slice(0, 36);
          state.studyData = studyDataService.update((d) => {
            const target = d.flashcardDecks.find((x) => x.id === deck.id);
            if (target) target.subject = val;
          });
        });
        root.querySelector('#vc-delete-deck')?.addEventListener('click', () => {
          state.studyData = studyDataService.update((d) => {
            d.flashcardDecks = d.flashcardDecks.filter((x) => x.id !== deck.id);
          });
          state.activeDeckId = state.studyData.flashcardDecks[0]?.id || null;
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
          state.studyData = studyDataService.update((d) => {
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
            state.studyData = studyDataService.update((d) => {
              const c = d.flashcardDecks.find((x) => x.id === deck.id)?.cards.find((y) => y.id === cid);
              if (c) c.front = e.target.value.slice(0, 500);
            });
          });
          row.querySelector('.vc-edit-back')?.addEventListener('change', (e) => {
            state.studyData = studyDataService.update((d) => {
              const c = d.flashcardDecks.find((x) => x.id === deck.id)?.cards.find((y) => y.id === cid);
              if (c) c.back = e.target.value.slice(0, 800);
            });
          });
          row.querySelector('.vc-del-card')?.addEventListener('click', () => {
            state.studyData = studyDataService.update((d) => {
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
      if (state.mode === 'flip' && e.code === 'Space') {
        e.preventDefault();
        state.isFlipped = !state.isFlipped;
        root.querySelector('#vc-flip-card')?.classList.toggle('is-flipped', state.isFlipped);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const unsub = studyDataService.subscribe((next, reason) => {
      state.studyData = next;
      if (reason === 'cloud-hydrate') {
        state.paperMode = Boolean(next.paperModes?.['vault-cards']);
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

