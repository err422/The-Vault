/**
 * @fileoverview Full-Stage Spinning Daily Bonus Wheel Modal Popup.
 * Guarantees that clicking "Spin Daily Wheel" ALWAYS launches an unmistakable,
 * high-craft studio wheel spin with chasing LED bulbs, peg-kicking brass flapper,
 * counting-up chip reward reveal, confetti burst, and explicit Collect confirmation
 * (plus a live countdown + practice spin mode when already claimed today).
 * @module os/apps/casino/views/dailyWheelModal
 */

import casinoService, { formatChips, FREE_SPIN_WEDGES } from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createStudioWheel } from '../shared/studioWheel.js';
import {
  animateCounter,
  burstConfetti,
  flyChipDelta,
  showCasinoToast,
} from '../shared/casinoFx.js';

function fmtFullCountdown(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function openDailyWheelModal(shellEl, { onClaimed = null } = {}) {
  const host = shellEl?.closest?.('.oc-shell') || shellEl || document.querySelector('.oc-shell');
  if (!host) return;

  // Prevent duplicate overlays
  host.querySelector('.oc-daily-wheel-overlay')?.remove();

  let spinning = false;
  let claimedWedge = null;
  let cancelCount = null;
  let clockId = 0;

  const overlay = document.createElement('div');
  overlay.className = 'oc-modal-overlay oc-daily-wheel-overlay';

  const dialog = document.createElement('div');
  dialog.className = 'oc-modal-card oc-daily-wheel-dialog';

  const header = document.createElement('div');
  header.className = 'oc-daily-wheel-head';
  header.innerHTML = `
    <div>
      <div class="oc-daily-wheel-kicker">OBSIDIAN LOUNGE · FREE EVERY 24H</div>
      <h3 class="oc-serif-title">Daily Bonus Wheel</h3>
    </div>
  `;
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'oc-btn-subtle oc-modal-close';
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close Daily Bonus Wheel');
  header.appendChild(closeBtn);

  const stageWrap = document.createElement('div');
  stageWrap.className = 'oc-daily-wheel-stage';
  const canvas = document.createElement('canvas');
  canvas.className = 'oc-studio-wheel-canvas';
  stageWrap.appendChild(canvas);

  const readout = document.createElement('div');
  readout.className = 'oc-daily-wheel-readout';
  const readoutLabel = document.createElement('div');
  readoutLabel.className = 'oc-daily-wheel-sub';
  const readoutVal = document.createElement('div');
  readoutVal.className = 'oc-daily-wheel-prize tabular-nums';
  readout.append(readoutLabel, readoutVal);

  const actions = document.createElement('div');
  actions.className = 'oc-daily-wheel-actions';
  const primaryBtn = document.createElement('button');
  primaryBtn.type = 'button';
  primaryBtn.className = 'oc-btn-gold oc-btn-main';
  actions.appendChild(primaryBtn);

  dialog.append(header, stageWrap, readout, actions);
  overlay.appendChild(dialog);
  host.appendChild(overlay);

  const wheelSize = Math.min(340, Math.max(250, Math.floor(Math.min(window.innerWidth - 72, 340))));
  const segments = FREE_SPIN_WEDGES.map((w, idx) => ({
    ...w,
    highlight: idx >= FREE_SPIN_WEDGES.length - 3,
  }));
  const wheel = createStudioWheel(canvas, {
    segments,
    size: wheelSize,
    hubLabel: '♛',
  });

  function cleanup() {
    clearInterval(clockId);
    cancelCount?.();
    wheel.destroy();
    overlay.remove();
  }

  function syncState() {
    const snap = casinoService.getSnapshot();
    if (claimedWedge) {
      readoutLabel.textContent = 'DAILY PRIZE UNLOCKED';
      primaryBtn.disabled = false;
      primaryBtn.className = 'oc-btn-gold oc-btn-main';
      primaryBtn.textContent = `Collect ${claimedWedge.label} & Close`;
      closeBtn.disabled = false;
      return;
    }

    if (spinning) {
      readoutLabel.textContent = 'SPINNING THE VAULT WHEEL...';
      readoutVal.textContent = 'Good Luck!';
      primaryBtn.disabled = true;
      primaryBtn.textContent = 'Spinning...';
      closeBtn.disabled = true;
      return;
    }

    closeBtn.disabled = false;
    if (snap.canFreeSpin) {
      readoutLabel.textContent = 'READY TO CLAIM · UP TO 7,500 VC';
      readoutVal.textContent = 'Free Spin Available';
      primaryBtn.disabled = false;
      primaryBtn.className = 'oc-btn-gold oc-btn-main';
      primaryBtn.textContent = 'Spin The Wheel';
    } else {
      readoutLabel.textContent = 'NEXT FREE DAILY SPIN UNLOCKS IN';
      readoutVal.textContent = fmtFullCountdown(snap.freeSpinRemainingMs);
      primaryBtn.disabled = false;
      primaryBtn.className = 'oc-btn-outline oc-btn-main';
      primaryBtn.textContent = 'Practice Spin (No Payout)';
    }
  }

  async function handlePrimaryClick() {
    if (spinning) return;

    if (claimedWedge) {
      const balEl = host.querySelector('.oc-balance-readout');
      if (balEl) flyChipDelta(balEl, claimedWedge.value, { tone: 'win' });
      showCasinoToast(host, `Collected +${formatChips(claimedWedge.value)} from the Daily Wheel!`, 'win');
      onClaimed?.(claimedWedge);
      cleanup();
      return;
    }

    const snap = casinoService.getSnapshot();
    if (snap.canFreeSpin) {
      const res = casinoService.claimFreeSpin();
      if (!res.ok) {
        showCasinoToast(host, res.error || 'Daily spin is on cooldown.', 'lose');
        syncState();
        return;
      }

      spinning = true;
      syncState();
      await wheel.spinTo(res.index, { duration: 5600, spins: 7 });
      if (!overlay.isConnected) return;

      spinning = false;
      claimedWedge = res.wedge;
      dialog.classList.add('is-won');
      try {
        soundEngine.playCasinoWin(res.wedge.value >= 2000 ? 'jackpot' : 'big');
      } catch {}
      burstConfetti(dialog, { count: res.wedge.value >= 2000 ? 64 : 42 });
      cancelCount = animateCounter(readoutVal, 0, res.wedge.value, {
        duration: 1200,
        format: (v) => `+${formatChips(v)}`,
      });
      syncState();
    } else {
      // Practice spin so cooldown clicks still give gratifying motion!
      spinning = true;
      syncState();
      const previewIdx = Math.floor(Math.random() * segments.length);
      await wheel.spinTo(previewIdx, { duration: 3600, spins: 5 });
      if (!overlay.isConnected) return;
      spinning = false;
      readoutLabel.textContent = `PRACTICE LANDED ON ${segments[previewIdx].label} · NEXT REAL SPIN IN`;
      showCasinoToast(host, `Practice spin landed on ${segments[previewIdx].label}! Real spin unlocks soon.`, 'gold');
      syncState();
    }
  }

  primaryBtn.addEventListener('click', handlePrimaryClick);
  closeBtn.addEventListener('click', () => {
    if (spinning) return;
    if (claimedWedge) {
      const balEl = host.querySelector('.oc-balance-readout');
      if (balEl) flyChipDelta(balEl, claimedWedge.value, { tone: 'win' });
      onClaimed?.(claimedWedge);
    }
    cleanup();
  });
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay && !spinning) {
      if (claimedWedge) onClaimed?.(claimedWedge);
      cleanup();
    }
  });

  clockId = window.setInterval(() => {
    if (!spinning && !claimedWedge) syncState();
  }, 1000);

  syncState();
}
