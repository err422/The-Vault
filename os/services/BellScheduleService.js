/**
 * @fileoverview Customizable Bell Schedule service for Vault Browser extension.
 * Handles presets, local persistence, schedule validation, live countdown evaluation,
 * shareable import codes, and Firebase Realtime Database community directory sync.
 *
 * @module os/services/BellScheduleService
 */

const STORAGE_SCHEDULE_KEY = 'vaultos_bell_schedule_v2';
const STORAGE_OVERRIDE_KEY = 'vaultos_bell_day_override_v2';
const STORAGE_REMINDER_KEY = 'vaultos_bell_reminder_v1';

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function createEthsPreset() {
  return {
    id: 'preset-eths',
    shareCode: 'ETHS-0001',
    schoolName: 'Evanston Township High School',
    location: 'Evanston, IL',
    weekdayMap: {
      1: 'monday',
      2: 'orange',
      3: 'blue',
      4: 'orange',
      5: 'blue'
    },
    dayTypes: {
      monday: {
        label: 'Wildkit Monday',
        periods: [
          { name: 'Early Bird', start: '07:10', end: '07:50' },
          { name: 'AM Support', start: '08:00', end: '08:25' },
          { name: 'Block 1', start: '08:30', end: '09:03' },
          { name: 'Block 2', start: '09:08', end: '09:41' },
          { name: 'Block 3', start: '09:46', end: '10:19' },
          { name: 'Block 4', start: '10:24', end: '10:57' },
          { name: 'Lunch 1 / Block 5', start: '11:02', end: '11:35' },
          { name: 'Lunch 2 / Block 5', start: '11:40', end: '12:13' },
          { name: 'Block 6', start: '12:18', end: '12:51' },
          { name: 'Block 7', start: '12:56', end: '13:29' },
          { name: 'Block 8', start: '13:34', end: '14:07' }
        ]
      },
      orange: {
        label: 'Orange Day',
        periods: [
          { name: 'Early Bird', start: '07:10', end: '07:50' },
          { name: 'AM Support', start: '08:00', end: '08:25' },
          { name: 'Block 1', start: '08:30', end: '09:55' },
          { name: 'Passing Period', start: '09:55', end: '10:05' },
          { name: 'Block 3', start: '10:05', end: '11:30' },
          { name: 'Block 5 / Lunch Window', start: '11:40', end: '13:55' },
          { name: 'Block 7', start: '14:05', end: '15:35' }
        ]
      },
      blue: {
        label: 'Blue Day',
        periods: [
          { name: 'Early Bird', start: '07:10', end: '07:50' },
          { name: 'AM Support', start: '08:00', end: '08:25' },
          { name: 'Block 2', start: '08:30', end: '09:55' },
          { name: 'Passing Period', start: '09:55', end: '10:05' },
          { name: 'Block 4', start: '10:05', end: '11:30' },
          { name: 'Block 6 / Lunch Window', start: '11:40', end: '13:55' },
          { name: 'Block 8', start: '14:05', end: '15:35' }
        ]
      }
    },
    publishedId: null,
    authorUid: null,
    authorName: 'Built-in Preset',
    updatedAt: Date.now()
  };
}

export function createStandardPreset() {
  return {
    id: 'preset-standard',
    shareCode: '',
    schoolName: 'My High School',
    location: '',
    weekdayMap: {
      1: 'regular',
      2: 'regular',
      3: 'regular',
      4: 'regular',
      5: 'regular'
    },
    dayTypes: {
      regular: {
        label: 'Regular Day',
        periods: [
          { name: 'Period 1', start: '08:00', end: '08:50' },
          { name: 'Period 2', start: '08:55', end: '09:45' },
          { name: 'Period 3', start: '09:50', end: '10:40' },
          { name: 'Period 4', start: '10:45', end: '11:35' },
          { name: 'Lunch', start: '11:35', end: '12:15' },
          { name: 'Period 5', start: '12:20', end: '13:10' },
          { name: 'Period 6', start: '13:15', end: '14:05' },
          { name: 'Period 7', start: '14:10', end: '15:00' }
        ]
      }
    },
    publishedId: null,
    authorUid: null,
    authorName: '',
    updatedAt: Date.now()
  };
}

export function createBlankPreset() {
  return {
    id: 'custom-' + Date.now().toString(36),
    shareCode: '',
    schoolName: '',
    location: '',
    weekdayMap: { 1: 'day1', 2: 'day1', 3: 'day1', 4: 'day1', 5: 'day1' },
    dayTypes: {
      day1: {
        label: 'Regular Day',
        periods: [
          { name: 'Period 1', start: '08:00', end: '08:50' }
        ]
      }
    },
    publishedId: null,
    authorUid: null,
    authorName: '',
    updatedAt: Date.now()
  };
}

function toMinutes(timeStr) {
  if (!TIME_RE.test(String(timeStr || ''))) return null;
  const [h, m] = timeStr.split(':').map(Number);
  return h * 60 + m;
}

export function generateShareCode(schoolName = '') {
  const letters = String(schoolName || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'V');
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
    for (let i = 0; i < 4; i++) suffix += alphabet[bytes[i] % alphabet.length];
  } else {
    for (let i = 0; i < 4; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `${letters}-${suffix}`;
}

export function normalizeSchedule(raw) {
  if (!raw || typeof raw !== 'object') return createEthsPreset();
  const schoolName = String(raw.schoolName || '').trim().slice(0, 80);
  const location = String(raw.location || '').trim().slice(0, 60);
  const dayTypes = {};

  if (raw.dayTypes && typeof raw.dayTypes === 'object') {
    const entries = Object.entries(raw.dayTypes).slice(0, 8);
    for (const [rawKey, dt] of entries) {
      const key = String(rawKey).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
      if (!key || !dt || typeof dt !== 'object') continue;
      const label = String(dt.label || key).trim().slice(0, 40) || key;
      const rawPeriods = Array.isArray(dt.periods)
        ? dt.periods
        : (dt.periods && typeof dt.periods === 'object' ? Object.values(dt.periods) : []);
      const periods = rawPeriods
        .slice(0, 20)
        .map((p) => {
          if (Array.isArray(p)) {
            return {
              name: String(p[0] || '').trim().slice(0, 48),
              start: String(p[1] || '').trim(),
              end: String(p[2] || '').trim()
            };
          }
          return {
            name: String(p?.name || '').trim().slice(0, 48),
            start: String(p?.start || '').trim(),
            end: String(p?.end || '').trim()
          };
        })
        .filter((p) => p.name && TIME_RE.test(p.start) && TIME_RE.test(p.end));
      dayTypes[key] = { label, periods };
    }
  }

  const validKeys = Object.keys(dayTypes);
  if (validKeys.length === 0) return createEthsPreset();

  const weekdayMap = {};
  for (let d = 1; d <= 5; d++) {
    const mapped = raw.weekdayMap?.[d] ?? raw.weekdayMap?.[String(d)];
    weekdayMap[d] = mapped === 'none' ? 'none' : (dayTypes[mapped] ? mapped : validKeys[0]);
  }

  return {
    id: String(raw.id || 'custom-' + Date.now().toString(36)).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64),
    shareCode: String(raw.shareCode || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 16),
    schoolName: schoolName || 'Custom School',
    location,
    weekdayMap,
    dayTypes,
    publishedId: raw.publishedId ? String(raw.publishedId).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : null,
    authorUid: raw.authorUid ? String(raw.authorUid).slice(0, 128) : null,
    authorName: String(raw.authorName || '').trim().slice(0, 40),
    updatedAt: Number(raw.updatedAt) || Date.now()
  };
}

export function validateSchedule(schedule) {
  if (!schedule || typeof schedule !== 'object') return 'Schedule data is missing.';
  const name = String(schedule.schoolName || '').trim();
  if (name.length < 2) return 'Enter a school name (at least 2 characters).';
  if (name.length > 80) return 'School name must be 80 characters or fewer.';

  const dayEntries = Object.entries(schedule.dayTypes || {});
  if (dayEntries.length === 0) return 'Add at least one schedule day type.';
  if (dayEntries.length > 8) return 'Schedules can have at most 8 day types.';

  for (const [, dt] of dayEntries) {
    if (!String(dt?.label || '').trim()) return 'Every day type needs a name.';
    const periods = Array.isArray(dt.periods) ? dt.periods : [];
    if (periods.length === 0) return `Add at least one period to "${dt.label}".`;
    if (periods.length > 20) return `"${dt.label}" cannot exceed 20 periods.`;

    for (let i = 0; i < periods.length; i++) {
      const p = periods[i];
      if (!String(p?.name || '').trim()) return `Period ${i + 1} in "${dt.label}" needs a label.`;
      const startMin = toMinutes(p.start);
      const endMin = toMinutes(p.end);
      if (startMin === null || endMin === null) {
        return `Invalid time on "${p.name}" in "${dt.label}".`;
      }
      if (endMin <= startMin) {
        return `"${p.name}" in "${dt.label}" must end after it starts.`;
      }
    }
  }
  return null;
}

export function loadActiveSchedule() {
  try {
    const raw = localStorage.getItem(STORAGE_SCHEDULE_KEY);
    if (raw) {
      return normalizeSchedule(JSON.parse(raw));
    }
  } catch (err) {
    console.warn('[BellScheduleService] Could not load saved schedule:', err);
  }
  return createEthsPreset();
}

export function saveActiveSchedule(schedule) {
  const normalized = normalizeSchedule(schedule);
  try {
    localStorage.setItem(STORAGE_SCHEDULE_KEY, JSON.stringify(normalized));
  } catch (err) {
    console.warn('[BellScheduleService] Could not save schedule locally:', err);
  }

  // Best-effort sync to the signed-in user's private profile node
  const user = window.AuthCore?.currentUser;
  if (user?.uid && window.database) {
    window.database.ref(`users/${user.uid}/bellSchedule`).set(normalized).catch(() => {});
  }
  return normalized;
}

export async function loadUserSyncedSchedule() {
  const user = window.AuthCore?.currentUser;
  if (!user?.uid || !window.database) return null;
  try {
    const snap = await window.database.ref(`users/${user.uid}/bellSchedule`).once('value');
    const val = snap.val();
    if (val && typeof val === 'object' && val.dayTypes) {
      const normalized = normalizeSchedule(val);
      try { localStorage.setItem(STORAGE_SCHEDULE_KEY, JSON.stringify(normalized)); } catch {}
      return normalized;
    }
  } catch {}
  return null;
}

export function loadDayOverride() {
  try {
    return localStorage.getItem(STORAGE_OVERRIDE_KEY) || 'auto';
  } catch {
    return 'auto';
  }
}

export function saveDayOverride(val) {
  try { localStorage.setItem(STORAGE_OVERRIDE_KEY, String(val || 'auto')); } catch {}
}

export function loadReminderEnabled() {
  try {
    return localStorage.getItem(STORAGE_REMINDER_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveReminderEnabled(enabled) {
  try { localStorage.setItem(STORAGE_REMINDER_KEY, enabled ? 'true' : 'false'); } catch {}
}

export function formatTime12h(timeStr) {
  if (!TIME_RE.test(String(timeStr || ''))) return timeStr || '';
  const [h, m] = timeStr.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatCountdown(ms) {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function makeTimestamp(now, timeStr) {
  const [h, m] = timeStr.split(':').map(Number);
  const d = new Date(now);
  d.setHours(h, m, 0, 0);
  return d;
}

export function evaluateSchedule(schedule, dayOverride = 'auto', now = new Date()) {
  const weekday = now.getDay(); // 0=Sun..6=Sat
  let resolvedKey = dayOverride;
  if (resolvedKey === 'auto') {
    resolvedKey = (weekday >= 1 && weekday <= 5)
      ? (schedule.weekdayMap?.[weekday] || 'none')
      : 'none';
  }

  const dayDef = resolvedKey !== 'none' ? schedule.dayTypes?.[resolvedKey] : null;
  if (!dayDef || !Array.isArray(dayDef.periods) || dayDef.periods.length === 0) {
    return {
      dayKey: resolvedKey,
      dayLabel: resolvedKey === 'none' ? 'No school' : (dayDef?.label || 'No school'),
      status: 'off',
      headline: 'No school scheduled',
      countdown: '—',
      caption: dayOverride === 'auto' && (weekday === 0 || weekday === 6)
        ? 'Weekend · pick a day above to preview'
        : 'No periods scheduled for this day',
      nextText: 'Enjoy the break',
      progress: 0,
      remainingMs: null,
      activePeriodIndex: -1,
      periods: []
    };
  }

  const periods = [...dayDef.periods]
    .sort((a, b) => (toMinutes(a.start) ?? 0) - (toMinutes(b.start) ?? 0))
    .map((p, index) => ({
      ...p,
      index,
      startAt: makeTimestamp(now, p.start),
      endAt: makeTimestamp(now, p.end)
    }));

  const current = periods.find((p) => now >= p.startAt && now < p.endAt);
  const next = periods.find((p) => p.startAt > now);
  const previous = [...periods].reverse().find((p) => p.endAt <= now);

  if (current) {
    const totalMs = Math.max(1000, current.endAt - current.startAt);
    const remainingMs = Math.max(0, current.endAt - now);
    const progress = Math.min(100, Math.max(0, ((now - current.startAt) / totalMs) * 100));
    return {
      dayKey: resolvedKey,
      dayLabel: dayDef.label,
      status: remainingMs <= 5 * 60 * 1000 ? 'ending' : 'active',
      headline: current.name,
      countdown: formatCountdown(remainingMs),
      caption: `ends at ${formatTime12h(current.end)}`,
      nextText: next ? `${next.name} · ${formatTime12h(next.start)}` : 'Last period of the day',
      progress,
      remainingMs,
      activePeriodIndex: current.index,
      periods
    };
  }

  if (next) {
    const remainingMs = Math.max(0, next.startAt - now);
    let progress = 0;
    if (previous) {
      const gap = Math.max(1000, next.startAt - previous.endAt);
      progress = Math.min(100, Math.max(0, ((now - previous.endAt) / gap) * 100));
    }
    return {
      dayKey: resolvedKey,
      dayLabel: dayDef.label,
      status: previous ? 'passing' : 'before',
      headline: previous ? 'Passing period' : 'Before school',
      countdown: formatCountdown(remainingMs),
      caption: `until ${next.name}`,
      nextText: `${next.name} · ${formatTime12h(next.start)}`,
      progress,
      remainingMs,
      activePeriodIndex: -1,
      periods
    };
  }

  return {
    dayKey: resolvedKey,
    dayLabel: dayDef.label,
    status: 'done',
    headline: 'School day complete',
    countdown: 'Done',
    caption: `Ended at ${formatTime12h(periods[periods.length - 1].end)}`,
    nextText: 'No more periods today',
    progress: 100,
    remainingMs: 0,
    activePeriodIndex: -1,
    periods
  };
}

// ---- Firebase Community Directory -------------------------------------------

export async function fetchCommunityDirectory() {
  if (!window.database) {
    throw new Error('Firebase database is unavailable right now.');
  }
  const ref = window.database.ref('bellSchedules');
  let snapshot;
  try {
    snapshot = await ref.orderByChild('updatedAt').limitToLast(100).once('value');
  } catch {
    // Fallback if .indexOn is not yet deployed in Firebase Console rules
    snapshot = await ref.limitToLast(100).once('value');
  }
  const data = snapshot.val();
  if (!data || typeof data !== 'object') return [];

  return Object.values(data)
    .filter((entry) => entry && typeof entry === 'object' && entry.schoolName && entry.dayTypes)
    .map((entry) => normalizeSchedule(entry))
    .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function importByShareCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (code.length < 4) {
    throw new Error('Enter a valid share code (for example, ETHS-4K9P).');
  }

  // Allow built-in preset code offline too
  if (code === 'ETHS-0001') {
    return createEthsPreset();
  }

  if (!window.database) {
    throw new Error('Firebase database is unavailable right now.');
  }

  let match = null;
  try {
    const snap = await window.database
      .ref('bellSchedules')
      .orderByChild('shareCode')
      .equalTo(code)
      .limitToFirst(1)
      .once('value');
    const val = snap.val();
    if (val && typeof val === 'object') {
      match = Object.values(val)[0] || null;
    }
  } catch {
    // Fallback scan if index isn't added yet
    const all = await fetchCommunityDirectory();
    match = all.find((item) => item.shareCode === code) || null;
  }

  if (!match) {
    throw new Error(`No published schedule found for code "${code}".`);
  }
  return normalizeSchedule(match);
}

export async function publishScheduleToDirectory(schedule) {
  const user = window.AuthCore?.currentUser;
  if (!user?.uid) {
    throw new Error('Sign in with your Vault account to publish a school schedule.');
  }
  if (!window.database) {
    throw new Error('Firebase database is unavailable right now.');
  }

  const validationError = validateSchedule(schedule);
  if (validationError) throw new Error(validationError);

  const normalized = normalizeSchedule(schedule);
  const canReuseExisting = normalized.publishedId && normalized.authorUid === user.uid;
  const scheduleId = canReuseExisting
    ? normalized.publishedId
    : `sched_${user.uid.slice(0, 8)}_${Date.now().toString(36)}`;
  const shareCode = canReuseExisting && normalized.shareCode
    ? normalized.shareCode
    : generateShareCode(normalized.schoolName);

  const authorName = String(
    window.AuthCore?.currentUsername || user.displayName || user.email?.split('@')[0] || 'Student'
  ).trim().slice(0, 40) || 'Student';

  const payload = {
    id: scheduleId,
    shareCode,
    schoolName: normalized.schoolName,
    schoolNameLower: normalized.schoolName.toLowerCase(),
    location: normalized.location || '',
    authorUid: user.uid,
    authorName,
    weekdayMap: normalized.weekdayMap,
    dayTypes: normalized.dayTypes,
    updatedAt: Date.now()
  };

  try {
    await window.database.ref(`bellSchedules/${scheduleId}`).set(payload);
  } catch (error) {
    if (error?.code === 'PERMISSION_DENIED') {
      throw new Error('Firebase blocked publishing. Make sure the updated bellSchedules database rules are pasted in Firebase Console.');
    }
    throw new Error(error?.message || 'Could not publish schedule right now.');
  }

  const saved = saveActiveSchedule({
    ...normalized,
    id: scheduleId,
    publishedId: scheduleId,
    shareCode,
    authorUid: user.uid,
    authorName,
    updatedAt: payload.updatedAt
  });
  return saved;
}

export async function deletePublishedSchedule(scheduleId) {
  const user = window.AuthCore?.currentUser;
  if (!user?.uid) throw new Error('Sign in to unpublish your schedule.');
  if (!window.database || !scheduleId) throw new Error('Missing schedule ID.');

  await window.database.ref(`bellSchedules/${scheduleId}`).remove();
}
