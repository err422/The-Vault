// AuthUI.js - Account nav button + Email/Password & Google Sign-In session modal
(function () {
    const GATED_PAGES = ['index.html', 'games.html', 'websites.html', ''];

    function injectStyles() {
        if (document.getElementById('auth-ui-styles')) return;
        const style = document.createElement('style');
        style.id = 'auth-ui-styles';
        style.textContent = `
            body.auth-gated .main-content,
            body.auth-gated .container,
            body.auth-gated .search-container,
            body.auth-gated .filter-container,
            body.auth-gated .games-grid,
            body.auth-gated #search-results,
            body.auth-gated #chat-bubble-btn {
                filter: blur(6px);
                pointer-events: none;
                user-select: none;
            }

            #auth-required-overlay {
                position: fixed;
                inset: 0;
                z-index: 99998;
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 20px;
                opacity: 0;
                pointer-events: none;
                transition: opacity 0.25s ease;
                background:
                    radial-gradient(ellipse at 18% 12%, rgba(139,92,246,.20), transparent 42%),
                    radial-gradient(ellipse at 85% 90%, rgba(88,28,135,.22), transparent 40%),
                    rgba(3,2,9,.88);
                backdrop-filter: blur(22px) saturate(125%);
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            }

            #auth-required-overlay.visible {
                opacity: 1;
                pointer-events: auto;
            }

            #auth-required-modal {
                position: relative;
                width: 100%;
                max-width: 480px;
                max-height: calc(100vh - 32px);
                overflow-y: auto;
                padding: 0 32px 28px;
                border-radius: 16px;
                background: linear-gradient(155deg, rgba(25,20,38,.98), rgba(10,9,17,.99));
                border: 1px solid rgba(196,181,253,.22);
                box-shadow: 0 32px 110px rgba(0,0,0,.72), inset 0 1px rgba(255,255,255,.06);
                color: #f5f3ff;
                transform: translateY(14px) scale(0.98);
                transition: transform 0.25s ease;
                box-sizing: border-box;
            }

            #auth-required-overlay.visible #auth-required-modal {
                transform: translateY(0) scale(1);
            }

            .auth-window-bar {
                height: 42px;
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin: 0 -32px 22px;
                padding: 0 16px;
                background: rgba(7,5,13,.62);
                border-bottom: 1px solid rgba(255,255,255,.08);
                color: #aaa2bd;
                font-size: 11px;
                letter-spacing: .04em;
            }

            .auth-window-controls { display:flex; align-items:center; gap:7px; }
            .auth-window-dot { width:9px; height:9px; border-radius:50%; display:block; }
            .auth-window-dot.close { background:#fb7185; }
            .auth-window-dot.minimize { background:#fbbf24; }
            .auth-window-dot.maximize { background:#4ade80; }
            .auth-window-brand { display:flex; align-items:center; gap:7px; font-weight:600; }
            .auth-window-brand-mark {
                display:grid; place-items:center; width:19px; height:19px;
                border-radius:6px; background:rgba(139,92,246,.2); color:#c4b5fd;
                font-size:12px;
            }
            .auth-window-status { color:#8f83a8; font-size:10px; }

            .auth-session-heading {
                display: flex;
                align-items: center;
                gap: 15px;
                margin: 0 0 20px;
                text-align: left;
            }
            .auth-session-avatar {
                position: relative;
                flex: 0 0 56px;
                width: 56px;
                height: 56px;
                display: grid;
                place-items: center;
                border-radius: 16px;
                background: linear-gradient(145deg, rgba(139,92,246,.32), rgba(76,29,149,.2));
                border: 1px solid rgba(196,181,253,.26);
            }
            .auth-session-avatar span {
                font-size: 26px;
                line-height: 1;
                font-weight: 800;
                letter-spacing: -.06em;
                color: #ede9fe;
            }
            .auth-session-avatar i {
                position: absolute;
                right: -3px;
                bottom: -3px;
                width: 13px;
                height: 13px;
                border-radius: 50%;
                background: #16a34a;
                border: 3px solid #161124;
            }
            .auth-session-copy { min-width: 0; }
            .auth-session-eyebrow {
                color: #a78bfa;
                font-size: 10px;
                font-weight: 700;
                letter-spacing: .12em;
                margin-bottom: 4px;
            }
            .auth-modal-title {
                margin: 0 0 3px;
                font-size: 22px;
                font-weight: 700;
                line-height: 1.15;
                letter-spacing: -.03em;
                color: #f5f3ff;
            }
            .auth-modal-subtitle {
                margin: 0;
                font-size: 12.5px;
                color: #a69cba;
                line-height: 1.4;
            }

            .auth-google-btn {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 10px;
                min-height: 44px;
                padding: 10px 16px;
                border-radius: 10px;
                border: 1px solid rgba(255,255,255,.16);
                background: #ffffff;
                color: #111827;
                font: inherit;
                font-size: 13.5px;
                font-weight: 600;
                cursor: pointer;
                transition: background 0.15s ease, transform 0.1s ease, opacity 0.15s ease;
            }
            .auth-google-btn:hover:not(:disabled) { background: #f3f4f6; }
            .auth-google-btn:active:not(:disabled) { transform: scale(0.99); }
            .auth-google-btn:disabled { opacity: 0.65; cursor: not-allowed; }

            .auth-divider {
                display: flex;
                align-items: center;
                gap: 12px;
                margin: 16px 0;
                color: #7d7392;
                font-size: 10px;
                font-weight: 700;
                letter-spacing: .12em;
                text-transform: uppercase;
            }
            .auth-divider::before,
            .auth-divider::after {
                content: "";
                height: 1px;
                flex: 1;
                background: rgba(255,255,255,.09);
            }

            .auth-modal-tabs {
                display: flex;
                gap: 5px;
                padding: 4px;
                margin-bottom: 16px;
                border: 1px solid rgba(255,255,255,.09);
                background: rgba(4,3,10,.45);
                border-radius: 10px;
            }
            .auth-modal-tab {
                flex: 1;
                padding: 9px 12px;
                background: transparent;
                border: 1px solid transparent;
                color: #9b92ad;
                border-radius: 7px;
                cursor: pointer;
                font: inherit;
                font-weight: 600;
                font-size: 12.5px;
                transition: all 0.15s;
            }
            .auth-modal-tab.active {
                color: #f5f3ff;
                background: rgba(139,92,246,.24);
                border-color: rgba(167,139,250,.4);
            }
            .auth-modal-tab:hover:not(.active) {
                color: #e2daf0;
                background: rgba(255,255,255,.04);
            }

            .auth-modal-group { margin-bottom: 13px; }
            .auth-label-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-bottom: 6px;
            }
            .auth-modal-label {
                display: block;
                font-size: 11px;
                font-weight: 600;
                color: #b4a9c9;
                letter-spacing: .04em;
            }
            .auth-forgot-btn {
                background: none;
                border: none;
                padding: 0;
                color: #a78bfa;
                font: inherit;
                font-size: 11.5px;
                font-weight: 600;
                cursor: pointer;
            }
            .auth-forgot-btn:hover { text-decoration: underline; color: #c4b5fd; }

            .auth-modal-input {
                box-sizing: border-box;
                width: 100%;
                min-height: 43px;
                padding: 10px 13px;
                background: rgba(4,3,10,.6);
                border: 1px solid rgba(255,255,255,.12);
                border-radius: 9px;
                color: #fff;
                font: inherit;
                font-size: 13.5px;
                transition: border-color 0.15s, box-shadow 0.15s;
            }
            .auth-modal-input::placeholder { color: #675e78; }
            .auth-modal-input:focus {
                outline: none;
                border-color: #8b5cf6;
                box-shadow: 0 0 0 3px rgba(139,92,246,.16);
            }

            .auth-pass-hint {
                margin-top: 5px;
                font-size: 11px;
                color: #8f84a6;
            }
            .auth-pass-hint.valid { color: #4ade80; }

            .auth-modal-feedback {
                min-height: 18px;
                margin-bottom: 10px;
                font-size: 12px;
                line-height: 1.4;
                color: #f87171;
            }
            .auth-modal-feedback.success { color: #4ade80; }

            .auth-modal-btn {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: space-between;
                min-height: 44px;
                padding: 0 16px;
                border: 1px solid rgba(196,181,253,.28);
                border-radius: 9px;
                background: linear-gradient(110deg, #6d28d9, #8b5cf6);
                color: #fff;
                font: inherit;
                font-size: 13px;
                font-weight: 700;
                cursor: pointer;
                transition: filter 0.15s, transform 0.1s, opacity 0.15s;
            }
            .auth-modal-btn:hover:not(:disabled) { filter: brightness(1.08); }
            .auth-modal-btn:active:not(:disabled) { transform: scale(0.99); }
            .auth-modal-btn:disabled { opacity: 0.6; cursor: not-allowed; }

            .auth-modal-tos {
                display: flex;
                align-items: flex-start;
                gap: 9px;
                font-size: 12px;
                color: #b4a9c9;
                cursor: pointer;
                margin: 4px 0 12px;
                line-height: 1.45;
            }
            .auth-modal-tos input { margin-top: 2px; accent-color: #8b5cf6; }
            .auth-modal-tos a { color: #c4b5fd; }

            .auth-guest-btn {
                width: 100%;
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 8px;
                min-height: 40px;
                padding: 9px 14px;
                border: 1px solid rgba(255,255,255,.12);
                border-radius: 9px;
                background: rgba(255,255,255,.03);
                color: #c9c1d8;
                font: inherit;
                font-size: 12px;
                font-weight: 600;
                cursor: pointer;
                transition: background 0.15s, border-color 0.15s;
            }
            .auth-guest-btn:hover {
                background: rgba(139,92,246,.12);
                border-color: rgba(167,139,250,.32);
            }
            .auth-guest-note {
                margin: 8px 0 0;
                color: #7d7392;
                font-size: 11px;
                line-height: 1.4;
                text-align: center;
            }

            @media(max-width:520px) {
                #auth-required-overlay { padding: 12px; }
                #auth-required-modal { padding: 0 20px 22px; border-radius: 14px; }
                .auth-window-bar { margin: 0 -20px 18px; padding: 0 12px; }
                .auth-modal-title { font-size: 20px; }
            }
        `;
        document.head.appendChild(style);
    }

    function addAccountButton() {
        const navBar = document.querySelector('.nav-bar');
        if (!navBar || document.getElementById('auth-nav-item')) return;

        const btn = document.createElement('div');
        btn.id = 'auth-nav-item';
        btn.className = 'nav-item auth-button';
        btn.style.cursor = 'pointer';
        btn.innerHTML = `
            <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                <circle cx="12" cy="7" r="4"/>
            </svg>
            <span class="nav-label">Account</span>
        `;

        btn.addEventListener('click', () => {
            if (window.navigation?.navigateTo) {
                window.navigation.navigateTo('account.html');
            } else {
                window.location.href = 'account.html';
            }
        });

        const fs = document.getElementById('fullscreen-btn');
        fs ? navBar.insertBefore(btn, fs) : navBar.appendChild(btn);
    }

    function createModal() {
        if (document.getElementById('auth-required-overlay')) return;

        const overlay = document.createElement('div');
        overlay.id = 'auth-required-overlay';
        overlay.innerHTML = `
            <div id="auth-required-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
                <div class="auth-window-bar" aria-hidden="true">
                    <div class="auth-window-controls">
                        <span class="auth-window-dot close"></span>
                        <span class="auth-window-dot minimize"></span>
                        <span class="auth-window-dot maximize"></span>
                    </div>
                    <div class="auth-window-brand"><span class="auth-window-brand-mark"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="1.8 2.2" opacity="0.8"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><circle cx="12" cy="12" r="1.7" fill="currentColor" stroke="none"/></svg></span> THE WEB VAULT</div>
                    <span class="auth-window-status">SECURE SESSION</span>
                </div>

                <div class="auth-session-heading">
                    <div class="auth-session-avatar" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#e9d5ff" stroke-width="1.75" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5.5" stroke-dasharray="1.8 2.2" opacity="0.85"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/><path d="M12 12l-3.3-3.2M12 12l3.8-2M12 12v4.2"/><circle cx="12" cy="12" r="1.8" fill="#c4b5fd" stroke="none"/></svg><i></i></div>
                    <div class="auth-session-copy">
                        <div class="auth-session-eyebrow">VAULTOS · ACCOUNT ACCESS</div>
                        <div class="auth-modal-title" id="auth-modal-title">Welcome back</div>
                        <p class="auth-modal-subtitle" id="auth-modal-subtitle">Sign in to sync your desktop, Vault+, and bell schedules.</p>
                    </div>
                </div>

                <button class="auth-google-btn" id="auth-google-btn" type="button">
                    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
                    </svg>
                    <span>Continue with Google</span>
                </button>
                <div class="auth-modal-feedback" id="auth-google-error" role="alert" style="margin-top:8px;margin-bottom:0;min-height:0;"></div>

                <div class="auth-divider"><span>or use email</span></div>

                <div class="auth-modal-tabs" role="tablist" aria-label="Email authentication mode">
                    <button class="auth-modal-tab active" id="auth-tab-signin" type="button" role="tab" aria-selected="true">Sign In</button>
                    <button class="auth-modal-tab" id="auth-tab-signup" type="button" role="tab" aria-selected="false">Create Account</button>
                </div>

                <div id="auth-modal-signin">
                    <div class="auth-modal-group">
                        <div class="auth-label-row">
                            <label class="auth-modal-label" for="auth-signin-email">Email address</label>
                        </div>
                        <input type="email" class="auth-modal-input" id="auth-signin-email" placeholder="name@example.com" autocomplete="email">
                    </div>
                    <div class="auth-modal-group">
                        <div class="auth-label-row">
                            <label class="auth-modal-label" for="auth-signin-pass">Password</label>
                            <button type="button" class="auth-forgot-btn" id="auth-forgot-btn">Forgot password?</button>
                        </div>
                        <input type="password" class="auth-modal-input" id="auth-signin-pass" placeholder="Enter your password" autocomplete="current-password">
                    </div>
                    <div class="auth-modal-feedback" id="auth-signin-error" role="alert"></div>
                    <button class="auth-modal-btn" id="auth-signin-btn" type="button"><span>Unlock Desktop</span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M9 7h8v8"/></svg></button>
                </div>

                <div id="auth-modal-signup" style="display: none;">
                    <div class="auth-modal-group">
                        <div class="auth-label-row">
                            <label class="auth-modal-label" for="auth-signup-username">Username</label>
                        </div>
                        <input type="text" class="auth-modal-input" id="auth-signup-username" maxlength="20" placeholder="Choose a unique username" autocomplete="username">
                        <div class="auth-pass-hint" id="auth-username-hint">3–20 characters: letters, numbers, and underscores.</div>
                    </div>
                    <div class="auth-modal-group">
                        <div class="auth-label-row">
                            <label class="auth-modal-label" for="auth-signup-email">Email address</label>
                        </div>
                        <input type="email" class="auth-modal-input" id="auth-signup-email" placeholder="name@example.com" autocomplete="email">
                    </div>
                    <div class="auth-modal-group">
                        <div class="auth-label-row">
                            <label class="auth-modal-label" for="auth-signup-pass">Password</label>
                        </div>
                        <input type="password" class="auth-modal-input" id="auth-signup-pass" placeholder="Minimum 10 characters" autocomplete="new-password">
                        <div class="auth-pass-hint" id="auth-pass-hint">Use at least 10 characters.</div>
                    </div>
                    <label class="auth-modal-tos">
                        <input type="checkbox" id="auth-signup-tos">
                        <span>I agree to the <a href="terms.html" target="_blank" rel="noopener noreferrer">Terms of Service</a> and <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</a></span>
                    </label>
                    <div class="auth-modal-feedback" id="auth-signup-error" role="alert"></div>
                    <button class="auth-modal-btn" id="auth-signup-btn" type="button"><span>Create Vault Account</span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"/><path d="M9 7h8v8"/></svg></button>
                </div>

                <div class="auth-divider"><span>or</span></div>
                <button class="auth-guest-btn" id="auth-continue-guest" type="button">Continue as guest</button>
                <p class="auth-guest-note">Guest sessions stay on this device. By continuing, you agree to our <a href="terms.html" target="_blank" rel="noopener noreferrer" style="color:#c4b5fd;">Terms</a> and <a href="terms.html#privacy" target="_blank" rel="noopener noreferrer" style="color:#c4b5fd;">Privacy Policy</a>.</p>
            </div>
        `;
        document.body.appendChild(overlay);
        attachModalListeners();
    }

    function switchTab(tab) {
        const signInTab = document.getElementById('auth-tab-signin');
        const signUpTab = document.getElementById('auth-tab-signup');
        const signInForm = document.getElementById('auth-modal-signin');
        const signUpForm = document.getElementById('auth-modal-signup');
        const title = document.getElementById('auth-modal-title');
        const subtitle = document.getElementById('auth-modal-subtitle');

        if (tab === 'signin') {
            if (title) title.textContent = 'Welcome back';
            if (subtitle) subtitle.textContent = 'Sign in to sync your desktop, Vault+, and bell schedules.';
            signInTab.classList.add('active');
            signUpTab.classList.remove('active');
            signInTab.setAttribute('aria-selected', 'true');
            signUpTab.setAttribute('aria-selected', 'false');
            signInForm.style.display = 'block';
            signUpForm.style.display = 'none';
        } else {
            if (title) title.textContent = 'Create your Vault account';
            if (subtitle) subtitle.textContent = 'Save your desktop preferences and publish school schedules.';
            signUpTab.classList.add('active');
            signInTab.classList.remove('active');
            signUpTab.setAttribute('aria-selected', 'true');
            signInTab.setAttribute('aria-selected', 'false');
            signUpForm.style.display = 'block';
            signInForm.style.display = 'none';
        }
    }

    async function handleGoogleSignIn() {
        const btn = document.getElementById('auth-google-btn');
        const feedback = document.getElementById('auth-google-error');
        if (!btn) return;
        feedback.textContent = '';
        feedback.classList.remove('success');
        btn.disabled = true;
        btn.querySelector('span').textContent = 'Connecting to Google...';

        try {
            await window.AuthCore.signInWithGoogle();
        } catch (error) {
            feedback.textContent = error.message;
        } finally {
            btn.disabled = false;
            btn.querySelector('span').textContent = 'Continue with Google';
        }
    }

    async function handleSignIn() {
        const email = document.getElementById('auth-signin-email').value.trim();
        const password = document.getElementById('auth-signin-pass').value;
        const feedback = document.getElementById('auth-signin-error');
        const btn = document.getElementById('auth-signin-btn');

        feedback.textContent = '';
        feedback.classList.remove('success');
        btn.querySelector('span').textContent = 'Signing in...';
        btn.disabled = true;

        try {
            await window.AuthCore.signIn(email, password);
        } catch (error) {
            feedback.textContent = error.message;
            btn.querySelector('span').textContent = 'Unlock Desktop';
            btn.disabled = false;
        }
    }

    async function handleForgotPassword() {
        const email = document.getElementById('auth-signin-email').value.trim();
        const feedback = document.getElementById('auth-signin-error');
        const forgotBtn = document.getElementById('auth-forgot-btn');

        feedback.textContent = '';
        feedback.classList.remove('success');
        forgotBtn.disabled = true;

        try {
            await window.AuthCore.sendPasswordReset(email);
            feedback.classList.add('success');
            feedback.textContent = 'Password reset link sent! Check your inbox (and spam folder).';
        } catch (error) {
            feedback.textContent = error.message;
        } finally {
            forgotBtn.disabled = false;
        }
    }

    async function handleSignUp() {
        const username = document.getElementById('auth-signup-username').value.trim();
        const email = document.getElementById('auth-signup-email').value.trim();
        const password = document.getElementById('auth-signup-pass').value;
        const tosChecked = document.getElementById('auth-signup-tos').checked;
        const feedback = document.getElementById('auth-signup-error');
        const btn = document.getElementById('auth-signup-btn');

        feedback.classList.remove('success');
        if (!tosChecked) {
            feedback.textContent = 'You must agree to the Terms of Service.';
            return;
        }

        feedback.textContent = '';
        btn.querySelector('span').textContent = 'Creating account...';
        btn.disabled = true;

        try {
            await window.AuthCore.signUp(username, email, password);
        } catch (error) {
            feedback.textContent = error.message;
            btn.querySelector('span').textContent = 'Create Vault Account';
            btn.disabled = false;
        }
    }

    function attachModalListeners() {
        document.getElementById('auth-tab-signin').addEventListener('click', () => switchTab('signin'));
        document.getElementById('auth-tab-signup').addEventListener('click', () => switchTab('signup'));
        document.getElementById('auth-google-btn').addEventListener('click', handleGoogleSignIn);
        document.getElementById('auth-continue-guest').addEventListener('click', () => window.AuthCore.continueAsGuest());
        document.getElementById('auth-signin-btn').addEventListener('click', handleSignIn);
        document.getElementById('auth-forgot-btn').addEventListener('click', handleForgotPassword);
        document.getElementById('auth-signup-btn').addEventListener('click', handleSignUp);

        const signUpUser = document.getElementById('auth-signup-username');
        const userHint = document.getElementById('auth-username-hint');
        signUpUser.addEventListener('input', () => {
            const val = signUpUser.value.trim();
            if (!val) {
                userHint.textContent = '3–20 characters: letters, numbers, and underscores.';
                userHint.classList.remove('valid');
                return;
            }
            const err = window.AuthCore?.validateUsername?.(val);
            if (err) {
                userHint.textContent = err;
                userHint.classList.remove('valid');
            } else {
                userHint.textContent = '@' + val + ' looks good.';
                userHint.classList.add('valid');
            }
        });

        const signUpPass = document.getElementById('auth-signup-pass');
        const passHint = document.getElementById('auth-pass-hint');
        signUpPass.addEventListener('input', () => {
            const len = signUpPass.value.length;
            if (len >= 10) {
                passHint.textContent = 'Password length looks good (' + len + ' characters).';
                passHint.classList.add('valid');
            } else {
                passHint.textContent = (10 - len) + ' more character' + (10 - len === 1 ? '' : 's') + ' needed (minimum 10).';
                passHint.classList.remove('valid');
            }
        });

        document.getElementById('auth-signin-pass').addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleSignIn();
        });
        signUpPass.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') handleSignUp();
        });
    }

    function resetFormButtons() {
        const signInBtn = document.getElementById('auth-signin-btn');
        const signUpBtn = document.getElementById('auth-signup-btn');
        if (signInBtn) {
            signInBtn.querySelector('span').textContent = 'Unlock Desktop';
            signInBtn.disabled = false;
        }
        if (signUpBtn) {
            signUpBtn.querySelector('span').textContent = 'Create Vault Account';
            signUpBtn.disabled = false;
        }
    }

    window.AuthUI = {
        showModal(defaultTab) {
            createModal();
            switchTab(defaultTab || 'signin');
            document.body.classList.add('auth-gated');
            requestAnimationFrame(() => {
                document.getElementById('auth-required-overlay').classList.add('visible');
            });
        },

        hideModal() {
            const overlay = document.getElementById('auth-required-overlay');
            if (overlay) overlay.classList.remove('visible');
            document.body.classList.remove('auth-gated');
            resetFormButtons();
        },

        requireAuth() {
            if (typeof auth === 'undefined') {
                console.warn('AuthUI: Firebase auth not loaded');
                return;
            }

            document.body.classList.add('auth-gated');
            createModal();

            auth.onAuthStateChanged((user) => {
                if (user || localStorage.getItem('vault_guest_session') === '1') {
                    this.hideModal();
                } else {
                    this.showModal('signin');
                }
            });
        },

        init() {
            injectStyles();
            addAccountButton();

            const page = location.pathname.split('/').pop().toLowerCase();
            if (GATED_PAGES.includes(page)) {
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
