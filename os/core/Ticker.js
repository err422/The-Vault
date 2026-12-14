/**
 * @fileoverview Shared visibility-aware clock ticker for VaultOS.
 * Consolidates all 1s / 15s / 60s UI clocks into a single timer that
 * automatically pauses when the tab is hidden and fires immediately on resume.
 * @module os/core/Ticker
 */

class Ticker {
  constructor() {
    this._1s = new Set();
    this._15s = new Set();
    this._60s = new Set();
    this._timer = 0;
    this._tickCount = 0;
    this._lastMinute = -1;

    this._onVisibility = () => {
      if (document.hidden) {
        this._stop();
      } else if (this._hasSubscribers()) {
        this._fire(true);
        this._start();
      }
    };

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', this._onVisibility);
    }
  }

  _hasSubscribers() {
    return this._1s.size > 0 || this._15s.size > 0 || this._60s.size > 0;
  }

  _start() {
    if (this._timer || (typeof document !== 'undefined' && document.hidden)) return;
    if (!this._hasSubscribers()) return;
    this._timer = window.setInterval(() => this._fire(false), 1000);
  }

  _stop() {
    if (this._timer) {
      window.clearInterval(this._timer);
      this._timer = 0;
    }
  }

  _fire(forceAll) {
    const now = Date.now();
    this._tickCount += 1;

    for (const fn of this._1s) {
      try { fn(now); } catch (e) { console.error('[Ticker] 1s listener error:', e); }
    }

    if (forceAll || this._tickCount % 15 === 0) {
      for (const fn of this._15s) {
        try { fn(now); } catch (e) { console.error('[Ticker] 15s listener error:', e); }
      }
    }

    const currentMinute = Math.floor(now / 60000);
    if (forceAll || currentMinute !== this._lastMinute) {
      this._lastMinute = currentMinute;
      for (const fn of this._60s) {
        try { fn(now); } catch (e) { console.error('[Ticker] 60s listener error:', e); }
      }
    }
  }

  _add(bucket, fn) {
    if (typeof fn !== 'function') return () => {};
    bucket.add(fn);
    this._start();
    return () => {
      bucket.delete(fn);
      if (!this._hasSubscribers()) this._stop();
    };
  }

  /** Subscribe to a 1-second tick. Returns unsubscribe function. */
  onSecond(fn) {
    return this._add(this._1s, fn);
  }

  /** Subscribe to a 15-second tick. Returns unsubscribe function. */
  on15s(fn) {
    return this._add(this._15s, fn);
  }

  /** Subscribe to a minute-aligned tick. Returns unsubscribe function. */
  onMinute(fn) {
    return this._add(this._60s, fn);
  }
}

const ticker = new Ticker();
export default ticker;
