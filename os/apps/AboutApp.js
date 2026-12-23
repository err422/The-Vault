/**
 * @fileoverview Native What's New & Legal (Terms of Service / Privacy Policy) window for VaultOS.
 * Keeps release notes and transparent data disclosures directly inside the OS window manager.
 *
 * @module os/apps/AboutApp
 */

import { getAppIconSvg, getUiIconSvg } from '../ui/IconRegistry.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL, VAULTOS_RELEASE_DATE } from '../core/Version.js';

const VABOUT_TAB_CLASS =
  'vabout-tab appearance-none py-[6px] px-[12px] border-0 rounded-[6px] text-[12px] font-semibold cursor-pointer whitespace-nowrap bg-transparent text-[var(--vault-text-muted)] [transition:background_140ms_ease,color_140ms_ease] [&.is-active]:bg-[var(--vault-accent-soft)] [&.is-active]:text-[var(--vault-text-primary)]';
const VABOUT_LEGAL_HEADING_CLASS = 'vabout-legal-heading font-bold text-[var(--vault-text-primary)] mb-[3px]';
const VABOUT_BADGE_BASE =
  'vabout-badge inline-block shrink-0 mt-[2px] py-[2px] px-[7px] border border-solid rounded-[4px] text-[9px] font-[750] tracking-[0.06em]';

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
      { label: 'FIX', text: 'VaultOS 4.7.7 — Vault Browser Mobile & Cold-Start Reliability: Fixed first-load Compatibility View 500 errors during proxy WASM warmup, added automatic backup server failover when a saved web server is unreachable, removed mobile iframe sandbox restrictions on Compatibility View, wrapped the address bar in a mobile-friendly Go form, and cleared the loading overlay properly on connection errors.' },
      { label: 'NEW', text: 'VaultOS 4.7.4 — Anonymous Live Online Counter: Replaced the top "Online" status badge on the Lock Screen and added a live "_ online" pill to the Desktop Top Menu Bar and Touch Shell, backed by real-time anonymous session heartbeats (Firebase RTDB with automatic server fallback) and zero usernames or user lists.' },
      { label: 'REMOVED', text: 'VaultOS 4.7.2 — Shelved Desktop Companions & Refreshed Obsidian Crates: Removed floating Desktop Companions for a cleaner desktop feel while keeping Cursor Trails, Boot Screen themes, Focused Window Borders, Profile Frames, Titles, and 5-to-1 Trade-Up Contracts in Vault Locker, and replaced Sentinel Crate with the new Obsidian Neon Crate featuring Emerald Circuit & Aurora Frost window trims, Arctic Frost & Plasma Rose cursor trails, and cyber frames.' },
      { label: 'NEW', text: 'VaultOS 4.7.0 — Spotlight 2.0, Boss Key Decoy, Obsidian Crates, Vault Locker, Daily Challenges & Vault Versus: Upgraded Start Launcher into Spotlight 2.0 (Alt+Space / Ctrl+K) with instant math & unit conversions, Activity Hub + Notes search, tab cloak switching, and system commands; added instant Boss Key Decoy Screen (Ctrl+Shift+D) with an editable Google Docs essay and interactive graphing calculator plus panic audio mute & window freeze; added 1-click draggable about:blank Bookmarklet Builder; launched Obsidian Crates (3 themed CS-style unboxing cases with chip salvage & 5-to-1 Trade-Up Contracts) and the dedicated Vault Locker app featuring custom Boot Screen themes & BIOS greetings, window borders, and cursor trails; added Activity Hub Daily Challenges with streak multipliers & free Crate Keys; added Vault Versus 1v1 multiplayer (WebRTC P2P room codes + local Pass-and-Play across Chess, Connect 4, Battleship, Ultimate Tic-Tac-Toe, Live Typing Race, and Reaction Duel); and added Dynamic Time-of-Day Wallpaper lighting with optional Auto Light/Dark theme switching.' },
      { label: 'NEW', text: 'VaultOS 4.6.0 — Pre-Boot Tab Cloaking & Launch Setup Gate: Added a zero-flash first-use 3-step pre-boot setup gate before any OS content paints, featuring 11 built-in school & Google tab disguises (Docs, Classroom, Drive, Slides, Canvas, Schoology, Clever, Khan Academy, Gmail, Calendar, Google Search), custom title & auto-resolved website favicons, Normal/Manual/Auto about:blank launching with original-tab redirect, popup-blocker recovery (Retry, Blob URL tab, Normal fallback), 1-click downloadable local .html launchers, built-in Google Sites mirror access, optional Anti-Close confirmation, Quick Switch panic hotkey binder, device-local storage with optional Firebase account sync, and quick re-access via Settings → Privacy & Cloak, Control Center, Lock Screen, and ?setup=1.' },
      { label: 'NEW', text: 'VaultOS 4.5.0 — Unified Activity Hub (UGS + Zen.ggs Merged): Combined UGS Hub and Activity Hub into a single fast A–Z monogram catalog with automatic cross-source deduplication, zero Zen.ggs cover-photo clutter, global and per-game UGS/Zen.ggs provider switching for dual-source titles, unified in-window player with Perf Boost & Vault Browser handoff, and automatic migration of saved favorites, recents, and OS pins.' },
      { label: 'NEW', text: 'VaultOS 4.4.0 — Obsidian Casino Luxury Lounge Overhaul: Rebuilt Obsidian Casino with obsidian marble, emerald velvet felt, brushed 24k gold accents, Playfair Display/DM Sans/JetBrains Mono typography, a full-stage spinning Daily Bonus Wheel popup modal with live countdown and Practice Spin mode, Zero Silent Clicks feedback (rolling counters, floating +VC deltas, sparkles, confetti), bespoke 3D flipping SVG playing cards and clay-edge casino chips, a mahogany-and-brass physics Roulette wheel with felt hover coverage, vertical rolling Slots with glowing SVG paylines and scatter suspense, starfield Crash with curve-pinned Cash-Out markers, 3D flipping Mines vault tiles with crimson shockwaves, luminous Plinko ripples & comet trails, bar-top Video Poker with HOLD stamps, velvet pedestal High-Low, a 3D tumbling obsidian Dice cube, a 2D physics Coin Flip with milled rim and specular shine, and a Vault Exchange Wealth Desk with crosshair tooltips, Portfolio Donut, and Live Trade Tape.' },
      { label: 'NEW', text: 'VaultOS 4.3.0 — Obsidian Casino, Vault Exchange & 1v1 WebRTC Duels: Added the built-in Obsidian & Gold virtual-currency (Vault Chips) lounge with 11 games (Blackjack, Roulette, Slots, Crash, Mines, Plinko, Video Poker, High-Low, Dice, Prize Wheel, Coin Flip), a live autonomous + player-influenced Stock Market, peer-to-peer WebRTC 1v1 friend duels, 7-day streaks, Free Daily Spin, Bronze-to-Obsidian VIP tiers, VIP Profile Cosmetics Shop, Profit Charts, Vault Chat win flex & duel cards, Global Richest Leaderboard, procedural Web Audio SFX, touch-first Phone/iPad layout, and automatic Study Mode hiding.' },
      { label: 'NEW', text: 'Lock Screen Customization & Bell Schedule Card: View your live bell countdown, Up Next, or mini schedule right on the lock screen (pulled straight from your Bell Schedule setup), plus customize clock font, clock size, wallpaper blur, custom greeting, quips, and Now Playing live from the lock screen.' },
      { label: 'IMPROVED', text: 'Warm Paper Light Mode & Launcher Parity: Rebuilt Light Mode with warm off-white paper surfaces, charcoal ink, and muted violet accents, and updated Start Launcher, Vault Chat, Profile, Hub, UGS Hub, and App Store to match cleanly.' },
      { label: 'FIX', text: 'Vault Chat Message Ordering: Messages now use authoritative Firebase server timestamps with chronological tie-breaking so newer messages always land at the bottom even across devices with different system clocks.' },
      { label: 'NEW', text: 'VaultOS 4.2.0 Mobile Vault Chat & Touch Parity: iOS-style drill-down navigation, tap-to-react/reply/delete trays, tap-friendly mini-profile cards, and unread badges on phones and iPads.' },
      { label: 'NEW', text: 'VaultOS 4.1.0 — Wallpaper Studio Topography, Lock Screen Continuity & December Controls: Added a customizable Topographic Isolines WebGL shader engine (4 styles, live palette, contour density, and click ripples) to Wallpaper Studio, unified active wallpapers cleanly across Desktop and Lock Screen, added December Holiday Edition toggles to Settings, upgraded drive.html for Tailwind CSS v4 + Three.js ES modules, and tightened Light Mode readability and WebGL resource cleanup.' },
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
      NEW: 'vabout-badge--new bg-[#153d2a] text-[#4ade80] border-[rgba(74,222,128,0.38)]',
      FIX: 'vabout-badge--fix bg-[#3d1a1a] text-[#f87171] border-[rgba(248,113,113,0.38)]',
      IMPROVED: 'vabout-badge--improved bg-[#172d43] text-[#60a5fa] border-[rgba(96,165,250,0.38)]',
      REMOVED: 'vabout-badge--removed bg-[#352313] text-[#fb923c] border-[rgba(251,146,60,0.38)]',
      NOTICE: 'vabout-badge--notice bg-[#343014] text-[#fff176] border-[rgba(255,241,118,0.38)]'
    };

    let activeTab = context?.launchOptions?.tab === 'legal' ? 'legal' : 'whats-new';

    containerEl.innerHTML = `
      <div class="vabout-root h-full flex flex-col overflow-hidden bg-[var(--vault-window-content-bg)] text-[var(--vault-text-primary)] font-sans">
        <header class="vabout-header pt-[16px] px-[20px] pb-[12px] border-b border-solid border-[var(--vault-border-subtle)] bg-[var(--vault-surface-base)] flex items-center justify-between gap-[12px] flex-wrap">
          <div class="vabout-brand flex items-center gap-[12px]">
            <div class="vabout-brand-icon flex items-center justify-center">${getAppIconSvg('about', { size: 36, variant: 'tile' })}</div>
            <div>
              <h2 id="about-window-heading" class="vabout-heading m-0 text-[var(--vault-text-primary)] text-[18px] tracking-[-0.02em]">What's New</h2>
              <span class="vabout-version block mt-[3px] text-[11px] text-[var(--vault-text-muted)] tabular-nums">${VAULTOS_VERSION_LABEL} · ${VAULTOS_RELEASE_DATE}</span>
            </div>
          </div>
          <div role="tablist" aria-label="About sections" class="vabout-tabs flex gap-[4px] p-[3px] rounded-[8px] bg-[var(--vault-surface-raised)] border border-solid border-[var(--vault-border-subtle)]">
            <button id="about-tab-whatsnew" type="button" role="tab" class="${VABOUT_TAB_CLASS}">What's New</button>
            <button id="about-tab-legal" type="button" role="tab" class="${VABOUT_TAB_CLASS}">Terms &amp; Privacy</button>
          </div>
        </header>

        <main class="vabout-main flex-1 overflow-auto py-[16px] px-[20px]">
          <div id="about-panel-whatsnew" class="vabout-panel [&.is-hidden]:hidden">
            <div class="vabout-discord-card flex items-center justify-between gap-[12px] flex-wrap py-[12px] px-[14px] mb-[14px] rounded-[10px] bg-[linear-gradient(135deg,rgba(88,101,242,0.16),rgba(139,92,246,0.10))] border border-solid border-[rgba(129,140,248,0.34)]">
              <div class="vabout-discord-left flex items-center gap-[11px] min-w-0">
                <div class="vabout-discord-icon w-[34px] h-[34px] rounded-[9px] bg-[rgba(88,101,242,0.24)] border border-solid border-[rgba(129,140,248,0.45)] text-[#818cf8] flex items-center justify-center shrink-0">${getUiIconSvg('discord', { size: 18 })}</div>
                <div>
                  <div class="vabout-discord-title text-[13px] font-bold text-[var(--vault-text-primary)]">Join the Official Web Vault Discord</div>
                  <div class="vabout-discord-sub text-[11.5px] text-[var(--vault-text-secondary)] mt-[1px]">Updates, app requests, support, and community chat.</div>
                </div>
              </div>
              <a href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer" class="vabout-discord-cta inline-flex items-center gap-[6px] py-[7px] px-[14px] rounded-[8px] bg-[#5865f2] text-white text-[12px] font-[650] no-underline whitespace-nowrap">${getUiIconSvg('discord', { size: 14 })}<span>Join Server</span></a>
            </div>
            <ul id="whats-new-entry-list" class="vabout-list list-none p-0 m-0 flex flex-col gap-[10px]"></ul>
            <div class="vabout-section-label mt-[18px] mb-[10px] pt-[14px] border-t border-solid border-[var(--vault-border-subtle)] text-[11px] font-bold tracking-[0.08em] uppercase text-[var(--vault-text-muted)]">Earlier in VaultOS 2.5</div>
            <ul id="whats-new-earlier-list" class="vabout-list vabout-list--earlier list-none p-0 m-0 flex flex-col gap-[9px] opacity-[0.86]"></ul>
          </div>

          <div id="about-panel-legal" class="vabout-panel vabout-legal [&.is-hidden]:hidden text-[13px] leading-[1.6] text-[var(--vault-text-secondary)] is-hidden">
            <div class="vabout-legal-summary py-[12px] px-[14px] rounded-[10px] bg-[var(--vault-accent-soft)] border border-solid border-[var(--vault-accent-border)] mb-[14px]">
              <div class="vabout-legal-summary-title font-bold text-[var(--vault-text-primary)] mb-[4px]">Privacy &amp; Data Summary (Updated Dec 2026)</div>
              <div>Guest sessions stay strictly in your browser (localStorage &amp; IndexedDB). Optional accounts sync only your username, email, profile, friends, activity/presence (controlled by your privacy toggles), preferences, study decks/notes/grades, and bell schedules via Google Firebase. Shared study codes expire automatically after 24 hours.</div>
            </div>

            <div class="vabout-legal-sections flex flex-col gap-[12px]">
              <div>
                <div class="${VABOUT_LEGAL_HEADING_CLASS}">1. Local Storage &amp; Hardware Diagnostics</div>
                <div>Virtual files, desktop shortcuts, and guest preferences remain on your device. Hardware info shown during BIOS POST and CMOS Setup is read strictly in-memory and never sent to any server.</div>
              </div>

              <div>
                <div class="${VABOUT_LEGAL_HEADING_CLASS}">2. Analytics, Ads &amp; Third-Party Content</div>
                <div>We use cookieless Cloudflare Web Analytics and an anonymous global visit counter. Non-Vault+ users may see a window-close Adsterra smart link; no tracking ad scripts are injected. Websites loaded in Vault Browser and third-party web apps follow their own external privacy policies.</div>
              </div>

              <div>
                <div class="${VABOUT_LEGAL_HEADING_CLASS}">3. Acceptable Use &amp; Network Rules</div>
                <div>You are solely responsible for following applicable laws and any school or network acceptable-use rules. Harassment, impersonation, service abuse, or illegal activity may result in account removal.</div>
              </div>

              <div>
                <div class="${VABOUT_LEGAL_HEADING_CLASS}">4. Privacy Controls, Under-13 &amp; Data Deletion</div>
                <div>Adjust visibility anytime in Profile Privacy Settings, clear local data via Settings &rarr; Factory Reset, or email <a href="mailto:ashur.nichols@gmail.com" class="vabout-link text-[#c4b5fd]">ashur.nichols@gmail.com</a> to request full account deletion, data export, parent/guardian removal, or DMCA takedowns.</div>
              </div>

              <div>
                <div class="${VABOUT_LEGAL_HEADING_CLASS}">5. Disclaimer &amp; Liability</div>
                <div>The Web Vault and VaultOS are provided "AS IS" without warranties of uptime or persistence. We are not liable for third-party sites or web apps, data cleared by your browser, or third-party network policy violations.</div>
              </div>
            </div>
          </div>
        </main>

        <footer class="vabout-footer py-[12px] px-[20px] border-t border-solid border-[var(--vault-border-subtle)] flex items-center justify-between gap-[12px] flex-wrap">
          <div class="vabout-footer-links flex items-center gap-[14px] flex-wrap">
            <a href="terms.html" target="_blank" rel="noopener noreferrer" class="vabout-footer-terms text-[12px] text-[var(--vault-accent-primary)] underline underline-offset-[3px]">Open full Terms &amp; Privacy page</a>
            <a href="https://discord.gg/Gd3UAGHhn" target="_blank" rel="noopener noreferrer" class="vabout-footer-discord inline-flex items-center gap-[5px] text-[12px] text-[#6366f1] no-underline font-semibold">${getUiIconSvg('discord', { size: 13 })}<span>Join Discord</span></a>
          </div>
          <button id="whats-new-got-it" type="button" class="vabout-close-btn appearance-none py-[8px] px-[18px] bg-[var(--vault-accent-soft)] text-[var(--vault-text-primary)] border border-solid border-[var(--vault-accent-border)] rounded-[8px] text-[12px] font-[650] cursor-pointer hover:bg-[var(--vault-accent-primary)] hover:text-white transition">Close</button>
        </footer>
      </div>
    `;

    const appendEntries = (targetEl, items) => {
      if (!targetEl) return;
      for (const entry of items) {
        const item = document.createElement('li');
        item.className = 'vabout-entry flex items-start gap-[10px] text-[13px] leading-[1.5] text-[var(--vault-text-secondary)]';
        const badge = document.createElement('span');
        badge.textContent = entry.label;
        badge.className = `${VABOUT_BADGE_BASE} ${badgeClasses[entry.label] || 'bg-[#2a2a2a] text-[#aaaaaa] border-[#444444]'}`.trim();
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
