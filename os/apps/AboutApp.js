/**
 * @fileoverview Native What's New & Legal (Terms of Service / Privacy Policy) window for VaultOS.
 * Keeps release notes and transparent data disclosures directly inside the OS window manager.
 *
 * @module os/apps/AboutApp
 */

import { getAppIconSvg, getUiIconSvg } from '../ui/IconRegistry.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL, VAULTOS_RELEASE_DATE } from '../core/Version.js';
import './AboutApp.css';

export const AppManifest = {
  id: 'about',
  name: "About & Legal",
  icon: 'about',
  category: 'System',
  version: VAULTOS_VERSION,
  singleton: true,
  defaultSize: { width: 600, height: 540 },
  minSize: { width: 380, height: 340 },

  mount(containerEl, context) {
    const entries = [
      { label: 'NEW', text: 'VaultOS 4.0.0 — Modular Architecture & Vite Code Splitting: Rebuilt the entire VaultOS file system into focused feature folders, extracted all embedded styles into clean CSS partials, modernized shared auth and boot services into ES modules, and enabled on-demand lazy app loading for faster boot times.' },
      { label: 'NEW', text: 'VaultOS 3.9.0 — iOS-Style Mobile Home Pages: Phones and tablets now swipe horizontally across zero-scroll Home Pages with Today Widgets on the far left, App Library on the far right, interactive page dots + Search pill above the Dock, long-press jiggle edit mode with edge-drag page creation, and independent Firebase mobile layout sync.' },
      { label: 'NEW', text: 'Desktop Virtual Screens & Multi-Fullscreen Spaces: Create up to 6 custom-named Desktops and promote multiple fullscreen apps into their own swipeable Spaces without reloading any open tabs. Switch instantly via the Top Bar pill, Dock switcher, Windows Task View strip (F3), or Ctrl+Alt+Left/Right and Alt+1–6.' },
      { label: 'NEW', text: 'Cross-Iframe Keyboard Shortcuts & Settings Keybinder: VaultOS shortcuts (Quick Switch, Launcher, Spaces, Hold-Esc, Browser tabs, DevTools, Lock, Study Mode) now relay directly out of proxied Vault Browser tabs and local frames, paired with a slim Focus-Escape Strip on external iframes and full rebinding in Settings → Keyboard Shortcuts.' },
      { label: 'NEW', text: 'Chrome-Modeled Vault Browser DevTools: Toggle the bottom or side-docked DevTools drawer (Alt+Shift+I or toolbar button) for live Elements DOM tree with hover highlight, Console with guarded JS evaluation, Network fetch/XHR table, Application storage viewer, and Sources & Info.' },
      { label: 'NEW', text: 'Hidden Vault Debug Console: Launch via Terminal (`debug`), Settings version 5x tap, Konami code, or Ctrl+Alt+Shift+D for live Event Bus, FPS profiler, Storage/VFS inspector, Window z-index monitor, and live-verified Admin Super-Permissions.' },
      { label: 'FIX', text: 'Mobile & iPad Polish: Fixed Settings wallpaper overlap on phones with iOS drill-down navigation, redesigned UGS Hub phone player toolbar with overflow menu, fixed iPad widget sizing, and added virtual keyboard viewport adaptation.' },
      { label: 'NEW', text: 'VaultOS 3.8.0 Unified Onboarding (Desktop & Mobile/iPadOS): Brand-new Firebase-synced onboarding with frosted obsidian setup cards + live spotlight tour on PC, and iOS-style swipeable cards + touch gesture coach marks on phones and iPads.' },
      { label: 'NEW', text: 'Per-Device Cloud Profiles: Desktop and Mobile now sync theme, accent, wallpaper/shaders, performance mode, startup apps, and home/dock layouts independently in Firebase so customizing your PC never breaks your phone (and vice versa).' },
      { label: 'IMPROVED', text: 'Cloud-Synced Browser Tour & Semantic Versioning: Vault Browser’s toolbar guide now syncs to Firebase once per account, and all VaultOS build badges now follow unified 3-digit semantic versioning.' },
      { label: 'NEW', text: 'Official Web Vault Discord Server: Join our community for update announcements, new mirror links, app & game requests, study deck sharing, and bug reports.' },
      { label: 'IMPROVED', text: 'Upgraded Web Frame Bridge: Compatibility View in Vault Browser and standalone Web Apps now connects through a faster cryptographic session handshake for reliable loading across any VaultOS domain.' },
      { label: 'NEW', text: 'VaultOS Education Suite (100% offline, zero AI): Install VaultCards (flashcards, spaced repetition, Quiz/Match/Written modes & Quizlet/CSV import), GradeLab (weighted/unweighted GPA & Final Exam solver), ScienceLab (118-element Periodic Table, Molar Mass, Equation Balancer, Physics & Biology lab), EssayForge (outliner, readability & MLA/APA/Chicago citations), and BitLab (binary/hex/ASCII & logic gates) from the Vault App Store.' },
      { label: 'IMPROVED', text: 'Vault Notes 3.0: Live Write/Split/Preview Markdown editor with offline LaTeX math rendering, Cornell Notes / Lab Report / Essay / Formula templates, Light Paper reading toggle, Copy for Google Docs, Print PDF export, and 24-hour expiring share codes.' },
      { label: 'NEW', text: 'One-Click Study Mode & Student Layout: Toggle Study Mode from the top bar, Control Center, or Settings to hide Activity Hub and UGS Hub without losing your pins, or choose the Student layout in the Setup Wizard.' },
      { label: 'NEW', text: 'Exam & Assignment Countdown Widget: Track upcoming tests and due dates right on your desktop alongside the Pomodoro and quick-glance widgets.' },
      { label: 'NEW', text: 'Hold Esc to Exit Fullscreen: Hold Esc for ~1.2s to leave fullscreen so quick Esc taps keep working inside apps and menus (toggleable anytime in Settings).' },
      { label: 'NEW', text: 'UGS Hub & Standalone UGS Files: Browse nearly 3,000 single-file HTML5 applets with A–Z search, favorites, recent history, and one-click new-tab launch.' },
      { label: 'IMPROVED', text: 'Vault App Store 3.0 & Vault Music 3.0: Redesigned storefront with Vault Originals (Focus Pomodoro, Pixel Canvas, Synth & Soundboard, Quick Tasks) and Custom Web Apps, plus upgraded Vault Music with Live Radio failover, 5-band EQ, 4-layer ambient soundscapes, and Zen Mode.' }
    ];

    const earlierEntries = [
      { label: 'NEW', text: 'Dedicated Terms of Service & Privacy Policy page (terms.html) and in-OS Legal tab detailing data storage, analytics, and user privacy controls.' },
      { label: 'NEW', text: 'Late-90s dial-up era CRT boot screen with Award BIOS POST, ticking memory counter, CMOS Hardware Diagnostics, LILO menu, and SysVinit console.' },
      { label: 'NEW', text: 'Profiles & Friends app with mutual requests, Live Activity presence, privacy toggles, session tracking, badges, and weekly leaderboards.' },
      { label: 'IMPROVED', text: 'Custom layered dark-glass vector icon suite across all system apps and profiles with zero emojis.' },
      { label: 'NEW', text: 'Customizable Bell Schedule browser extension: build schedules for any school, search the community directory, or import with a share code.' },
      { label: 'IMPROVED', text: 'Streamlined ads to window-close smart links only for non-Vault+ users, with Sponsored buttons removed.' }
    ];

    const badgeClasses = {
      NEW: 'vabout-badge--new',
      FIX: 'vabout-badge--fix',
      IMPROVED: 'vabout-badge--improved',
      REMOVED: 'vabout-badge--removed',
      NOTICE: 'vabout-badge--notice'
    };

    let activeTab = context?.launchOptions?.tab === 'legal' ? 'legal' : 'whats-new';

    containerEl.innerHTML = `
      <div class="vabout-root">
        <header class="vabout-header">
          <div class="vabout-brand">
            <div class="vabout-brand-icon">${getAppIconSvg('about', { size: 36, variant: 'tile' })}</div>
            <div>
              <h2 id="about-window-heading" class="vabout-heading">What's New</h2>
              <span class="vabout-version">${VAULTOS_VERSION_LABEL} · ${VAULTOS_RELEASE_DATE}</span>
            </div>
          </div>
          <div role="tablist" aria-label="About sections" class="vabout-tabs">
            <button id="about-tab-whatsnew" type="button" role="tab" class="vabout-tab">What's New</button>
            <button id="about-tab-legal" type="button" role="tab" class="vabout-tab">Terms &amp; Privacy</button>
          </div>
        </header>

        <main class="vabout-main">
          <div id="about-panel-whatsnew" class="vabout-panel">
            <div class="vabout-discord-card">
              <div class="vabout-discord-left">
                <div class="vabout-discord-icon">${getUiIconSvg('discord', { size: 18 })}</div>
                <div>
                  <div class="vabout-discord-title">Join the Official Web Vault Discord</div>
                  <div class="vabout-discord-sub">Updates, app requests, support, and community chat.</div>
                </div>
              </div>
              <a href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer" class="vabout-discord-cta">${getUiIconSvg('discord', { size: 14 })}<span>Join Server</span></a>
            </div>
            <ul id="whats-new-entry-list" class="vabout-list"></ul>
            <div class="vabout-section-label">Earlier in VaultOS 2.5</div>
            <ul id="whats-new-earlier-list" class="vabout-list vabout-list--earlier"></ul>
          </div>

          <div id="about-panel-legal" class="vabout-panel vabout-legal is-hidden">
            <div class="vabout-legal-summary">
              <div class="vabout-legal-summary-title">Privacy &amp; Data Summary (Updated Dec 2026)</div>
              <div>Guest sessions stay strictly in your browser (localStorage &amp; IndexedDB). Optional accounts sync only your username, email, profile, friends, activity/presence (controlled by your privacy toggles), preferences, study decks/notes/grades, and bell schedules via Google Firebase. Shared study codes expire automatically after 24 hours.</div>
            </div>

            <div class="vabout-legal-sections">
              <div>
                <div class="vabout-legal-heading">1. Local Storage &amp; Hardware Diagnostics</div>
                <div>Virtual files, desktop shortcuts, and guest preferences remain on your device. Hardware info shown during BIOS POST and CMOS Setup is read strictly in-memory and never sent to any server.</div>
              </div>

              <div>
                <div class="vabout-legal-heading">2. Analytics, Ads &amp; Third-Party Content</div>
                <div>We use cookieless Cloudflare Web Analytics and an anonymous global visit counter. Non-Vault+ users may see a window-close Adsterra smart link; no tracking ad scripts are injected. Websites loaded in Vault Browser and third-party web apps follow their own external privacy policies.</div>
              </div>

              <div>
                <div class="vabout-legal-heading">3. Acceptable Use &amp; Network Rules</div>
                <div>You are solely responsible for following applicable laws and any school or network acceptable-use rules. Harassment, impersonation, service abuse, or illegal activity may result in account removal.</div>
              </div>

              <div>
                <div class="vabout-legal-heading">4. Privacy Controls, Under-13 &amp; Data Deletion</div>
                <div>Adjust visibility anytime in Profile Privacy Settings, clear local data via Settings &rarr; Factory Reset, or email <a href="mailto:ashur.nichols@gmail.com" class="vabout-link">ashur.nichols@gmail.com</a> to request full account deletion, data export, parent/guardian removal, or DMCA takedowns.</div>
              </div>

              <div>
                <div class="vabout-legal-heading">5. Disclaimer &amp; Liability</div>
                <div>The Web Vault and VaultOS are provided "AS IS" without warranties of uptime or persistence. We are not liable for third-party sites or web apps, data cleared by your browser, or third-party network policy violations.</div>
              </div>
            </div>
          </div>
        </main>

        <footer class="vabout-footer">
          <div class="vabout-footer-links">
            <a href="terms.html" target="_blank" rel="noopener noreferrer" class="vabout-footer-terms">Open full Terms &amp; Privacy page</a>
            <a href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer" class="vabout-footer-discord">${getUiIconSvg('discord', { size: 13 })}<span>Join Discord</span></a>
          </div>
          <button id="whats-new-got-it" type="button" class="vabout-close-btn">Close</button>
        </footer>
      </div>
    `;

    const appendEntries = (targetEl, items) => {
      if (!targetEl) return;
      for (const entry of items) {
        const item = document.createElement('li');
        item.className = 'vabout-entry';
        const badge = document.createElement('span');
        badge.textContent = entry.label;
        badge.className = `vabout-badge ${badgeClasses[entry.label] || ''}`.trim();
        const text = document.createElement('span');
        text.textContent = entry.text;
        item.append(badge, text);
        targetEl.appendChild(item);
      }
    };

    appendEntries(containerEl.querySelector('#whats-new-entry-list'), entries);
    appendEntries(containerEl.querySelector('#whats-new-earlier-list'), earlierEntries);

    const headingEl = containerEl.querySelector('#about-window-heading');
    const tabWhatsNew = containerEl.querySelector('#about-tab-whatsnew');
    const tabLegal = containerEl.querySelector('#about-tab-legal');
    const panelWhatsNew = containerEl.querySelector('#about-panel-whatsnew');
    const panelLegal = containerEl.querySelector('#about-panel-legal');

    const applyTab = (tab) => {
      activeTab = tab === 'legal' ? 'legal' : 'whats-new';
      const isLegal = activeTab === 'legal';

      if (headingEl) headingEl.textContent = isLegal ? 'Terms & Privacy' : "What's New";
      if (panelWhatsNew) panelWhatsNew.classList.toggle('is-hidden', isLegal);
      if (panelLegal) panelLegal.classList.toggle('is-hidden', !isLegal);

      if (tabWhatsNew) {
        tabWhatsNew.setAttribute('aria-selected', String(!isLegal));
        tabWhatsNew.classList.toggle('is-active', !isLegal);
      }
      if (tabLegal) {
        tabLegal.setAttribute('aria-selected', String(isLegal));
        tabLegal.classList.toggle('is-active', isLegal);
      }
    };

    tabWhatsNew?.addEventListener('click', () => applyTab('whats-new'));
    tabLegal?.addEventListener('click', () => applyTab('legal'));
    applyTab(activeTab);

    const onRelaunch = ({ appId, options }) => {
      if (appId === 'about' && options?.tab) {
        applyTab(options.tab);
      }
    };
    const unsubscribeRelaunch = context?.store?.on?.('app:relaunch', onRelaunch);

    containerEl.querySelector('#whats-new-got-it')?.addEventListener('click', () => {
      context?.close?.();
    });

    return () => {
      if (typeof unsubscribeRelaunch === 'function') unsubscribeRelaunch();
    };
  }
};

export default AppManifest;
