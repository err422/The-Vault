/**
 * ============================================================================
 *  2AM DEV JOURNAL — AuthUI.js (Windows 11-Inspired Obsidian Desktop Login)
 *  What this does: Replaces the old boxed website login modal with a genuine
 *  full-bleed desktop operating system display manager:
 *    - Full-bleed live VaultOS wallpaper + twinkling starfield (zero boxy card!)
 *    - Top system status strip: VaultOS ID, live Online/Offline dot, live
 *      Caps Lock warning badge, and real UI Audio Mute toggle
 *    - Centered floating clock + date + rotating class-clown quip
 *    - Centered 88px geometric SVG avatar + translucent inline pill password
 *      bar (with eye toggle + inline arrow submit) + Google Sign-In pill
 *    - Bottom-left Windows 11-style User Switcher: Remembered Account(s),
 *      Guest, Other Account, and + Create Account
 *    - Bottom-right OS Power Menu: Fullscreen, Restart VaultOS, and
 *      Reboot to BIOS / Safe Mode (?boot=1)
 *    - Wrong-password damped horizontal shake + smooth zoom-in unlock right
 *      into your live desktop
 *
 *  FRAGILE WARNING: AuthUI loads as a classic <script> BEFORE ES modules, so
 *  NEVER use `import` syntax here. Keep `window.AuthUI` and `window.authSystem`
 *  100% backward-compatible with AuthCore.js, Kernel.js, and TopMenuBar.js!
 * ============================================================================
 */
(function () {
    const GATED_PAGES = ['index.html', 'games.html', 'hub.html', 'vaultos.html', ''];
    const REMEMBERED_PROFILE_KEY = 'vault_remembered_profile_v1';
    const SETTINGS_STORAGE_KEY = 'vault_os_settings_v1';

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

    function pickLockQuip(previous) {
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

    const SVGS = {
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

    let _clockTimer = null;
    let _usernameTimer = null;
    let _isLockedSession = false;
    let _bootLockPending = false;
    let _authListenerBound = false;
    let _activeMode = 'other'; // 'remembered' | 'other' | 'guest' | 'signup' | 'locked'
    let _activeQuip = '';
    let _runtimeCleanups = [];

    function isGuestSessionActive() {
        try {
            return localStorage.getItem('vault_guest_session') === '1';
        } catch {
            return false;
        }
    }

    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    function readSettings() {
        try {
            const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
            return raw ? JSON.parse(raw) : {};
        } catch {
            return {};
        }
    }

    function toggleAudioMute() {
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

    function readRememberedProfile() {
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

    function getAvatarMarkup(avatarId, size, frame, shape) {
        const sz = size || 84;
        const fr = frame || 'none';
        const sh = shape || 'circle';
        if (window.VaultIcons && typeof window.VaultIcons.getAvatarMarkup === 'function') {
            return window.VaultIcons.getAvatarMarkup(avatarId || 'av_cipher', { size: sz, frame: fr, shape: sh });
        }
        if (window.VaultIcons && typeof window.VaultIcons.getAvatarSvg === 'function') {
            return window.VaultIcons.getAvatarSvg(avatarId || 'av_cipher', { size: sz, frame: fr, shape: sh });
        }
        return '<div style="width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;background:rgba(139,92,246,0.22);border:1px solid rgba(167,139,250,0.45);display:flex;align-items:center;justify-content:center;color:#e9d5ff;">' + SVGS.user + '</div>';
    }

    function evaluatePasswordStrength(pw) {
        if (!pw) return { score: 0, label: 'Minimum 10 characters', color: 'rgba(255,255,255,0.52)' };
        let score = 0;
        if (pw.length >= 10) score += 1;
        if (pw.length >= 14) score += 1;
        if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
        if (/\d/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score += 1;

        if (pw.length < 10) {
            const left = 10 - pw.length;
            return {
                score: 1,
                label: left + ' more character' + (left === 1 ? '' : 's') + ' needed',
                color: '#fca5a5'
            };
        }
        if (score <= 2) return { score: 2, label: 'Fair — add numbers or caps', color: '#fcd34d' };
        if (score === 3) return { score: 3, label: 'Good password', color: '#7dd3fc' };
        return { score: 4, label: 'Vault-grade strong password', color: '#6ee7b7' };
    }

    function triggerShake(el) {
        if (!el) return;
        el.classList.remove('vdesk-shake', 'vdesk-input-err');
        // Force reflow so rapid consecutive shakes re-trigger cleanly
        void el.offsetWidth;
        el.classList.add('vdesk-shake', 'vdesk-input-err');
        el.addEventListener('animationend', () => {
            el.classList.remove('vdesk-shake');
        }, { once: true });
    }

    function clearRuntimeListeners() {
        while (_runtimeCleanups.length) {
            try { _runtimeCleanups.pop()(); } catch {}
        }
        if (_clockTimer) {
            clearInterval(_clockTimer);
            _clockTimer = null;
        }
        if (_usernameTimer) {
            clearTimeout(_usernameTimer);
            _usernameTimer = null;
        }
    }

    function injectStyles() {
        if (document.getElementById('auth-ui-styles')) return;
        const style = document.createElement('style');
        style.id = 'auth-ui-styles';
        style.textContent = `
            body.auth-gated { overflow: hidden; }
            /* Keep #vault-desktop wallpaper (+ stars/ambient backdrop) crisp and unblurred,
               while cleanly hiding all desktop chrome, icons, widgets, and windows. */
            body.auth-gated .vault-topbar,
            body.auth-gated .os-menubar {
                transform: translate3d(0, -100%, 0) !important;
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
                transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1),
                            opacity 160ms cubic-bezier(0.16, 1, 0.3, 1) !important;
            }
            body.auth-gated .vault-dock,
            body.auth-gated .vault-dock-hotzone {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
            }
            body.auth-gated #vault-windows-layer,
            body.auth-gated .vault-desktop-icons,
            body.auth-gated .vault-desktop-widgets,
            body.auth-gated .vault-desktop-greeting,
            body.auth-gated .vdw-edit-bar,
            body.auth-gated .vdw-gallery,
            body.auth-gated .vault-start-launcher {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
                user-select: none !important;
                transition: opacity 180ms ease, visibility 180ms ease;
            }
            /* On non-WebOS standalone pages, gently dim page content */
            body.auth-gated > *:not(#auth-required-overlay):not(#vault-desktop):not(#vault-display-overlay):not(#retro-boot-screen):not(#vault-windows-layer):not(.vault-topbar):not(.os-menubar):not(.vault-dock):not(.vault-dock-hotzone):not(.vdw-edit-bar):not(.vdw-gallery) {
                opacity: 0 !important;
                visibility: hidden !important;
                pointer-events: none !important;
                user-select: none !important;
            }

            #auth-required-overlay {
                position: fixed;
                inset: 0;
                z-index: 200000;
                display: flex;
                flex-direction: column;
                justify-content: space-between;
                overflow: hidden;
                background: transparent;
                opacity: 0;
                transform: scale(1.02);
                pointer-events: none;
                transition: opacity 220ms cubic-bezier(0.16, 1, 0.3, 1),
                            transform 240ms cubic-bezier(0.16, 1, 0.3, 1);
                font-family: var(--vault-font-sans, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif);
                color: #f4f4f5;
                user-select: none;
            }
            #auth-required-overlay.visible {
                opacity: 1;
                transform: scale(1);
                pointer-events: auto;
            }
            #auth-required-overlay.unlocking {
                opacity: 0;
                transform: scale(1.06);
                pointer-events: none;
            }
            [data-reduced-motion="true"] #auth-required-overlay {
                transition: none !important;
                transform: none !important;
            }

            /* ── Top OS Status Strip ── */
            .vdesk-topbar {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 12px 20px;
                font-size: 12px;
                color: rgba(244, 244, 245, 0.8);
                z-index: 2;
            }
            .vdesk-topbar-brand {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                font-weight: 700;
                letter-spacing: 0.08em;
                font-size: 11px;
                text-transform: uppercase;
                color: rgba(244, 244, 245, 0.78);
            }
            .vdesk-topbar-right {
                display: inline-flex;
                align-items: center;
                gap: 10px;
            }
            .vdesk-status-chip {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 5px 10px;
                border-radius: 999px;
                background: rgba(10, 10, 18, 0.42);
                border: 1px solid rgba(255, 255, 255, 0.11);
                backdrop-filter: blur(12px);
                font-size: 11.5px;
                font-weight: 600;
                color: rgba(244, 244, 245, 0.88);
            }
            .vdesk-net-dot {
                width: 7px;
                height: 7px;
                border-radius: 50%;
                background: #34d399;
                box-shadow: 0 0 8px rgba(52, 211, 153, 0.7);
            }
            .vdesk-net-dot.offline {
                background: #f87171;
                box-shadow: 0 0 8px rgba(248, 113, 113, 0.7);
            }
            .vdesk-caps-chip {
                display: none;
                border-color: rgba(245, 158, 11, 0.55);
                background: rgba(245, 158, 11, 0.18);
                color: #fde68a;
                letter-spacing: 0.04em;
                font-size: 10.5px;
            }
            .vdesk-caps-chip.active { display: inline-flex; }
            .vdesk-icon-btn {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 6px;
                height: 30px;
                padding: 0 10px;
                border-radius: 999px;
                border: 1px solid rgba(255, 255, 255, 0.12);
                background: rgba(10, 10, 18, 0.45);
                backdrop-filter: blur(12px);
                color: rgba(244, 244, 245, 0.88);
                font-size: 11.5px;
                font-weight: 600;
                font-family: inherit;
                cursor: pointer;
                transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
            }
            .vdesk-icon-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(255, 255, 255, 0.25);
                color: #ffffff;
            }

            /* ── Centered Floating Desktop Login Stage (ZERO Card Box!) ── */
            .vdesk-center {
                flex: 1;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 8px 20px 28px;
                overflow-y: auto;
                z-index: 2;
            }

            .vdesk-clock-block {
                text-align: center;
                margin-bottom: 24px;
            }
            .vdesk-date {
                font-size: 13px;
                font-weight: 600;
                letter-spacing: 0.02em;
                color: rgba(244, 244, 245, 0.78);
                margin-bottom: 3px;
                text-shadow: 0 2px 14px rgba(0, 0, 0, 0.65);
            }
            .vdesk-time {
                font-size: clamp(44px, 6.4vw, 66px);
                font-weight: 700;
                letter-spacing: -0.04em;
                line-height: 1;
                font-variant-numeric: tabular-nums;
                color: #ffffff;
                text-shadow: 0 10px 34px rgba(0, 0, 0, 0.65);
            }
            .vdesk-quip {
                margin-top: 8px;
                font-size: 12.5px;
                color: rgba(226, 217, 255, 0.86);
                text-shadow: 0 2px 12px rgba(0, 0, 0, 0.8);
                max-width: 460px;
                cursor: pointer;
                user-select: none;
                transition: opacity 140ms ease, color 140ms ease;
            }
            .vdesk-quip:hover {
                color: #ffffff;
            }
            .vdesk-touch-lock .vdesk-quip {
                margin-top: 10px;
                font-size: 12px;
                padding: 0 18px;
                opacity: 0.88;
            }

            /* Centered Avatar + Identity */
            .vdesk-stage {
                width: min(336px, 100%);
                display: flex;
                flex-direction: column;
                align-items: center;
                text-align: center;
                animation: vdesk-stage-in 180ms cubic-bezier(0.16, 1, 0.3, 1);
            }
            @keyframes vdesk-stage-in {
                from { opacity: 0; transform: translateY(8px); }
                to { opacity: 1; transform: translateY(0); }
            }

            .vdesk-avatar-ring {
                width: 92px;
                height: 92px;
                border-radius: 50%;
                padding: 4px;
                background: linear-gradient(145deg, rgba(255,255,255,0.22), rgba(255,255,255,0.04));
                box-shadow: 0 18px 46px rgba(0, 0, 0, 0.55),
                            0 0 0 1px rgba(255, 255, 255, 0.14),
                            0 0 32px var(--vault-accent-glow, rgba(139, 92, 246, 0.3));
                display: flex;
                align-items: center;
                justify-content: center;
                margin-bottom: 13px;
            }
            .vdesk-avatar-ring--framed {
                background: transparent;
                box-shadow: 0 18px 46px rgba(0, 0, 0, 0.52);
                padding: 0;
            }
            .vdesk-avatar-inner {
                width: 84px;
                height: 84px;
                border-radius: 50%;
                overflow: visible;
                display: flex;
                align-items: center;
                justify-content: center;
                background: transparent;
            }
            .vdesk-user-name {
                margin: 0;
                font-size: 22px;
                font-weight: 700;
                letter-spacing: -0.025em;
                color: #ffffff;
                text-shadow: 0 4px 18px rgba(0, 0, 0, 0.65);
            }
            .vdesk-user-sub {
                margin: 3px 0 18px;
                font-size: 12.5px;
                color: rgba(228, 228, 238, 0.76);
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.65);
            }

            /* Floating Translucent Pill Inputs */
            .vdesk-form-stack {
                width: 100%;
                display: flex;
                flex-direction: column;
                gap: 10px;
                align-items: center;
            }
            .vdesk-pill-wrap {
                position: relative;
                width: 100%;
                display: flex;
                align-items: center;
                border-radius: 999px;
                background: rgba(14, 14, 24, 0.64);
                border: 1px solid rgba(255, 255, 255, 0.18);
                backdrop-filter: blur(18px) saturate(1.4);
                -webkit-backdrop-filter: blur(18px) saturate(1.4);
                box-shadow: 0 10px 30px rgba(0, 0, 0, 0.4);
                transition: border-color 140ms ease, background 140ms ease, box-shadow 140ms ease;
            }
            .vdesk-pill-wrap:focus-within {
                border-color: var(--vault-accent-primary, #8b5cf6);
                background: rgba(16, 16, 28, 0.78);
                box-shadow: 0 10px 32px rgba(0, 0, 0, 0.48), 0 0 0 3px var(--vault-accent-soft, rgba(139, 92, 246, 0.24));
            }
            .vdesk-pill-wrap.vdesk-input-err {
                border-color: #f87171;
                box-shadow: 0 0 0 3px rgba(248, 113, 113, 0.22);
            }
            .vdesk-pill-input {
                width: 100%;
                box-sizing: border-box;
                padding: 11px 16px;
                border: none;
                background: transparent;
                color: #ffffff;
                font-size: 13.5px;
                font-family: inherit;
                outline: none;
            }
            .vdesk-pill-input::placeholder {
                color: rgba(212, 212, 224, 0.56);
            }
            .vdesk-pill-input--with-actions {
                padding-right: 78px;
            }
            .vdesk-pill-input--with-eye {
                padding-right: 42px;
            }

            .vdesk-inline-actions {
                position: absolute;
                right: 5px;
                display: inline-flex;
                align-items: center;
                gap: 3px;
            }
            .vdesk-inline-eye {
                width: 30px;
                height: 30px;
                border-radius: 50%;
                border: none;
                background: transparent;
                color: rgba(228, 228, 238, 0.7);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
            }
            .vdesk-inline-eye:hover {
                color: #ffffff;
                background: rgba(255, 255, 255, 0.1);
            }
            .vdesk-inline-submit {
                width: 32px;
                height: 32px;
                border-radius: 50%;
                border: none;
                background: var(--vault-accent-primary, #8b5cf6);
                color: #ffffff;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: filter 140ms ease, transform 120ms ease;
            }
            .vdesk-inline-submit:hover { filter: brightness(1.12); }
            .vdesk-inline-submit:active { transform: scale(0.94); }
            .vdesk-inline-submit:disabled { opacity: 0.6; cursor: wait; }

            /* Shake animation on wrong password */
            @keyframes vdesk-shake-kf {
                0%, 100% { transform: translateX(0); }
                20% { transform: translateX(-8px); }
                40% { transform: translateX(7px); }
                60% { transform: translateX(-5px); }
                80% { transform: translateX(4px); }
            }
            .vdesk-shake {
                animation: vdesk-shake-kf 320ms cubic-bezier(0.36, 0.07, 0.19, 0.97);
            }

            /* Native OS Action Pills (Unlock / Guest / Google) */
            .vdesk-primary-pill {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                width: 100%;
                padding: 11px 20px;
                border-radius: 999px;
                border: 1px solid rgba(255, 255, 255, 0.16);
                background: var(--vault-accent-primary, #8b5cf6);
                color: #ffffff;
                font-size: 13.5px;
                font-weight: 600;
                font-family: inherit;
                cursor: pointer;
                box-shadow: 0 12px 32px var(--vault-accent-glow, rgba(139, 92, 246, 0.35));
                transition: filter 140ms ease, transform 120ms ease;
            }
            .vdesk-primary-pill:hover { filter: brightness(1.1); }
            .vdesk-primary-pill:active { transform: scale(0.985); }
            .vdesk-primary-pill:disabled { opacity: 0.6; cursor: wait; }

            .vdesk-google-pill {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                padding: 8px 16px;
                margin-top: 2px;
                border-radius: 999px;
                border: 1px solid rgba(255, 255, 255, 0.16);
                background: rgba(12, 12, 22, 0.56);
                backdrop-filter: blur(14px);
                color: rgba(244, 244, 245, 0.92);
                font-size: 12.5px;
                font-weight: 600;
                font-family: inherit;
                cursor: pointer;
                transition: background 140ms ease, border-color 140ms ease;
            }
            .vdesk-google-pill:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(255, 255, 255, 0.28);
            }
            .vdesk-google-pill:disabled { opacity: 0.6; cursor: wait; }

            .vdesk-subtle-link {
                border: none;
                background: transparent;
                color: rgba(228, 228, 242, 0.78);
                font-size: 12px;
                font-weight: 500;
                font-family: inherit;
                cursor: pointer;
                padding: 4px 8px;
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);
            }
            .vdesk-subtle-link:hover { color: #ffffff; text-decoration: underline; }

            .vdesk-feedback {
                min-height: 18px;
                font-size: 12px;
                font-weight: 500;
                color: #fca5a5;
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
                line-height: 1.35;
            }
            .vdesk-feedback.success { color: #6ee7b7; }

            /* Create account inline helpers */
            .vdesk-handle-badge {
                font-size: 11px;
                font-weight: 600;
                padding-right: 12px;
                white-space: nowrap;
                color: rgba(228, 228, 238, 0.65);
            }
            .vdesk-handle-badge.ok { color: #6ee7b7; }
            .vdesk-handle-badge.err { color: #fca5a5; }
            .vdesk-handle-badge.checking { color: #fcd34d; }

            .vdesk-strength-wrap {
                width: 100%;
                padding: 0 8px;
                box-sizing: border-box;
            }
            .vdesk-strength-bars {
                display: grid;
                grid-template-columns: repeat(4, 1fr);
                gap: 5px;
            }
            .vdesk-strength-bar {
                height: 3px;
                border-radius: 3px;
                background: rgba(255, 255, 255, 0.16);
                transition: background 140ms ease;
            }
            .vdesk-strength-label {
                margin-top: 4px;
                font-size: 11px;
                color: rgba(228, 228, 238, 0.72);
                text-align: left;
                text-shadow: 0 1px 8px rgba(0, 0, 0, 0.75);
            }

            .vdesk-tos-row {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 7px;
                font-size: 11.5px;
                color: rgba(228, 228, 238, 0.78);
                text-shadow: 0 2px 10px rgba(0, 0, 0, 0.75);
                margin: 2px 0;
            }
            .vdesk-tos-row input { accent-color: var(--vault-accent-primary, #8b5cf6); }
            .vdesk-tos-row a { color: var(--vault-accent-secondary, #c4b5fd); }

            /* ── Bottom Corners (Windows 11 User Switcher + Power Controls) ── */
            .vdesk-bottom {
                display: flex;
                align-items: flex-end;
                justify-content: space-between;
                gap: 16px;
                padding: 0 22px 20px;
                z-index: 3;
                pointer-events: none;
            }
            .vdesk-bottom > * { pointer-events: auto; }

            .vdesk-user-switcher {
                display: flex;
                flex-direction: column;
                gap: 5px;
                min-width: 200px;
                max-width: 248px;
            }
            .vdesk-user-row {
                position: relative;
                display: flex;
                align-items: center;
                gap: 10px;
                width: 100%;
                padding: 7px 10px;
                border-radius: 10px;
                border: 1px solid transparent;
                background: rgba(10, 10, 18, 0.34);
                backdrop-filter: blur(12px);
                color: rgba(244, 244, 245, 0.84);
                font-size: 12.5px;
                font-weight: 500;
                font-family: inherit;
                cursor: pointer;
                text-align: left;
                transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
            }
            .vdesk-user-row:hover {
                background: rgba(255, 255, 255, 0.11);
                border-color: rgba(255, 255, 255, 0.16);
                color: #ffffff;
            }
            .vdesk-user-row.active {
                background: rgba(255, 255, 255, 0.14);
                border-color: var(--vault-accent-border, rgba(139, 92, 246, 0.55));
                color: #ffffff;
                font-weight: 600;
            }
            .vdesk-user-row.active::before {
                content: '';
                position: absolute;
                left: 0;
                top: 22%;
                bottom: 22%;
                width: 3px;
                border-radius: 0 3px 3px 0;
                background: var(--vault-accent-primary, #8b5cf6);
            }
            .vdesk-user-row-icon {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                overflow: hidden;
                background: rgba(255, 255, 255, 0.08);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                flex-shrink: 0;
            }
            .vdesk-user-row-text {
                min-width: 0;
                flex: 1;
                display: flex;
                flex-direction: column;
                line-height: 1.2;
            }
            .vdesk-user-row-name {
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .vdesk-user-row-sub {
                font-size: 10.5px;
                color: rgba(212, 212, 224, 0.65);
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
            }
            .vdesk-forget-btn {
                border: none;
                background: transparent;
                color: rgba(212, 212, 224, 0.55);
                font-size: 15px;
                line-height: 1;
                padding: 2px 5px;
                border-radius: 5px;
                cursor: pointer;
                opacity: 0;
                transition: opacity 120ms ease, color 120ms ease, background 120ms ease;
            }
            .vdesk-user-row:hover .vdesk-forget-btn,
            .vdesk-forget-btn:focus { opacity: 1; }
            .vdesk-forget-btn:hover {
                color: #fca5a5;
                background: rgba(239, 68, 68, 0.2);
            }

            /* Legal whisper centered at bottom */
            .vdesk-bottom-legal {
                font-size: 11px;
                color: rgba(228, 228, 238, 0.54);
                text-align: center;
                padding-bottom: 4px;
                text-shadow: 0 1px 8px rgba(0, 0, 0, 0.8);
            }
            .vdesk-bottom-legal a { color: rgba(228, 228, 238, 0.78); }

            /* Bottom-Right Power Menu */
            .vdesk-power-wrap {
                position: relative;
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }
            .vdesk-corner-btn {
                width: 38px;
                height: 38px;
                border-radius: 10px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background: rgba(10, 10, 18, 0.46);
                backdrop-filter: blur(14px);
                color: rgba(244, 244, 245, 0.88);
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: background 140ms ease, border-color 140ms ease, color 140ms ease;
            }
            .vdesk-corner-btn:hover {
                background: rgba(255, 255, 255, 0.14);
                border-color: rgba(255, 255, 255, 0.28);
                color: #ffffff;
            }
            .vdesk-power-menu {
                position: absolute;
                right: 0;
                bottom: 46px;
                min-width: 214px;
                padding: 6px;
                border-radius: 12px;
                border: 1px solid rgba(255, 255, 255, 0.14);
                background: rgba(14, 14, 24, 0.92);
                backdrop-filter: blur(22px) saturate(1.4);
                box-shadow: 0 20px 54px rgba(0, 0, 0, 0.7);
                display: none;
                flex-direction: column;
                gap: 2px;
            }
            .vdesk-power-menu.open { display: flex; }
            .vdesk-power-item {
                display: flex;
                align-items: center;
                gap: 9px;
                width: 100%;
                padding: 8px 10px;
                border-radius: 8px;
                border: none;
                background: transparent;
                color: #f4f4f5;
                font-size: 12.5px;
                font-weight: 500;
                font-family: inherit;
                cursor: pointer;
                text-align: left;
            }
            .vdesk-power-item:hover {
                background: rgba(255, 255, 255, 0.1);
            }

            @media (max-width: 680px) {
                .vdesk-bottom {
                    flex-direction: column-reverse;
                    align-items: stretch;
                    gap: 10px;
                    padding: 0 14px 14px;
                }
                .vdesk-user-switcher {
                    flex-direction: row;
                    flex-wrap: wrap;
                    max-width: none;
                }
                .vdesk-user-row { width: auto; flex: 1 1 130px; }
                .vdesk-bottom-legal { display: none; }
                .vdesk-power-wrap { align-self: flex-end; }
            }
        `;
        document.head.appendChild(style);
    }

    function addAccountButton() {
        const navBar = document.querySelector('.nav-bar');
        if (!navBar || navBar.querySelector('.auth-button')) return;

        const btn = document.createElement('button');
        btn.className = 'nav-item auth-button';
        btn.title = 'Account';
        btn.innerHTML = SVGS.lock + '<span class="nav-label">Sign In</span>';
        btn.addEventListener('click', () => {
            if (window.AuthCore && window.AuthCore.currentUser) {
                window.location.href = 'profile.html';
            } else {
                window.AuthUI.showModal('signin');
            }
        });
        navBar.appendChild(btn);
    }

    function bindPasswordEye(btn, input) {
        if (!btn || !input) return;
        btn.addEventListener('click', () => {
            const hidden = input.type === 'password';
            input.type = hidden ? 'text' : 'password';
            btn.innerHTML = hidden ? SVGS.eyeOff : SVGS.eye;
            btn.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
            input.focus();
        });
    }

    function detectTouchLockMode() {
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

    function createDesktopShell(initialMode) {
        clearRuntimeListeners();
        document.getElementById('auth-required-overlay')?.remove();

        _activeQuip = pickLockQuip(_activeQuip);
        const settings = readSettings();
        let soundOn = settings.soundEnabled !== false;
        const shellMode = detectTouchLockMode();
        const isTouchLock = shellMode === 'phone' || shellMode === 'tablet';

        const overlay = document.createElement('div');
        overlay.id = 'auth-required-overlay';
        if (isTouchLock) {
            overlay.classList.add('vdesk-touch-lock', `vdesk-touch-lock--${shellMode}`);
        }
        overlay.setAttribute('role', 'dialog');
        overlay.setAttribute('aria-modal', 'true');
        overlay.setAttribute('aria-label', 'VaultOS Sign In');

        if (isTouchLock) {
            overlay.innerHTML = `
                <div class="vdesk-touch-status">
                    <span class="vdesk-touch-brand">VaultOS</span>
                    <span class="vdesk-touch-status-right">
                        <span class="vdesk-net-dot ${navigator.onLine ? '' : 'offline'}" id="vdesk-net-dot"></span>
                        <span id="vdesk-net-text">${navigator.onLine ? 'Online' : 'Offline'}</span>
                        <button type="button" class="vdesk-icon-btn" id="vdesk-audio-btn" title="Toggle UI Sounds" aria-label="Toggle UI Sounds">
                            ${soundOn ? SVGS.volume : SVGS.volumeX}
                        </button>
                    </span>
                </div>

                <main class="vdesk-touch-main">
                    <div class="vdesk-touch-lock-hero">
                        <div class="vdesk-touch-lock-glyph" aria-hidden="true">${SVGS.lock}</div>
                        <div class="vdesk-touch-lock-date" id="vdesk-date"></div>
                        <div class="vdesk-touch-lock-time" id="vdesk-time">00:00</div>
                        <div class="vdesk-quip" id="vdesk-quip" role="button" tabindex="0" title="Click for a fresh quote">${escapeHtml(_activeQuip)}</div>
                    </div>

                    <div class="vdesk-stage vdesk-touch-stage" id="vdesk-stage"></div>

                    <footer class="vdesk-touch-bottom">
                        <nav class="vdesk-user-switcher vdesk-touch-switcher" id="vdesk-user-switcher" aria-label="User Switcher"></nav>
                        <div class="vdesk-touch-swipe-hint" id="vdesk-touch-swipe-hint">${initialMode === 'locked' ? 'Swipe up or tap Unlock' : 'Select profile or sign in'}</div>
                        <div class="vdesk-touch-lock-handle" aria-hidden="true"></div>
                    </footer>
                </main>
            `;
        } else {
            overlay.innerHTML = `
                <header class="vdesk-topbar">
                    <div class="vdesk-topbar-brand">
                        ${SVGS.dial}
                        <span>VAULTOS 2.5</span>
                    </div>
                    <div class="vdesk-topbar-right">
                        <span class="vdesk-status-chip vdesk-caps-chip" id="vdesk-caps-badge">CAPS LOCK</span>
                        <span class="vdesk-status-chip" id="vdesk-net-badge">
                            <span class="vdesk-net-dot ${navigator.onLine ? '' : 'offline'}" id="vdesk-net-dot"></span>
                            <span id="vdesk-net-text">${navigator.onLine ? 'Online' : 'Offline'}</span>
                        </span>
                        <button type="button" class="vdesk-icon-btn" id="vdesk-audio-btn" title="Toggle UI Sounds" aria-label="Toggle UI Sounds">
                            ${soundOn ? SVGS.volume : SVGS.volumeX}
                        </button>
                    </div>
                </header>

                <main class="vdesk-center">
                    <div class="vdesk-clock-block">
                        <div class="vdesk-date" id="vdesk-date"></div>
                        <div class="vdesk-time" id="vdesk-time">00:00</div>
                        <div class="vdesk-quip" id="vdesk-quip" role="button" tabindex="0" title="Click for a fresh quote">${escapeHtml(_activeQuip)}</div>
                    </div>
                    <div class="vdesk-stage" id="vdesk-stage"></div>
                </main>

                <footer class="vdesk-bottom">
                    <nav class="vdesk-user-switcher" id="vdesk-user-switcher" aria-label="User Switcher"></nav>

                    <div class="vdesk-bottom-legal">
                        By signing in you agree to our
                        <a href="terms.html" target="_blank" rel="noopener noreferrer">Terms</a> &amp;
                        <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer">Privacy</a>
                    </div>

                    <div class="vdesk-power-wrap">
                        <div class="vdesk-power-menu" id="vdesk-power-menu" role="menu">
                            <button type="button" class="vdesk-power-item" id="vdesk-pwr-restart" role="menuitem">
                                ${SVGS.refresh}
                                <span>Restart VaultOS</span>
                            </button>
                            <button type="button" class="vdesk-power-item" id="vdesk-pwr-bios" role="menuitem">
                                ${SVGS.terminal}
                                <span>Reboot to BIOS / Safe Mode</span>
                            </button>
                            <button type="button" class="vdesk-power-item" id="vdesk-pwr-fs" role="menuitem">
                                ${SVGS.fullscreen}
                                <span id="vdesk-pwr-fs-label">${document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen'}</span>
                            </button>
                        </div>
                        <button type="button" class="vdesk-corner-btn" id="vdesk-fs-btn" title="Toggle Fullscreen" aria-label="Toggle Fullscreen">
                            ${SVGS.fullscreen}
                        </button>
                        <button type="button" class="vdesk-corner-btn" id="vdesk-power-btn" title="Power Options" aria-label="Power Options" aria-expanded="false">
                            ${SVGS.power}
                        </button>
                    </div>
                </footer>
            `;
        }

        document.body.appendChild(overlay);

        // Swipe-up anywhere on the tall touch lock screen to unlock when session is locked
        if (isTouchLock) {
            let swipeStartY = 0;
            let swiping = false;
            const onTouchStart = (e) => {
                if (_activeMode !== 'locked' || e.target.closest('button, input, a')) return;
                swipeStartY = e.clientY;
                swiping = true;
            };
            const onTouchEnd = (e) => {
                if (!swiping) return;
                swiping = false;
                if (_activeMode === 'locked' && swipeStartY - e.clientY > 64) {
                    const bootEl = document.getElementById('retro-boot-screen');
                    if (bootEl && !bootEl.classList.contains('vb-fading')) return;
                    _isLockedSession = false;
                    _bootLockPending = false;
                    window.VaultSound?.playUnlock?.();
                    window.AuthUI.hideModal({ zoom: true });
                }
            };
            overlay.addEventListener('pointerdown', onTouchStart);
            overlay.addEventListener('pointerup', onTouchEnd);
            _runtimeCleanups.push(() => {
                overlay.removeEventListener('pointerdown', onTouchStart);
                overlay.removeEventListener('pointerup', onTouchEnd);
            });
        }

        // ── Live Clock ──
        const updateClock = () => {
            const timeEl = document.getElementById('vdesk-time');
            const dateEl = document.getElementById('vdesk-date');
            if (!timeEl) return;
            const now = new Date();
            const use24 = readSettings().clock24h === true;
            timeEl.textContent = now.toLocaleTimeString([], {
                hour: use24 ? '2-digit' : 'numeric',
                minute: '2-digit',
                hour12: !use24
            });
            if (dateEl) {
                dateEl.textContent = now.toLocaleDateString([], {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric'
                });
            }
        };
        updateClock();
        _clockTimer = setInterval(updateClock, 1000);

        // ── Click-to-shuffle Lock Screen Quip ──
        const quipEl = document.getElementById('vdesk-quip');
        if (quipEl) {
            let quipFadeTimer = null;
            const shuffleLockQuip = () => {
                clearTimeout(quipFadeTimer);
                quipEl.style.opacity = '0';
                quipFadeTimer = setTimeout(() => {
                    _activeQuip = pickLockQuip(_activeQuip);
                    quipEl.textContent = _activeQuip;
                    quipEl.style.opacity = '';
                }, 135);
            };
            const onQuipClick = (e) => {
                e.stopPropagation();
                shuffleLockQuip();
            };
            const onQuipKey = (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    shuffleLockQuip();
                }
            };
            quipEl.addEventListener('click', onQuipClick);
            quipEl.addEventListener('keydown', onQuipKey);
            _runtimeCleanups.push(() => {
                clearTimeout(quipFadeTimer);
                quipEl.removeEventListener('click', onQuipClick);
                quipEl.removeEventListener('keydown', onQuipKey);
            });
        }

        // ── Live Network & Caps Lock listeners ──
        const onNetChange = () => {
            const dot = document.getElementById('vdesk-net-dot');
            const text = document.getElementById('vdesk-net-text');
            if (dot) dot.classList.toggle('offline', !navigator.onLine);
            if (text) text.textContent = navigator.onLine ? 'Online' : 'Offline';
        };
        window.addEventListener('online', onNetChange);
        window.addEventListener('offline', onNetChange);
        _runtimeCleanups.push(() => {
            window.removeEventListener('online', onNetChange);
            window.removeEventListener('offline', onNetChange);
        });

        const onCapsCheck = (e) => {
            const badge = document.getElementById('vdesk-caps-badge');
            if (!badge || typeof e.getModifierState !== 'function') return;
            badge.classList.toggle('active', Boolean(e.getModifierState('CapsLock')));
        };
        window.addEventListener('keydown', onCapsCheck);
        window.addEventListener('keyup', onCapsCheck);
        _runtimeCleanups.push(() => {
            window.removeEventListener('keydown', onCapsCheck);
            window.removeEventListener('keyup', onCapsCheck);
        });

        // ── Audio Mute Toggle ──
        const audioBtn = document.getElementById('vdesk-audio-btn');
        audioBtn?.addEventListener('click', () => {
            soundOn = toggleAudioMute();
            audioBtn.innerHTML = soundOn ? SVGS.volume : SVGS.volumeX;
        });

        // ── Bottom-Right Power & Fullscreen Controls ──
        const powerBtn = document.getElementById('vdesk-power-btn');
        const powerMenu = document.getElementById('vdesk-power-menu');
        const toggleFs = () => {
            window.VaultSound?.playClick?.();
            if (!document.fullscreenElement) {
                document.documentElement.requestFullscreen?.().catch(() => {});
            } else {
                document.exitFullscreen?.().catch(() => {});
            }
            powerMenu?.classList.remove('open');
        };
        document.getElementById('vdesk-fs-btn')?.addEventListener('click', toggleFs);
        document.getElementById('vdesk-pwr-fs')?.addEventListener('click', toggleFs);
        document.getElementById('vdesk-pwr-restart')?.addEventListener('click', () => {
            window.location.reload();
        });
        document.getElementById('vdesk-pwr-bios')?.addEventListener('click', () => {
            const url = new URL(window.location.href);
            url.searchParams.set('boot', '1');
            window.location.href = url.toString();
        });

        powerBtn?.addEventListener('click', (e) => {
            e.stopPropagation();
            const isOpen = powerMenu.classList.toggle('open');
            powerBtn.setAttribute('aria-expanded', String(isOpen));
            const fsLabel = document.getElementById('vdesk-pwr-fs-label');
            if (fsLabel) fsLabel.textContent = document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen';
            window.VaultSound?.playClick?.();
        });
        const onDocClick = (e) => {
            if (powerMenu?.classList.contains('open') && !e.target.closest('.vdesk-power-wrap')) {
                powerMenu.classList.remove('open');
                powerBtn?.setAttribute('aria-expanded', 'false');
            }
        };
        document.addEventListener('click', onDocClick);
        _runtimeCleanups.push(() => document.removeEventListener('click', onDocClick));

        // Pick starting mode
        const remembered = readRememberedProfile();
        if (initialMode === 'locked') {
            _activeMode = 'locked';
        } else if (initialMode === 'signup') {
            _activeMode = 'signup';
        } else if (initialMode === 'guest') {
            _activeMode = 'guest';
        } else {
            _activeMode = remembered && remembered.email ? 'remembered' : 'other';
        }

        renderSwitcher();
        renderStage();
    }

    function renderSwitcher() {
        const nav = document.getElementById('vdesk-user-switcher');
        if (!nav) return;

        const remembered = readRememberedProfile();
        const items = [];

        if (_isLockedSession) {
            const user = window.AuthCore?.currentUser || null;
            const activeName = window.AuthCore?.currentUsername || user?.displayName || remembered?.displayName || 'Guest';
            const activeAvatar = remembered?.avatar || 'av_cipher';
            const activeFrame = remembered?.avatarFrame || 'none';
            items.push({
                id: 'locked',
                name: activeName,
                sub: user ? 'Locked session' : 'Guest session',
                iconHtml: getAvatarMarkup(activeAvatar, 28, activeFrame, 'circle')
            });
            items.push({
                id: 'switch-out',
                name: user ? 'Sign Out & Switch User' : 'Sign In with Account',
                sub: 'Change active profile',
                iconHtml: SVGS.user
            });
        } else {
            if (remembered && remembered.email) {
                items.push({
                    id: 'remembered',
                    name: remembered.displayName || remembered.username || 'Saved Account',
                    sub: remembered.username ? '@' + remembered.username : remembered.email,
                    iconHtml: getAvatarMarkup(remembered.avatar, 28, remembered.avatarFrame || 'none', 'circle'),
                    forgettable: true
                });
            }
            items.push({
                id: 'guest',
                name: 'Guest',
                sub: 'Local session',
                iconHtml: getAvatarMarkup('av_orbit', 28, 'none', 'circle')
            });
            items.push({
                id: 'other',
                name: 'Other Account',
                sub: 'Email or Google',
                iconHtml: SVGS.user
            });
            items.push({
                id: 'signup',
                name: 'Create Account',
                sub: 'New Vault profile',
                iconHtml: SVGS.userPlus
            });
        }

        nav.innerHTML = items.map((item) => `
            <button type="button" class="vdesk-user-row ${_activeMode === item.id ? 'active' : ''}" data-switch-mode="${item.id}">
                <span class="vdesk-user-row-icon">${item.iconHtml}</span>
                <span class="vdesk-user-row-text">
                    <span class="vdesk-user-row-name">${escapeHtml(item.name)}</span>
                    <span class="vdesk-user-row-sub">${escapeHtml(item.sub)}</span>
                </span>
                ${item.forgettable ? '<span class="vdesk-forget-btn" data-forget-profile="1" title="Forget saved profile" role="button" tabindex="0">&times;</span>' : ''}
            </button>
        `).join('');

        nav.querySelectorAll('[data-switch-mode]').forEach((btn) => {
            btn.addEventListener('click', async (e) => {
                if (e.target.closest('[data-forget-profile]')) {
                    e.stopPropagation();
                    try { localStorage.removeItem(REMEMBERED_PROFILE_KEY); } catch {}
                    window.VaultSound?.playClick?.();
                    if (_activeMode === 'remembered') _activeMode = 'other';
                    renderSwitcher();
                    renderStage();
                    return;
                }

                const target = btn.dataset.switchMode;
                window.VaultSound?.playClick?.();
                if (target === 'switch-out') {
                    _isLockedSession = false;
                    _bootLockPending = false;
                    if (window.AuthCore?.currentUser && window.AuthCore?.signOut) {
                        await window.AuthCore.signOut();
                    } else {
                        try { localStorage.removeItem('vault_guest_session'); } catch {}
                        if (window.AuthCore) window.AuthCore.currentGuest = false;
                        const rem = readRememberedProfile();
                        _activeMode = rem && rem.email ? 'remembered' : 'other';
                        renderSwitcher();
                        renderStage();
                    }
                    return;
                }
                _activeMode = target;
                renderSwitcher();
                renderStage();
            });
        });
    }

    async function doGoogleSignIn(btn, feedbackEl) {
        if (!btn) return;
        if (feedbackEl) {
            feedbackEl.textContent = '';
            feedbackEl.classList.remove('success');
        }
        btn.disabled = true;
        const span = btn.querySelector('span');
        if (span) span.textContent = 'Connecting to Google...';

        try {
            const cred = await window.AuthCore.signInWithGoogle();
            if (cred) {
                _bootLockPending = false;
                _isLockedSession = false;
                window.VaultSound?.playUnlock?.();
                window.AuthUI.hideModal({ zoom: true });
            }
        } catch (error) {
            if (feedbackEl) feedbackEl.textContent = error.message;
        } finally {
            btn.disabled = false;
            if (span) span.textContent = 'Continue with Google';
        }
    }

    function renderStage() {
        const stage = document.getElementById('vdesk-stage');
        if (!stage) return;

        // Re-trigger gentle fade-in on mode switch
        stage.style.animation = 'none';
        void stage.offsetWidth;
        stage.style.animation = '';

        const remembered = readRememberedProfile();

        // ── 1. LOCKED SESSION MODE ──
        if (_activeMode === 'locked') {
            const user = window.AuthCore?.currentUser || null;
            const displayName = window.AuthCore?.currentUsername || user?.displayName || remembered?.displayName || 'Guest';
            const handle = user
                ? (window.AuthCore?.currentUsername ? '@' + window.AuthCore.currentUsername + ' · Session Locked' : (user.email || 'Session Locked'))
                : 'Guest Session Locked · Your open windows are safe';
            const avatarId = remembered?.avatar || 'av_cipher';
            const avatarFrame = remembered?.avatarFrame || 'none';
            const hasFrame = avatarFrame && avatarFrame !== 'none';

            stage.innerHTML = `
                <div class="vdesk-avatar-ring ${hasFrame ? 'vdesk-avatar-ring--framed' : ''}">
                    <div class="vdesk-avatar-inner">${getAvatarMarkup(avatarId, 84, avatarFrame, 'circle')}</div>
                </div>
                <h1 class="vdesk-user-name">${escapeHtml(displayName)}</h1>
                <p class="vdesk-user-sub">${escapeHtml(handle)}</p>
                <div class="vdesk-form-stack">
                    <button type="button" class="vdesk-primary-pill" id="vdesk-unlock-btn">
                        ${SVGS.unlock}
                        <span>Unlock Desktop</span>
                        ${SVGS.arrowRight}
                    </button>
                </div>
            `;

            const unlockNow = () => {
                _isLockedSession = false;
                _bootLockPending = false;
                window.VaultSound?.playUnlock?.();
                window.AuthUI.hideModal({ zoom: true });
            };
            const isBootActive = () => {
                const bootEl = document.getElementById('retro-boot-screen');
                return Boolean(bootEl && !bootEl.classList.contains('vb-fading'));
            };

            const unlockBtn = document.getElementById('vdesk-unlock-btn');
            unlockBtn?.addEventListener('click', () => {
                if (isBootActive()) return;
                unlockNow();
            });
            if (!isBootActive()) {
                unlockBtn?.focus();
            }

            const onUnlockKey = (e) => {
                if (!_isLockedSession || _activeMode !== 'locked') {
                    window.removeEventListener('keydown', onUnlockKey);
                    return;
                }
                if (isBootActive()) return;
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    window.removeEventListener('keydown', onUnlockKey);
                    unlockNow();
                }
            };
            window.addEventListener('keydown', onUnlockKey);
            _runtimeCleanups.push(() => window.removeEventListener('keydown', onUnlockKey));
            return;
        }

        // ── 2. REMEMBERED ACCOUNT MODE (Windows 11 single password pill!) ──
        if (_activeMode === 'remembered' && remembered && remembered.email) {
            const name = remembered.displayName || remembered.username || 'Welcome Back';
            const sub = remembered.username ? '@' + remembered.username : remembered.email;
            const remFrame = remembered.avatarFrame || 'none';
            const hasRemFrame = remFrame && remFrame !== 'none';

            stage.innerHTML = `
                <div class="vdesk-avatar-ring ${hasRemFrame ? 'vdesk-avatar-ring--framed' : ''}">
                    <div class="vdesk-avatar-inner">${getAvatarMarkup(remembered.avatar, 84, remFrame, 'circle')}</div>
                </div>
                <h1 class="vdesk-user-name">${escapeHtml(name)}</h1>
                <p class="vdesk-user-sub">${escapeHtml(sub)}</p>

                <div class="vdesk-form-stack">
                    <div class="vdesk-pill-wrap" id="vdesk-pw-wrap">
                        <input type="password" id="vdesk-pw-input" class="vdesk-pill-input vdesk-pill-input--with-actions" placeholder="Password" autocomplete="current-password">
                        <div class="vdesk-inline-actions">
                            <button type="button" class="vdesk-inline-eye" id="vdesk-pw-eye" aria-label="Show password">${SVGS.eye}</button>
                            <button type="button" class="vdesk-inline-submit" id="vdesk-pw-submit" aria-label="Sign in">${SVGS.arrowRight}</button>
                        </div>
                    </div>

                    <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

                    <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
                        ${SVGS.google}
                        <span>Continue with Google</span>
                    </button>
                    <button type="button" class="vdesk-subtle-link" id="vdesk-forgot-btn">Forgot password?</button>
                </div>
            `;

            const pwWrap = document.getElementById('vdesk-pw-wrap');
            const pwInput = document.getElementById('vdesk-pw-input');
            const submitBtn = document.getElementById('vdesk-pw-submit');
            const feedback = document.getElementById('vdesk-feedback');

            bindPasswordEye(document.getElementById('vdesk-pw-eye'), pwInput);

            const submitRemembered = async () => {
                const password = pwInput.value;
                feedback.textContent = '';
                feedback.classList.remove('success');
                if (!password) {
                    feedback.textContent = 'Enter your password to unlock.';
                    triggerShake(pwWrap);
                    pwInput.focus();
                    return;
                }
                submitBtn.disabled = true;
                try {
                    await window.AuthCore.signIn(remembered.email, password);
                    _bootLockPending = false;
                    _isLockedSession = false;
                    window.VaultSound?.playUnlock?.();
                    window.AuthUI.hideModal({ zoom: true });
                } catch (err) {
                    feedback.textContent = err.message;
                    triggerShake(pwWrap);
                    pwInput.select();
                    submitBtn.disabled = false;
                }
            };

            submitBtn?.addEventListener('click', submitRemembered);
            pwInput?.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') submitRemembered();
            });
            pwInput?.addEventListener('input', () => pwWrap?.classList.remove('vdesk-input-err'));

            document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
                doGoogleSignIn(e.currentTarget, feedback);
            });

            document.getElementById('vdesk-forgot-btn')?.addEventListener('click', async () => {
                feedback.textContent = '';
                feedback.classList.remove('success');
                try {
                    await window.AuthCore.sendPasswordReset(remembered.email);
                    feedback.classList.add('success');
                    feedback.textContent = 'Reset link sent to ' + remembered.email + '.';
                } catch (err) {
                    feedback.textContent = err.message;
                }
            });

            setTimeout(() => pwInput?.focus(), 60);
            return;
        }

        // ── 3. GUEST MODE ──
        if (_activeMode === 'guest') {
            stage.innerHTML = `
                <div class="vdesk-avatar-ring">
                    <div class="vdesk-avatar-inner">${getAvatarMarkup('av_orbit', 84)}</div>
                </div>
                <h1 class="vdesk-user-name">Guest</h1>
                <p class="vdesk-user-sub">Local session · stays on this device</p>

                <div class="vdesk-form-stack">
                    <button type="button" class="vdesk-primary-pill" id="vdesk-guest-enter">
                        <span>Enter as Guest</span>
                        ${SVGS.arrowRight}
                    </button>
                </div>
            `;

            const enterGuest = () => {
                _bootLockPending = false;
                _isLockedSession = false;
                window.VaultSound?.playUnlock?.();
                window.AuthCore.continueAsGuest();
                window.dispatchEvent(new CustomEvent('vault:guest-entered'));
            };
            const btn = document.getElementById('vdesk-guest-enter');
            btn?.addEventListener('click', enterGuest);
            btn?.focus();
            return;
        }

        // ── 4. CREATE ACCOUNT MODE ──
        if (_activeMode === 'signup') {
            stage.innerHTML = `
                <div class="vdesk-avatar-ring">
                    <div class="vdesk-avatar-inner">${getAvatarMarkup('av_nova', 84)}</div>
                </div>
                <h1 class="vdesk-user-name">Create Vault Profile</h1>
                <p class="vdesk-user-sub">Sync your themes, games, and desktop across devices</p>

                <div class="vdesk-form-stack">
                    <div class="vdesk-pill-wrap" id="vdesk-su-user-wrap">
                        <input type="text" id="vdesk-su-username" class="vdesk-pill-input" placeholder="Username (3-20 chars)" maxlength="20" autocomplete="username">
                        <span class="vdesk-handle-badge" id="vdesk-su-handle-status"></span>
                    </div>

                    <div class="vdesk-pill-wrap" id="vdesk-su-email-wrap">
                        <input type="email" id="vdesk-su-email" class="vdesk-pill-input" placeholder="Email address" autocomplete="email">
                    </div>

                    <div class="vdesk-pill-wrap" id="vdesk-su-pw-wrap">
                        <input type="password" id="vdesk-su-pw" class="vdesk-pill-input vdesk-pill-input--with-eye" placeholder="Password (min 10 chars)" autocomplete="new-password">
                        <div class="vdesk-inline-actions">
                            <button type="button" class="vdesk-inline-eye" id="vdesk-su-eye" aria-label="Show password">${SVGS.eye}</button>
                        </div>
                    </div>

                    <div class="vdesk-strength-wrap">
                        <div class="vdesk-strength-bars" id="vdesk-su-bars" aria-hidden="true">
                            <div class="vdesk-strength-bar"></div>
                            <div class="vdesk-strength-bar"></div>
                            <div class="vdesk-strength-bar"></div>
                            <div class="vdesk-strength-bar"></div>
                        </div>
                        <div class="vdesk-strength-label" id="vdesk-su-pw-hint">Minimum 10 characters</div>
                    </div>

                    <label class="vdesk-tos-row">
                        <input type="checkbox" id="vdesk-su-tos">
                        <span>I agree to the <a href="terms.html" target="_blank" rel="noopener noreferrer">Terms</a> &amp; <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a></span>
                    </label>

                    <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

                    <button type="button" class="vdesk-primary-pill" id="vdesk-su-submit">
                        <span>Create Account</span>
                        ${SVGS.arrowRight}
                    </button>

                    <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
                        ${SVGS.google}
                        <span>Continue with Google</span>
                    </button>
                </div>
            `;

            const userInput = document.getElementById('vdesk-su-username');
            const handleBadge = document.getElementById('vdesk-su-handle-status');
            const emailInput = document.getElementById('vdesk-su-email');
            const pwInput = document.getElementById('vdesk-su-pw');
            const pwWrap = document.getElementById('vdesk-su-pw-wrap');
            const pwHint = document.getElementById('vdesk-su-pw-hint');
            const bars = document.querySelectorAll('#vdesk-su-bars .vdesk-strength-bar');
            const tosChk = document.getElementById('vdesk-su-tos');
            const submitBtn = document.getElementById('vdesk-su-submit');
            const feedback = document.getElementById('vdesk-feedback');

            bindPasswordEye(document.getElementById('vdesk-su-eye'), pwInput);

            // Debounced live @username availability check
            userInput?.addEventListener('input', () => {
                if (_usernameTimer) clearTimeout(_usernameTimer);
                const val = userInput.value.trim();
                handleBadge.className = 'vdesk-handle-badge';
                if (!val) {
                    handleBadge.textContent = '';
                    return;
                }
                const err = window.AuthCore?.validateUsername?.(val);
                if (err) {
                    handleBadge.textContent = 'Invalid';
                    handleBadge.classList.add('err');
                    return;
                }
                handleBadge.textContent = 'Checking...';
                handleBadge.classList.add('checking');

                _usernameTimer = setTimeout(async () => {
                    if (userInput.value.trim() !== val) return;
                    if (typeof window.database === 'undefined' || !window.database) {
                        handleBadge.textContent = 'Valid';
                        handleBadge.className = 'vdesk-handle-badge ok';
                        return;
                    }
                    try {
                        const snap = await window.database.ref('usernames/' + val.toLowerCase()).once('value');
                        if (userInput.value.trim() !== val) return;
                        if (snap.exists()) {
                            handleBadge.textContent = 'Taken';
                            handleBadge.className = 'vdesk-handle-badge err';
                        } else {
                            handleBadge.textContent = 'Available';
                            handleBadge.className = 'vdesk-handle-badge ok';
                        }
                    } catch {
                        handleBadge.textContent = 'Valid';
                        handleBadge.className = 'vdesk-handle-badge ok';
                    }
                }, 320);
            });

            // Password strength meter
            pwInput?.addEventListener('input', () => {
                pwWrap?.classList.remove('vdesk-input-err');
                const evalRes = evaluatePasswordStrength(pwInput.value);
                pwHint.textContent = evalRes.label;
                pwHint.style.color = evalRes.color;
                bars.forEach((b, idx) => {
                    b.style.background = idx < evalRes.score ? evalRes.color : 'rgba(255, 255, 255, 0.16)';
                });
            });

            const submitSignUp = async () => {
                feedback.textContent = '';
                feedback.classList.remove('success');
                if (!tosChk.checked) {
                    feedback.textContent = 'Please agree to the Terms of Service first.';
                    return;
                }
                submitBtn.disabled = true;
                submitBtn.querySelector('span').textContent = 'Creating profile...';
                try {
                    await window.AuthCore.signUp(userInput.value.trim(), emailInput.value.trim(), pwInput.value);
                    _bootLockPending = false;
                    _isLockedSession = false;
                    window.VaultSound?.playUnlock?.();
                    window.AuthUI.hideModal({ zoom: true });
                } catch (err) {
                    feedback.textContent = err.message;
                    triggerShake(pwWrap);
                    submitBtn.disabled = false;
                    submitBtn.querySelector('span').textContent = 'Create Account';
                }
            };

            submitBtn?.addEventListener('click', submitSignUp);
            pwInput?.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') submitSignUp();
            });
            document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
                doGoogleSignIn(e.currentTarget, feedback);
            });

            setTimeout(() => userInput?.focus(), 60);
            return;
        }

        // ── 5. OTHER ACCOUNT (DEFAULT EMAIL + PASSWORD DESKTOP SIGN-IN) ──
        stage.innerHTML = `
            <div class="vdesk-avatar-ring">
                <div class="vdesk-avatar-inner">${getAvatarMarkup('av_cipher', 84)}</div>
            </div>
            <h1 class="vdesk-user-name">Sign in to VaultOS</h1>
            <p class="vdesk-user-sub">Sync your desktop, settings, and games</p>

            <div class="vdesk-form-stack">
                <div class="vdesk-pill-wrap" id="vdesk-email-wrap">
                    <input type="email" id="vdesk-email-input" class="vdesk-pill-input" placeholder="Email address" autocomplete="email">
                </div>

                <div class="vdesk-pill-wrap" id="vdesk-pw-wrap">
                    <input type="password" id="vdesk-pw-input" class="vdesk-pill-input vdesk-pill-input--with-actions" placeholder="Password" autocomplete="current-password">
                    <div class="vdesk-inline-actions">
                        <button type="button" class="vdesk-inline-eye" id="vdesk-pw-eye" aria-label="Show password">${SVGS.eye}</button>
                        <button type="button" class="vdesk-inline-submit" id="vdesk-pw-submit" aria-label="Sign in">${SVGS.arrowRight}</button>
                    </div>
                </div>

                <div class="vdesk-feedback" id="vdesk-feedback" role="alert"></div>

                <button type="button" class="vdesk-google-pill" id="vdesk-google-btn">
                    ${SVGS.google}
                    <span>Continue with Google</span>
                </button>
                <button type="button" class="vdesk-subtle-link" id="vdesk-forgot-btn">Forgot password?</button>
            </div>
        `;

        const emailInput = document.getElementById('vdesk-email-input');
        const pwWrap = document.getElementById('vdesk-pw-wrap');
        const pwInput = document.getElementById('vdesk-pw-input');
        const submitBtn = document.getElementById('vdesk-pw-submit');
        const feedback = document.getElementById('vdesk-feedback');

        bindPasswordEye(document.getElementById('vdesk-pw-eye'), pwInput);

        const submitEmail = async () => {
            const email = emailInput.value.trim();
            const password = pwInput.value;
            feedback.textContent = '';
            feedback.classList.remove('success');
            if (!email) {
                feedback.textContent = 'Enter your email address.';
                triggerShake(document.getElementById('vdesk-email-wrap'));
                emailInput.focus();
                return;
            }
            if (!password) {
                feedback.textContent = 'Enter your password.';
                triggerShake(pwWrap);
                pwInput.focus();
                return;
            }
            submitBtn.disabled = true;
            try {
                await window.AuthCore.signIn(email, password);
                _bootLockPending = false;
                _isLockedSession = false;
                window.VaultSound?.playUnlock?.();
                window.AuthUI.hideModal({ zoom: true });
            } catch (err) {
                feedback.textContent = err.message;
                triggerShake(pwWrap);
                pwInput.select();
                submitBtn.disabled = false;
            }
        };

        submitBtn?.addEventListener('click', submitEmail);
        emailInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') pwInput?.focus();
        });
        pwInput?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') submitEmail();
        });
        pwInput?.addEventListener('input', () => pwWrap?.classList.remove('vdesk-input-err'));

        document.getElementById('vdesk-google-btn')?.addEventListener('click', (e) => {
            doGoogleSignIn(e.currentTarget, feedback);
        });

        document.getElementById('vdesk-forgot-btn')?.addEventListener('click', async () => {
            const email = emailInput.value.trim();
            feedback.textContent = '';
            feedback.classList.remove('success');
            if (!email) {
                feedback.textContent = 'Type your email above first, then click Forgot password.';
                triggerShake(document.getElementById('vdesk-email-wrap'));
                emailInput.focus();
                return;
            }
            try {
                await window.AuthCore.sendPasswordReset(email);
                feedback.classList.add('success');
                feedback.textContent = 'Password reset link sent. Check your inbox.';
            } catch (err) {
                feedback.textContent = err.message;
            }
        });

        setTimeout(() => emailInput?.focus(), 60);
    }

    window.AuthUI = {
        showModal(defaultTab) {
            _isLockedSession = false;
            _bootLockPending = false;
            createDesktopShell(defaultTab || 'signin');
            document.body.classList.add('auth-gated');
            requestAnimationFrame(() => {
                document.getElementById('auth-required-overlay')?.classList.add('visible');
            });
        },

        lockScreen({ silent = false } = {}) {
            _isLockedSession = true;
            if (!silent) window.VaultSound?.playLock?.();
            createDesktopShell('locked');
            document.body.classList.add('auth-gated');
            requestAnimationFrame(() => {
                document.getElementById('auth-required-overlay')?.classList.add('visible');
            });
        },

        hideModal({ zoom = true } = {}) {
            clearRuntimeListeners();
            _isLockedSession = false;
            _bootLockPending = false;
            const overlay = document.getElementById('auth-required-overlay');
            const wasGated = document.body.classList.contains('auth-gated') || Boolean(overlay);
            document.body.classList.remove('auth-gated');
            if (overlay) {
                overlay.classList.remove('visible');
                if (zoom) overlay.classList.add('unlocking');
                setTimeout(() => {
                    if (!overlay.classList.contains('visible')) overlay.remove();
                }, 250);
            }
            if (wasGated) {
                window.dispatchEvent(new CustomEvent('vault:unlocked'));
            }
        },

        isLocked() {
            return document.body.classList.contains('auth-gated') || Boolean(document.getElementById('auth-required-overlay'));
        },

        requireAuth() {
            if (typeof auth === 'undefined') {
                console.warn('AuthUI: Firebase auth not loaded');
                return;
            }
            if (_authListenerBound) return;
            _authListenerBound = true;

            const isWebOsShell = Boolean(
                document.getElementById('vault-desktop') || document.getElementById('retro-boot-screen')
            );
            _bootLockPending = isWebOsShell;

            document.body.classList.add('auth-gated');
            createDesktopShell('signin');
            document.getElementById('auth-required-overlay')?.classList.add('visible');

            // Refresh displayed profile name/avatar on the boot lock screen once Firebase profile loads
            window.addEventListener('authProfileReady', () => {
                if (_isLockedSession && _activeMode === 'locked' && document.getElementById('auth-required-overlay')) {
                    renderSwitcher();
                    renderStage();
                }
            });

            auth.onAuthStateChanged((user) => {
                if (_isLockedSession) {
                    if (user || isGuestSessionActive()) {
                        renderSwitcher();
                        renderStage();
                    }
                    return;
                }

                if (user || isGuestSessionActive()) {
                    if (_bootLockPending) {
                        // Boot straight into the desktop Lock Screen instead of skipping straight to desktop
                        this.lockScreen({ silent: true });
                    } else {
                        this.hideModal({ zoom: true });
                    }
                } else {
                    _bootLockPending = false;
                    this.showModal('signin');
                }
            });
        },

        init() {
            injectStyles();
            addAccountButton();

            if (window.authSystem) {
                window.authSystem.lockScreen = (opts) => window.AuthUI.lockScreen(opts);
                window.authSystem.hideModal = () => window.AuthUI.hideModal({ zoom: true });
                window.authSystem.isLocked = () => window.AuthUI.isLocked();
            }

            const page = location.pathname.split('/').pop().toLowerCase();
            const isWebOsShell = Boolean(
                document.getElementById('vault-desktop') ||
                document.getElementById('retro-boot-screen') ||
                window.__VAULT_DRIVE_MODE__
            );
            if (GATED_PAGES.includes(page) || isWebOsShell) {
                this.requireAuth();
            }
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => window.AuthUI.init());
    } else {
        window.AuthUI.init();
    }
})();
