// VaultAds.js - Central membership-aware advertising gate.
// Monetization is strictly limited to the window-close Adsterra smart link
// for non-Vault+ users. No third-party ad scripts are injected.
(function () {
  let ready = false;
  let adFree = false;
  let membershipRef = null;

  function syncUI() {
    document.body.classList.toggle('vault-plus-active', ready && adFree);
    window.dispatchEvent(new CustomEvent('vaultMembershipChanged', {
      detail: { ready, adFree }
    }));
  }

  function applyMembership(membership, signedIn) {
    adFree = !!signedIn &&
      membership?.plan === 'vault_plus' &&
      membership?.active === true;

    ready = true;
    window.VaultAds.ready = true;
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
    membershipRef.on('value', (snapshot) => {
      applyMembership(snapshot.val(), true);
    }, (error) => {
      console.warn('[VaultAds] Could not watch membership:', error);
    });
  }

  window.VaultAds = {
    ready: false,
    isAdFree: () => ready && adFree,
    canShowAds: () => ready && !adFree,
    refresh: () => {
      const auth = window.AuthCore;
      if (auth?.profileReady) applyMembership(auth.currentMembership, !!auth.currentUser);
    }
  };

  window.addEventListener('authProfileReady', (event) => {
    const detail = event.detail || {};
    watchMembership(detail.user, detail.membership);
  });

  if (window.AuthCore?.profileReady) {
    watchMembership(window.AuthCore.currentUser, window.AuthCore.currentMembership);
  }

  const style = document.createElement('style');
  style.textContent = `
    body.vault-plus-active #bmc-home-button,
    body.vault-plus-active .vault-plus-promo {
      display: none !important;
    }
  `;
  document.head.appendChild(style);
})();
