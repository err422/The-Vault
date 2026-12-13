import store from '../Store.js';
import deviceModeManager from '../DeviceModeManager.js';
import soundEngine from '../SoundEngine.js';

class _Mixin {
  getTouchWorkspaceRect() {
    const vv = window.visualViewport;
    const vw = vv ? Math.round(vv.width) : window.innerWidth;
    const vh = vv ? Math.round(vv.height) : window.innerHeight;
    const cs = getComputedStyle(document.documentElement);
    const parsePx = (v) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : 0;
    };
    const safeTop = parsePx(cs.getPropertyValue('--safe-top'));
    const safeLeft = parsePx(cs.getPropertyValue('--safe-left'));
    const safeRight = parsePx(cs.getPropertyValue('--safe-right'));

    const minStatusH = deviceModeManager.isPhone() ? 30 : 32;
    const statusBarEl = document.querySelector('.vts-statusbar');
    const measuredH = statusBarEl ? Math.round(statusBarEl.getBoundingClientRect().height) : 0;
    const statusH = measuredH > 0 ? measuredH : Math.max(minStatusH, safeTop);
    const vvOffsetTop = vv ? Math.max(0, Math.round(vv.offsetTop)) : 0;

    return {
      x: safeLeft,
      y: statusH + vvOffsetTop,
      width: Math.max(280, vw - safeLeft - safeRight),
      height: Math.max(220, vh - statusH)
    };
  }

  isTouchHomeActive() {
    if (!deviceModeManager.isTouchShell()) return false;
    const wins = this.getAllWindows();
    if (wins.length === 0) return true;
    return Boolean(this._touchHomeActive);
  }

  getTabletLayout() {
    return { ...this._tabletLayout };
  }

  _isVisibleInTabletLayout(instanceId) {
    if (this._touchHomeActive) return false;
    const tl = this._tabletLayout;
    if (tl.slideOverId === instanceId) return true;
    if (tl.mode === 'full') return tl.primaryId === instanceId;
    if (tl.mode === 'split') return tl.primaryId === instanceId || tl.secondaryId === instanceId;
    return false;
  }

  _cleanupClosedFromTouchLayout(closedId) {
    const tl = this._tabletLayout;
    if (tl.slideOverId === closedId) tl.slideOverId = null;

    if (tl.mode === 'split') {
      if (tl.primaryId === closedId) {
        tl.primaryId = tl.secondaryId;
        tl.secondaryId = null;
        tl.mode = tl.primaryId ? 'full' : 'home';
      } else if (tl.secondaryId === closedId) {
        tl.secondaryId = null;
        tl.mode = tl.primaryId ? 'full' : 'home';
      }
    } else if (tl.primaryId === closedId) {
      const remaining = this.getAllWindows()
        .filter((w) => w.instanceId !== closedId && w.instanceId !== tl.slideOverId)
        .sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
      tl.primaryId = remaining[0]?.instanceId || null;
      tl.mode = tl.primaryId ? 'full' : 'home';
    }

    if (this.getAllWindows().length === 0) {
      this._touchHomeActive = true;
      tl.mode = 'home';
      tl.primaryId = null;
      tl.secondaryId = null;
      tl.slideOverId = null;
    }
  }

  goHome() {
    if (!deviceModeManager.isTouchShell()) return;
    this._touchHomeActive = true;
    if (deviceModeManager.isTablet()) {
      this._tabletLayout.mode = 'home';
    }
    this.syncTouchLayout();
    soundEngine.playClick();
  }

  setTabletFull(instanceId) {
    const win = this._getWindow(instanceId);
    if (!win) return;
    this._touchHomeActive = false;
    if (this._tabletLayout.slideOverId === instanceId) {
      this._tabletLayout.slideOverId = null;
    }
    this._tabletLayout.mode = 'full';
    this._tabletLayout.primaryId = instanceId;
    this._tabletLayout.secondaryId = null;
    this.focusWindow(instanceId);
    this.syncTouchLayout();
    soundEngine.playSnap();
  }

  enterSplitView(leftId, rightId, ratio = 0.5) {
    const leftWin = this._getWindow(leftId);
    const rightWin = this._getWindow(rightId);
    if (!leftWin || !rightWin || leftId === rightId) return;
    this._touchHomeActive = false;
    if (this._tabletLayout.slideOverId === leftId || this._tabletLayout.slideOverId === rightId) {
      this._tabletLayout.slideOverId = null;
    }
    this._tabletLayout.mode = 'split';
    this._tabletLayout.primaryId = leftId;
    this._tabletLayout.secondaryId = rightId;
    this._tabletLayout.splitRatio = Math.max(0.34, Math.min(0.66, Number(ratio) || 0.5));
    this.syncTouchLayout();
    soundEngine.playSnap();
  }

  setSplitRatio(ratio) {
    if (this._tabletLayout.mode !== 'split') return;
    this._tabletLayout.splitRatio = Math.max(0.34, Math.min(0.66, Number(ratio) || 0.5));
    this.syncTouchLayout();
  }

  swapSplitView() {
    if (this._tabletLayout.mode !== 'split') return;
    const prevLeft = this._tabletLayout.primaryId;
    this._tabletLayout.primaryId = this._tabletLayout.secondaryId;
    this._tabletLayout.secondaryId = prevLeft;
    this.syncTouchLayout();
    soundEngine.playSnap();
  }

  openSlideOver(instanceId, side = 'right') {
    const win = this._getWindow(instanceId);
    if (!win) return;
    this._touchHomeActive = false;
    // If this window was primary or secondary in Split View, detach it cleanly first
    if (this._tabletLayout.mode === 'split') {
      if (this._tabletLayout.primaryId === instanceId) {
        this._tabletLayout.primaryId = this._tabletLayout.secondaryId;
        this._tabletLayout.secondaryId = null;
        this._tabletLayout.mode = this._tabletLayout.primaryId ? 'full' : 'home';
      } else if (this._tabletLayout.secondaryId === instanceId) {
        this._tabletLayout.secondaryId = null;
        this._tabletLayout.mode = this._tabletLayout.primaryId ? 'full' : 'home';
      }
    } else if (this._tabletLayout.primaryId === instanceId) {
      const other = this.getAllWindows().find((w) => w.instanceId !== instanceId);
      this._tabletLayout.primaryId = other?.instanceId || null;
      this._tabletLayout.mode = other ? 'full' : 'home';
    }
    this._tabletLayout.slideOverId = instanceId;
    this._tabletLayout.slideOverSide = side === 'left' ? 'left' : 'right';
    this.focusWindow(instanceId);
    this.syncTouchLayout();
    soundEngine.playSnap();
  }

  dismissSlideOver() {
    if (!this._tabletLayout.slideOverId) return;
    this._tabletLayout.slideOverId = null;
    if (!this._tabletLayout.primaryId) {
      this._touchHomeActive = true;
      this._tabletLayout.mode = 'home';
    }
    this.syncTouchLayout();
    soundEngine.playClick();
  }

  _handleShellModeChanged(mode, prevMode) {
    if (mode === 'desktop') {
      // Restore desktop window geometry & remove touch layout attributes cleanly
      document.body.classList.remove('vault-touch-app-active', 'vault-tablet-split-active');
      for (const [id, frame] of this._frames) {
        const win = this._getWindow(id);
        if (!frame?.element || !win) continue;
        frame.element.removeAttribute('data-touch-layout');
        frame.element.classList.remove('vault-touch-hidden', 'vault-touch-frame');
        if (win.state === 'minimized') {
          frame.element.style.display = 'none';
        } else {
          frame.element.style.display = '';
          frame.element.style.visibility = 'visible';
          frame.element.style.opacity = '1';
          frame.element.style.pointerEvents = 'auto';
          frame.updateBounds(win.bounds, false);
        }
      }
      this.syncWorkspaceVisibility();
      this._syncMaximizedClass();
      store.emit('touch:layoutChanged', {
        mode: 'desktop',
        homeActive: false,
        tabletLayout: this.getTabletLayout()
      });
      return;
    }

    // Switching into Phone or Tablet mode
    const wins = this.getAllWindows()
      .filter((w) => w.state !== 'minimized')
      .sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));

    if (wins.length > 0) {
      this._touchHomeActive = false;
      if (mode === 'tablet') {
        if (prevMode !== 'tablet' || !this._tabletLayout.primaryId) {
          this._tabletLayout.mode = 'full';
          this._tabletLayout.primaryId = wins[0].instanceId;
          this._tabletLayout.secondaryId = null;
        }
      }
    } else {
      this._touchHomeActive = true;
      this._tabletLayout.mode = 'home';
      this._tabletLayout.primaryId = null;
      this._tabletLayout.secondaryId = null;
      this._tabletLayout.slideOverId = null;
    }

    this._syncMaximizedClass();
    this.syncTouchLayout();
  }

  syncTouchLayout() {
    const mode = deviceModeManager.getMode();
    if (mode === 'desktop') return;

    const wins = this.getAllWindows();
    if (wins.length === 0) {
      this._touchHomeActive = true;
      this._tabletLayout.mode = 'home';
      this._tabletLayout.primaryId = null;
      this._tabletLayout.secondaryId = null;
      this._tabletLayout.slideOverId = null;
    }

    const rect = this.getTouchWorkspaceRect();

    if (mode === 'phone') {
      const sorted = [...wins].sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
      const activeWin = !this._touchHomeActive ? (this.getFocusedWindow() || sorted[0] || null) : null;
      const activeId = activeWin?.instanceId || null;

      for (const [id, frame] of this._frames) {
        if (!frame?.element) continue;
        frame.element.classList.add('vault-touch-frame');
        if (id === activeId) {
          frame.element.classList.remove('vault-touch-hidden');
          frame.element.setAttribute('data-touch-layout', 'phone-full');
          frame.element.style.display = 'flex';
          frame.element.style.visibility = 'visible';
          frame.element.style.opacity = '1';
          frame.element.style.pointerEvents = 'auto';
          frame.setZIndex(220);
          frame.updateBounds(rect, false);
        } else {
          frame.element.classList.add('vault-touch-hidden');
          frame.element.removeAttribute('data-touch-layout');
          frame.element.style.display = 'none';
          frame.element.style.pointerEvents = 'none';
        }
      }

      document.body.classList.toggle('vault-touch-app-active', Boolean(activeId));
      document.body.classList.remove('vault-tablet-split-active');

      store.emit('touch:layoutChanged', {
        mode: 'phone',
        homeActive: !activeId,
        activeId,
        tabletLayout: this.getTabletLayout()
      });
      return;
    }

    // iPadOS (tablet) layout
    const tl = this._tabletLayout;
    if (!this._touchHomeActive) {
      if (tl.primaryId && !this._getWindow(tl.primaryId)) tl.primaryId = null;
      if (tl.secondaryId && !this._getWindow(tl.secondaryId)) tl.secondaryId = null;
      if (tl.slideOverId && !this._getWindow(tl.slideOverId)) tl.slideOverId = null;

      if (!tl.primaryId && !tl.slideOverId) {
        const sorted = [...wins].sort((a, b) => (b.lastFocusedAt || b.zIndex || 0) - (a.lastFocusedAt || a.zIndex || 0));
        if (sorted[0]) {
          tl.primaryId = sorted[0].instanceId;
          tl.mode = 'full';
        } else {
          this._touchHomeActive = true;
          tl.mode = 'home';
        }
      }
      if (tl.mode === 'split' && (!tl.primaryId || !tl.secondaryId)) {
        tl.mode = tl.primaryId ? 'full' : 'home';
      }
    }

    const isSplit = !this._touchHomeActive && tl.mode === 'split' && tl.primaryId && tl.secondaryId;
    const gap = 10;
    const pad = 8;
    const innerW = Math.max(320, rect.width - pad * 2);
    const innerH = Math.max(240, rect.height - pad);
    const leftW = Math.round((innerW - gap) * tl.splitRatio);
    const rightW = innerW - gap - leftW;

    const slideW = Math.min(370, Math.max(300, Math.round(rect.width * 0.38)));
    const slideH = Math.max(260, rect.height - 28);
    const slideX = tl.slideOverSide === 'left'
      ? rect.x + 14
      : rect.x + rect.width - slideW - 14;
    const slideBounds = { x: slideX, y: rect.y + 10, width: slideW, height: slideH };

    let hasVisibleApp = false;
    for (const [id, frame] of this._frames) {
      if (!frame?.element) continue;
      frame.element.classList.add('vault-touch-frame');

      if (!this._touchHomeActive && tl.slideOverId === id) {
        hasVisibleApp = true;
        frame.element.classList.remove('vault-touch-hidden');
        frame.element.setAttribute('data-touch-layout', 'tablet-slideover');
        frame.element.style.display = 'flex';
        frame.element.style.visibility = 'visible';
        frame.element.style.opacity = '1';
        frame.element.style.pointerEvents = 'auto';
        frame.setZIndex(260);
        frame.updateBounds(slideBounds, false);
      } else if (isSplit && id === tl.primaryId) {
        hasVisibleApp = true;
        frame.element.classList.remove('vault-touch-hidden');
        frame.element.setAttribute('data-touch-layout', 'tablet-split-left');
        frame.element.style.display = 'flex';
        frame.element.style.visibility = 'visible';
        frame.element.style.opacity = '1';
        frame.element.style.pointerEvents = 'auto';
        frame.setZIndex(210);
        frame.updateBounds({ x: rect.x + pad, y: rect.y + 4, width: leftW, height: innerH }, false);
      } else if (isSplit && id === tl.secondaryId) {
        hasVisibleApp = true;
        frame.element.classList.remove('vault-touch-hidden');
        frame.element.setAttribute('data-touch-layout', 'tablet-split-right');
        frame.element.style.display = 'flex';
        frame.element.style.visibility = 'visible';
        frame.element.style.opacity = '1';
        frame.element.style.pointerEvents = 'auto';
        frame.setZIndex(210);
        frame.updateBounds({ x: rect.x + pad + leftW + gap, y: rect.y + 4, width: rightW, height: innerH }, false);
      } else if (!this._touchHomeActive && tl.mode === 'full' && id === tl.primaryId) {
        hasVisibleApp = true;
        frame.element.classList.remove('vault-touch-hidden');
        frame.element.setAttribute('data-touch-layout', 'tablet-full');
        frame.element.style.display = 'flex';
        frame.element.style.visibility = 'visible';
        frame.element.style.opacity = '1';
        frame.element.style.pointerEvents = 'auto';
        frame.setZIndex(210);
        frame.updateBounds(rect, false);
      } else {
        frame.element.classList.add('vault-touch-hidden');
        frame.element.removeAttribute('data-touch-layout');
        frame.element.style.display = 'none';
        frame.element.style.pointerEvents = 'none';
      }
    }

    document.body.classList.toggle('vault-touch-app-active', hasVisibleApp);
    document.body.classList.toggle('vault-tablet-split-active', Boolean(isSplit));

    store.emit('touch:layoutChanged', {
      mode: 'tablet',
      homeActive: !hasVisibleApp,
      activeId: tl.primaryId,
      tabletLayout: this.getTabletLayout(),
      splitDividerX: isSplit ? rect.x + pad + leftW + gap / 2 : null,
      workspaceRect: rect
    });
  }
}

export function attachTouchLayout(TargetClass) {
  for (const key of Object.getOwnPropertyNames(_Mixin.prototype)) {
    if (key === 'constructor') continue;
    const desc = Object.getOwnPropertyDescriptor(_Mixin.prototype, key);
    if (desc) Object.defineProperty(TargetClass.prototype, key, desc);
  }
}
