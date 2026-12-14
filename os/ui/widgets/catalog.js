import store from '../../core/Store.js';
import socialService from '../../services/SocialService.js';

export const WIDGET_SIZE_DIMS = {
  sm: { w: 184, h: 184, label: 'S', name: 'Small' },
  md: { w: 376, h: 184, label: 'M', name: 'Medium' },
  lg: { w: 376, h: 376, label: 'L', name: 'Large' }
};

export const WIDGET_CATALOG = [
  {
    type: 'clock',
    category: 'Live & Social',
    name: 'Clock & Bell',
    desc: 'Live time, date, and school bell schedule countdown.',
    icon: 'clock',
    defaultSize: 'sm'
  },
  {
    type: 'now-playing',
    category: 'Live & Social',
    name: 'Vault Music · Now Playing',
    desc: 'Live playback controls for YouTube, SoundCloud, Radio, Local tracks, and Focus Beats.',
    icon: 'music',
    defaultSize: 'md'
  },
  {
    type: 'friends',
    category: 'Live & Social',
    name: 'Friends Online',
    desc: 'See friends currently online or active and jump in with one click.',
    icon: 'users',
    defaultSize: 'md'
  },
  {
    type: 'stats',
    category: 'Live & Social',
    name: 'Activity & Daily Stats',
    desc: 'Weekly active time, daily streak, and most-used app or site.',
    icon: 'activity',
    defaultSize: 'sm'
  },
  {
    type: 'system',
    category: 'Live & Social',
    name: 'System Monitor',
    desc: 'Live frame rate, open windows, runtime memory, and storage count.',
    icon: 'monitor',
    defaultSize: 'sm'
  },
  {
    type: 'pomodoro',
    category: 'Study & Productivity',
    name: 'Pomodoro Timer',
    desc: 'Focus and break interval timer with session counter and chime.',
    icon: 'target',
    defaultSize: 'sm'
  },
  {
    type: 'todo',
    category: 'Study & Productivity',
    name: 'Daily To-Do List',
    desc: 'Quick checklist with inline add, toggle, and cloud-synced tasks.',
    icon: 'check-circle',
    defaultSize: 'md'
  },
  {
    type: 'countdown',
    category: 'Study & Productivity',
    name: 'Event Countdown',
    desc: 'Live countdown to an upcoming exam, break, or personal milestone.',
    icon: 'flame',
    defaultSize: 'sm'
  },
  {
    type: 'exam-countdown',
    category: 'Study & Productivity',
    name: 'Exam & Assignment Countdown',
    desc: 'Track multiple upcoming exams, quizzes, and due dates with class color tags.',
    icon: 'graduation-cap',
    defaultSize: 'md'
  },
  {
    type: 'mantra',
    category: 'Study & Productivity',
    name: 'Greeting & Mantra',
    desc: 'Time-aware personal greeting paired with your custom focus quote.',
    icon: 'sparkles',
    defaultSize: 'sm'
  },
  {
    type: 'calendar',
    category: 'Study & Productivity',
    name: 'Mini Calendar',
    desc: 'Clean month grid with today highlight and month navigation.',
    icon: 'calendar',
    defaultSize: 'sm'
  },
  {
    type: 'christmas-countdown',
    category: 'Live & Social',
    seasonal: 'december',
    name: 'Christmas Countdown',
    desc: 'Cozy December countdown to Christmas morning with progress bar & Cozy Hearth audio.',
    icon: 'snowflake',
    defaultSize: 'md'
  }
];

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

export function _clone(obj) {
  try { return JSON.parse(JSON.stringify(obj)); } catch { return obj; }
}

export function _getGreetingForHour(hour) {
  if (hour < 5) return 'Late night focus';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  if (hour < 21) return 'Good evening';
  return 'Good night';
}

export function _getActiveDisplayName() {
  const socialSnap = socialService.getSnapshot?.();
  const profileName = socialSnap?.myProfile?.displayName || socialSnap?.myProfile?.username;
  if (profileName) return profileName;
  if (window.AuthCore?.currentUsername) return window.AuthCore.currentUsername;
  return '';
}

