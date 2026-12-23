/**
 * @fileoverview Real-time reflex & speed games for Vault Versus:
 * Live Typing Race and Best-of-5 Reaction Duel.
 * @module os/apps/vault-versus/speedGames
 */

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const TYPING_PASSAGES = [
  'The quick obsidian fox leaps cleanly across twelve silent glass tiles before the midnight clock strikes.',
  'Precision beats speed when every single keystroke builds steady rhythm, clean accuracy, and unstoppable flow.',
  'Signal packets glide directly between two browsers through peer channels with zero server lag in between.',
  'Mastery starts with small deliberate reps until complex patterns feel effortless under pressure and bright lights.',
  'Clean architecture keeps every module small, focused, and resilient when features scale across the whole system.',
];

// ============================================================================
// 5. LIVE TYPING RACE
// ============================================================================
export function mountTypingRaceGame(stageEl, ctx) {
  const mySlot = ctx.mode === 'online' ? (ctx.role === 'host' ? 1 : 2) : 1;
  let passageIdx = Math.floor(Math.random() * TYPING_PASSAGES.length);
  let phase = 'ready'; // 'ready' | 'racing' | 'p2-ready' | 'done'
  let activeLocalPlayer = 1;
  let startTime = 0;
  let typed = '';
  let totalKeys = 0;
  let correctKeys = 0;

  let stats = {
    1: { pct: 0, wpm: 0, acc: 100, done: false, ms: 0 },
    2: { pct: 0, wpm: 0, acc: 100, done: false, ms: 0 },
  };
  let winner = 0;

  function passage() {
    return TYPING_PASSAGES[passageIdx % TYPING_PASSAGES.length];
  }

  function startRun(fromPeer = false, forcedIdx = null) {
    if (forcedIdx !== null) passageIdx = forcedIdx;
    else if (!fromPeer && (ctx.mode === 'online' || activeLocalPlayer === 1)) {
      passageIdx = (passageIdx + 1 + Math.floor(Math.random() * 3)) % TYPING_PASSAGES.length;
    }

    if (ctx.mode === 'online' || activeLocalPlayer === 1) {
      stats = {
        1: { pct: 0, wpm: 0, acc: 100, done: false, ms: 0 },
        2: { pct: 0, wpm: 0, acc: 100, done: false, ms: 0 },
      };
      winner = 0;
    }

    typed = '';
    totalKeys = 0;
    correctKeys = 0;
    phase = 'racing';
    startTime = performance.now();

    if (!fromPeer && ctx.mode === 'online') {
      ctx.send({ t: 'tr-start', g: 'typing', passageIdx });
    }
    ctx.playTick();
    render();
    stageEl.querySelector('#vv-tr-input')?.focus();
  }

  function evaluateWinner() {
    if (!stats[1].done || !stats[2].done || winner) return;
    if (stats[1].wpm > stats[2].wpm || (stats[1].wpm === stats[2].wpm && stats[1].ms <= stats[2].ms)) {
      winner = 1;
    } else {
      winner = 2;
    }
    phase = 'done';
    ctx.recordWin(winner);
    ctx.playWin();
  }

  function updateHudOnly() {
    const p = passage();
    const displayEl = stageEl.querySelector('#vv-tr-passage');
    if (displayEl) {
      let html = '';
      for (let i = 0; i < p.length; i++) {
        const ch = esc(p[i]);
        if (i < typed.length) {
          html += typed[i] === p[i]
            ? `<span class="text-[#34d399]">${ch}</span>`
            : `<span class="bg-[rgba(239,68,68,0.35)] text-[#fca5a5] rounded-[2px]">${ch}</span>`;
        } else if (i === typed.length) {
          html += `<span class="bg-[#8b5cf6] text-white rounded-[2px]">${ch}</span>`;
        } else {
          html += `<span class="text-[#7b7d94]">${ch}</span>`;
        }
      }
      displayEl.innerHTML = html;
    }
    for (const slot of [1, 2]) {
      const bar = stageEl.querySelector(`#vv-tr-bar-${slot}`);
      const lbl = stageEl.querySelector(`#vv-tr-lbl-${slot}`);
      if (bar) bar.style.width = `${stats[slot].pct}%`;
      if (lbl) lbl.textContent = `${stats[slot].wpm} WPM · ${stats[slot].acc}% · ${stats[slot].pct}%`;
    }
  }

  function render() {
    const p = passage();
    const curSlot = ctx.mode === 'online' ? mySlot : activeLocalPlayer;
    const curName = curSlot === 1 ? ctx.p1Name : ctx.p2Name;

    stageEl.innerHTML = `
      <div class="flex flex-col gap-[12px] w-full max-w-[660px] mx-auto">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-[10px]">
          ${[1, 2]
            .map((slot) => {
              const name = slot === 1 ? ctx.p1Name : ctx.p2Name;
              const color = slot === 1 ? 'bg-[#8b5cf6]' : 'bg-[#f59e0b]';
              return `
                <div class="p-[10px] rounded-[9px] bg-[rgba(14,15,24,0.88)] border border-solid ${winner === slot ? 'border-[#34d399]' : 'border-white/[0.1]'} flex flex-col gap-[6px]">
                  <div class="flex items-center justify-between text-[12px]">
                    <span class="font-bold text-[#f4f4f7]">${esc(name)} ${winner === slot ? '🏆' : ''}</span>
                    <span id="vv-tr-lbl-${slot}" class="font-[var(--vault-font-mono,monospace)] text-[11px] text-[#a5a7be]">${stats[slot].wpm} WPM · ${stats[slot].acc}% · ${stats[slot].pct}%</span>
                  </div>
                  <div class="h-[6px] rounded-full bg-white/[0.08] overflow-hidden">
                    <div id="vv-tr-bar-${slot}" class="h-full ${color} transition-[width] duration-100" style="width:${stats[slot].pct}%"></div>
                  </div>
                </div>
              `;
            })
            .join('')}
        </div>

        <div class="p-[16px] rounded-[10px] bg-[rgba(11,12,20,0.92)] border border-solid border-white/[0.1] font-[var(--vault-font-mono,monospace)] text-[16px] leading-[1.7] tracking-[0.01em]" id="vv-tr-passage">
          ${esc(p)}
        </div>

        ${
          phase === 'racing'
            ? `
              <input type="text" id="vv-tr-input" value="${esc(typed)}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"
                placeholder="${esc(curName)}: start typing the passage above..."
                class="w-full h-[42px] px-[14px] rounded-[9px] bg-[#080910] border border-solid border-[rgba(139,92,246,0.55)] text-[14px] font-[var(--vault-font-mono,monospace)] text-white focus:outline-none" />
            `
            : `
              <div class="flex items-center justify-between gap-[10px] flex-wrap p-[12px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1]">
                <span class="text-[13px] font-semibold text-[#e4e4ee]">
                  ${
                    phase === 'p2-ready'
                      ? `${esc(ctx.p1Name)} finished at ${stats[1].wpm} WPM! Hand keyboard to ${esc(ctx.p2Name)}.`
                      : phase === 'done'
                        ? `${esc(winner === 1 ? ctx.p1Name : ctx.p2Name)} wins the Typing Race!`
                        : ctx.mode === 'online'
                          ? 'Click Start Race to launch simultaneously for both peers.'
                          : `${esc(ctx.p1Name)} types first, then ${esc(ctx.p2Name)} races the same passage.`
                  }
                </span>
                <button type="button" id="vv-tr-start" class="appearance-none border border-solid border-[rgba(196,181,253,0.4)] bg-[#8b5cf6] text-white text-[12.5px] font-semibold px-[16px] py-[8px] rounded-[8px] cursor-pointer hover:bg-[#7c3aed]">
                  ${phase === 'p2-ready' ? `Start ${esc(ctx.p2Name)}'s Run` : phase === 'done' ? 'New Passage & Rematch' : 'Start Race'}
                </button>
              </div>
            `
        }
      </div>
    `;

    updateHudOnly();

    stageEl.querySelector('#vv-tr-start')?.addEventListener('click', () => {
      if (phase === 'done') activeLocalPlayer = 1;
      startRun(false, phase === 'p2-ready' ? passageIdx : null);
    });

    const input = stageEl.querySelector('#vv-tr-input');
    input?.addEventListener('input', () => {
      const nextVal = input.value;
      if (nextVal.length > typed.length) {
        const idx = nextVal.length - 1;
        totalKeys++;
        if (nextVal[idx] === p[idx]) correctKeys++;
      }
      typed = nextVal;

      let matched = 0;
      while (matched < typed.length && matched < p.length && typed[matched] === p[matched]) {
        matched++;
      }

      const elapsedMs = Math.max(250, performance.now() - startTime);
      const wpm = Math.round((matched / 5) / (elapsedMs / 60000));
      const acc = totalKeys > 0 ? Math.max(0, Math.min(100, Math.round((correctKeys / totalKeys) * 100))) : 100;
      const pct = Math.min(100, Math.round((matched / p.length) * 100));
      const finished = typed === p;

      stats[curSlot] = { pct, wpm, acc, done: finished, ms: Math.round(elapsedMs) };

      if (ctx.mode === 'online') {
        ctx.send({ t: 'tr-prog', g: 'typing', slot: curSlot, ...stats[curSlot] });
      }

      updateHudOnly();

      if (finished) {
        if (ctx.mode === 'local') {
          if (activeLocalPlayer === 1) {
            activeLocalPlayer = 2;
            phase = 'p2-ready';
            ctx.playTick();
            render();
          } else {
            evaluateWinner();
            render();
          }
        } else {
          if (stats[1].done && stats[2].done) {
            evaluateWinner();
          } else {
            // First finisher wins immediately in online mode!
            winner = curSlot;
            phase = 'done';
            ctx.recordWin(winner);
            ctx.playWin();
          }
          render();
        }
      }
    });
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'typing') return;
      if (msg.t === 'tr-start') {
        startRun(true, msg.passageIdx);
        return;
      }
      if (msg.t === 'tr-prog') {
        const peerSlot = mySlot === 1 ? 2 : 1;
        stats[peerSlot] = {
          pct: Number(msg.pct) || 0,
          wpm: Number(msg.wpm) || 0,
          acc: Number(msg.acc) || 100,
          done: Boolean(msg.done),
          ms: Number(msg.ms) || 0,
        };
        if (stats[peerSlot].done && !winner) {
          winner = peerSlot;
          phase = 'done';
          ctx.recordWin(winner);
          ctx.playWin();
          render();
        } else {
          updateHudOnly();
        }
      }
    },
    destroy() {},
  };
}

// ============================================================================
// 6. REACTION DUEL (Best-of-5 Millisecond Reflex — Split Keys A vs L or Online)
// ============================================================================
export function mountReactionDuelGame(stageEl, ctx) {
  const mySlot = ctx.mode === 'online' ? (ctx.role === 'host' ? 1 : 2) : null;
  let score = { 1: 0, 2: 0 };
  let round = 0;
  let phase = 'idle'; // 'idle' | 'arming' | 'go' | 'round-over' | 'match-over'
  let goTimestamp = 0;
  let armTimer = null;
  let roundResults = { 1: null, 2: null }; // ms or 'FOUL'
  let headline = 'Best of 5 rounds. Strike the instant the beacon flashes EMERALD!';
  let subline = ctx.mode === 'local'
    ? `Pass-and-Play Split Keyboard: ${ctx.p1Name} presses [A] · ${ctx.p2Name} presses [L]`
    : 'Press [SPACE] or click the arena beacon the instant it turns green.';

  function clearArm() {
    window.clearTimeout(armTimer);
    armTimer = null;
  }

  function startRound(fromPeer = false, delayMs = null) {
    clearArm();
    if (phase === 'match-over') {
      score = { 1: 0, 2: 0 };
      round = 0;
    }
    round++;
    roundResults = { 1: null, 2: null };
    phase = 'arming';
    headline = `Round ${round} — Hold steady...`;
    subline = 'Do NOT strike before the emerald flash!';
    const wait = delayMs ?? (1400 + Math.floor(Math.random() * 2400));

    if (!fromPeer && ctx.mode === 'online') {
      ctx.send({ t: 'rd-arm', g: 'reaction', delay: wait, round });
    }
    render();

    armTimer = window.setTimeout(() => {
      if (phase !== 'arming') return;
      phase = 'go';
      goTimestamp = performance.now();
      headline = 'STRIKE NOW!';
      subline = ctx.mode === 'local' ? '[A] vs [L]!' : 'PRESS SPACE OR CLICK!';
      ctx.playTick();
      render();
    }, wait);
  }

  function resolveRound(winnerSlot, detail) {
    clearArm();
    score[winnerSlot]++;
    if (score[winnerSlot] >= 3) {
      phase = 'match-over';
      headline = `${winnerSlot === 1 ? ctx.p1Name : ctx.p2Name} Wins the Reaction Duel (${score[1]}–${score[2]})!`;
      subline = detail;
      ctx.recordWin(winnerSlot);
      ctx.playWin();
    } else {
      phase = 'round-over';
      headline = `${winnerSlot === 1 ? ctx.p1Name : ctx.p2Name} takes Round ${round}!`;
      subline = detail;
      ctx.playTick();
    }
    render();
  }

  function handleStrike(playerSlot, fromPeer = false, remoteMs = null) {
    if (phase !== 'arming' && phase !== 'go') return;

    if (phase === 'arming') {
      // False start!
      if (!fromPeer && ctx.mode === 'online') {
        ctx.send({ t: 'rd-strike', g: 'reaction', slot: playerSlot, ms: -1 });
      }
      const other = playerSlot === 1 ? 2 : 1;
      resolveRound(other, `False start by ${playerSlot === 1 ? ctx.p1Name : ctx.p2Name}! Point awarded to ${other === 1 ? ctx.p1Name : ctx.p2Name}.`);
      return;
    }

    const ms = remoteMs !== null ? remoteMs : Math.max(1, Math.round(performance.now() - goTimestamp));
    if (roundResults[playerSlot] !== null) return;
    roundResults[playerSlot] = ms;

    if (ctx.mode === 'local') {
      resolveRound(playerSlot, `${playerSlot === 1 ? ctx.p1Name : ctx.p2Name} reacted in ${ms} ms!`);
      return;
    }

    if (!fromPeer) {
      ctx.send({ t: 'rd-strike', g: 'reaction', slot: playerSlot, ms });
    }

    if (roundResults[1] !== null && roundResults[2] !== null) {
      const r1 = roundResults[1];
      const r2 = roundResults[2];
      const winSlot = r1 <= r2 ? 1 : 2;
      resolveRound(winSlot, `${ctx.p1Name}: ${r1} ms vs ${ctx.p2Name}: ${r2} ms`);
    } else {
      headline = `Locked in: ${ms} ms! Waiting for opponent's time...`;
      render();
    }
  }

  const onKeyDown = (e) => {
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    if (ctx.mode === 'local') {
      if (k === 'a') { e.preventDefault(); handleStrike(1); }
      else if (k === 'l') { e.preventDefault(); handleStrike(2); }
    } else if (k === ' ') {
      if (phase === 'arming' || phase === 'go') {
        e.preventDefault();
        handleStrike(mySlot);
      }
    }
  };
  window.addEventListener('keydown', onKeyDown);

  function render() {
    let beaconCls = 'bg-[rgba(18,19,30,0.92)] border-white/[0.12]';
    if (phase === 'arming') beaconCls = 'bg-[rgba(127,29,29,0.55)] border-[rgba(248,113,113,0.5)]';
    else if (phase === 'go') beaconCls = 'bg-[rgba(16,185,129,0.34)] border-[#34d399] shadow-[0_0_40px_rgba(16,185,129,0.35)]';

    const showStartBtn = phase === 'idle' || phase === 'round-over' || phase === 'match-over';
    const canHostStart = ctx.mode === 'local' || ctx.role === 'host';

    stageEl.innerHTML = `
      <div class="flex flex-col items-center gap-[14px] w-full max-w-[540px] mx-auto">
        <div class="w-full grid grid-cols-2 gap-[10px]">
          <div class="p-[10px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1] flex items-center justify-between">
            <span class="text-[12.5px] font-bold text-[#c4b5fd]">${esc(ctx.p1Name)} ${ctx.mode === 'local' ? '[A]' : ''}</span>
            <span class="text-[20px] font-black font-[var(--vault-font-mono,monospace)] text-white">${score[1]}</span>
          </div>
          <div class="p-[10px] rounded-[9px] bg-white/[0.04] border border-solid border-white/[0.1] flex items-center justify-between">
            <span class="text-[12.5px] font-bold text-[#fbbf24]">${esc(ctx.p2Name)} ${ctx.mode === 'local' ? '[L]' : ''}</span>
            <span class="text-[20px] font-black font-[var(--vault-font-mono,monospace)] text-white">${score[2]}</span>
          </div>
        </div>

        <button type="button" id="vv-rd-beacon" class="w-full min-h-[210px] rounded-[14px] border-2 border-solid ${beaconCls} flex flex-col items-center justify-center gap-[10px] p-[24px] cursor-pointer transition-all duration-100">
          <div class="text-[22px] font-extrabold tracking-[-0.02em] text-white">${esc(headline)}</div>
          <div class="text-[13px] text-[#cfd1e2]">${esc(subline)}</div>
        </button>

        ${
          ctx.mode === 'local' && (phase === 'arming' || phase === 'go')
            ? `
              <div class="w-full grid grid-cols-2 gap-[10px]">
                <button type="button" id="vv-rd-p1" class="h-[46px] rounded-[9px] border border-solid border-[rgba(167,139,250,0.45)] bg-[rgba(139,92,246,0.22)] text-white font-bold cursor-pointer active:scale-[0.98]">${esc(ctx.p1Name)} Tap [A]</button>
                <button type="button" id="vv-rd-p2" class="h-[46px] rounded-[9px] border border-solid border-[rgba(251,191,36,0.45)] bg-[rgba(245,158,11,0.22)] text-white font-bold cursor-pointer active:scale-[0.98]">${esc(ctx.p2Name)} Tap [L]</button>
              </div>
            `
            : ''
        }

        ${
          showStartBtn
            ? canHostStart
              ? `<button type="button" id="vv-rd-next" class="appearance-none border border-solid border-[rgba(196,181,253,0.4)] bg-[#8b5cf6] text-white text-[13px] font-semibold px-[20px] py-[9px] rounded-[8px] cursor-pointer hover:bg-[#7c3aed]">${phase === 'idle' ? 'Start Round 1' : phase === 'match-over' ? 'Play Again (Best of 5)' : `Start Round ${round + 1}`}</button>`
              : `<div class="text-[12px] text-[#9b9cb2]">Waiting for ${esc(ctx.p1Name)} to start the next round...</div>`
            : ''
        }
      </div>
    `;

    stageEl.querySelector('#vv-rd-beacon')?.addEventListener('click', () => {
      if (ctx.mode === 'online' && (phase === 'arming' || phase === 'go')) {
        handleStrike(mySlot);
      }
    });
    stageEl.querySelector('#vv-rd-p1')?.addEventListener('click', () => handleStrike(1));
    stageEl.querySelector('#vv-rd-p2')?.addEventListener('click', () => handleStrike(2));
    stageEl.querySelector('#vv-rd-next')?.addEventListener('click', () => startRound(false));
  }

  render();

  return {
    onPeerMessage(msg) {
      if (msg.g !== 'reaction') return;
      if (msg.t === 'rd-arm') {
        startRound(true, Number(msg.delay) || 1800);
        return;
      }
      if (msg.t === 'rd-strike') {
        if (msg.ms === -1) {
          handleStrike(msg.slot, true, -1);
        } else {
          handleStrike(msg.slot, true, Number(msg.ms) || 250);
        }
      }
    },
    destroy() {
      clearArm();
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
