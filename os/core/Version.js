/**
 * ============================================================================
 *  Version.js — Single Source of Truth for VaultOS Semantic Versioning
 * ============================================================================
 *  Semantic Versioning Convention (MAJOR.MINOR.PATCH):
 *    - MAJOR (X.0.0): Massive architectural overhauls / full redesigns
 *    - MINOR (3.X.0): Big feature updates, new apps, major system overhauls
 *    - PATCH (3.8.X): Bug fixes, small patches, copy or UI tweaks
 *
 *  Every OS surface (Kernel, About, Terminal, BootScreen, LoadingQuips,
 *  AppPackageManager, Settings) imports from this file so build versions
 *  never drift out of sync.
 * ============================================================================
 * @module os/core/Version
 */

export const VAULTOS_VERSION = '3.8.2';
export const VAULTOS_VERSION_LABEL = `VaultOS ${VAULTOS_VERSION}`;
export const VAULTOS_RELEASE_DATE = 'December 2026';

/**
 * Onboarding schema version stored per device bucket (`desktop` / `mobile`)
 * under `users/{uid}/webos/onboarding`. Bump only when a major UI overhaul
 * warrants showing the onboarding flow again.
 */
export const ONBOARDING_VERSION = 2;

/**
 * Browser Guide schema version stored under `users/{uid}/webos/onboarding/browserGuide`.
 */
export const BROWSER_GUIDE_VERSION = 1;

export default {
  VAULTOS_VERSION,
  VAULTOS_VERSION_LABEL,
  VAULTOS_RELEASE_DATE,
  ONBOARDING_VERSION,
  BROWSER_GUIDE_VERSION
};
