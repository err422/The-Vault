/**
 * @fileoverview Lazy-loading AppManifest factory for Vite code splitting.
 * Registers lightweight app metadata synchronously at boot and loads each
 * app's JavaScript + co-located CSS chunk on demand when launched.
 * @module os/core/lazyManifest
 */

/**
 * Create a code-split AppManifest wrapper around a dynamic import loader.
 *
 * @param {Object} meta - Lightweight manifest metadata (id, name, icon, etc.)
 * @param {() => Promise<Object>} loader - Dynamic import returning module with default or AppManifest export
 * @returns {Object} Full AppManifest compatible with AppRegistry & AppPackageManager
 */
export function createLazyManifest(meta, loader) {
  let resolvedManifest = null;
  let pendingPromise = null;
  const activeLoads = new WeakMap();
  const cleanupFns = new WeakMap();

  async function resolveModule() {
    if (resolvedManifest) return resolvedManifest;
    if (!pendingPromise) {
      pendingPromise = Promise.resolve()
        .then(() => loader())
        .then((mod) => {
          const manifest = mod?.default || mod?.AppManifest || mod;
          if (!manifest || typeof manifest.mount !== 'function') {
            throw new Error(`Lazy module for "${meta.id}" did not export a valid mount() function.`);
          }
          resolvedManifest = manifest;
          return manifest;
        })
        .catch((err) => {
          pendingPromise = null;
          throw err;
        });
    }
    return pendingPromise;
  }

  function invokeMount(manifest, containerEl, context) {
    const cleanup = manifest.mount(containerEl, context);
    if (typeof cleanup === 'function') {
      cleanupFns.set(containerEl, cleanup);
    }
    return cleanup;
  }

  return {
    ...meta,
    lazy: true,
    preload: resolveModule,

    async mount(containerEl, context) {
      if (resolvedManifest) {
        return invokeMount(resolvedManifest, containerEl, context);
      }

      const token = Symbol('lazy-mount');
      activeLoads.set(containerEl, token);

      let loaderEl = null;
      if (typeof document !== 'undefined' && containerEl) {
        loaderEl = document.createElement('div');
        loaderEl.className = 'os-window__loader';
        loaderEl.setAttribute('aria-label', `Loading ${meta.name || meta.id}`);
        const spinner = document.createElement('div');
        spinner.className = 'os-window__loader-spinner';
        loaderEl.appendChild(spinner);
        containerEl.replaceChildren(loaderEl);
      }

      const manifest = await resolveModule();

      // Abort mount if the window was closed or remounted while the chunk was downloading.
      if (activeLoads.get(containerEl) !== token) return;
      if (typeof document !== 'undefined' && containerEl && !containerEl.isConnected) return;

      if (loaderEl && loaderEl.parentNode === containerEl) {
        loaderEl.remove();
      }
      return invokeMount(manifest, containerEl, context);
    },

    unmount(containerEl) {
      activeLoads.delete(containerEl);
      const cleanup = cleanupFns.get(containerEl);
      if (typeof cleanup === 'function') {
        cleanupFns.delete(containerEl);
        cleanup();
      }
      if (resolvedManifest && typeof resolvedManifest.unmount === 'function') {
        return resolvedManifest.unmount(containerEl);
      }
    }
  };
}

export default createLazyManifest;
