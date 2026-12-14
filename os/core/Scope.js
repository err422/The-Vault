/**
 * @fileoverview Lifecycle cleanup scope backed by AbortController.
 * Tracks DOM event listeners, timers, rAF handles, observers, and arbitrary
 * cleanup callbacks so closing a window or unmounting a component releases
 * everything in one call.
 * @module os/core/Scope
 */

export function createScope() {
  const ac = new AbortController();
  const cleanups = new Set();
  let disposed = false;

  const scope = {
    get signal() {
      return ac.signal;
    },

    get disposed() {
      return disposed;
    },

    /** Attach a DOM/EventTarget listener that auto-removes on dispose(). */
    on(target, type, handler, opts) {
      if (disposed || !target?.addEventListener) return () => {};
      const options = typeof opts === 'boolean'
        ? { capture: opts, signal: ac.signal }
        : { ...(opts || {}), signal: ac.signal };
      target.addEventListener(type, handler, options);
      return () => target.removeEventListener(type, handler, options);
    },

    /** Register a setInterval that auto-clears on dispose(). */
    interval(fn, ms) {
      if (disposed) return 0;
      const id = window.setInterval(fn, ms);
      const stop = () => window.clearInterval(id);
      cleanups.add(stop);
      return id;
    },

    /** Register a setTimeout that auto-clears on dispose(). */
    timeout(fn, ms) {
      if (disposed) return 0;
      let id = 0;
      const stop = () => window.clearTimeout(id);
      id = window.setTimeout(() => {
        cleanups.delete(stop);
        if (!disposed) fn();
      }, ms);
      cleanups.add(stop);
      return id;
    },

    /** Register an arbitrary unsubscribe / cleanup callback. */
    add(fn) {
      if (typeof fn !== 'function') return () => {};
      if (disposed) {
        try { fn(); } catch {}
        return () => {};
      }
      cleanups.add(fn);
      return () => cleanups.delete(fn);
    },

    /** Register a ResizeObserver / MutationObserver / IntersectionObserver. */
    observe(observer) {
      if (!observer?.disconnect) return observer;
      scope.add(() => observer.disconnect());
      return observer;
    },

    /** Abort all listeners and run all registered cleanups once. */
    dispose() {
      if (disposed) return;
      disposed = true;
      ac.abort();
      for (const fn of cleanups) {
        try { fn(); } catch {}
      }
      cleanups.clear();
    },
  };

  return scope;
}

export default createScope;
