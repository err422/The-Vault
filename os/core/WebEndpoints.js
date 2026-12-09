/**
 * ============================================================================
 *  WebEndpoints.js — Centralized Web Renderer Endpoint Configuration
 * ============================================================================
 *  Single source of truth for external web rendering origins used by
 *  Vault Browser and embedded Web Apps. Update PRIMARY_WEB_ORIGIN and
 *  SECONDARY_WEB_ORIGIN below to swap server URLs across the entire OS.
 * ============================================================================
 */

export const PRIMARY_WEB_ORIGIN = 'https://proxy.thewebvault.org';
export const SECONDARY_WEB_ORIGIN = 'https://classroom.the-game-vault.men';
export const WEB_ORIGINS = [PRIMARY_WEB_ORIGIN, SECONDARY_WEB_ORIGIN];

const WEB_ORIGIN_STORAGE_KEY = 'vault_browser_web_origin_v2';

/**
 * Returns true when the launcher explicitly locked this session to the
 * secondary web endpoint only.
 */
export function isSecondaryOriginLocked() {
  try {
    return typeof window !== 'undefined' && window.__VAULT_WEB_ENGINE_MODE__ === 'secondary-only';
  } catch {
    return false;
  }
}

/**
 * Returns the list of origins permitted for frame messaging in the current session.
 */
export function getAllowedWebOrigins() {
  return isSecondaryOriginLocked() ? [SECONDARY_WEB_ORIGIN] : WEB_ORIGINS;
}

/**
 * Resolve the active web rendering origin for new tabs or standalone web apps.
 */
export function getDefaultWebOrigin() {
  if (isSecondaryOriginLocked()) return SECONDARY_WEB_ORIGIN;
  try {
    const saved = localStorage.getItem(WEB_ORIGIN_STORAGE_KEY);
    if (WEB_ORIGINS.includes(saved)) return saved;
  } catch {
    // Ignore storage access restrictions
  }
  return PRIMARY_WEB_ORIGIN;
}

/**
 * Resolve a requested origin against the current session policy.
 */
export function resolveWebOrigin(candidate) {
  if (isSecondaryOriginLocked()) return SECONDARY_WEB_ORIGIN;
  return WEB_ORIGINS.includes(candidate) ? candidate : getDefaultWebOrigin();
}

/**
 * Persist the preferred web rendering origin when not locked by the launcher.
 */
export function saveDefaultWebOrigin(origin) {
  if (isSecondaryOriginLocked()) return SECONDARY_WEB_ORIGIN;
  const resolved = WEB_ORIGINS.includes(origin) ? origin : PRIMARY_WEB_ORIGIN;
  try {
    localStorage.setItem(WEB_ORIGIN_STORAGE_KEY, resolved);
  } catch {
    // Ignore storage access restrictions
  }
  return resolved;
}

/**
 * Toggle between primary and secondary web origins (no-op if locked).
 */
export function toggleWebOrigin(currentOrigin) {
  if (isSecondaryOriginLocked()) return SECONDARY_WEB_ORIGIN;
  return currentOrigin === PRIMARY_WEB_ORIGIN ? SECONDARY_WEB_ORIGIN : PRIMARY_WEB_ORIGIN;
}

/**
 * Human-readable label for a rendering origin.
 */
export function getWebOriginLabel(origin) {
  return origin === SECONDARY_WEB_ORIGIN ? 'Secondary' : 'Primary';
}
