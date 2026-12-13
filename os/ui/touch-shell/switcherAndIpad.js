/**
 * ============================================================================
 *  TouchShell.js — Authentic Phone OS & iPadOS Shell Controller for VaultOS
 * ============================================================================
 *
 *  Active strictly when `data-shell-mode="phone"` or `data-shell-mode="tablet"`.
 *  Desktop mode (`data-shell-mode="desktop"`) remains 100% untouched!
 *
 *  Provides:
 *    - Phone iOS-style Status Bar + Interactive Dynamic Island Pill
 *    - iPadOS Status Bar + Spacious Home Screen + Floating Dock (Pinned | Recent)
 *    - 4-Widget Live Obsidian Deck (Clock, Now Playing, Friends Online, Stats)
 *    - Pull-Down Spotlight Search Overlay (Apps, Settings, VFS Files)
 *    - Home Indicator Bar (Tap/Swipe Up -> Home; Swipe-Up-Hold / Trigger -> Switcher)
 *    - iOS Horizontal Card Switcher (Phone) & Multi-Column Grid Switcher (iPadOS)
 *    - iPadOS Multitasking Popover (Full Screen, Split View 50/50 + Draggable Divider,
 *      Slide Over Left/Right, Close)
 *    - Full Glass Tile Control Center & Notification Shade (top-right / top-left)
 * ============================================================================
 */

import store from '../../core/Store.js';
import appRegistry from '../../core/AppRegistry.js';
import windowManager from '../../core/WindowManager.js';
import settingsManager, { THEMES, ACCENTS } from '../../core/SettingsManager.js';
import deviceModeManager, { SHELL_MODES } from '../../core/DeviceModeManager.js';
import notificationManager from '../../core/NotificationManager.js';
import soundEngine from '../../core/SoundEngine.js';
import musicEngine from '../../core/MusicEngine.js';
import virtualFS from '../../core/VirtualFS.js';
import socialService from '../../services/SocialService.js';
import { createAppIconEl, createUiIconEl, renderIconInto } from '../IconRegistry.js';
import { TouchWidgetDeck } from '../TouchWidgets.js';

import { PHONE_DOCK_IDS, IPAD_DOCK_PINNED_IDS, HOME_APP_ORDER, el } from './constants.js';

class _Mixin {
  _buildHomeIndicator() {
    this._homeBarEl = el('div', 'vts-homebar');

    const pillBtn = el('button', 'vts-homebar-pill-hit');
    pillBtn.type = 'button';
    pillBtn.setAttribute('aria-label', 'Home or swipe up for App Switcher');
    pillBtn.appendChild(el('span', 'vts-homebar-pill'));

    // Subtle right-side switcher trigger (44px hit target) so desktop preview & quick tap both work effortlessly
    const swBtn = el('button', 'vts-homebar-switch');
    swBtn.type = 'button';
    swBtn.setAttribute('aria-label', 'Open App Switcher');
    swBtn.title = 'App Switcher';
    swBtn.appendChild(createUiIconEl('layout', { size: 13 }));
    swBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleSwitcher();
    });

    // Swipe-up gesture handling on Home Indicator
    let startY = 0;
    let startTime = 0;
    let pointerActive = false;

    pillBtn.addEventListener('pointerdown', (e) => {
      startY = e.clientY;
      startTime = Date.now();
      pointerActive = true;
      try { pillBtn.setPointerCapture(e.pointerId); } catch {}
    });

    pillBtn.addEventListener('pointerup', (e) => {
      if (!pointerActive) return;
      pointerActive = false;
      const dy = startY - e.clientY; // positive = dragged up
      const dt = Date.now() - startTime;

      if (this._controlCenterOpen || this._notifShadeOpen || this._spotlightOpen) {
        this.closeAllOverlays();
        return;
      }
      if (this._switcherOpen) {
        this.closeSwitcher();
        return;
      }

      // Swipe up & hold (or drag high > 70px) -> Open App Switcher
      if ((dy > 38 && dt > 220) || dy > 78) {
        this.openSwitcher();
        return;
      }

      // Quick swipe up or tap while in an app -> Go Home (or peek iPad Dock on gentle swipe)
      if (!windowManager.isTouchHomeActive()) {
        if (deviceModeManager.isTablet() && dy > 16 && dy <= 42 && !this._dockEl.classList.contains('is-peeking')) {
          this._peekIpadDock();
          return;
        }
        windowManager.goHome();
      } else if (dy > 24) {
        this.openSwitcher();
      }
    });

    this._homeBarEl.append(pillBtn, swBtn);
    this._root.appendChild(this._homeBarEl);
  }

  _peekIpadDock() {
    if (!this._dockEl) return;
    this._dockEl.classList.add('is-peeking');
    if (this._dockPeekTimer) clearTimeout(this._dockPeekTimer);
    this._dockPeekTimer = setTimeout(() => {
      this._dockEl?.classList.remove('is-peeking');
    }, 4500);
  }

  /* ---------------------------------------------------------------- */
  /*  4. Phone Card App Switcher & iPadOS Grid App Switcher           */
  /* ---------------------------------------------------------------- */

  _buildAppSwitcher() {
    this._switcherEl = el('section', 'vts-switcher');
    this._switcherEl.setAttribute('aria-label', 'App Switcher');
    this._switcherEl.addEventListener('click', (e) => {
      if (e.target === this._switcherEl) this.closeSwitcher();
    });
    this._root.appendChild(this._switcherEl);
  }

  toggleSwitcher() {
    if (this._switcherOpen) this.closeSwitcher();
    else this.openSwitcher();
  }

  openSwitcher() {
    this.closeAllOverlays({ keepSwitcher: true });
    this._switcherOpen = true;
    this._renderSwitcher();
    this._switcherEl.classList.add('open');
    soundEngine.playClick();
  }

  closeSwitcher() {
    this._switcherOpen = false;
    this._switcherEl?.classList.remove('open');
  }

  _renderSwitcher() {
    if (!this._switcherEl) return;
    const wins = windowManager.getAllWindows()
      .sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
    const isTablet = deviceModeManager.isTablet();
    const tl = windowManager.getTabletLayout();

    this._switcherEl.replaceChildren();

    const header = el('div', 'vts-switcher-head');
    header.appendChild(el('span', 'vts-switcher-title', `${wins.length} Open ${wins.length === 1 ? 'App' : 'Apps'}`));

    const actions = el('div', 'vts-switcher-head-actions');
    if (wins.length > 0) {
      const clearBtn = el('button', 'vts-chip-btn', 'Clear All');
      clearBtn.type = 'button';
      clearBtn.addEventListener('click', () => {
        for (const w of [...wins]) windowManager.closeWindow(w.instanceId);
        this.closeSwitcher();
      });
      actions.appendChild(clearBtn);
    }
    const doneBtn = el('button', 'vts-chip-btn primary', 'Home');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', () => {
      this.closeSwitcher();
      windowManager.goHome();
    });
    actions.appendChild(doneBtn);
    header.appendChild(actions);

    const deck = el('div', isTablet ? 'vts-switcher-grid' : 'vts-switcher-deck');

    if (wins.length === 0) {
      const empty = el('div', 'vts-switcher-empty');
      empty.append(
        createUiIconEl('layout', { size: 32 }),
        el('div', 'vts-switcher-empty-title', 'No open apps'),
        el('div', 'vts-switcher-empty-sub', 'Launch any app from the Home Screen to multitask.')
      );
      deck.appendChild(empty);
    } else {
      for (const win of wins) {
        const card = el('article', `vts-sw-card${win.isFocused ? ' is-focused' : ''}`);

        const top = el('div', 'vts-sw-card-head');
        const ident = el('div', 'vts-sw-card-ident');
        ident.append(
          createAppIconEl(win.icon || win.appId, { size: 22, variant: 'tile' }),
          el('span', 'vts-sw-card-title', win.title || win.appId)
        );

        const closeBtn = el('button', 'vts-sw-close');
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', `Close ${win.title}`);
        closeBtn.appendChild(createUiIconEl('close', { size: 14 }));
        closeBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          windowManager.closeWindow(win.instanceId);
          this._renderSwitcher();
        });
        top.append(ident, closeBtn);

        const preview = el('div', 'vts-sw-preview');
        preview.appendChild(createAppIconEl(win.icon || win.appId, { size: 54, variant: 'tile' }));
        if (win.subtitle) {
          preview.appendChild(el('div', 'vts-sw-preview-sub', win.subtitle));
        }

        // iPadOS badge & quick Split / Slide Over actions on each card
        if (isTablet) {
          let roleText = 'Active Window';
          if (tl.slideOverId === win.instanceId) roleText = 'Slide Over';
          else if (tl.mode === 'split' && (tl.primaryId === win.instanceId || tl.secondaryId === win.instanceId)) {
            roleText = 'In Split View';
          }
          preview.appendChild(el('div', 'vts-sw-role', roleText));
        }

        // Swipe up on a Phone card to dismiss/close it
        let cardStartY = 0;
        card.addEventListener('pointerdown', (e) => {
          cardStartY = e.clientY;
        });
        card.addEventListener('pointerup', (e) => {
          const dy = cardStartY - e.clientY;
          if (!isTablet && dy > 75) {
            windowManager.closeWindow(win.instanceId);
            this._renderSwitcher();
          }
        });

        card.addEventListener('click', () => {
          this.closeSwitcher();
          windowManager.focusWindow(win.instanceId);
        });

        card.append(top, preview);
        deck.appendChild(card);
      }
    }

    this._switcherEl.append(header, deck);
  }

  /* ---------------------------------------------------------------- */
  /*  5. iPadOS Split View Divider & Multitasking Popover (•••)       */
  /* ---------------------------------------------------------------- */

  _buildSplitDivider() {
    this._splitDividerEl = el('div', 'vts-split-divider');
    this._splitDividerEl.setAttribute('role', 'separator');
    this._splitDividerEl.setAttribute('aria-orientation', 'vertical');
    this._splitDividerEl.setAttribute('aria-label', 'Resize Split View');
    this._splitDividerEl.appendChild(el('span', 'vts-split-handle'));

    let dragging = false;
    this._splitDividerEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      document.body.classList.add('is-dragging-window');
      try { this._splitDividerEl.setPointerCapture(e.pointerId); } catch {}
    });

    this._splitDividerEl.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const rect = windowManager.getTouchWorkspaceRect();
      const ratio = (e.clientX - rect.x) / Math.max(1, rect.width);
      windowManager.setSplitRatio(ratio);
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      document.body.classList.remove('is-dragging-window');
    };
    this._splitDividerEl.addEventListener('pointerup', endDrag);
    this._splitDividerEl.addEventListener('pointercancel', endDrag);

    this._root.appendChild(this._splitDividerEl);
  }

  _buildIpadMenu() {
    this._ipadMenuEl = el('div', 'vts-ipad-menu');
    this._ipadMenuEl.setAttribute('role', 'dialog');
    this._ipadMenuEl.setAttribute('aria-label', 'iPadOS Multitasking Options');
    this._root.appendChild(this._ipadMenuEl);

    document.addEventListener('pointerdown', (e) => {
      if (this._ipadMenuState && !this._ipadMenuEl.contains(e.target) && !e.target.closest('.vault-ipad-pill-btn')) {
        this._closeIpadMenu();
      }
    });
  }

  _openIpadMenu(instanceId, anchorEl) {
    if (this._ipadMenuState?.instanceId === instanceId) {
      this._closeIpadMenu();
      return;
    }
    this._ipadMenuState = { instanceId, pickingSplit: false };
    this._renderIpadMenu(anchorEl);
  }

  _closeIpadMenu() {
    this._ipadMenuState = null;
    this._ipadMenuEl?.classList.remove('open');
  }

  _renderIpadMenu(anchorEl) {
    if (!this._ipadMenuState || !this._ipadMenuEl) return;
    const { instanceId, pickingSplit } = this._ipadMenuState;
    const tl = windowManager.getTabletLayout();
    const isSlide = tl.slideOverId === instanceId;
    const isSplit = tl.mode === 'split' && (tl.primaryId === instanceId || tl.secondaryId === instanceId);

    this._ipadMenuEl.replaceChildren();

    if (!pickingSplit) {
      const row = el('div', 'vts-ipad-menu-row');

      const makeBtn = (label, icon, active, onClick) => {
        const b = el('button', `vts-ipad-menu-btn${active ? ' active' : ''}`);
        b.type = 'button';
        b.append(createUiIconEl(icon, { size: 17 }), el('span', '', label));
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          onClick();
        });
        return b;
      };

      row.append(
        makeBtn('Full Screen', 'maximize', tl.mode === 'full' && tl.primaryId === instanceId && !isSlide, () => {
          windowManager.setTabletFull(instanceId);
          this._closeIpadMenu();
        }),
        makeBtn('Split View', 'layout', isSplit, () => {
          this._ipadMenuState.pickingSplit = true;
          this._renderIpadMenu(anchorEl);
        }),
        makeBtn(isSlide ? 'Hide Slide' : 'Slide Over', 'external', isSlide, () => {
          if (isSlide) windowManager.dismissSlideOver();
          else windowManager.openSlideOver(instanceId, 'right');
          this._closeIpadMenu();
        }),
        makeBtn('Close', 'close', false, () => {
          windowManager.closeWindow(instanceId);
          this._closeIpadMenu();
        })
      );

      this._ipadMenuEl.appendChild(row);

      if (isSplit) {
        const extra = el('div', 'vts-ipad-menu-extra');
        const swapBtn = el('button', 'vts-chip-btn', 'Swap Left / Right');
        swapBtn.type = 'button';
        swapBtn.addEventListener('click', () => {
          windowManager.swapSplitView();
          this._closeIpadMenu();
        });
        extra.appendChild(swapBtn);
        this._ipadMenuEl.appendChild(extra);
      } else if (isSlide) {
        const extra = el('div', 'vts-ipad-menu-extra');
        const nextSide = tl.slideOverSide === 'right' ? 'left' : 'right';
        const sideBtn = el('button', 'vts-chip-btn', `Dock Slide Over ${nextSide === 'left' ? 'Left' : 'Right'}`);
        sideBtn.type = 'button';
        sideBtn.addEventListener('click', () => {
          windowManager.openSlideOver(instanceId, nextSide);
          this._closeIpadMenu();
        });
        extra.appendChild(sideBtn);
        this._ipadMenuEl.appendChild(extra);
      }
    } else {
      // Split View second app picker
      const head = el('div', 'vts-ipad-split-head');
      head.appendChild(el('span', '', 'Choose app for Split View'));
      const backBtn = el('button', 'vts-chip-btn', 'Back');
      backBtn.type = 'button';
      backBtn.addEventListener('click', () => {
        this._ipadMenuState.pickingSplit = false;
        this._renderIpadMenu(anchorEl);
      });
      head.appendChild(backBtn);

      const list = el('div', 'vts-ipad-split-grid');
      const openOthers = windowManager.getAllWindows().filter((w) => w.instanceId !== instanceId);
      const seenAppIds = new Set();

      for (const w of openOthers) {
        seenAppIds.add(w.appId);
        const item = el('button', 'vts-ipad-split-item');
        item.type = 'button';
        item.append(
          createAppIconEl(w.icon || w.appId, { size: 30, variant: 'tile' }),
          el('span', '', w.title || w.appId)
        );
        item.addEventListener('click', () => {
          windowManager.enterSplitView(instanceId, w.instanceId, 0.5);
          this._closeIpadMenu();
        });
        list.appendChild(item);
      }

      for (const app of this._getHomeApps().slice(0, 9)) {
        if (seenAppIds.has(app.id)) continue;
        const item = el('button', 'vts-ipad-split-item');
        item.type = 'button';
        item.append(
          createAppIconEl(app.icon || app.id, { size: 30, variant: 'tile' }),
          el('span', '', app.name || app.id)
        );
        item.addEventListener('click', () => {
          const newId = appRegistry.launch(app.id);
          if (newId && newId !== instanceId) {
            windowManager.enterSplitView(instanceId, newId, 0.5);
          }
          this._closeIpadMenu();
        });
        list.appendChild(item);
      }

      this._ipadMenuEl.append(head, list);
    }

    this._ipadMenuEl.classList.add('open');
    if (anchorEl) {
      const r = anchorEl.getBoundingClientRect();
      const menuW = this._ipadMenuEl.offsetWidth || 310;
      const left = Math.max(12, Math.min(window.innerWidth - menuW - 12, r.left + r.width / 2 - menuW / 2));
      this._ipadMenuEl.style.left = `${Math.round(left)}px`;
      this._ipadMenuEl.style.top = `${Math.round(r.bottom + 8)}px`;
    }
  }

  /* ---------------------------------------------------------------- */
  /*  6. Glass Tile Control Center (Phone & iPadOS)                   */
  /* ---------------------------------------------------------------- */

}

export function attachSwitcherAndIpad(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    Object.defineProperty(TargetClass.prototype, key, Object.getOwnPropertyDescriptor(_Mixin.prototype, key));
  }
}
