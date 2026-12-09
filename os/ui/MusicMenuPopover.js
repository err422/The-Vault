/**
 * ============================================================================
 *  MusicMenuPopover.js — Top Menu Bar Mini-Player Trigger & Popover
 * ============================================================================
 *  Mounts a compact obsidian music trigger into TopMenuBar that opens a
 *  sleek mini-player popover synced live with the global MusicEngine.
 * ============================================================================
 */

import AppRegistry from '../core/AppRegistry.js';
import soundEngine from '../core/SoundEngine.js';
import musicEngine from '../core/MusicEngine.js';
import { createUiIconEl } from './IconRegistry.js';

const STYLE_ID = 'vault-music-menubar-styles';

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement('style');
  s.id = STYLE_ID;
  s.textContent = `
    .vmp-trigger {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 22px;
      max-width: 150px;
      padding: 0 7px;
      border-radius: 5px;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f4f8;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      white-space: nowrap;
      overflow: hidden;
      transition: background 140ms, border-color 140ms;
    }
    .vmp-trigger:hover, .vmp-trigger.open {
      background: rgba(255, 255, 255, 0.12);
      border-color: rgba(255, 255, 255, 0.22);
    }
    .vmp-trigger.is-playing {
      border-color: rgba(244, 63, 94, 0.45);
      background: rgba(244, 63, 94, 0.14);
    }
    .vmp-trigger-label {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vmp-popover {
      position: fixed;
      top: 38px;
      right: 16px;
      width: 306px;
      max-width: calc(100vw - 24px);
      background: rgba(13, 13, 21, 0.97);
      border: 1px solid rgba(255, 255, 255, 0.12);
      border-radius: 13px;
      box-shadow: 0 20px 48px rgba(0, 0, 0, 0.62);
      backdrop-filter: blur(20px);
      -webkit-backdrop-filter: blur(20px);
      color: #f4f4f8;
      font-family: var(--vault-font-sans, system-ui, sans-serif);
      padding: 14px;
      z-index: 9520;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .vmp-top {
      display: flex;
      align-items: center;
      gap: 11px;
      min-width: 0;
    }
    .vmp-art {
      width: 48px;
      height: 48px;
      border-radius: 9px;
      overflow: hidden;
      flex: none;
      background: #171724;
      border: 1px solid rgba(255, 255, 255, 0.1);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .vmp-art img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .vmp-meta { min-width: 0; flex: 1; }
    .vmp-title {
      font-size: 13px;
      font-weight: 700;
      color: #ffffff;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .vmp-sub {
      font-size: 11.5px;
      color: rgba(244, 244, 248, 0.58);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-top: 2px;
    }
    .vmp-controls {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
    }
    .vmp-icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.1);
      background: rgba(255, 255, 255, 0.05);
      color: #f4f4f8;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .vmp-icon-btn:hover { background: rgba(255, 255, 255, 0.12); }
    .vmp-icon-btn.primary {
      width: 38px;
      height: 38px;
      background: #ffffff;
      color: #08080c;
      border-color: transparent;
    }
    .vmp-vol {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 11px;
      color: rgba(244, 244, 248, 0.62);
      font-variant-numeric: tabular-nums;
    }
    .vmp-vol input {
      flex: 1;
      accent-color: #f43f5e;
      cursor: pointer;
    }
    .vmp-foot {
      display: flex;
      gap: 6px;
      padding-top: 8px;
      border-top: 1px solid rgba(255, 255, 255, 0.08);
    }
    .vmp-foot-btn {
      flex: 1;
      height: 29px;
      border-radius: 7px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.06);
      color: #f4f4f8;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
    }
    .vmp-foot-btn:hover { background: rgba(255, 255, 255, 0.12); }
    .vmp-foot-btn.active {
      background: rgba(139, 92, 246, 0.25);
      border-color: rgba(139, 92, 246, 0.55);
    }
  `;
  document.head.appendChild(s);
}

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined && text !== null) n.textContent = String(text);
  return n;
}

export function mountMusicTrigger(rightTrayEl) {
  if (!rightTrayEl) return () => {};
  injectStyles();
  musicEngine.init();

  const trigger = el('button', 'vmp-trigger');
  trigger.type = 'button';
  trigger.title = 'Vault Music Mini-Player';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-expanded', 'false');
  rightTrayEl.appendChild(trigger);

  let isOpen = false;
  let popover = null;

  const close = () => {
    if (!isOpen) return;
    isOpen = false;
    popover?.remove();
    popover = null;
    renderTrigger();
  };

  const renderTrigger = () => {
    const st = musicEngine.getState();
    const tr = st.currentTrack;
    trigger.replaceChildren();
    trigger.appendChild(createUiIconEl(st.isPlaying ? 'waveform' : 'music', { size: 13 }));
    if (st.isPlaying || st.needsResume) {
      trigger.appendChild(el('span', 'vmp-trigger-label', st.needsResume ? 'Resume' : (tr?.title || 'Music')));
    }
    trigger.classList.toggle('is-playing', Boolean(st.isPlaying));
    trigger.classList.toggle('open', isOpen);
    trigger.setAttribute('aria-expanded', String(isOpen));
  };

  const renderPopover = () => {
    if (!isOpen) return;
    const st = musicEngine.getState();
    const tr = st.currentTrack;
    if (!popover) {
      popover = el('div', 'vmp-popover');
      popover.setAttribute('role', 'dialog');
      popover.setAttribute('aria-label', 'Vault Music Controls');
      document.body.appendChild(popover);
    }
    popover.replaceChildren();

    const top = el('div', 'vmp-top');
    const art = el('div', 'vmp-art');
    if (tr?.artwork) {
      const img = document.createElement('img');
      img.src = tr.artwork;
      img.alt = tr.title || 'Artwork';
      img.referrerPolicy = 'no-referrer';
      img.addEventListener('error', () => {
        art.replaceChildren(createUiIconEl('disc', { size: 22 }));
      });
      art.appendChild(img);
    } else {
      art.appendChild(createUiIconEl('disc', { size: 22 }));
    }

    const meta = el('div', 'vmp-meta');
    meta.append(
      el('div', 'vmp-title', tr?.title || 'Vault Music'),
      el('div', 'vmp-sub', st.needsResume
        ? 'Paused by browser · Tap Resume'
        : (st.radioStatus === 'offline' ? 'Station offline' : (tr?.artist || 'Ready to play')))
    );
    top.append(art, meta);

    const ctrls = el('div', 'vmp-controls');
    const prevBtn = el('button', 'vmp-icon-btn');
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous track');
    prevBtn.appendChild(createUiIconEl('skip-back', { size: 14 }));
    prevBtn.addEventListener('click', () => musicEngine.prev());

    const playBtn = el('button', 'vmp-icon-btn primary');
    playBtn.type = 'button';
    playBtn.setAttribute('aria-label', st.isPlaying ? 'Pause' : 'Play');
    playBtn.appendChild(createUiIconEl(st.isPlaying ? 'pause' : 'play', { size: 15 }));
    playBtn.addEventListener('click', () => (st.needsResume ? musicEngine.resume() : musicEngine.togglePlay()));

    const nextBtn = el('button', 'vmp-icon-btn');
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next track');
    nextBtn.appendChild(createUiIconEl('skip-forward', { size: 14 }));
    nextBtn.addEventListener('click', () => musicEngine.next());

    ctrls.append(prevBtn, playBtn, nextBtn);

    const volRow = el('div', 'vmp-vol');
    volRow.appendChild(createUiIconEl(st.muted || st.volume === 0 ? 'volume-x' : 'volume', { size: 13 }));
    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(st.muted ? 0 : st.volume);
    slider.addEventListener('input', () => musicEngine.setVolume(Number(slider.value)));
    volRow.append(slider, el('span', '', `${st.muted ? 0 : st.volume}%`));

    const foot = el('div', 'vmp-foot');
    const ambBtn = el('button', `vmp-foot-btn${st.ambientEnabled ? ' active' : ''}`);
    ambBtn.type = 'button';
    ambBtn.append(createUiIconEl('cloud-rain', { size: 13 }), el('span', '', st.ambientEnabled ? 'Ambience On' : 'Ambience'));
    ambBtn.addEventListener('click', () => musicEngine.toggleAmbientChannel());

    const openBtn = el('button', 'vmp-foot-btn');
    openBtn.type = 'button';
    openBtn.append(createUiIconEl('music', { size: 13 }), el('span', '', 'Open Studio'));
    openBtn.addEventListener('click', () => {
      soundEngine.playClick();
      close();
      AppRegistry.launch('music');
    });

    foot.append(ambBtn, openBtn);
    popover.append(top, ctrls, volRow, foot);
  };

  trigger.addEventListener('click', (e) => {
    e.stopPropagation();
    soundEngine.playClick();
    if (isOpen) close();
    else {
      isOpen = true;
      renderTrigger();
      renderPopover();
    }
  });

  const onDocClick = (e) => {
    if (!isOpen) return;
    if (popover && !popover.contains(e.target) && !trigger.contains(e.target)) close();
  };
  const onKeyDown = (e) => {
    if (isOpen && e.key === 'Escape') close();
  };
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onKeyDown);

  const unsub = musicEngine.subscribe(() => {
    renderTrigger();
    if (isOpen) renderPopover();
  });

  renderTrigger();

  return () => {
    close();
    trigger.remove();
    document.removeEventListener('click', onDocClick);
    document.removeEventListener('keydown', onKeyDown);
    unsub();
  };
}
