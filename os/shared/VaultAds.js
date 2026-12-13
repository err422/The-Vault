/**
 * @fileoverview Central membership-aware advertising gate for Vault+.
 * @module os/shared/VaultAds
 */

import './VaultAds.css';

let ready = false;
let adFree = false;
let membershipRef = null;
let initialized = false;

function syncUI() {
  document.body.classList.toggle('vault-plus-active', ready && adFree);
  window.dispatchEvent(new CustomEvent('vaultMembershipChanged', {
    detail: { ready, adFree }
  }));
}

function applyMembership(membership, signedIn) {
  adFree = Boolean(
    signedIn &&
    membership?.plan === 'vault_plus' &&
    membership?.active === true
  );
  ready = true;
  if (window.VaultAds) window.VaultAds.ready = true;
  syncUI();
}

function watchMembership(user, initialMembership) {
  if (membershipRef) {
    membershipRef.off();
    membershipRef = null;
  }

  if (!user || !window.database) {
    applyMembership(null, false);
    return;
  }

  membershipRef = window.database.ref('users/' + user.uid + '/membership');
  applyMembership(initialMembership, true);
  membershipRef.on(
    'value',
    (snapshot) => applyMembership(snapshot.val(), true),
    (error) => console.warn('[VaultAds] Could not watch membership:', error)
  );
}

export const VaultAds = {
  ready: false,
  isAdFree: () => ready && adFree,
  canShowAds: () => ready && !adFree,
  refresh: () => {
    const auth = window.AuthCore;
    if (auth?.profileReady) {
      applyMembership(auth.currentMembership, Boolean(auth.currentUser));
    }
  }
};

export function initVaultAds() {
  if (initialized || typeof window === 'undefined') return VaultAds;
  initialized = true;
  window.VaultAds = VaultAds;

  window.addEventListener('authProfileReady', (event) => {
    const detail = event.detail || {};
    watchMembership(detail.user, detail.membership);
  });

  if (window.AuthCore?.profileReady) {
    watchMembership(window.AuthCore.currentUser, window.AuthCore.currentMembership);
  }
  return VaultAds;
}

export default VaultAds;
