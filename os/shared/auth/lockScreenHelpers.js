/**
 * @fileoverview Shared helpers, icons, quips, and profile storage utilities
 * for the VaultOS full-bleed lock screen.
 * @module os/shared/auth/lockScreenHelpers
 */

export const GATED_PAGES = ['index.html', 'games.html', 'hub.html', 'vaultos.html', ''];
export const REMEMBERED_PROFILE_KEY = 'vault_remembered_profile_v1';
export const SETTINGS_STORAGE_KEY = 'vault_os_settings_v1';

const LOCK_QUIPS = [
  'Locked. Your 24 open tabs are safe from whoever just walked past.',
  'Alt+L saved your ass again.',
  'Built at 2 AM on zero sleep and an irresponsible amount of Monster.',
  'Your Chromebook fan finally quieted down. Do not ruin it.',
  'Coffee tastes like hot dirt. Grab a cold Monster and lock in.',
  'Wait five seconds before unlocking. Enjoy not looking at Canvas.',
  'Back from the real world? Still mid out there?',
  'Password hint: if it is "password123", please rethink your life choices.',
  'No one is judging whatever is sitting behind this lock screen.',
  'If you rotate your phone 5 times and spam the launcher, it probably will not invert colors anymore.',
  'Locked down tighter than the school Wi-Fi firewall.',
  'Taking a break or dodging a teacher? Either way, solid play.',
  'Senior year speedrun: lock screen any%.',
  'Your unsaved work is still sitting in RAM. Probably.',
  'Check the bell schedule before you pack up three minutes early.',
  'Zero blatant bugs. Please do not invent a 14-step edge case right now.',
  'Standing by. Try not to forget your own password.',
  'Yes, that assignment is still due at 11:59 PM. No, VaultOS is not writing it for you.'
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
  sliders: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><circle cx="9" cy="6" r="2" fill="currentColor"/><line x1="4" y1="12" x2="20" y2="12"/><circle cx="15" cy="12" r="2" fill="currentColor"/><line x1="4" y1="18" x2="20" y2="18"/><circle cx="11" cy="18" r="2" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.8-3 8.8-7 10-4-1.2-7-5.2-7-10V6l7-3z"/></svg>',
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

export const VDESK_CLS = {
  overlay: "fixed inset-0 z-[200000] flex flex-col justify-between overflow-hidden bg-transparent opacity-0 scale-[1.02] pointer-events-none transition-[opacity,transform] duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)] font-[var(--vault-font-sans,'Inter',-apple-system,BlinkMacSystemFont,'Segoe_UI',sans-serif)] text-[#f4f4f5] select-none [&.visible]:opacity-100 [&.visible]:scale-100 [&.visible]:pointer-events-auto [&.unlocking]:opacity-0 [&.unlocking]:scale-[1.06] [&.unlocking]:pointer-events-none in-data-[reduced-motion=true]:!transition-none in-data-[reduced-motion=true]:!transform-none",
  topbar: 'vdesk-topbar flex items-center justify-between py-[12px] px-[20px] text-[12px] text-[rgba(244,244,245,0.8)] z-[2]',
  topbarBrand: 'vdesk-topbar-brand inline-flex items-center gap-[8px] font-bold tracking-[0.08em] text-[11px] uppercase text-[rgba(244,244,245,0.78)]',
  topbarRight: 'vdesk-topbar-right inline-flex items-center gap-[10px]',
  statusChip: 'vdesk-status-chip inline-flex items-center gap-[6px] py-[5px] px-[10px] rounded-full bg-[rgba(10,10,18,0.42)] border border-solid border-[rgba(255,255,255,0.11)] backdrop-blur-[12px] text-[11.5px] font-semibold text-[rgba(244,244,245,0.88)]',
  capsChip: 'vdesk-status-chip vdesk-caps-chip hidden [&.active]:inline-flex items-center gap-[6px] py-[5px] px-[10px] rounded-full bg-[rgba(245,158,11,0.18)] border border-solid border-[rgba(245,158,11,0.55)] backdrop-blur-[12px] text-[10.5px] font-semibold tracking-[0.04em] text-[#fde68a]',
  netDot: 'vdesk-net-dot w-[7px] h-[7px] rounded-full bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.7)] [&.offline]:bg-[#f87171] [&.offline]:shadow-[0_0_8px_rgba(248,113,113,0.7)]',
  iconBtn: 'vdesk-icon-btn inline-flex items-center justify-center gap-[6px] h-[30px] px-[10px] rounded-full border border-solid border-[rgba(255,255,255,0.12)] bg-[rgba(10,10,18,0.45)] backdrop-blur-[12px] text-[rgba(244,244,245,0.88)] text-[11.5px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color,color] duration-[140ms] ease-out hover:bg-[rgba(255,255,255,0.14)] hover:border-[rgba(255,255,255,0.25)] hover:text-[#ffffff]',

  center: 'vdesk-center flex-1 flex flex-col items-center justify-center pt-[8px] px-[20px] pb-[28px] overflow-y-auto z-[2]',
  avatarFallback: 'vdesk-avatar-fallback rounded-full bg-[rgba(139,92,246,0.22)] border border-solid border-[rgba(167,139,250,0.45)] flex items-center justify-center text-[#e9d5ff]',

  clockBlock: 'vdesk-clock-block text-center mb-[24px]',
  date: 'vdesk-date text-[13px] font-semibold tracking-[0.02em] text-[rgba(244,244,245,0.78)] mb-[3px] [text-shadow:0_2px_14px_rgba(0,0,0,0.65)]',
  time: 'vdesk-time text-[clamp(44px,6.4vw,66px)] font-bold tracking-[-0.04em] leading-none tabular-nums text-[#ffffff] [text-shadow:0_10px_34px_rgba(0,0,0,0.65)]',
  quip: 'vdesk-quip mt-[8px] text-[12.5px] text-[rgba(226,217,255,0.86)] [text-shadow:0_2px_12px_rgba(0,0,0,0.8)] max-w-[460px] cursor-pointer select-none transition-[opacity,color] duration-[140ms] ease-out hover:text-[#ffffff]',
  quipTouch: 'vdesk-quip mt-[10px] text-[12px] px-[18px] opacity-88 text-[rgba(226,217,255,0.86)] [text-shadow:0_2px_12px_rgba(0,0,0,0.8)] max-w-[460px] cursor-pointer select-none transition-[opacity,color] duration-[140ms] ease-out hover:text-[#ffffff]',

  stage: 'vdesk-stage w-[min(336px,100%)] flex flex-col items-center text-center animate-[vdesk-stage-in_180ms_cubic-bezier(0.16,1,0.3,1)]',
  avatarRing: 'vdesk-avatar-ring box-border w-[92px] h-[92px] rounded-full p-[4px] [background:linear-gradient(145deg,rgba(255,255,255,0.22),rgba(255,255,255,0.04))] shadow-[0_18px_46px_rgba(0,0,0,0.55),0_0_0_1px_rgba(255,255,255,0.14),0_0_32px_var(--vault-accent-glow,rgba(139,92,246,0.3))] flex items-center justify-center mb-[13px]',
  avatarRingFramed: 'vdesk-avatar-ring vdesk-avatar-ring--framed box-border w-[92px] h-[92px] rounded-full p-0 bg-transparent shadow-[0_18px_46px_rgba(0,0,0,0.52)] flex items-center justify-center mb-[13px]',
  avatarInner: 'vdesk-avatar-inner w-[84px] h-[84px] rounded-full overflow-visible flex items-center justify-center bg-transparent',
  userName: 'vdesk-user-name m-0 text-[22px] font-bold tracking-[-0.025em] text-[#ffffff] [text-shadow:0_4px_18px_rgba(0,0,0,0.65)]',
  userSub: 'vdesk-user-sub mt-[3px] mx-0 mb-[18px] text-[12.5px] text-[rgba(228,228,238,0.76)] [text-shadow:0_2px_10px_rgba(0,0,0,0.65)]',

  formStack: 'vdesk-form-stack w-full flex flex-col gap-[10px] items-center',
  pillWrap: 'vdesk-pill-wrap relative w-full flex items-center rounded-full bg-[rgba(14,14,24,0.64)] border border-solid border-[rgba(255,255,255,0.18)] [backdrop-filter:blur(18px)_saturate(1.4)] shadow-[0_10px_30px_rgba(0,0,0,0.4)] transition-[border-color,background,box-shadow] duration-[140ms] ease-out focus-within:border-[var(--vault-accent-primary,#8b5cf6)] focus-within:bg-[rgba(16,16,28,0.78)] focus-within:shadow-[0_10px_32px_rgba(0,0,0,0.48),0_0_0_3px_var(--vault-accent-soft,rgba(139,92,246,0.24))] [&.vdesk-input-err]:border-[#f87171] [&.vdesk-input-err]:shadow-[0_0_0_3px_rgba(248,113,113,0.22)]',
  pillInput: 'vdesk-pill-input w-full box-border py-[11px] px-[16px] border-none bg-transparent text-[#ffffff] text-[13.5px] font-[inherit] outline-none placeholder:text-[rgba(212,212,224,0.56)]',
  pillInputActions: 'vdesk-pill-input vdesk-pill-input--with-actions w-full box-border py-[11px] pl-[16px] pr-[78px] border-none bg-transparent text-[#ffffff] text-[13.5px] font-[inherit] outline-none placeholder:text-[rgba(212,212,224,0.56)]',
  pillInputEye: 'vdesk-pill-input vdesk-pill-input--with-eye w-full box-border py-[11px] pl-[16px] pr-[42px] border-none bg-transparent text-[#ffffff] text-[13.5px] font-[inherit] outline-none placeholder:text-[rgba(212,212,224,0.56)]',

  inlineActions: 'vdesk-inline-actions absolute right-[5px] inline-flex items-center gap-[3px]',
  inlineEye: 'vdesk-inline-eye w-[30px] h-[30px] rounded-full border-none bg-transparent text-[rgba(228,228,238,0.7)] inline-flex items-center justify-center cursor-pointer hover:text-[#ffffff] hover:bg-[rgba(255,255,255,0.1)]',
  inlineSubmit: 'vdesk-inline-submit w-[32px] h-[32px] rounded-full border-none bg-[var(--vault-accent-primary,#8b5cf6)] text-[#ffffff] inline-flex items-center justify-center cursor-pointer transition-[filter,transform] duration-[140ms] ease-out hover:brightness-[1.12] active:scale-[0.94] disabled:opacity-60 disabled:cursor-wait',

  primaryPill: 'vdesk-primary-pill inline-flex items-center justify-center gap-[8px] w-full py-[11px] px-[20px] rounded-full border border-solid border-[rgba(255,255,255,0.16)] bg-[var(--vault-accent-primary,#8b5cf6)] text-[#ffffff] text-[13.5px] font-semibold font-[inherit] cursor-pointer shadow-[0_12px_32px_var(--vault-accent-glow,rgba(139,92,246,0.35))] transition-[filter,transform] duration-[140ms] ease-out hover:brightness-[1.1] active:scale-[0.985] disabled:opacity-60 disabled:cursor-wait',
  googlePill: 'vdesk-google-pill inline-flex items-center justify-center gap-[8px] py-[8px] px-[16px] mt-[2px] rounded-full border border-solid border-[rgba(255,255,255,0.16)] bg-[rgba(12,12,22,0.56)] backdrop-blur-[14px] text-[rgba(244,244,245,0.92)] text-[12.5px] font-semibold font-[inherit] cursor-pointer transition-[background,border-color] duration-[140ms] ease-out hover:bg-[rgba(255,255,255,0.14)] hover:border-[rgba(255,255,255,0.28)] disabled:opacity-60 disabled:cursor-wait',
  subtleLink: 'vdesk-subtle-link border-none bg-transparent text-[rgba(228,228,242,0.78)] text-[12px] font-medium font-[inherit] cursor-pointer py-[4px] px-[8px] [text-shadow:0_2px_10px_rgba(0,0,0,0.7)] hover:text-[#ffffff] hover:underline',
  feedback: 'vdesk-feedback min-h-[18px] text-[12px] font-medium text-[#fca5a5] [&.success]:text-[#6ee7b7] [text-shadow:0_2px_10px_rgba(0,0,0,0.85)] leading-[1.35]',

  handleBadge: 'vdesk-handle-badge text-[11px] font-semibold pr-[12px] whitespace-nowrap text-[rgba(228,228,238,0.65)] [&.ok]:text-[#6ee7b7] [&.err]:text-[#fca5a5] [&.checking]:text-[#fcd34d]',
  strengthWrap: 'vdesk-strength-wrap w-full px-[8px] box-border',
  strengthBars: 'vdesk-strength-bars grid grid-cols-4 gap-[5px]',
  strengthBar: 'vdesk-strength-bar h-[3px] rounded-[3px] bg-[rgba(255,255,255,0.16)] transition-[background] duration-[140ms] ease-out',
  strengthLabel: 'vdesk-strength-label mt-[4px] text-[11px] text-[rgba(228,228,238,0.72)] text-left [text-shadow:0_1px_8px_rgba(0,0,0,0.75)]',
  tosRow: 'vdesk-tos-row flex items-center justify-center gap-[7px] text-[11.5px] text-[rgba(228,228,238,0.78)] [text-shadow:0_2px_10px_rgba(0,0,0,0.75)] my-[2px] mx-0 [&_input]:accent-[var(--vault-accent-primary,#8b5cf6)] [&_a]:text-[var(--vault-accent-secondary,#c4b5fd)]',

  bottom: 'vdesk-bottom flex items-end justify-between gap-[16px] pt-0 px-[22px] pb-[20px] z-[3] pointer-events-none [&>*]:pointer-events-auto max-[680px]:flex-col-reverse max-[680px]:items-stretch max-[680px]:gap-[10px] max-[680px]:px-[14px] max-[680px]:pb-[14px]',
  userSwitcher: 'vdesk-user-switcher flex flex-col gap-[5px] min-w-[200px] max-w-[248px] max-[680px]:flex-row max-[680px]:flex-wrap max-[680px]:max-w-none',
  userRow: "vdesk-user-row group/urow relative flex items-center gap-[10px] w-full max-[680px]:w-auto max-[680px]:flex-[1_1_130px] py-[7px] px-[10px] rounded-[10px] border border-solid border-transparent bg-[rgba(10,10,18,0.34)] backdrop-blur-[12px] text-[rgba(244,244,245,0.84)] text-[12.5px] font-medium font-[inherit] cursor-pointer text-left transition-[background,border-color,color] duration-[140ms] ease-out hover:bg-[rgba(255,255,255,0.11)] hover:border-[rgba(255,255,255,0.16)] hover:text-[#ffffff] [&.active]:bg-[rgba(255,255,255,0.14)] [&.active]:border-[var(--vault-accent-border,rgba(139,92,246,0.55))] [&.active]:text-[#ffffff] [&.active]:font-semibold [&.active]:before:content-[''] [&.active]:before:absolute [&.active]:before:left-0 [&.active]:before:top-[22%] [&.active]:before:bottom-[22%] [&.active]:before:w-[3px] [&.active]:before:rounded-r-[3px] [&.active]:before:bg-[var(--vault-accent-primary,#8b5cf6)]",
  userRowIcon: 'vdesk-user-row-icon w-[28px] h-[28px] rounded-full overflow-hidden bg-[rgba(255,255,255,0.08)] inline-flex items-center justify-center shrink-0',
  userRowText: 'vdesk-user-row-text min-w-0 flex-1 flex flex-col leading-[1.2]',
  userRowName: 'vdesk-user-row-name whitespace-nowrap overflow-hidden text-ellipsis',
  userRowSub: 'vdesk-user-row-sub text-[10.5px] text-[rgba(212,212,224,0.65)] whitespace-nowrap overflow-hidden text-ellipsis',
  forgetBtn: 'vdesk-forget-btn border-none bg-transparent text-[rgba(212,212,224,0.55)] text-[15px] leading-none py-[2px] px-[5px] rounded-[5px] cursor-pointer opacity-0 group-hover/urow:opacity-100 focus:opacity-100 transition-[opacity,color,background] duration-[120ms] ease-out hover:text-[#fca5a5] hover:bg-[rgba(239,68,68,0.2)]',

  bottomLegal: 'vdesk-bottom-legal text-[11px] text-[rgba(228,228,238,0.54)] text-center pb-[4px] [text-shadow:0_1px_8px_rgba(0,0,0,0.8)] [&_a]:text-[rgba(228,228,238,0.78)] max-[680px]:hidden',
  powerWrap: 'vdesk-power-wrap relative inline-flex items-center gap-[8px] max-[680px]:self-end',
  cornerBtn: 'vdesk-corner-btn w-[38px] h-[38px] rounded-[10px] border border-solid border-[rgba(255,255,255,0.14)] bg-[rgba(10,10,18,0.46)] backdrop-blur-[14px] text-[rgba(244,244,245,0.88)] inline-flex items-center justify-center cursor-pointer transition-[background,border-color,color] duration-[140ms] ease-out hover:bg-[rgba(255,255,255,0.14)] hover:border-[rgba(255,255,255,0.28)] hover:text-[#ffffff]',
  powerMenu: 'vdesk-power-menu absolute right-0 bottom-[46px] min-w-[214px] p-[6px] rounded-[12px] border border-solid border-[rgba(255,255,255,0.14)] bg-[rgba(14,14,24,0.92)] [backdrop-filter:blur(22px)_saturate(1.4)] shadow-[0_20px_54px_rgba(0,0,0,0.7)] hidden [&.open]:flex flex-col gap-[2px]',
  powerItem: 'vdesk-power-item flex items-center gap-[9px] w-full py-[8px] px-[10px] rounded-[8px] border-none bg-transparent text-[#f4f4f5] text-[12.5px] font-medium font-[inherit] cursor-pointer text-left hover:bg-[rgba(255,255,255,0.1)]'
};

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
  return `<div class="${VDESK_CLS.avatarFallback}" style="width:${sz}px;height:${sz}px">${LOCK_SVGS.user}</div>`;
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
