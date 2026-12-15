import { normalizeAvatarId, normalizeAvatarFrame } from '../../ui/IconRegistry.js';
import {
  DEFAULT_PRIVACY,
  VALID_ACCENTS,
  normalizeBannerValue,
  isSafeHttpUrl,
  sanitizeFirebaseKey,
  getCurrentWeekKey,
  formatDuration
} from './profilePresets.js';

export function normalizeProfile(raw, uid, fallbackUsername = '') {
  const data = raw && typeof raw === 'object' ? raw : {};
  const priv = data.privacy && typeof data.privacy === 'object' ? data.privacy : {};
  const stats = data.stats && typeof data.stats === 'object' ? data.stats : {};
  const rewardsRaw = data.rewards && typeof data.rewards === 'object' ? data.rewards : {};
  const tagsRaw = Array.isArray(data.tags)
    ? data.tags
    : (data.tags && typeof data.tags === 'object' ? Object.values(data.tags) : []);
  const tags = tagsRaw
    .filter((t) => typeof t === 'string' && t.trim())
    .map((t) => t.trim().slice(0, 24))
    .slice(0, 3);
  const crewTag = typeof data.crewTag === 'string'
    ? data.crewTag.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 4)
    : '';
  const pinnedRaw = Array.isArray(data.pinnedItems)
    ? data.pinnedItems
    : (data.pinnedItems && typeof data.pinnedItems === 'object' ? Object.values(data.pinnedItems) : []);

  const pinnedItems = pinnedRaw
    .filter(item => item && typeof item === 'object' && typeof item.title === 'string' && isSafeHttpUrl(item.url))
    .slice(0, 3)
    .map(item => ({
      key: sanitizeFirebaseKey(item.key || item.title),
      title: String(item.title).trim().slice(0, 80),
      url: String(item.url).trim(),
      type: item.type === 'site' ? 'site' : 'game'
    }));

  const currentWeek = getCurrentWeekKey();
  const weeklySeconds = stats.weekKey === currentWeek ? Math.max(0, Number(stats.weeklySeconds) || 0) : 0;

  return {
    uid,
    username: (typeof data.username === 'string' && data.username.trim())
      ? data.username.trim().slice(0, 30)
      : (fallbackUsername || 'user'),
    displayName: (typeof data.displayName === 'string' && data.displayName.trim())
      ? data.displayName.trim().slice(0, 40)
      : ((typeof data.username === 'string' && data.username.trim()) || fallbackUsername || 'Vault User'),
    avatar: normalizeAvatarId(data.avatar),
    avatarFrame: normalizeAvatarFrame(data.avatarFrame),
    banner: normalizeBannerValue(data.banner),
    accentColor: (typeof data.accentColor === 'string' && VALID_ACCENTS.has(data.accentColor.toLowerCase()))
      ? data.accentColor.toLowerCase()
      : '#8b5cf6',
    nameColor: typeof data.nameColor === 'string' && data.nameColor.trim() ? data.nameColor.trim().slice(0, 32) : 'default',
    title: typeof data.title === 'string' && data.title.trim() ? data.title.trim().slice(0, 36) : 'none',
    tags,
    crewTag,
    cardEffect: typeof data.cardEffect === 'string' && data.cardEffect.trim() ? data.cardEffect.trim().slice(0, 32) : 'none',
    bio: typeof data.bio === 'string' ? data.bio.slice(0, 160) : '',
    customStatus: typeof data.customStatus === 'string' ? data.customStatus.slice(0, 60) : '',
    privacy: {
      profileVisibility: priv.profileVisibility === 'public' ? 'public' : 'friends',
      showNowPlaying: ['friends', 'everyone', 'hidden'].includes(priv.showNowPlaying) ? priv.showNowPlaying : 'friends',
      allowJoin: typeof priv.allowJoin === 'boolean' ? priv.allowJoin : true,
      showSites: typeof priv.showSites === 'boolean' ? priv.showSites : true,
      showOnLeaderboard: typeof priv.showOnLeaderboard === 'boolean' ? priv.showOnLeaderboard : true
    },
    pinnedItems,
    stats: {
      totalSeconds: Math.max(0, Number(stats.totalSeconds) || 0),
      weeklySeconds,
      weekKey: typeof stats.weekKey === 'string' ? stats.weekKey : currentWeek,
      xp: Math.max(0, Math.floor(Number(stats.xp) || 0)),
      rebirths: Math.max(0, Math.min(99, Math.floor(Number(stats.rebirths) || 0))),
      currentStreak: Math.max(0, Number(stats.currentStreak) || 0),
      longestStreak: Math.max(0, Number(stats.longestStreak) || 0),
      lastActiveDate: typeof stats.lastActiveDate === 'string' ? stats.lastActiveDate : '',
      games: stats.games && typeof stats.games === 'object' ? stats.games : {},
      sites: stats.sites && typeof stats.sites === 'object' ? stats.sites : {}
    },
    rewards: {
      champWins: Math.max(0, Math.floor(Number(rewardsRaw.champWins) || 0)),
      top5Finishes: Math.max(0, Math.floor(Number(rewardsRaw.top5Finishes) || 0)),
      top10Finishes: Math.max(0, Math.floor(Number(rewardsRaw.top10Finishes) || 0)),
      lastReigningWeek: typeof rewardsRaw.lastReigningWeek === 'string' ? rewardsRaw.lastReigningWeek.slice(0, 16) : '',
      claimedWeeks: rewardsRaw.claimedWeeks && typeof rewardsRaw.claimedWeeks === 'object' ? rewardsRaw.claimedWeeks : {}
    },
    updatedAt: Number(data.updatedAt) || 0
  };
}

/**
 * Deterministic badge & milestone computation derived strictly from tracked stats,
 * friend count, and verified Vault+ membership status.
 */
export function computeBadges(profile, friendsCount = 0, isVaultPlus = false) {
  const stats = profile?.stats || {};
  const totalSec = Math.max(0, Number(stats.totalSeconds) || 0);
  const longestStreak = Math.max(0, Number(stats.longestStreak) || 0);
  const currentStreak = Math.max(0, Number(stats.currentStreak) || 0);
  const bestStreak = Math.max(longestStreak, currentStreak);
  const gamesCount = Object.keys(stats.games || {}).length;
  const sitesCount = Object.keys(stats.sites || {}).length;
  const uniqueCount = gamesCount + sitesCount;

  const pct = (val, target) => Math.min(100, Math.round((val / target) * 100));

  return [
    {
      id: 'first-session',
      name: 'First Steps',
      icon: 'rocket',
      description: 'Log 5 minutes of active time in The Vault',
      earned: totalSec >= 300,
      progressPct: pct(totalSec, 300),
      progressText: totalSec >= 300 ? 'Unlocked' : `${formatDuration(totalSec)} / 5m`
    },
    {
      id: 'hour-club',
      name: 'Hour Club',
      icon: 'clock',
      description: 'Reach 1 hour of total active time',
      earned: totalSec >= 3600,
      progressPct: pct(totalSec, 3600),
      progressText: totalSec >= 3600 ? 'Unlocked' : `${formatDuration(totalSec)} / 1h`
    },
    {
      id: 'dedicated-10h',
      name: 'Dedicated Member',
      icon: 'target',
      description: 'Reach 10 hours of active time',
      earned: totalSec >= 36000,
      progressPct: pct(totalSec, 36000),
      progressText: totalSec >= 36000 ? 'Unlocked' : `${formatDuration(totalSec)} / 10h`
    },
    {
      id: 'legend-50h',
      name: 'Vault Legend',
      icon: 'trophy',
      description: 'Log 50 hours of active time',
      earned: totalSec >= 180000,
      progressPct: pct(totalSec, 180000),
      progressText: totalSec >= 180000 ? 'Unlocked' : `${formatDuration(totalSec)} / 50h`
    },
    {
      id: 'streak-3',
      name: 'On a Roll',
      icon: 'flame',
      description: 'Keep a 3-day active streak',
      earned: bestStreak >= 3,
      progressPct: pct(bestStreak, 3),
      progressText: bestStreak >= 3 ? `Best: ${bestStreak}d` : `${bestStreak} / 3 days`
    },
    {
      id: 'streak-7',
      name: 'Weekly Flame',
      icon: 'bolt',
      description: 'Maintain a 7-day active streak',
      earned: bestStreak >= 7,
      progressPct: pct(bestStreak, 7),
      progressText: bestStreak >= 7 ? `Best: ${bestStreak}d` : `${bestStreak} / 7 days`
    },
    {
      id: 'explorer-5',
      name: 'Explorer',
      icon: 'compass',
      description: 'Play or visit 5 unique games & sites',
      earned: uniqueCount >= 5,
      progressPct: pct(uniqueCount, 5),
      progressText: uniqueCount >= 5 ? `${uniqueCount} explored` : `${uniqueCount} / 5 titles`
    },
    {
      id: 'squad-up',
      name: 'Squad Up',
      icon: 'handshake',
      description: 'Connect with 3 mutual friends',
      earned: friendsCount >= 3,
      progressPct: pct(friendsCount, 3),
      progressText: friendsCount >= 3 ? `${friendsCount} friends` : `${friendsCount} / 3 friends`
    },
    {
      id: 'vault-plus',
      name: 'Vault+ Crown',
      icon: 'crown-gold',
      description: 'Verified Vault+ supporter badge',
      earned: !!isVaultPlus,
      progressPct: isVaultPlus ? 100 : 0,
      progressText: isVaultPlus ? 'Verified Active' : 'Vault+ Exclusive',
      isGold: true
    }
  ];
}

