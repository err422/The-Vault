/**
 * @fileoverview First-Use Pre-Boot Tab Cloaking & Launch Setup Gate.
 * Runs BEFORE heavy VaultOS services, BIOS boot screen, or desktop shell mount.
 *
 * Visual language: Hybrid between sleek VaultOS obsidian glass card and a calm,
 * neutral study-tool workspace setup screen (zero loud branding before boot).
 *
 * @module os/ui/PrebootCloakGate
 */

import {
  CLOAK_PRESETS,
  DEFAULT_PREBOOT_CONFIG,
  DEFAULT_REDIRECT_URL,
  DEFAULT_GOOGLE_SITES_URL,
  NEUTRAL_GATE_TITLE,
  NEUTRAL_GATE_FAVICON,
  PANIC_DESTINATION_PRESETS,
  REDIRECT_DESTINATION_PRESETS,
  readPrebootConfig,
  writePrebootConfig,
  hasCompletedPrebootSetup,
  normalizePrebootConfig,
  resolveCustomFaviconInput,
  sanitizeExternalUrl,
  applyTabCloakToDocument,
  setAntiCloseProtection,
  isInsideCloakedFrame,
  isSetupQueryForced,
  clearSetupQueryParam,
  isTouchPreferredDevice,
  launchAboutBlank,
  launchBlobTab,
  downloadLocalHtmlLauncher,
  openGoogleSitesMirror,
  buildAboutBlankBookmarklet
} from '../core/cloakEngine.js';
import { eventToKeyCombo, formatComboLabel } from '../core/settings/settingsUtils.js';

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function applyNeutralGateTab() {
  document.title = NEUTRAL_GATE_TITLE;
  let link = document.querySelector('link[rel="icon"]') || document.querySelector('link[rel*="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  link.setAttribute('href', NEUTRAL_GATE_FAVICON);
}

function releasePrebootDomHold() {
  document.documentElement.removeAttribute('data-preboot-gate');
  document.getElementById('vault-preboot-gate')?.remove();
}

function createSwitchMarkup(id, checked, label) {
  return `
    <label class="relative inline-flex items-center w-[40px] h-[22px] shrink-0 cursor-pointer">
      <input type="checkbox" id="${id}" class="peer absolute opacity-0 w-0 h-0" ${checked ? 'checked' : ''} aria-label="${esc(label)}">
      <span class="absolute inset-0 rounded-full bg-white/[0.08] border border-solid border-white/[0.16] transition-[background,border-color] duration-150 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:w-[16px] after:h-[16px] after:rounded-full after:bg-slate-300 after:transition-[transform,background] after:duration-150 peer-checked:bg-[#6366f1] peer-checked:border-[#818cf8] peer-checked:after:translate-x-[18px] peer-checked:after:bg-white"></span>
    </label>
  `;
}

/**
 * Mounts the compact 3-step Pre-Boot Setup Gate or the Auto-Launch / Popup Blocker Recovery panel.
 * Resolves `{ boot: true }` to proceed into VaultOS boot, or `{ boot: false }` if the tab is
 * redirecting after launching a cloaked window.
 */
function mountPrebootOverlay({ initialView = 'wizard', initialConfig, isReturningAuto = false }) {
  return new Promise((resolve) => {
    const touchDevice = isTouchPreferredDevice();
    const state = {
      view: initialView, // 'wizard' | 'blocked'
      step: 1, // 1 | 2 | 3
      config: normalizePrebootConfig(initialConfig),
      recordingPanic: false,
      panicKeyHandler: null,
      statusMessage: '',
      statusTone: 'neutral', // 'neutral' | 'success' | 'warn'
      blockedReason: isReturningAuto ? 'auto' : 'popup'
    };

    if (initialView === 'wizard' && !initialConfig?.completed) {
      // Keep the tab strictly neutral while the user first sees the setup screen
      applyNeutralGateTab();
      if (touchDevice && state.config.aboutBlankMode === 'auto') {
        state.config.aboutBlankMode = 'normal';
      }
    } else {
      applyTabCloakToDocument(state.config);
    }

    document.getElementById('vault-preboot-gate')?.remove();
    const host = document.createElement('div');
    host.id = 'vault-preboot-gate';
    host.className =
      'fixed inset-0 z-[2147483000] flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-[#0b0e14] [background-image:radial-gradient(ellipse_at_top,rgba(99,102,241,0.10),transparent_62%)] text-slate-100 font-sans antialiased';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.setAttribute('aria-label', 'Workspace Setup');
    document.body.appendChild(host);

    const stopPanicRecording = () => {
      if (!state.recordingPanic) return;
      state.recordingPanic = false;
      if (state.panicKeyHandler) {
        window.removeEventListener('keydown', state.panicKeyHandler, true);
        state.panicKeyHandler = null;
      }
    };

    const finishAndBoot = (savedCfg) => {
      stopPanicRecording();
      clearSetupQueryParam();
      applyTabCloakToDocument(savedCfg);
      setAntiCloseProtection(savedCfg.antiCloseEnabled);
      releasePrebootDomHold();
      resolve({ boot: true, config: savedCfg });
    };

    const commitAndProceed = ({ forceNormal = false } = {}) => {
      stopPanicRecording();
      const saved = writePrebootConfig({
        ...state.config,
        completed: true
      });
      state.config = saved;
      applyTabCloakToDocument(saved);
      setAntiCloseProtection(saved.antiCloseEnabled);

      if (!forceNormal && saved.aboutBlankMode === 'auto') {
        const res = launchAboutBlank(saved, { redirectOriginal: true });
        if (res.ok) {
          clearSetupQueryParam();
          resolve({ boot: false, config: saved, launched: 'about:blank' });
          return;
        }
        state.blockedReason = 'popup';
        state.statusMessage = 'Popup was blocked by your browser. Choose a recovery option below.';
        state.statusTone = 'warn';
        state.view = 'blocked';
        render();
        return;
      }

      finishAndBoot(saved);
    };

    const setStatus = (msg, tone = 'neutral') => {
      state.statusMessage = msg;
      state.statusTone = tone;
      const el = host.querySelector('#pbg-status');
      if (el) {
        el.textContent = msg;
        el.className =
          'text-[12px] min-h-[18px] leading-[1.4] ' +
          (tone === 'success'
            ? 'text-emerald-300'
            : tone === 'warn'
              ? 'text-amber-300'
              : 'text-slate-400');
      }
    };

    const renderStep1 = () => {
      const activeId = state.config.presetId;
      const isCustom = activeId === 'custom';
      return `
        <div class="flex flex-col gap-4">
          <div>
            <h2 class="m-0 text-[16px] font-semibold tracking-[-0.015em] text-slate-100">Choose Browser Tab Disguise</h2>
            <p class="mt-1 mb-0 text-[12.5px] text-slate-400 leading-[1.45]">Select how this tab appears in your browser tab bar. Clicking a preset updates the tab immediately.</p>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${CLOAK_PRESETS.map((preset) => {
              const selected = activeId === preset.id;
              return `
                <button
                  type="button"
                  data-pbg-preset="${esc(preset.id)}"
                  class="flex items-center gap-2.5 py-2 px-2.5 rounded-[9px] border border-solid text-left cursor-pointer font-[inherit] transition-[background,border-color,color] duration-150 ${
                    selected
                      ? 'bg-[#6366f1]/18 border-[#818cf8]/75 text-white'
                      : 'bg-white/[0.025] border-white/[0.08] text-slate-300 hover:bg-white/[0.06] hover:border-white/[0.16] hover:text-white'
                  }"
                >
                  ${
                    preset.icon
                      ? `<img src="${esc(preset.icon)}" alt="" class="w-4 h-4 rounded-[3px] shrink-0 object-contain" />`
                      : `<span class="w-4 h-4 rounded-[3px] shrink-0 bg-white/[0.08] border border-white/[0.15] inline-flex items-center justify-center text-[10px] font-mono text-slate-300">#</span>`
                  }
                  <span class="text-[12px] font-medium truncate">${esc(preset.shortName || preset.name)}</span>
                </button>
              `;
            }).join('')}
          </div>

          ${
            isCustom
              ? `
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-solid border-white/[0.08]">
              <div class="flex flex-col gap-1.5">
                <label for="pbg-custom-title" class="text-[11.5px] font-medium text-slate-300">Custom Tab Title</label>
                <input
                  id="pbg-custom-title"
                  type="text"
                  maxlength="80"
                  placeholder="e.g. Biology Notes - Docs"
                  value="${esc(state.config.customTitle)}"
                  class="w-full box-border py-2 px-3 rounded-[8px] border border-solid border-white/[0.12] bg-[#090c12] text-slate-100 text-[12.5px] font-[inherit] outline-none focus:border-[#818cf8] placeholder:text-slate-500"
                />
              </div>
              <div class="flex flex-col gap-1.5">
                <label for="pbg-custom-icon" class="text-[11.5px] font-medium text-slate-300">Website or Favicon URL</label>
                <input
                  id="pbg-custom-icon"
                  type="text"
                  placeholder="desmos.com or https://.../icon.png"
                  value="${esc(state.config.customIcon)}"
                  class="w-full box-border py-2 px-3 rounded-[8px] border border-solid border-white/[0.12] bg-[#090c12] text-slate-100 text-[12.5px] font-mono outline-none focus:border-[#818cf8] placeholder:text-slate-500 placeholder:font-sans"
                />
              </div>
            </div>
          `
              : ''
          }
        </div>
      `;
    };

    const renderStep2 = () => {
      const mode = state.config.aboutBlankMode;
      const showRedirect = mode === 'manual' || mode === 'auto';
      const modes = [
        {
          id: 'normal',
          title: 'Normal Cloaked Tab',
          desc: 'Open directly in this tab using your chosen title and favicon.'
        },
        {
          id: 'manual',
          title: 'Manual about:blank Button',
          desc: 'Boot normally and keep 1-click about:blank launchers in Control Center, Lock Screen & Settings.',
          desktopHint: touchDevice
        },
        {
          id: 'auto',
          title: 'Auto-Launch in about:blank',
          desc: 'Open in a clean about:blank tab automatically and redirect this original tab.',
          desktopHint: touchDevice
        }
      ];

      return `
        <div class="flex flex-col gap-4">
          <div>
            <h2 class="m-0 text-[16px] font-semibold tracking-[-0.015em] text-slate-100">Launch Mode &amp; Alternative Access</h2>
            <p class="mt-1 mb-0 text-[12.5px] text-slate-400 leading-[1.45]">Choose how VaultOS opens on this device, or grab a standalone local launcher or mirror link.</p>
          </div>

          <div class="flex flex-col gap-2">
            ${modes
              .map((m) => {
                const selected = mode === m.id;
                return `
                  <button
                    type="button"
                    data-pbg-mode="${m.id}"
                    class="flex items-start gap-3 py-2.5 px-3 rounded-[10px] border border-solid text-left cursor-pointer font-[inherit] transition-[background,border-color] duration-150 ${
                      selected
                        ? 'bg-[#6366f1]/15 border-[#818cf8]/75 text-white'
                        : 'bg-white/[0.02] border-white/[0.08] text-slate-300 hover:bg-white/[0.05] hover:border-white/[0.15]'
                    }"
                  >
                    <span class="mt-0.5 w-4 h-4 rounded-full border border-solid shrink-0 inline-flex items-center justify-center ${
                      selected ? 'border-[#818cf8] bg-[#6366f1]/30' : 'border-white/[0.25]'
                    }">
                      ${selected ? '<span class="w-2 h-2 rounded-full bg-[#a5b4fc]"></span>' : ''}
                    </span>
                    <span class="min-w-0 flex-1">
                      <span class="flex items-center gap-2 flex-wrap">
                        <span class="text-[13px] font-semibold text-slate-100">${esc(m.title)}</span>
                        ${m.desktopHint ? '<span class="text-[10.5px] font-mono text-amber-300/90">Desktop-best</span>' : ''}
                      </span>
                      <span class="block mt-0.5 text-[11.5px] text-slate-400 leading-[1.4]">${esc(m.desc)}</span>
                    </span>
                  </button>
                `;
              })
              .join('')}
          </div>

          ${
            showRedirect
              ? `
            <div class="pt-3 border-t border-solid border-white/[0.08] flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2 flex-wrap">
                <label for="pbg-redirect-url" class="text-[12px] font-medium text-slate-200">Redirect Original Tab To</label>
                <div class="flex items-center gap-1.5 flex-wrap">
                  ${REDIRECT_DESTINATION_PRESETS.map(
                    (p) => `
                    <button
                      type="button"
                      data-pbg-redirect="${esc(p.url)}"
                      class="py-1 px-2 rounded-[6px] border border-solid text-[11px] font-medium cursor-pointer font-[inherit] transition ${
                        state.config.aboutBlankRedirectUrl === p.url
                          ? 'bg-[#6366f1]/22 border-[#818cf8]/70 text-white'
                          : 'bg-white/[0.03] border-white/[0.1] text-slate-300 hover:bg-white/[0.08]'
                      }"
                    >${esc(p.label)}</button>
                  `
                  ).join('')}
                </div>
              </div>
              <input
                id="pbg-redirect-url"
                type="url"
                value="${esc(state.config.aboutBlankRedirectUrl)}"
                placeholder="https://classroom.google.com"
                class="w-full box-border py-2 px-3 rounded-[8px] border border-solid border-white/[0.12] bg-[#090c12] text-slate-100 text-[12px] font-mono outline-none focus:border-[#818cf8]"
              />
            </div>
          `
              : ''
          }

          <div class="pt-3 border-t border-solid border-white/[0.08] flex flex-col gap-2">
            <div class="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">Alternative Launchers</div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                id="pbg-download-html"
                class="flex flex-col items-start gap-0.5 py-2.5 px-3 rounded-[9px] border border-solid border-white/[0.1] bg-white/[0.025] text-left cursor-pointer font-[inherit] transition hover:bg-white/[0.06] hover:border-white/[0.2]"
              >
                <span class="text-[12.5px] font-semibold text-slate-100">Download Local .html</span>
                <span class="text-[11px] text-slate-400">Self-contained cloaked launcher file</span>
              </button>

              <div class="flex items-stretch gap-1.5">
                <button
                  type="button"
                  id="pbg-open-sites"
                  class="flex-1 min-w-0 flex flex-col items-start gap-0.5 py-2.5 px-3 rounded-[9px] border border-solid border-white/[0.1] bg-white/[0.025] text-left cursor-pointer font-[inherit] transition hover:bg-white/[0.06] hover:border-white/[0.2]"
                >
                  <span class="text-[12.5px] font-semibold text-slate-100 truncate w-full">Google Sites Mirror</span>
                  <span class="text-[11px] text-slate-400 truncate w-full font-mono">sites.google.com/view/...</span>
                </button>
                <button
                  type="button"
                  id="pbg-copy-sites"
                  title="Copy Google Sites link"
                  class="px-2.5 rounded-[9px] border border-solid border-white/[0.1] bg-white/[0.025] text-slate-300 text-[11.5px] font-medium cursor-pointer font-[inherit] transition hover:bg-white/[0.08] hover:text-white shrink-0"
                >Copy</button>
              </div>
            </div>
            <div class="mt-1 p-2.5 rounded-[9px] border border-solid border-white/[0.08] bg-[#0b0e15] flex items-center justify-between gap-2 flex-wrap">
              <div class="min-w-0">
                <div class="text-[12px] font-semibold text-slate-100">about:blank Bookmarklet</div>
                <div class="text-[11px] text-slate-400">Drag onto your bookmarks bar to launch cloaked from any page.</div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <a
                  id="pbg-bookmarklet-drag"
                  href="${esc(buildAboutBlankBookmarklet(state.config))}"
                  draggable="true"
                  class="py-1.5 px-2.5 rounded-[7px] border border-solid border-indigo-400/50 bg-indigo-500/20 text-indigo-100 text-[11.5px] font-semibold no-underline cursor-grab hover:bg-indigo-500/35"
                  title="Drag this button to your browser bookmarks bar"
                >Study Portal</a>
                <button
                  type="button"
                  id="pbg-copy-bookmarklet"
                  class="py-1.5 px-2.5 rounded-[7px] border border-solid border-white/[0.12] bg-white/[0.04] text-slate-200 text-[11.5px] font-medium cursor-pointer font-[inherit] hover:bg-white/[0.09]"
                >Copy Code</button>
              </div>
            </div>
            <button
              type="button"
              id="pbg-launch-blob-step"
              class="self-start py-1 px-0 border-0 bg-transparent text-[11.5px] font-medium text-indigo-300 hover:text-indigo-200 underline underline-offset-2 cursor-pointer font-[inherit]"
            >Or open now via Blob URL tab</button>
          </div>
        </div>
      `;
    };

    const renderStep3 = () => {
      const c = state.config;
      return `
        <div class="flex flex-col gap-4">
          <div>
            <h2 class="m-0 text-[16px] font-semibold tracking-[-0.015em] text-slate-100">Safety, Panic Key &amp; Sync</h2>
            <p class="mt-1 mb-0 text-[12.5px] text-slate-400 leading-[1.45]">All controls below are optional and can be updated anytime from Settings.</p>
          </div>

          <div class="flex flex-col divide-y divide-white/[0.08] border border-solid border-white/[0.08] rounded-[10px] bg-white/[0.02]">
            <div class="p-3 flex flex-col gap-2.5">
              <div class="flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-[13px] font-semibold text-slate-100">Quick Switch Panic Key</div>
                  <div class="text-[11.5px] text-slate-400 mt-0.5">Press a hotkey anytime to jump straight to a study site.</div>
                </div>
                ${createSwitchMarkup('pbg-panic-toggle', c.quickSwitchEnabled, 'Enable Quick Switch Panic Key')}
              </div>

              ${
                c.quickSwitchEnabled
                  ? `
                <div class="pt-2.5 border-t border-solid border-white/[0.07] flex flex-col gap-2.5">
                  <div class="flex items-center justify-between gap-2 flex-wrap">
                    <span class="text-[12px] text-slate-300">Assigned Hotkey</span>
                    <div class="flex items-center gap-2">
                      <span class="py-1 px-2.5 rounded-[6px] bg-[#090c12] border border-solid border-white/[0.12] font-mono text-[11.5px] text-indigo-200 tabular-nums">${esc(formatComboLabel(c.quickSwitchCombo))}</span>
                      <button
                        type="button"
                        id="pbg-panic-record"
                        class="py-1 px-2.5 rounded-[6px] border border-solid text-[11.5px] font-medium cursor-pointer font-[inherit] transition ${
                          state.recordingPanic
                            ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                            : 'border-white/[0.14] bg-white/[0.04] text-slate-200 hover:bg-white/[0.09]'
                        }"
                      >${state.recordingPanic ? 'Press keys...' : 'Bind Custom Key'}</button>
                    </div>
                  </div>

                  <div class="flex flex-col gap-1.5">
                    <span class="text-[11.5px] text-slate-400">Panic Destination</span>
                    <div class="flex flex-wrap gap-1.5">
                      ${PANIC_DESTINATION_PRESETS.map(
                        (p) => `
                        <button
                          type="button"
                          data-pbg-panic-dest="${esc(p.url)}"
                          class="py-1 px-2 rounded-[6px] border border-solid text-[11px] font-medium cursor-pointer font-[inherit] transition ${
                            c.quickSwitchUrl === p.url
                              ? 'bg-[#6366f1]/22 border-[#818cf8]/70 text-white'
                              : 'bg-white/[0.03] border-white/[0.1] text-slate-300 hover:bg-white/[0.08]'
                          }"
                        >${esc(p.label)}</button>
                      `
                      ).join('')}
                    </div>
                    <input
                      id="pbg-panic-url"
                      type="url"
                      value="${esc(c.quickSwitchUrl)}"
                      placeholder="https://classroom.google.com"
                      class="w-full box-border py-1.5 px-2.5 rounded-[7px] border border-solid border-white/[0.12] bg-[#090c12] text-slate-100 text-[12px] font-mono outline-none focus:border-[#818cf8]"
                    />
                  </div>
                </div>
              `
                  : ''
              }
            </div>

            <div class="p-3 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[13px] font-semibold text-slate-100">Anti-Close Protection</div>
                <div class="text-[11.5px] text-slate-400 mt-0.5">Ask for confirmation before closing this browser tab.</div>
              </div>
              ${createSwitchMarkup('pbg-anticlose-toggle', c.antiCloseEnabled, 'Confirm before closing tab')}
            </div>

            <div class="p-3 flex items-center justify-between gap-3">
              <div class="min-w-0">
                <div class="text-[13px] font-semibold text-slate-100">Sync Cloak to Account</div>
                <div class="text-[11.5px] text-slate-400 mt-0.5">Off keeps settings local to this device; on syncs via Firebase when signed in.</div>
              </div>
              ${createSwitchMarkup('pbg-sync-toggle', c.syncToAccount, 'Sync cloak settings to Firebase account')}
            </div>
          </div>
        </div>
      `;
    };

    const renderBlockedView = () => {
      const isAuto = state.blockedReason === 'auto';
      return `
        <div class="w-full max-w-[490px] rounded-[14px] border border-solid border-white/[0.1] bg-[#11151e]/95 [backdrop-filter:blur(18px)] shadow-[0_24px_64px_rgba(0,0,0,0.65)] p-6 flex flex-col gap-5">
          <div class="flex items-start justify-between gap-3">
            <div>
              <div class="text-[11px] font-mono uppercase tracking-[0.08em] text-slate-400">${isAuto ? 'Auto-Launch Ready' : 'Popup Blocked'}</div>
              <h1 class="mt-1 mb-0 text-[18px] font-semibold tracking-[-0.02em] text-slate-100">
                ${isAuto ? 'Open Cloaked Workspace' : 'Allow Popups to Launch about:blank'}
              </h1>
            </div>
            <button
              type="button"
              id="pbg-blocked-edit"
              class="py-1 px-2.5 rounded-[7px] border border-solid border-white/[0.1] bg-transparent text-[11.5px] font-medium text-slate-400 hover:text-slate-100 hover:border-white/[0.2] cursor-pointer font-[inherit]"
            >Edit Setup</button>
          </div>

          <p class="m-0 text-[12.5px] text-slate-300 leading-[1.55]">
            ${
              isAuto
                ? 'Your browser paused automatic tab opening on page load. Click below to launch in a clean about:blank tab, try an alternative launcher, or continue directly in this cloaked tab.'
                : 'Your browser blocked the new about:blank window. Click the popup icon in the right edge of your address bar to allow popups for this site, then click Retry — or use one of the fallback launchers below.'
            }
          </p>

          <div class="flex flex-col gap-2">
            <button
              type="button"
              id="pbg-retry-blank"
              class="w-full py-2.5 px-4 rounded-[9px] border border-solid border-[#818cf8] bg-[#6366f1] text-white text-[13px] font-semibold cursor-pointer font-[inherit] transition hover:brightness-110"
            >${isAuto ? 'Launch in about:blank' : 'Retry about:blank Launch'}</button>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                id="pbg-try-blob"
                class="py-2 px-3 rounded-[9px] border border-solid border-white/[0.12] bg-white/[0.04] text-slate-100 text-[12.5px] font-medium cursor-pointer font-[inherit] transition hover:bg-white/[0.09]"
              >Open via Blob URL Tab</button>
              <button
                type="button"
                id="pbg-continue-normal"
                class="py-2 px-3 rounded-[9px] border border-solid border-white/[0.12] bg-white/[0.04] text-slate-100 text-[12.5px] font-medium cursor-pointer font-[inherit] transition hover:bg-white/[0.09]"
              >Continue in Normal Tab</button>
            </div>
          </div>

          <div class="pt-3 border-t border-solid border-white/[0.08] flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              id="pbg-blocked-html"
              class="py-1.5 px-2.5 rounded-[7px] border border-solid border-white/[0.1] bg-transparent text-[11.5px] font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white cursor-pointer font-[inherit]"
            >Download Local .html</button>
            <button
              type="button"
              id="pbg-blocked-sites"
              class="py-1.5 px-2.5 rounded-[7px] border border-solid border-white/[0.1] bg-transparent text-[11.5px] font-medium text-slate-300 hover:bg-white/[0.06] hover:text-white cursor-pointer font-[inherit]"
            >Open Google Sites Mirror</button>
          </div>

          <div id="pbg-status" class="text-[12px] min-h-[16px] text-amber-300">${esc(state.statusMessage)}</div>
        </div>
      `;
    };

    const renderWizardView = () => {
      const stepLabel = `0${state.step} / 03`;
      const primaryLabel =
        state.step < 3
          ? 'Continue'
          : state.config.aboutBlankMode === 'auto'
            ? 'Save & Open about:blank'
            : 'Save & Continue';

      return `
        <div class="w-full max-w-[560px] rounded-[14px] border border-solid border-white/[0.09] bg-[#11151e]/94 [backdrop-filter:blur(20px)] shadow-[0_24px_64px_rgba(0,0,0,0.62)] overflow-hidden flex flex-col">
          <div class="px-6 pt-5 pb-4 border-b border-solid border-white/[0.08] flex items-center justify-between gap-3">
            <div class="flex items-center gap-3 min-w-0">
              <span class="font-mono text-[11.5px] font-semibold tabular-nums text-indigo-300">${stepLabel}</span>
              <span class="text-[13.5px] font-semibold text-slate-100 truncate">Workspace Setup</span>
            </div>
            <button
              type="button"
              id="pbg-skip-btn"
              class="py-1 px-2 border-0 bg-transparent text-[12px] font-medium text-slate-400 hover:text-slate-100 cursor-pointer font-[inherit]"
            >Skip for now</button>
          </div>

          <div class="grid grid-cols-3 gap-1.5 px-6 pt-3">
            ${[1, 2, 3]
              .map(
                (n) => `
              <div class="h-[3px] rounded-full transition-colors duration-200 ${
                n <= state.step ? 'bg-[#6366f1]' : 'bg-white/[0.09]'
              }"></div>
            `
              )
              .join('')}
          </div>

          <div class="px-6 py-5">
            ${state.step === 1 ? renderStep1() : state.step === 2 ? renderStep2() : renderStep3()}
          </div>

          <div class="px-6 py-4 border-t border-solid border-white/[0.08] bg-white/[0.015] flex items-center justify-between gap-3 flex-wrap">
            <div id="pbg-status" class="text-[12px] min-h-[18px] text-slate-400 flex-1">${esc(state.statusMessage)}</div>
            <div class="flex items-center gap-2 shrink-0">
              ${
                state.step > 1
                  ? `<button type="button" id="pbg-back-btn" class="py-2 px-3.5 rounded-[8px] border border-solid border-white/[0.12] bg-transparent text-slate-300 text-[12.5px] font-medium cursor-pointer font-[inherit] transition hover:bg-white/[0.06] hover:text-white">Back</button>`
                  : ''
              }
              <button
                type="button"
                id="pbg-next-btn"
                class="py-2 px-4 rounded-[8px] border border-solid border-[#818cf8] bg-[#6366f1] text-white text-[12.5px] font-semibold cursor-pointer font-[inherit] transition hover:brightness-110"
              >${primaryLabel}</button>
            </div>
          </div>
        </div>
      `;
    };

    const bindBlockedHandlers = () => {
      host.querySelector('#pbg-blocked-edit')?.addEventListener('click', () => {
        state.view = 'wizard';
        state.step = 2;
        state.statusMessage = '';
        render();
      });

      host.querySelector('#pbg-retry-blank')?.addEventListener('click', () => {
        const res = launchAboutBlank(state.config, { redirectOriginal: true });
        if (res.ok) {
          clearSetupQueryParam();
          resolve({ boot: false, config: state.config, launched: 'about:blank' });
        } else {
          setStatus('Still blocked — allow popups in your address bar, or try Blob URL / Normal Tab below.', 'warn');
        }
      });

      host.querySelector('#pbg-try-blob')?.addEventListener('click', () => {
        const res = launchBlobTab(state.config, { redirectOriginal: true });
        if (res.ok) {
          clearSetupQueryParam();
          resolve({ boot: false, config: state.config, launched: 'blob' });
        } else {
          setStatus('Blob tab was also blocked by popup settings. Continuing in Normal Cloaked Tab works immediately.', 'warn');
        }
      });

      host.querySelector('#pbg-continue-normal')?.addEventListener('click', () => {
        finishAndBoot(state.config);
      });

      host.querySelector('#pbg-blocked-html')?.addEventListener('click', () => {
        const res = downloadLocalHtmlLauncher(state.config);
        if (res.ok) setStatus(`Downloaded ${res.filename} — open it anytime from your Files/Downloads.`, 'success');
      });

      host.querySelector('#pbg-blocked-sites')?.addEventListener('click', () => {
        openGoogleSitesMirror(state.config, { newTab: true });
      });
    };

    const bindWizardHandlers = () => {
      host.querySelector('#pbg-skip-btn')?.addEventListener('click', () => {
        const saved = writePrebootConfig({
          ...state.config,
          completed: true
        });
        finishAndBoot(saved);
      });

      host.querySelector('#pbg-back-btn')?.addEventListener('click', () => {
        stopPanicRecording();
        state.statusMessage = '';
        state.step = Math.max(1, state.step - 1);
        render();
      });

      host.querySelector('#pbg-next-btn')?.addEventListener('click', () => {
        stopPanicRecording();
        state.statusMessage = '';
        if (state.step < 3) {
          state.step += 1;
          render();
          return;
        }
        commitAndProceed();
      });

      // Step 1 bindings
      host.querySelectorAll('[data-pbg-preset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.config = normalizePrebootConfig({
            ...state.config,
            presetId: btn.dataset.pbgPreset
          });
          applyTabCloakToDocument(state.config);
          state.statusMessage = '';
          render();
        });
      });

      const titleInput = host.querySelector('#pbg-custom-title');
      const iconInput = host.querySelector('#pbg-custom-icon');
      const updateCustomCloak = () => {
        const nextTitle = (titleInput?.value || '').trim();
        const rawIcon = (iconInput?.value || '').trim();
        state.config = normalizePrebootConfig({
          ...state.config,
          presetId: 'custom',
          customTitle: nextTitle,
          customIcon: rawIcon ? resolveCustomFaviconInput(rawIcon) || rawIcon : ''
        });
        applyTabCloakToDocument(state.config);
      };
      titleInput?.addEventListener('input', updateCustomCloak);
      iconInput?.addEventListener('change', () => {
        updateCustomCloak();
        if (iconInput.value.trim() && !resolveCustomFaviconInput(iconInput.value)) {
          setStatus('Enter a valid website domain (e.g. desmos.com) or https:// image URL.', 'warn');
        } else if (iconInput.value.trim()) {
          setStatus('Custom favicon resolved and applied.', 'success');
        }
      });

      // Step 2 bindings
      host.querySelectorAll('[data-pbg-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.config.aboutBlankMode = btn.dataset.pbgMode;
          state.statusMessage = '';
          render();
        });
      });

      host.querySelectorAll('[data-pbg-redirect]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.config.aboutBlankRedirectUrl = sanitizeExternalUrl(btn.dataset.pbgRedirect, DEFAULT_REDIRECT_URL);
          render();
        });
      });

      host.querySelector('#pbg-redirect-url')?.addEventListener('change', (e) => {
        const safe = sanitizeExternalUrl(e.target.value, '');
        if (!safe) {
          setStatus('Please enter a valid https:// redirect URL.', 'warn');
          return;
        }
        state.config.aboutBlankRedirectUrl = safe;
        e.target.value = safe;
        setStatus('Redirect URL updated.', 'success');
      });

      host.querySelector('#pbg-download-html')?.addEventListener('click', () => {
        const saved = writePrebootConfig({ ...state.config, completed: true });
        state.config = saved;
        const res = downloadLocalHtmlLauncher(saved);
        if (res.ok) {
          setStatus(`Saved ${res.filename} — double-click it locally anytime to launch.`, 'success');
        }
      });

      host.querySelector('#pbg-open-sites')?.addEventListener('click', () => {
        writePrebootConfig({ ...state.config, completed: true });
        openGoogleSitesMirror(state.config, { newTab: true });
      });

      host.querySelector('#pbg-copy-sites')?.addEventListener('click', async () => {
        const url = sanitizeExternalUrl(state.config.googleSitesUrl, DEFAULT_GOOGLE_SITES_URL);
        try {
          await navigator.clipboard?.writeText(url);
          setStatus('Copied Google Sites mirror link to clipboard.', 'success');
        } catch {
          setStatus(url, 'neutral');
        }
      });

      host.querySelector('#pbg-bookmarklet-drag')?.addEventListener('click', (e) => {
        e.preventDefault();
        setStatus('Drag the "Study Portal" button onto your bookmarks bar, or click Copy Code.', 'neutral');
      });

      host.querySelector('#pbg-copy-bookmarklet')?.addEventListener('click', async () => {
        const bm = buildAboutBlankBookmarklet(state.config);
        try {
          await navigator.clipboard?.writeText(bm);
          setStatus('Copied about:blank bookmarklet URL — paste it as a new bookmark.', 'success');
        } catch {
          setStatus('Drag the Study Portal button to your bookmarks bar.', 'warn');
        }
      });

      host.querySelector('#pbg-launch-blob-step')?.addEventListener('click', () => {
        const saved = writePrebootConfig({ ...state.config, completed: true });
        state.config = saved;
        const res = launchBlobTab(saved, { redirectOriginal: true });
        if (res.ok) {
          clearSetupQueryParam();
          resolve({ boot: false, config: saved, launched: 'blob' });
        } else {
          state.blockedReason = 'popup';
          state.view = 'blocked';
          render();
        }
      });

      // Step 3 bindings
      host.querySelector('#pbg-panic-toggle')?.addEventListener('change', (e) => {
        stopPanicRecording();
        state.config.quickSwitchEnabled = Boolean(e.target.checked);
        render();
      });

      host.querySelector('#pbg-panic-record')?.addEventListener('click', () => {
        if (state.recordingPanic) {
          stopPanicRecording();
          render();
          return;
        }
        state.recordingPanic = true;
        render();
        state.panicKeyHandler = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const combo = eventToKeyCombo(e);
          if (!combo) return;
          stopPanicRecording();
          state.config.quickSwitchCombo = combo;
          setStatus(`Panic shortcut bound to ${formatComboLabel(combo)}.`, 'success');
          render();
        };
        window.addEventListener('keydown', state.panicKeyHandler, true);
      });

      host.querySelectorAll('[data-pbg-panic-dest]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.config.quickSwitchUrl = sanitizeExternalUrl(btn.dataset.pbgPanicDest, DEFAULT_REDIRECT_URL);
          render();
        });
      });

      host.querySelector('#pbg-panic-url')?.addEventListener('change', (e) => {
        const safe = sanitizeExternalUrl(e.target.value, '');
        if (!safe) {
          setStatus('Enter a valid https:// destination URL.', 'warn');
          return;
        }
        state.config.quickSwitchUrl = safe;
        e.target.value = safe;
        setStatus('Panic destination saved.', 'success');
      });

      host.querySelector('#pbg-anticlose-toggle')?.addEventListener('change', (e) => {
        state.config.antiCloseEnabled = Boolean(e.target.checked);
      });

      host.querySelector('#pbg-sync-toggle')?.addEventListener('change', (e) => {
        state.config.syncToAccount = Boolean(e.target.checked);
      });
    };

    const render = () => {
      host.innerHTML = state.view === 'blocked' ? renderBlockedView() : renderWizardView();
      if (state.view === 'blocked') bindBlockedHandlers();
      else bindWizardHandlers();
    };

    render();
  });
}

/**
 * Entry point called by os/main.js BEFORE bootSharedServices() or Kernel.boot().
 */
export async function runPrebootGateIfNeeded() {
  const existing = readPrebootConfig();
  const insideFrame = isInsideCloakedFrame();
  const forced = isSetupQueryForced();

  // Never loop or re-gate inside a cloaked about:blank / Blob / Local HTML iframe
  if (insideFrame && !forced) {
    if (existing) {
      applyTabCloakToDocument(existing);
      setAntiCloseProtection(existing.antiCloseEnabled);
    }
    releasePrebootDomHold();
    return { boot: true };
  }

  // First visit on this device OR explicit ?setup=1 override
  if (forced || !hasCompletedPrebootSetup()) {
    const initialCfg = existing || {
      ...DEFAULT_PREBOOT_CONFIG,
      presetId: 'classroom',
      aboutBlankMode: isTouchPreferredDevice() ? 'normal' : 'normal'
    };
    return mountPrebootOverlay({
      initialView: 'wizard',
      initialConfig: initialCfg,
      isReturningAuto: false
    });
  }

  // Returning visit on this device — apply saved cloak & anti-close immediately
  applyTabCloakToDocument(existing);
  setAntiCloseProtection(existing.antiCloseEnabled);

  // If user configured Auto-Launch on desktop, attempt immediate about:blank handoff
  if (existing.aboutBlankMode === 'auto' && !isTouchPreferredDevice()) {
    const res = launchAboutBlank(existing, { redirectOriginal: true });
    if (res.ok) {
      return { boot: false, launched: 'about:blank' };
    }
    // Browser blocked non-gesture popup -> show calm 1-click launch & fallback panel
    return mountPrebootOverlay({
      initialView: 'blocked',
      initialConfig: existing,
      isReturningAuto: true
    });
  }

  releasePrebootDomHold();
  return { boot: true };
}
