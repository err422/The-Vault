/**
 * @fileoverview Site visit counter backed by Firebase Realtime Database.
 * @module os/shared/VisitTracker
 */

function updateVisitDisplay(count) {
  const display = document.getElementById('visit-count');
  if (display) {
    display.textContent = 'Total visits: ' + count;
  }
}

export function recordVaultVisit() {
  const db = typeof window !== 'undefined' ? window.database : null;
  if (!db) {
    console.warn('[VisitTracker] Firebase database is not available.');
    return;
  }

  const visitsRef = db.ref('siteStats/visits');
  visitsRef
    .transaction((currentVisits) => {
      const count = Number(currentVisits);
      return Number.isFinite(count) ? count + 1 : 1;
    })
    .then((result) => {
      if (result.committed) {
        window.vaultVisitCount = result.snapshot.val();
        updateVisitDisplay(window.vaultVisitCount);
        console.log('[VisitTracker] Visit recorded. Total:', window.vaultVisitCount);
      }
    })
    .catch((error) => {
      console.warn('[VisitTracker] Could not record visit:', error?.message || error);
    });
}

export function initVisitTracker() {
  if (typeof window === 'undefined') return;
  window.recordVaultVisit = recordVaultVisit;
  if (window.database) {
    recordVaultVisit();
  } else {
    window.addEventListener('load', recordVaultVisit, { once: true });
  }
}

export default { initVisitTracker, recordVaultVisit };
