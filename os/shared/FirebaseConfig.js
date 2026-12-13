/**
 * @fileoverview Firebase initialization module for VaultOS.
 * Uses the Firebase compat SDK loaded in index.html and exposes
 * window.auth / window.database for backward compatibility.
 *
 * @module os/shared/FirebaseConfig
 */

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAukwEW-0tGsjsgHSuatFQwc2-2u-RiXm8',
  authDomain: 'the-vault-server.firebaseapp.com',
  databaseURL: 'https://the-vault-server-default-rtdb.firebaseio.com',
  projectId: 'the-vault-server',
  storageBucket: 'the-vault-server.firebasestorage.app',
  messagingSenderId: '335810962420',
  appId: '1:335810962420:web:5d71b0c7e7625fb0e4cfa1',
  measurementId: 'G-QG96FRFH0C'
};

export function initFirebase() {
  if (typeof window === 'undefined' || window.firebaseInitialized) {
    return {
      auth: typeof window !== 'undefined' ? window.auth || null : null,
      database: typeof window !== 'undefined' ? window.database || null : null
    };
  }

  const fb = window.firebase;
  if (!fb) {
    console.warn('[FirebaseConfig] Firebase SDK not loaded on window.');
    return { auth: null, database: null };
  }

  try {
    if (!fb.apps.length) {
      fb.initializeApp(FIREBASE_CONFIG);
    }

    window.auth = fb.auth();
    window.database = fb.database();

    window.auth.setPersistence(fb.auth.Auth.Persistence.LOCAL).catch((error) => {
      console.error('[FirebaseConfig] Persistence error:', error);
    });

    window.firebaseInitialized = true;
    return { auth: window.auth, database: window.database };
  } catch (error) {
    console.error('[FirebaseConfig] Initialization error:', error);
    return { auth: null, database: null };
  }
}

export default { initFirebase };
