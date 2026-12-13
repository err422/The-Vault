import soundEngine from '../../core/SoundEngine.js';
import { DEFAULT_PRIVACY, normalizeBannerValue } from '../../services/SocialService.js';
import { createCrownEl, normalizeAvatarId, normalizeAvatarFrame } from '../../ui/IconRegistry.js';

export function clickSfx() {
  try { soundEngine.playClick(); } catch {}
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function createVaultPlusCrown() {
  const crown = el('span', 'vp-crown');
  crown.append(createCrownEl({ size: 12 }), el('span', '', 'Vault+'));
  crown.title = 'Verified Vault+ Member';
  return crown;
}

export function isDraftDirty(draft, savedProfile) {
  if (!draft || !savedProfile) return false;
  if ((draft.displayName || '').trim() !== (savedProfile.displayName || savedProfile.username || '').trim()) return true;
  if ((draft.customStatus || '').trim() !== (savedProfile.customStatus || '').trim()) return true;
  if ((draft.bio || '').trim() !== (savedProfile.bio || '').trim()) return true;
  if (normalizeAvatarId(draft.avatar) !== normalizeAvatarId(savedProfile.avatar)) return true;
  if (normalizeAvatarFrame(draft.avatarFrame) !== normalizeAvatarFrame(savedProfile.avatarFrame)) return true;
  if (normalizeBannerValue(draft.banner) !== normalizeBannerValue(savedProfile.banner)) return true;
  if ((draft.accentColor || '#8b5cf6').toLowerCase() !== (savedProfile.accentColor || '#8b5cf6').toLowerCase()) return true;

  const dp = draft.privacy || DEFAULT_PRIVACY;
  const sp = savedProfile.privacy || DEFAULT_PRIVACY;
  if (dp.profileVisibility !== sp.profileVisibility) return true;
  if (dp.showNowPlaying !== sp.showNowPlaying) return true;
  if (Boolean(dp.allowJoin) !== Boolean(sp.allowJoin)) return true;
  if (Boolean(dp.showSites) !== Boolean(sp.showSites)) return true;

  const dPins = (draft.pinnedItems || []).map(p => p.url).join('|');
  const sPins = (savedProfile.pinnedItems || []).map(p => p.url).join('|');
  if (dPins !== sPins) return true;

  return false;
}
