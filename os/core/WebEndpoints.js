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

// Shared 256-bit handshake key paired with /opt/scramjet/public/assets/notes-ui.js on the VPS.
// Rotate by updating this value identically on both sides.
export const BRIDGE_HANDSHAKE_KEY = 'ed7b91eeebfc44639848e13b9fcab3ba7a905af92b60628e985ce8fd80244009';
export const BRIDGE_CHANNEL = 'cp-reader';
export const BRIDGE_CONTEXT = 'cp-reader-v2';

const WEB_ORIGIN_STORAGE_KEY = 'vault_browser_web_origin_v2';

/**
 * Returns the root entry URL used for the authenticated iframe bridge.
 */
export function getBridgeEntryUrl(origin) {
  return `${resolveWebOrigin(origin)}/`;
}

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
 * Return the alternate web origin for automatic failover when the active origin
 * is unreachable, or null if the session is locked to a single origin.
 */
export function getAlternateWebOrigin(currentOrigin) {
  if (isSecondaryOriginLocked()) return null;
  const resolved = WEB_ORIGINS.includes(currentOrigin) ? currentOrigin : PRIMARY_WEB_ORIGIN;
  const alt = resolved === PRIMARY_WEB_ORIGIN ? SECONDARY_WEB_ORIGIN : PRIMARY_WEB_ORIGIN;
  return alt !== resolved ? alt : null;
}

/**
 * Human-readable label for a rendering origin.
 */
export function getWebOriginLabel(origin) {
  return origin === SECONDARY_WEB_ORIGIN ? 'Secondary' : 'Primary';
}
