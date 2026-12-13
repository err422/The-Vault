/**
 * @fileoverview Shared helpers, icons, quips, and profile storage utilities
 * for the VaultOS full-bleed lock screen.
 * @module os/shared/auth/lockScreenHelpers
 */

export const GATED_PAGES = ['index.html', 'games.html', 'hub.html', 'vaultos.html', ''];
export const REMEMBERED_PROFILE_KEY = 'vault_remembered_profile_v1';
export const SETTINGS_STORAGE_KEY = 'vault_os_settings_v1';

const LOCK_QUIPS = [
  'Welcome back. Your open tabs missed you.',
  'Totally doing serious academic research right now.',
  'Built at 2am. Held together by caffeine and semicolons.',
  'Your Chromebook fan is already bracing for impact.',
  'Remember to hydrate. Or do not. I am a lock screen.',
  'Every single setting actually works now. You are welcome.',
  'Pro tip: Alt+L locks this desktop before anyone walks past.',
  'Zero boxed web forms. 100% certified desktop obsidian.',
  'Session locked. Your unsaved thoughts remain safely in RAM.',
  'Localhost is quiet. Too quiet.',
  'Unlocking does not automatically answer your unread messages.',
  'Password hint: probably not "password123". Hopefully.',
  'All systems nominal. Coffee levels critically unverified.',
  'Standing by like a polite 1999 screensaver.',
  'If you remember burning mix CDs, your back probably hurts today.',
  'Step away, stretch your shoulders, then come right back.',
  'No one is judging the 23 tabs waiting behind this screen.',
  'This lock screen could have been a calendar invite.',
  'Wait a second before unlocking. Enjoy the quiet.',
  'Back from the real world? How were the graphics out there?',
  'Yes, you still have to pay taxes. No, VaultOS cannot do them.',
  'Keeping your desktop safe from wandering eyes since period 3.',
  'Somewhere out there, a Windows 98 pipes screensaver is still running.',
  'Safe mode for your dignity and your open browser windows.'
];

const SERIOUS_LOCK_QUIPS = [
  'Session locked. Enter your credentials to continue.',
  'VaultOS desktop is ready when you are.',
  'Welcome back to your workspace.',
  'Press Alt+L anytime to lock your desktop.'
];

export const LOCK_SVGS = {
  dial: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="1.8 2.2" opacity="0.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><path d="M12 12l-3.2-3.2M12 12l3.8-2M12 12v4"/><circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/></svg>',
  eye: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.8-7 10-7 10 7 10 7-3.8 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.1 10.1 0 0 1 12 19c-6.2 0-10-7-10-7a18.4 18.4 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.1 9.1 0 0 1 12 5c6.2 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="2" y1="2" x2="22" y2="22"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="13 6 19 12 13 18"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 7.6-1.6"/></svg>',
  user: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8.2" r="3.6"/><path d="M5 20c.5-3.8 3.2-6 7-6s6.5 2.2 7 6"/></svg>',
  userPlus: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9.5" cy="8.2" r="3.4"/><path d="M3.5 19.5c.4-3.5 2.8-5.5 6-5.5s5.6 2 6 5.5"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="16" y1="11" x2="22" y2="11"/></svg>',
  volume: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.8 5.8a8.5 8.5 0 0 1 0 12.4"/></svg>',
  volumeX: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2.5 9 2.5 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>',
  power: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v8"/><path d="M18.36 6.64a9 9 0 1 1-12.73 0"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 4v5h-5"/></svg>',
  terminal: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7.2 10l3.2 2.5-3.2 2.5"/><line x1="12.5" y1="15" x2="16.8" y2="15"/></svg>',
  fullscreen: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>',
  google: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.8-5.4 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.2-4.8 9.2-7.3 0-.5-.1-.9-.1-1.3H12z"/><path fill="#34A853" d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.6 12 6.6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.3 14.6 2.4 12 2.4 8.3 2.4 5.1 4.5 3.5 7.4z"/><path fill="#FBBC05" d="M12 21.6c2.5 0 4.6-.8 6.2-2.3l-2.9-2.4c-.8.6-1.8 1-3.3 1-2.5 0-4.7-1.7-5.4-4l-3.2 2.5C5 19.4 8.2 21.6 12 21.6z"/><path fill="#4285F4" d="M21.2 14.3c.1-.4.1-.8.1-1.3 0-.5-.1-.9-.1-1.3H12v3.9h5.4c-.3 1.2-1 2.2-2.1 2.9l2.9 2.4c1.7-1.6 3-3.9 3-6.6z"/></svg>'
};

export function readSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function pickLockQuip(previous) {
  const list = readSettings().seriousMode ? SERIOUS_LOCK_QUIPS : LOCK_QUIPS;
  if (!list.length) return '';
  if (list.length === 1) return list[0];
  let next = list[Math.floor(Math.random() * list.length)];
  let guard = 0;
  while (next === previous && guard < 8) {
    next = list[Math.floor(Math.random() * list.length)];
    guard++;
  }
  return next;
}

export function isGuestSessionActive() {
  try {
    return localStorage.getItem('vault_guest_session') === '1';
  } catch {
    return false;
  }
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function toggleAudioMute() {
  const s = readSettings();
  const nextEnabled = s.soundEnabled === false;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ ...s, soundEnabled: nextEnabled }));
  } catch {}
  if (window.VaultSound?.configure) {
    window.VaultSound.configure({ enabled: nextEnabled });
    if (nextEnabled) window.VaultSound.playToggle(true);
  }
  return nextEnabled;
}

export function readRememberedProfile() {
  try {
    const raw = localStorage.getItem(REMEMBERED_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.displayName && !parsed.email && !parsed.username) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAvatarMarkup(avatarId, size, frame, shape) {
  const sz = size || 84;
  const fr = frame || 'none';
  const sh = shape || 'circle';
  if (window.VaultIcons && typeof window.VaultIcons.getAvatarMarkup === 'function') {
    return window.VaultIcons.getAvatarMarkup(avatarId || 'av_cipher', { size: sz, frame: fr, shape: sh });
  }
  if (window.VaultIcons && typeof window.VaultIcons.getAvatarSvg === 'function') {
    return window.VaultIcons.getAvatarSvg(avatarId || 'av_cipher', { size: sz, frame: fr, shape: sh });
  }
  return `<div class="vdesk-avatar-fallback" style="width:${sz}px;height:${sz}px">${LOCK_SVGS.user}</div>`;
}

export function triggerShake(el) {
  if (!el) return;
  el.classList.remove('vdesk-shake', 'vdesk-input-err');
  void el.offsetWidth;
  el.classList.add('vdesk-shake', 'vdesk-input-err');
  el.addEventListener('animationend', () => el.classList.remove('vdesk-shake'), { once: true });
}

export function bindPasswordEye(btn, input) {
  if (!btn || !input) return;
  btn.addEventListener('click', () => {
    const hidden = input.type === 'password';
    input.type = hidden ? 'text' : 'password';
    btn.innerHTML = hidden ? LOCK_SVGS.eyeOff : LOCK_SVGS.eye;
    btn.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
    input.focus();
  });
}

export function detectTouchLockMode() {
  const live = window.VaultDeviceMode?.getMode?.() || document.documentElement.getAttribute('data-shell-mode');
  if (live === 'phone' || live === 'tablet' || live === 'desktop') return live;

  const pref = readSettings().shellMode;
  if (pref === 'phone' || pref === 'tablet' || pref === 'desktop') return pref;

  const w = window.innerWidth || 1280;
  const h = window.innerHeight || 800;
  const shortSide = Math.min(w, h);
  const coarse = window.matchMedia?.('(pointer: coarse)')?.matches || (navigator.maxTouchPoints || 0) > 0;
  const ua = navigator.userAgent || '';
  const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
  const isPhoneUa = /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);

  if (isPhoneUa || w < 680 || (coarse && shortSide < 560)) return 'phone';
  if (isIpad || (coarse && w <= 1280)) return 'tablet';
  return 'desktop';
}
