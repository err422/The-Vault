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
  /* Styles imported statically via CSS module */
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

  const trigger = el('button', 'vmp-trigger inline-flex items-center gap-[6px] h-[22px] max-w-[150px] px-[7px] rounded-[5px] border border-solid border-white/10 bg-white/[0.05] text-[#f4f4f8] text-[11.5px] font-semibold cursor-pointer whitespace-nowrap overflow-hidden transition-[background,border-color] duration-[140ms] hover:bg-white/[0.12] hover:border-white/[0.22] [&.open]:bg-white/[0.12] [&.open]:border-white/[0.22] [&.is-playing]:border-[rgba(244,63,94,0.45)] [&.is-playing]:bg-[rgba(244,63,94,0.14)]');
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
      trigger.appendChild(el('span', 'vmp-trigger-label overflow-hidden text-ellipsis whitespace-nowrap', st.needsResume ? 'Resume' : (tr?.title || 'Music')));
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
      popover = el('div', 'vmp-popover fixed top-[38px] right-4 w-[306px] max-w-[calc(100vw-24px)] bg-[rgba(13,13,21,0.97)] border border-solid border-white/[0.12] rounded-[13px] shadow-[0_20px_48px_rgba(0,0,0,0.62)] backdrop-blur-[20px] text-[#f4f4f8] font-sans p-[14px] z-[9520] flex flex-col gap-3');
      popover.setAttribute('role', 'dialog');
      popover.setAttribute('aria-label', 'Vault Music Controls');
      document.body.appendChild(popover);
    }
    popover.replaceChildren();

    const top = el('div', 'vmp-top flex items-center gap-[11px] min-w-0');
    const art = el('div', 'vmp-art w-12 h-12 rounded-[9px] overflow-hidden flex-none bg-[#171724] border border-solid border-white/10 flex items-center justify-center');
    if (tr?.artwork) {
      const img = document.createElement('img');
      img.className = 'w-full h-full object-cover block';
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

    const meta = el('div', 'vmp-meta min-w-0 flex-1');
    meta.append(
      el('div', 'vmp-title text-[13px] font-bold text-white overflow-hidden text-ellipsis whitespace-nowrap', tr?.title || 'Vault Music'),
      el('div', 'vmp-sub text-[11.5px] text-[rgba(244,244,248,0.58)] overflow-hidden text-ellipsis whitespace-nowrap mt-[2px]', st.needsResume
        ? 'Paused by browser · Tap Resume'
        : (st.radioStatus === 'offline' ? 'Station offline' : (tr?.artist || 'Ready to play')))
    );
    top.append(art, meta);

    const iconBtnCls = 'vmp-icon-btn w-8 h-8 rounded-full border border-solid border-white/10 bg-white/[0.05] text-[#f4f4f8] inline-flex items-center justify-center cursor-pointer hover:bg-white/[0.12]';
    const ctrls = el('div', 'vmp-controls flex items-center justify-center gap-[10px]');
    const prevBtn = el('button', iconBtnCls);
    prevBtn.type = 'button';
    prevBtn.setAttribute('aria-label', 'Previous track');
    prevBtn.appendChild(createUiIconEl('skip-back', { size: 14 }));
    prevBtn.addEventListener('click', () => musicEngine.prev());

    const playBtn = el('button', 'vmp-icon-btn primary w-[38px] h-[38px] rounded-full border border-solid border-transparent bg-white text-[#08080c] inline-flex items-center justify-center cursor-pointer hover:bg-white/90');
    playBtn.type = 'button';
    playBtn.setAttribute('aria-label', st.isPlaying ? 'Pause' : 'Play');
    playBtn.appendChild(createUiIconEl(st.isPlaying ? 'pause' : 'play', { size: 15 }));
    playBtn.addEventListener('click', () => (st.needsResume ? musicEngine.resume() : musicEngine.togglePlay()));

    const nextBtn = el('button', iconBtnCls);
    nextBtn.type = 'button';
    nextBtn.setAttribute('aria-label', 'Next track');
    nextBtn.appendChild(createUiIconEl('skip-forward', { size: 14 }));
    nextBtn.addEventListener('click', () => musicEngine.next());

    ctrls.append(prevBtn, playBtn, nextBtn);

    const volRow = el('div', 'vmp-vol flex items-center gap-2 text-[11px] text-[rgba(244,244,248,0.62)] tabular-nums');
    volRow.appendChild(createUiIconEl(st.muted || st.volume === 0 ? 'volume-x' : 'volume', { size: 13 }));
    const slider = document.createElement('input');
    slider.className = 'flex-1 accent-[#f43f5e] cursor-pointer';
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(st.muted ? 0 : st.volume);
    slider.addEventListener('input', () => musicEngine.setVolume(Number(slider.value)));
    volRow.append(slider, el('span', '', `${st.muted ? 0 : st.volume}%`));

    const footBtnCls = 'vmp-foot-btn flex-1 h-[29px] rounded-[7px] border border-solid border-white/[0.12] bg-white/[0.06] text-[#f4f4f8] text-[11.5px] font-semibold cursor-pointer inline-flex items-center justify-center gap-[5px] hover:bg-white/[0.12] [&.active]:bg-[rgba(139,92,246,0.25)] [&.active]:border-[rgba(139,92,246,0.55)]';
    const foot = el('div', 'vmp-foot flex gap-[6px] pt-2 border-t border-solid border-white/[0.08]');
    const ambBtn = el('button', `${footBtnCls}${st.ambientEnabled ? ' active' : ''}`);
    ambBtn.type = 'button';
    ambBtn.append(createUiIconEl('cloud-rain', { size: 13 }), el('span', '', st.ambientEnabled ? 'Ambience On' : 'Ambience'));
    ambBtn.addEventListener('click', () => musicEngine.toggleAmbientChannel());

    const openBtn = el('button', footBtnCls);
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
