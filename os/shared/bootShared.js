/**
 * @fileoverview Deterministic bootstrapper for VaultOS shared runtime services
 * (Firebase, VisitTracker, AuthCore, VaultAds, Stars, and AuthUI).
 * Replaces legacy blocking <script src="JS/Shared/..."> tags in index.html.
 * @module os/shared/bootShared
 */

import { initFirebase } from './FirebaseConfig.js';
import { initVisitTracker } from './VisitTracker.js';
import { initAuthCore } from './auth/AuthCore.js';
import { initVaultAds } from './VaultAds.js';
import { bootStars } from './Stars.js';
import { initAuthUI } from './auth/AuthUI.js';

let _booted = false;

export function bootSharedServices() {
  if (_booted) return;
  _booted = true;

  initFirebase();
  initVisitTracker();
  initAuthCore();
  initVaultAds();
  initAuthUI();
  bootStars();
}

export default bootSharedServices;
