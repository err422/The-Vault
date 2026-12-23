/**
 * BootScreen.js - 1999 CRT BIOS POST, LILO 21.4 boot menu, and real SysVinit diagnostic console.
 * Stage 3 rows now map 1-to-1 to actual BootRunner promises with real ms timings and a Retry bar.
 * Completely silent (no audio jumpscares in class). Space / Esc skips visual pacing without
 * skipping actual kernel initialization.
 */

import { getLoadingQuip } from './LoadingQuips.js';
import { VAULTOS_VERSION } from '../core/Version.js';
import { isHolidayEnabled, getChristmasCountdown } from '../core/HolidayManager.js';

const LILO_ENTRIES = [
  {
    id: 'normal',
    alias: 'vault-linux',
    label: 'VaultOS Linux 2.2.19-vault (XFree86)',
    tag: '[DEFAULT]',
    description: 'Standard boot: full VaultOS desktop, saved theme preferences, 56k cloud sync, and social presence.'
  },
  {
    id: 'safe',
    alias: 'vault-safe',
    label: 'VaultOS Safe Mode (Single-User / VGA Fallback)',
    tag: '[RECOVERY]',
    description: 'Safe recovery boot: reduced motion, obsidian VGA fallback background, no auto-fullscreen or popups.'
  },
  {
    id: 'cmos',
    alias: 'cmos',
    label: 'Vault CMOS Setup & Hardware Diagnostics',
    tag: '[SETUP]',
    description: 'Inspect detected CPU threads, memory, VGA adapter, display framebuffer, and VirtualFS storage.'
  }
];

/**
 * Custom crisp SVG late-90s Energy Star inspired "Vault Power" BIOS emblem
 * rendered strictly in Vault purple and VGA white (zero emojis, zero external assets).
 */
const ENERGY_STAR_SVG = `
<svg class="vb-energy-star" viewBox="0 0 156 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Vault Energy Star Ally">
  <rect x="1.5" y="1.5" width="153" height="77" stroke="#a855f7" stroke-width="2" fill="#07040e"/>
  <rect x="5" y="5" width="146" height="69" stroke="#4c1d95" stroke-width="1"/>
  <!-- Stylized retro arc & star mark -->
  <path d="M18 46 C26 20, 62 14, 96 22 C115 26, 129 36, 138 46" stroke="#c084fc" stroke-width="2.4" fill="none"/>
  <path d="M22 50 C34 31, 66 24, 98 30 C114 33, 126 40, 134 48" stroke="#7c3aed" stroke-width="1.5" fill="none"/>
  <polygon points="109,13 111.8,20.5 119.5,20.5 113.2,25 115.6,32.5 109,28 102.4,32.5 104.8,25 98.5,20.5 106.2,20.5" fill="#f4f2f8"/>
  <text x="16" y="47" fill="#f4f2f8" font-family="monospace" font-size="16" font-weight="700" letter-spacing="1.5">energy</text>
  <line x1="14" y1="54" x2="142" y2="54" stroke="#6d28d9" stroke-width="1.2"/>
  <text x="16" y="67" fill="#c084fc" font-family="monospace" font-size="9.5" font-weight="700" letter-spacing="0.8">VAULT EPA POLLUTION PREVENTER</text>
</svg>
`;

const ENERGY_STAR_WINTER_SVG = `
<svg class="vb-energy-star" viewBox="0 0 156 80" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="Vault Winter Edition BIOS Emblem">
  <rect x="1.5" y="1.5" width="153" height="77" stroke="#fbbf24" stroke-width="2" fill="#060c0a"/>
  <rect x="5" y="5" width="146" height="69" stroke="#065f46" stroke-width="1"/>
  <path d="M18 46 C26 20, 62 14, 96 22 C115 26, 129 36, 138 46" stroke="#34d399" stroke-width="2.2" fill="none"/>
  <path d="M22 50 C34 31, 66 24, 98 30 C114 33, 126 40, 134 48" stroke="#fbbf24" stroke-width="1.4" fill="none"/>
  <polygon points="109,13 111.8,20.5 119.5,20.5 113.2,25 115.6,32.5 109,28 102.4,32.5 104.8,25 98.5,20.5 106.2,20.5" fill="#fef3c7"/>
  <g stroke="#bae6fd" stroke-width="1.15" stroke-linecap="round">
    <line x1="132" y1="15" x2="132" y2="27"/>
    <line x1="126.8" y1="18" x2="137.2" y2="24"/>
    <line x1="137.2" y1="18" x2="126.8" y2="24"/>
  </g>
  <text x="16" y="47" fill="#fef3c7" font-family="monospace" font-size="16" font-weight="700" letter-spacing="1.5">winter</text>
  <line x1="14" y1="54" x2="142" y2="54" stroke="#047857" stroke-width="1.2"/>
  <text x="16" y="67" fill="#fde68a" font-family="monospace" font-size="8.8" font-weight="700" letter-spacing="0.5">VAULT DECEMBER '99 ALLY</text>
</svg>
`;

/**
 * Safely probe real client hardware & browser environment details.
 */
export async function probeHardware() {
  const deviceMemGb = Number(navigator.deviceMemory) || 0;
  const memoryKb = deviceMemGb > 0 ? Math.round(deviceMemGb * 1024 * 1024) : 131072;

  const hw = {
    cpuCores: Number(navigator.hardwareConcurrency) || 4,
    memoryGb: deviceMemGb > 0 ? `${deviceMemGb} GiB (${memoryKb}K)` : '131072K (Browser Sandboxed)',
    memoryKb,
    gpuVendor: 'Generic VGA',
    gpuRenderer: 'Standard PCI VGA Adapter (SVGA)',
    resolution: `${window.screen?.width || window.innerWidth}x${window.screen?.height || window.innerHeight}`,
    viewport: `${window.innerWidth}x${window.innerHeight}`,
    dpr: Number(window.devicePixelRatio || 1).toFixed(2).replace(/\.00$/, ''),
    platform: navigator.userAgentData?.platform || navigator.platform || 'i686-pc-linux-gnu',
    online: navigator.onLine !== false,
    connection: navigator.connection?.effectiveType ? navigator.connection.effectiveType.toUpperCase() : '56K V.90 / LAN',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    storageText: 'IndexedDB IDE-0 Ready'
  };

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        const renderer = gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
        const vendor = gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL);
        if (renderer) hw.gpuRenderer = String(renderer).slice(0, 68);
        if (vendor) hw.gpuVendor = String(vendor).slice(0, 44);
      } else {
        const fallbackRenderer = gl.getParameter(gl.RENDERER);
        if (fallbackRenderer) hw.gpuRenderer = String(fallbackRenderer).slice(0, 68);
      }
      const loseCtx = gl.getExtension('WEBGL_lose_context');
      if (loseCtx) loseCtx.loseContext();
    }
  } catch {
    // Keep graceful fallback
  }

  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await Promise.race([
        navigator.storage.estimate(),
        new Promise((resolve) => setTimeout(() => resolve(null), 200))
      ]);
      if (est && typeof est.quota === 'number' && est.quota > 0) {
        const usedMb = (Number(est.usage || 0) / (1024 * 1024)).toFixed(1);
        const quotaGb = (est.quota / (1024 * 1024 * 1024)).toFixed(1);
        hw.storageText = `${usedMb} MB used / ${quotaGb} GB VFS`;
      }
    }
  } catch {
    // Keep graceful fallback
  }

  return hw;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class BootScreen {
  constructor(rootEl) {
    this.root = rootEl;
    this.stage = 'post';
    this.cmosReturnStage = 'lilo';
    this.selectedIndex = 0;
    this.countdown = 4;
    this.countdownPaused = false;
    this.countdownTimer = null;
    this.skipRequested = false;
    this.postSkipped = false;
    this.reducedMotion = Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
    this._sleepResolvers = new Set();
    this._activeKeyHandler = null;
    this._diagRows = new Map();
    this.hardware = null;

    // Read saved custom Boot Screen theme & greeting directly from localStorage before SettingsManager mounts
    this.bootTheme = 'obsidian-violet';
    this.bootGreeting = '';
    try {
      const raw = JSON.parse(localStorage.getItem('vault_os_settings_v1') || 'null');
      if (raw && typeof raw === 'object') {
        if (['obsidian-violet', 'retro-amber', 'crt-green', 'minimal-stealth'].includes(raw.bootTheme)) {
          this.bootTheme = raw.bootTheme;
        }
        if (typeof raw.bootGreeting === 'string' && raw.bootGreeting.trim()) {
          this.bootGreeting = raw.bootGreeting.trim().slice(0, 96);
        }
      }
    } catch {}

    this._buildDom();
  }

  _buildDom() {
    if (!this.root) return;
    this.root.removeAttribute('style');
    this.root.classList.remove('vb-boot-fallback');
    this.root.dataset.bootTheme = this.bootTheme;

    if (this.bootTheme === 'retro-amber') {
      this.root.style.filter = 'sepia(1) hue-rotate(-14deg) saturate(2.5) brightness(0.96)';
    } else if (this.bootTheme === 'crt-green') {
      this.root.style.filter = 'sepia(1) hue-rotate(74deg) saturate(2.6) brightness(0.95)';
    } else if (this.bootTheme === 'minimal-stealth') {
      this.root.innerHTML = `
        <div class="fixed inset-0 flex flex-col items-center justify-center bg-[#0b0e14] text-slate-200 font-sans px-6">
          <div class="w-full max-w-[340px] flex flex-col items-center gap-3 text-center">
            <div class="text-[15px] font-semibold tracking-[-0.01em] text-slate-100">${escapeHtml(this.bootGreeting || 'Loading workspace...')}</div>
            <div class="w-full h-[4px] rounded-full bg-white/[0.1] overflow-hidden">
              <div id="vb-stealth-bar" class="h-full w-[12%] rounded-full bg-slate-400 transition-[width] duration-200"></div>
            </div>
            <div id="vb-stealth-status" class="text-[11.5px] font-mono text-slate-400">Initializing...</div>
          </div>
        </div>
      `;
      this.els = {
        stages: {},
        stealthBar: this.root.querySelector('#vb-stealth-bar'),
        stealthStatus: this.root.querySelector('#vb-stealth-status')
      };
      return;
    }

    const biosSubtitle = this.bootGreeting
      ? escapeHtml(this.bootGreeting)
      : 'Copyright (C) 1984-1999, Vault Microsystems Inc.';

    this.root.innerHTML = `
      <div class="vb-crt-scanlines" aria-hidden="true"></div>
      <div class="vb-crt-vignette" aria-hidden="true"></div>
      <div class="vb-crt-poweron" aria-hidden="true"></div>

      <div class="vb-crt-screen">
        <!-- STAGE 1: AWARD / VAULT MODULAR BIOS v4.51PG POST -->
        <section class="vb-stage vb-post-stage vb-active" data-stage="post" aria-label="Vault BIOS Power-On Self Test">
          <div class="vb-post-inner">
            <div>
              <div class="vb-post-top">
                <div class="vb-post-bios-id">
                  <div class="vb-bios-title">Vault Modular BIOS v4.51PG, An Energy Star Ally</div>
                  <div class="vb-bios-copy">${biosSubtitle}</div>
                  <div class="vb-bios-rev">VAULT-2500 ACPI BIOS Revision 1009-VLT</div>
                </div>
                ${isHolidayEnabled() ? ENERGY_STAR_WINTER_SVG : ENERGY_STAR_SVG}
              </div>

              <div class="vb-post-body" id="vb-post-body">
                <div class="vb-post-line vb-white" id="vb-post-cpu">Main Processor : Detecting...</div>
                <div class="vb-post-line vb-post-ram-row" id="vb-post-ram">Memory Test :       0K</div>
                <div id="vb-post-devices"></div>
              </div>
            </div>

            <footer class="vb-post-footer">
              <div class="vb-post-actions">
                <button type="button" class="vb-vga-link" id="vb-post-cmos-btn">Press DEL to enter CMOS SETUP</button>
                <button type="button" class="vb-vga-link" id="vb-post-skip-btn">SPACE to skip POST</button>
              </div>
              <span class="vb-bios-string">11/04/1999-i440BX-W977TF-VAULTOS-00</span>
            </footer>
          </div>
        </section>

        <!-- STAGE 1B: VAULT CMOS SETUP UTILITY -->
        <section class="vb-stage vb-cmos-stage" data-stage="cmos" aria-label="Vault CMOS Setup Utility">
          <div class="vb-cmos-box">
            <div class="vb-cmos-header">
              <span>Vault CMOS Setup Utility - Copyright (C) 1999 Vault Microsystems</span>
              <span>STANDARD HARDWARE INFO</span>
            </div>
            <div class="vb-cmos-grid" id="vb-cmos-grid"></div>
            <div class="vb-cmos-footer">
              <span>ESC / BACKSPACE : Return to Boot Sequence</span>
              <button type="button" class="vb-vga-link" id="vb-cmos-return-btn">Return to Boot</button>
            </div>
          </div>
        </section>

        <!-- STAGE 2: CLASSIC LILO 21.4 TEXT-MODE BOOT LOADER -->
        <section class="vb-stage vb-lilo-stage" data-stage="lilo" aria-label="LILO Boot Loader">
          <div class="vb-lilo-shell">
            <div class="vb-lilo-banner">
              <div class="vb-lilo-titlebar">
                <span>LILO 21.4-4  VaultOS Boot Loader</span>
                <span>i440BX / VGA 80x25</span>
              </div>
              <div class="vb-lilo-menu-wrap">
                <ul class="vb-lilo-list" role="listbox" aria-label="LILO boot targets"></ul>
                <div class="vb-lilo-desc" id="vb-lilo-desc"></div>
              </div>
              <div class="vb-lilo-prompt-bar">
                <span class="vb-lilo-cmdline">LILO boot: <span class="vb-purple-bright" id="vb-lilo-typed">vault-linux</span><span class="vb-cursor-block" aria-hidden="true"></span></span>
                <span class="vb-lilo-countdown" id="vb-lilo-countdown">Booting in 4s...</span>
              </div>
            </div>

            <div class="vb-lilo-controls">
              <span>UP/DOWN Select  |  ENTER Boot  |  ESC Pause Timer</span>
              <div class="vb-lilo-right">
                <button type="button" class="vb-lilo-boot-btn" id="vb-lilo-boot-btn">Boot Selected</button>
              </div>
            </div>
          </div>
        </section>

        <!-- STAGE 3: KERNEL 2.2 & CLASSIC SYSVINIT DIAGNOSTIC CONSOLE -->
        <section class="vb-stage vb-console-stage" data-stage="console" aria-label="VaultOS System Initialization Console">
          <div class="vb-console-scroll" id="vb-console-scroll" role="log" aria-live="polite"></div>
          <div class="hidden flex-wrap items-center justify-between gap-2 border-t border-red-500/40 bg-red-950/50 px-3 py-2 text-xs font-mono text-red-200" id="vb-console-recovery">
            <span id="vb-recovery-msg">Required initialization checks failed.</span>
            <div class="flex items-center gap-2">
              <button type="button" class="vb-vga-link" id="vb-retry-btn">[R] Retry Failed Checks</button>
              <button type="button" class="vb-vga-link" id="vb-continue-btn">[C] Continue Anyway</button>
            </div>
          </div>
          <div class="vb-console-bar">
            <div class="flex items-center gap-3 min-w-0">
              <span id="vb-console-status">VaultOS Linux 2.2.19-vault · init 2.78 · tty1</span>
              <span class="text-xs font-mono text-purple-300/90 whitespace-nowrap" id="vb-console-progress" aria-live="polite"></span>
            </div>
            <button type="button" class="vb-skip-btn" id="vb-skip-btn">[SPACE / ESC] Fast-forward</button>
          </div>
        </section>

        <!-- STAGE 4: BRIEF TTY1 LOGIN & XFREE86 HANDOFF -->
        <section class="vb-stage vb-handoff-stage" data-stage="handoff" aria-label="TTY1 Login and XFree86 Start">
          <div id="vb-handoff-lines"></div>
        </section>
      </div>
    `;

    this.els = {
      stages: {
        post: this.root.querySelector('[data-stage="post"]'),
        cmos: this.root.querySelector('[data-stage="cmos"]'),
        lilo: this.root.querySelector('[data-stage="lilo"]'),
        console: this.root.querySelector('[data-stage="console"]'),
        handoff: this.root.querySelector('[data-stage="handoff"]')
      },
      postCpu: this.root.querySelector('#vb-post-cpu'),
      postRam: this.root.querySelector('#vb-post-ram'),
      postDevices: this.root.querySelector('#vb-post-devices'),
      postCmosBtn: this.root.querySelector('#vb-post-cmos-btn'),
      postSkipBtn: this.root.querySelector('#vb-post-skip-btn'),
      cmosGrid: this.root.querySelector('#vb-cmos-grid'),
      cmosReturnBtn: this.root.querySelector('#vb-cmos-return-btn'),
      liloList: this.root.querySelector('.vb-lilo-list'),
      liloDesc: this.root.querySelector('#vb-lilo-desc'),
      liloTyped: this.root.querySelector('#vb-lilo-typed'),
      liloCountdown: this.root.querySelector('#vb-lilo-countdown'),
      liloBootBtn: this.root.querySelector('#vb-lilo-boot-btn'),
      consoleScroll: this.root.querySelector('#vb-console-scroll'),
      consoleStatus: this.root.querySelector('#vb-console-status'),
      consoleProgress: this.root.querySelector('#vb-console-progress'),
      consoleRecovery: this.root.querySelector('#vb-console-recovery'),
      recoveryMsg: this.root.querySelector('#vb-recovery-msg'),
      retryBtn: this.root.querySelector('#vb-retry-btn'),
      continueBtn: this.root.querySelector('#vb-continue-btn'),
      skipBtn: this.root.querySelector('#vb-skip-btn'),
      handoffLines: this.root.querySelector('#vb-handoff-lines')
    };
  }

  _setStage(nextStage) {
    this.stage = nextStage;
    for (const [name, el] of Object.entries(this.els.stages)) {
      if (!el) continue;
      el.classList.toggle('vb-active', name === nextStage);
    }
  }

  _sleep(ms, { checkPostSkip = false } = {}) {
    if (this.skipRequested || (checkPostSkip && this.postSkipped) || this.reducedMotion || ms <= 0) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(id);
        this._sleepResolvers.delete(done);
        resolve();
      };
      const id = setTimeout(done, ms);
      this._sleepResolvers.add(done);
    });
  }

  _flushSleeps() {
    for (const done of Array.from(this._sleepResolvers)) {
      done();
    }
    this._sleepResolvers.clear();
  }

  _renderCmosHardware(hw) {
    if (!this.els.cmosGrid) return;
    const rows = [
      ['Primary CPU', `${hw.cpuCores} Logical Cores (${hw.platform})`],
      ['Extended Memory', hw.memoryGb],
      ['Video Adapter (VGA)', hw.gpuRenderer],
      ['Video Vendor', hw.gpuVendor],
      ['CRT Display Mode', `${hw.resolution} @ ${hw.dpr}x (Viewport ${hw.viewport})`],
      ['Pri Master IDE-0', `VAULT-VFS (${hw.storageText})`],
      ['Modem / Network', hw.online ? `V.90 / ${hw.connection} (Ready)` : 'No Carrier (Local Mode)'],
      ['System Clock Zone', hw.timezone]
    ];

    this.els.cmosGrid.innerHTML = rows
      .map(
        ([k, v]) => `
        <div class="vb-cmos-row">
          <span class="vb-cmos-label">${escapeHtml(k)}</span>
          <span class="vb-cmos-value" title="${escapeHtml(v)}">${escapeHtml(v)}</span>
        </div>`
      )
      .join('');
  }

  /**
   * Stage 1: CRT Power-On Flash & Award BIOS v4.51PG POST with ticking RAM counter.
   * Supports DEL to inspect CMOS Setup and SPACE/ESC to skip directly to LILO.
   */
  async runPost() {
    if (this.bootTheme === 'minimal-stealth') {
      this.hardware = await probeHardware();
      if (this.els.stealthStatus) this.els.stealthStatus.textContent = 'Preparing environment...';
      return this.hardware;
    }
    if (this.root && !this.reducedMotion) {
      this.root.classList.add('vb-powering-on');
      setTimeout(() => this.root?.classList.remove('vb-powering-on'), 450);
    }

    this._setStage('post');
    this.hardware = await probeHardware();
    this._renderCmosHardware(this.hardware);

    let cmosOpen = false;
    let resumeFromCmos = null;

    const openCmos = () => {
      if (this.stage !== 'post') return;
      cmosOpen = true;
      this.cmosReturnStage = 'post';
      this._setStage('cmos');
    };

    const closeCmos = () => {
      if (this.stage !== 'cmos' || this.cmosReturnStage !== 'post') return;
      cmosOpen = false;
      this._setStage('post');
      if (resumeFromCmos) {
        const fn = resumeFromCmos;
        resumeFromCmos = null;
        fn();
      }
    };

    const waitIfCmos = () => {
      if (!cmosOpen) return Promise.resolve();
      return new Promise((resolve) => {
        resumeFromCmos = resolve;
      });
    };

    const onPostKey = (e) => {
      if (this.stage === 'cmos' && this.cmosReturnStage === 'post') {
        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault();
          closeCmos();
        }
        return;
      }
      if (this.stage !== 'post') return;

      if (e.key === 'Delete' || e.key === 'F2') {
        e.preventDefault();
        openCmos();
      } else if (e.key === ' ' || e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        this.postSkipped = true;
        this._flushSleeps();
      }
    };

    const onCmosClick = () => openCmos();
    const onSkipClick = () => {
      this.postSkipped = true;
      this._flushSleeps();
    };
    const onReturnClick = () => closeCmos();

    window.addEventListener('keydown', onPostKey);
    this.els.postCmosBtn?.addEventListener('click', onCmosClick);
    this.els.postSkipBtn?.addEventListener('click', onSkipClick);
    this.els.cmosReturnBtn?.addEventListener('click', onReturnClick);

    try {
      const hw = this.hardware;
      if (this.els.postCpu) {
        this.els.postCpu.textContent = `Main Processor : Vault x86-64 Compatible (${hw.cpuCores} Logical Core${hw.cpuCores === 1 ? '' : 's'})`;
      }

      // Rapidly ticking late-90s Memory Test counter
      const targetKb = hw.memoryKb;
      const steps = this.reducedMotion ? 1 : 9;
      for (let i = 1; i <= steps; i++) {
        await waitIfCmos();
        if (this.postSkipped) break;
        const currentKb = i === steps ? targetKb : Math.round((targetKb / steps) * i);
        if (this.els.postRam) {
          this.els.postRam.innerHTML =
            i === steps
              ? `Memory Test : ${String(targetKb).padStart(7, ' ')}K <span class="vb-ok">OK</span>`
              : `Memory Test : ${String(currentKb).padStart(7, ' ')}K`;
        }
        await this._sleep(52, { checkPostSkip: true });
      }
      if (this.els.postRam) {
        this.els.postRam.innerHTML = `Memory Test : ${String(targetKb).padStart(7, ' ')}K <span class="vb-ok">OK</span>`;
      }

      const deviceLines = [
        `<span class="vb-purple">Award Plug and Play BIOS Extension v1.0A</span>`,
        `Detecting IDE Primary Master   ... <span class="vb-white">VAULT-VFS VIRTUAL DISK (${escapeHtml(hw.storageText)})</span>`,
        `Detecting IDE Secondary Master ... <span class="vb-white">VAULT-ROM 48X ATAPI CD-ROM</span>`,
        `PCI Video Adapter              ... <span class="vb-white">${escapeHtml(hw.gpuRenderer)}</span>`,
        `Modem / Com3 (IRQ 4)           ... <span class="vb-white">${hw.online ? 'USRobotics 56K Voice V.90 Ready' : 'No Dialtone (Offline Mode)'}</span>`
      ];

      if (isHolidayEnabled()) {
        const cd = getChristmasCountdown();
        deviceLines.push(
          `North Pole Co-Processor (IRQ12)... <span class="vb-ok">VAULT-NP99 SLEIGH MATH UNIT (12.25 MHz)</span>`,
          `Thermal Sensor (Hearth0)       ... <span class="vb-white">72F Cozy · ${escapeHtml(cd.subtitle)}</span>`
        );
      }

      if (this.els.postDevices) {
        this.els.postDevices.innerHTML = '';
        for (const html of deviceLines) {
          await waitIfCmos();
          if (this.postSkipped) break;
          const div = document.createElement('div');
          div.className = 'vb-post-line';
          div.innerHTML = html;
          this.els.postDevices.appendChild(div);
          await this._sleep(95, { checkPostSkip: true });
        }
      }

      await waitIfCmos();
      await this._sleep(260, { checkPostSkip: true });
    } finally {
      window.removeEventListener('keydown', onPostKey);
      this.els.postCmosBtn?.removeEventListener('click', onCmosClick);
      this.els.postSkipBtn?.removeEventListener('click', onSkipClick);
      this.els.cmosReturnBtn?.removeEventListener('click', onReturnClick);
    }

    return this.hardware;
  }

  _renderLiloList() {
    if (!this.els.liloList) return;
    this.els.liloList.innerHTML = '';

    LILO_ENTRIES.forEach((entry, idx) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `vb-lilo-item${idx === this.selectedIndex ? ' vb-selected' : ''}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute('aria-selected', String(idx === this.selectedIndex));

      const left = document.createElement('span');
      left.className = 'vb-lilo-item-left';

      const alias = document.createElement('span');
      alias.className = 'vb-lilo-alias';
      alias.textContent = `${idx === this.selectedIndex ? '>' : ' '} ${entry.alias}`;

      const label = document.createElement('span');
      label.className = 'vb-lilo-label';
      label.textContent = entry.label;

      left.append(alias, label);

      const tag = document.createElement('span');
      tag.className = 'vb-lilo-tag';
      tag.textContent = entry.tag;

      btn.append(left, tag);

      btn.addEventListener('mouseenter', () => {
        if (this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          this._pauseCountdown();
          this._renderLiloList();
        }
      });

      btn.addEventListener('click', () => {
        this.selectedIndex = idx;
        this._onLiloConfirm?.(entry.id, true);
      });

      li.appendChild(btn);
      this.els.liloList.appendChild(li);
    });

    const active = LILO_ENTRIES[this.selectedIndex] || LILO_ENTRIES[0];
    if (this.els.liloDesc) {
      this.els.liloDesc.textContent = active.description;
    }
    if (this.els.liloTyped) {
      this.els.liloTyped.textContent = active.alias;
    }
  }

  _pauseCountdown() {
    if (this.countdownPaused) return;
    this.countdownPaused = true;
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    if (this.els.liloCountdown) {
      this.els.liloCountdown.textContent = 'Countdown paused';
    }
  }

  /**
   * Stage 2: Classic LILO 21.4 interactive boot menu with 4s auto-boot countdown.
   * Resolves with { mode: 'normal' | 'safe', userGesture: boolean, hardware }.
   */
  async runLilo({ onUserGesture } = {}) {
    if (this.bootTheme === 'minimal-stealth') {
      if (!this.hardware) this.hardware = await probeHardware();
      return { mode: 'normal', userGesture: false, hardware: this.hardware };
    }
    if (!this.hardware) {
      this.hardware = await probeHardware();
      this._renderCmosHardware(this.hardware);
    }

    this.selectedIndex = 0;
    this.countdown = 4;
    this.countdownPaused = false;
    if (this.els.liloCountdown) {
      this.els.liloCountdown.textContent = 'Booting in 4s...';
    }

    this._renderLiloList();
    this._setStage('lilo');

    return new Promise((resolve) => {
      let resolved = false;

      const returnToLilo = () => {
        if (this.stage === 'cmos' && this.cmosReturnStage === 'lilo') {
          this._setStage('lilo');
        }
      };

      const onBootBtnClick = () => {
        const chosen = LILO_ENTRIES[this.selectedIndex] || LILO_ENTRIES[0];
        this._onLiloConfirm?.(chosen.id, true);
      };

      const finishLilo = (mode, userGesture) => {
        if (resolved) return;
        resolved = true;
        if (this.countdownTimer) {
          clearInterval(this.countdownTimer);
          this.countdownTimer = null;
        }
        window.removeEventListener('keydown', handleLiloKey);
        this.els.liloBootBtn?.removeEventListener('click', onBootBtnClick);
        this.els.cmosReturnBtn?.removeEventListener('click', returnToLilo);
        this._onLiloConfirm = null;

        if (userGesture && mode === 'normal' && typeof onUserGesture === 'function') {
          onUserGesture();
        }
        resolve({ mode, userGesture, hardware: this.hardware });
      };

      this._onLiloConfirm = (entryId, userGesture) => {
        if (entryId === 'cmos') {
          this._pauseCountdown();
          this.cmosReturnStage = 'lilo';
          this._setStage('cmos');
          return;
        }
        finishLilo(entryId === 'safe' ? 'safe' : 'normal', userGesture);
      };

      const handleLiloKey = (e) => {
        if (this.stage === 'cmos' && this.cmosReturnStage === 'lilo') {
          if (e.key === 'Escape' || e.key === 'Backspace') {
            e.preventDefault();
            returnToLilo();
          }
          return;
        }
        if (this.stage !== 'lilo') return;

        if (e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          this._pauseCountdown();
          this.selectedIndex = (this.selectedIndex - 1 + LILO_ENTRIES.length) % LILO_ENTRIES.length;
          this._renderLiloList();
        } else if (e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          this._pauseCountdown();
          this.selectedIndex = (this.selectedIndex + 1) % LILO_ENTRIES.length;
          this._renderLiloList();
        } else if (e.key === 'Escape') {
          e.preventDefault();
          this._pauseCountdown();
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const chosen = LILO_ENTRIES[this.selectedIndex] || LILO_ENTRIES[0];
          this._onLiloConfirm(chosen.id, true);
        }
      };

      window.addEventListener('keydown', handleLiloKey);
      this.els.liloBootBtn?.addEventListener('click', onBootBtnClick);
      this.els.cmosReturnBtn?.addEventListener('click', returnToLilo);

      this.countdownTimer = setInterval(() => {
        if (this.countdownPaused || resolved) return;
        this.countdown -= 1;
        if (this.countdown <= 0) {
          const chosen = LILO_ENTRIES[this.selectedIndex] || LILO_ENTRIES[0];
          const fallbackId = chosen.id === 'cmos' ? 'normal' : chosen.id;
          this._onLiloConfirm?.(fallbackId, false);
        } else if (this.els.liloCountdown) {
          this.els.liloCountdown.textContent = `Booting in ${this.countdown}s...`;
        }
      }, 1000);
    });
  }

  /**
   * Enable Space / Esc fast-forward skip controls for Stages 3-4.
   */
  enableSkipControls() {
    const triggerSkip = () => {
      if (this.skipRequested) return;
      this.skipRequested = true;
      this._flushSleeps();
    };

    const onKey = (e) => {
      if (e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        triggerSkip();
      }
    };

    this._activeKeyHandler = onKey;
    window.addEventListener('keydown', onKey);
    this.els.skipBtn?.addEventListener('click', triggerSkip);
  }

  _appendLine(html) {
    if (!this.els.consoleScroll) return;
    const div = document.createElement('div');
    div.className = 'vb-log-line';
    div.innerHTML = html;
    this.els.consoleScroll.appendChild(div);
    this.els.consoleScroll.scrollTop = this.els.consoleScroll.scrollHeight;
  }

  logKernel(message) {
    this._appendLine(escapeHtml(message));
  }

  /**
   * Classic late-90s Red Hat / SysVinit service status row with right-aligned [  OK  ].
   */
  logSysVinit(status, text) {
    if (!this.els.consoleScroll) return;
    const badge =
      status === 'OK'
        ? '[<span class="vb-ok">  OK  </span>]'
        : status === 'WARN'
        ? '[<span class="vb-warn"> WARN </span>]'
        : '[<span class="vb-fail">FAILED</span>]';

    const row = document.createElement('div');
    row.className = 'vb-log-line vb-sysv-row';
    row.innerHTML = `<span class="vb-sysv-text">${escapeHtml(text)}</span><span class="vb-sysv-status">${badge}</span>`;
    this.els.consoleScroll.appendChild(row);
    this.els.consoleScroll.scrollTop = this.els.consoleScroll.scrollHeight;
  }

  /**
   * Live-updating diagnostic row tied to a real BootRunner task.
   * Updates in-place as the task transitions: pending -> running -> ok/warn/fail/skip.
   */
  updateDiagRow(id, { status = 'running', label = '', detail = '', durationMs = null } = {}) {
    if (!this.els.consoleScroll) return;
    let row = this._diagRows.get(id);
    if (!row) {
      row = document.createElement('div');
      row.className = 'vb-log-line vb-sysv-row';
      row.dataset.diagId = id;
      this.els.consoleScroll.appendChild(row);
      this._diagRows.set(id, row);
    }

    const badge =
      status === 'ok'
        ? '[<span class="vb-ok">  OK  </span>]'
        : status === 'warn'
        ? '[<span class="vb-warn"> WARN </span>]'
        : status === 'fail'
        ? '[<span class="vb-fail">FAILED</span>]'
        : status === 'skip'
        ? '[<span class="vb-dim"> SKIP </span>]'
        : '[<span class="vb-purple-bright"> RUN  </span>]';

    const timeTag = typeof durationMs === 'number'
      ? `<span class="vb-dim ml-2">${durationMs}ms</span>`
      : '';
    const detailHtml = detail
      ? `<span class="vb-dim"> · ${escapeHtml(detail)}</span>`
      : '';

    row.innerHTML =
      `<span class="vb-sysv-text">${escapeHtml(label)}${detailHtml}</span>` +
      `<span class="vb-sysv-status whitespace-nowrap">${timeTag} ${badge}</span>`;
    this.els.consoleScroll.scrollTop = this.els.consoleScroll.scrollHeight;
  }

  /**
   * Real progress readout based on actual completed/total BootRunner checks.
   * No fake percentages pulled out of thin air.
   */
  updateProgress(completed, total) {
    if (!total) return;
    if (this.els.stealthBar) {
      const pct = Math.max(12, Math.min(100, Math.round((completed / total) * 100)));
      this.els.stealthBar.style.width = `${pct}%`;
    }
    if (this.els.stealthStatus) {
      this.els.stealthStatus.textContent = `Loading ${completed}/${total}...`;
    }
    if (!this.els.consoleProgress) return;
    const filled = Math.round((completed / total) * 12);
    const bar = '#'.repeat(Math.max(0, Math.min(12, filled))) + '-'.repeat(Math.max(0, 12 - filled));
    this.els.consoleProgress.textContent = `[${bar}] ${completed}/${total}`;
  }

  /**
   * Shows the interactive recovery bar if one or more required boot checks fail.
   * Resolves with 'retry' or 'continue'.
   */
  awaitBootRecovery(failedChecks = []) {
    if (!this.els.consoleRecovery) return Promise.resolve('continue');
    const names = failedChecks.map((f) => f.label).join(', ');
    if (this.els.recoveryMsg) {
      this.els.recoveryMsg.textContent = `Boot halted: ${names || 'required check'} failed.`;
    }
    this.els.consoleRecovery.classList.remove('hidden');
    this.els.consoleRecovery.classList.add('flex');

    return new Promise((resolve) => {
      const cleanup = (choice) => {
        this.els.retryBtn?.removeEventListener('click', onRetry);
        this.els.continueBtn?.removeEventListener('click', onContinue);
        window.removeEventListener('keydown', onKey);
        this.els.consoleRecovery?.classList.add('hidden');
        this.els.consoleRecovery?.classList.remove('flex');
        resolve(choice);
      };
      const onRetry = () => cleanup('retry');
      const onContinue = () => cleanup('continue');
      const onKey = (e) => {
        if (e.key === 'r' || e.key === 'R') { e.preventDefault(); cleanup('retry'); }
        if (e.key === 'c' || e.key === 'C') { e.preventDefault(); cleanup('continue'); }
      };
      this.els.retryBtn?.addEventListener('click', onRetry);
      this.els.continueBtn?.addEventListener('click', onContinue);
      window.addEventListener('keydown', onKey);
    });
  }

  /**
   * Stage 3: Uncompress Linux 2.2 kernel and stream real hardware detection lines,
   * followed by real BootRunner diagnostic rows.
   */
  async startSysVinit({ safeMode = false } = {}) {
    this._diagRows.clear();
    if (this.els.consoleScroll) this.els.consoleScroll.innerHTML = '';
    if (this.els.consoleStatus) {
      this.els.consoleStatus.textContent = safeMode
        ? 'VaultOS Linux 2.2.19-vault (single-user safe mode) · tty1'
        : 'VaultOS Linux 2.2.19-vault · init 2.78 · tty1';
    }

    this._setStage('console');
    this.enableSkipControls();

    const hw = this.hardware || (await probeHardware());
    // Real hardware telemetry only — no more fake 56k modem strings.
    const kernelLines = [
      `<span class="vb-white">VaultOS Linux ${VAULTOS_VERSION} (${isHolidayEnabled() && !safeMode ? 'Cozy December Build' : 'Diagnostic Init'})</span>`,
      `Hardware: ${hw.cpuCores} threads · ${escapeHtml(hw.memoryGb)} · ${escapeHtml(hw.resolution)} @ ${escapeHtml(hw.dpr)}x`,
      `Graphics: ${escapeHtml(hw.gpuRenderer)} (${escapeHtml(hw.gpuVendor)})`,
      `Storage: ${escapeHtml(hw.storageText)} · Network: ${hw.online ? 'Online' : 'Offline'}`,
      `<span class="vb-purple-bright">INIT: Starting real system initialization checks${safeMode ? ' (Safe Mode)' : ''}...</span>`
    ];

    for (const html of kernelLines) {
      this._appendLine(html);
      await this._sleep(35);
    }
  }

  async paceUnit(ms = 60) {
    await this._sleep(ms);
  }

  /**
   * Stage 4: Brief classic TTY1 login & startx, followed by XFree86 CRT sync flicker.
   */
  async showXFree86Handoff(username = 'guest', { safeMode = false } = {}) {
    if (this.skipRequested || this.bootTheme === 'minimal-stealth') return;
    this._setStage('handoff');

    const safeUser = escapeHtml(username || 'guest');
    const bootMotd = escapeHtml(this.bootGreeting || getLoadingQuip('boot'));
    const lines = [
      `<div class="vb-white">VaultOS Linux release ${VAULTOS_VERSION} (Kernel 2.2.19-vault on an i686)</div>`,
      `<div>vaultos login: <span class="vb-purple-bright">${safeUser}</span> <span class="vb-dim">(automatic login on tty1)</span></div>`,
      `<div class="vb-dim">${bootMotd}</div>`,
      `<div>[${safeUser}@vaultos ~]$ <span class="vb-white">${safeMode ? 'startx -- :0 -depth 8 -safemode' : 'startx -- :0 -bpp 24'}</span><span class="vb-cursor-block" aria-hidden="true"></span></div>`
    ];

    if (this.els.handoffLines) {
      this.els.handoffLines.innerHTML = '';
      for (const html of lines) {
        if (this.skipRequested) break;
        const wrap = document.createElement('div');
        wrap.innerHTML = html;
        this.els.handoffLines.appendChild(wrap);
        await this._sleep(135);
      }
    }

    // Brief authentic XFree86 CRT mode-switch flicker before unveiling desktop
    if (!this.skipRequested && !this.reducedMotion && this.root) {
      this.root.classList.add('vb-xsync');
      await this._sleep(260);
    }
  }

  /**
   * Cleanly tear down listeners and remove the boot screen overlay.
   */
  finish() {
    if (this._activeKeyHandler) {
      window.removeEventListener('keydown', this._activeKeyHandler);
      this._activeKeyHandler = null;
    }
    this._flushSleeps();
    this.stage = 'done';

    if (!this.root) return;
    this.root.classList.add('vb-fading');
    const removeDelay = this.reducedMotion ? 16 : 220;
    setTimeout(() => {
      this.root?.remove();
    }, removeDelay);
  }
}

export default BootScreen;
