/**
 * @fileoverview Pure authentication validation, handle sanitization,
 * password strength scoring, and Firebase auth error formatting.
 * @module os/shared/auth/authValidation
 */

export const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,20}$/;

export function formatAuthError(error) {
  const code = error?.code || '';
  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Incorrect email or password. Please try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Password must be at least 10 characters long.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was cancelled.';
    case 'auth/cancelled-popup-request':
      return 'Sign-in popup was superseded. Please try again.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in is not enabled yet in Firebase Authentication.';
    case 'auth/unauthorized-domain':
      return 'This domain is not authorized for Google sign-in in Firebase Console.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection and try again.';
    default:
      return error?.message || 'Authentication failed. Please try again.';
  }
}

export function sanitizeHandleBase(raw) {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 15);
  if (cleaned.length >= 3) return cleaned;
  return ('user_' + cleaned).replace(/_+$/g, '').padEnd(4, '0').slice(0, 15);
}

export function deriveFallbackUsername(user, existingData) {
  const candidate =
    existingData?.username ||
    existingData?.displayName ||
    user?.displayName ||
    (user?.email ? user.email.split('@')[0] : '') ||
    'vault_user';
  return String(candidate).trim().slice(0, 20) || 'vault_user';
}

export function validateUsername(username) {
  const trimmed = String(username || '').trim();
  if (!trimmed) return 'Username is required.';
  if (trimmed.length < 3 || trimmed.length > 20) {
    return 'Username must be between 3 and 20 characters.';
  }
  if (!USERNAME_REGEX.test(trimmed)) {
    return 'Username can only contain letters, numbers, and underscores.';
  }
  return null;
}

export function validateEmail(email) {
  const trimmed = String(email || '').trim();
  if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

export function evaluatePasswordStrength(pw) {
  if (!pw) return { score: 0, label: 'Minimum 10 characters', color: 'rgba(255,255,255,0.52)' };
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (pw.length >= 14) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) || /[^a-zA-Z0-9]/.test(pw)) score += 1;

  if (pw.length < 10) {
    const left = 10 - pw.length;
    return {
      score: 1,
      label: `${left} more character${left === 1 ? '' : 's'} needed`,
      color: '#fca5a5'
    };
  }
  if (score <= 2) return { score: 2, label: 'Fair — add numbers or caps', color: '#fcd34d' };
  if (score === 3) return { score: 3, label: 'Good password', color: '#7dd3fc' };
  return { score: 4, label: 'Vault-grade strong password', color: '#6ee7b7' };
}
