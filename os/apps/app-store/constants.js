import { getUiIconSvg } from '../../ui/IconRegistry.js';

export const HERO_IMG = '/src/assets/images/store_hero_originals_1796778261965.jpg';
export const CARD_FOCUS_IMG = '/src/assets/images/store_card_focus_studio_1796778262444.jpg';
export const CARD_WEBAPPS_IMG = '/src/assets/images/store_card_web_apps_1796778263211.jpg';
export const CARD_ARCADE_IMG = '/src/assets/images/store_card_arcade_picks_1796778262923.jpg';

export const NAV_ITEMS = [
  { id: 'today',     label: 'Today',      icon: 'sparkles' },
  { id: 'discover',  label: 'Discover',   icon: 'compass' },
  { id: 'mini-apps', label: 'Mini-Apps',  icon: 'layers' },
  { id: 'web-apps',  label: 'Web Apps',   icon: 'globe' },
  { id: 'games',     label: 'Activity Hub', icon: 'layers' },
  { id: 'create',    label: 'Create App', icon: 'plus-circle' },
  { id: 'library',   label: 'Library',    icon: 'grid' }
];

export const BUILDER_GLYPHS = [
  'globe', 'play', 'music', 'message', 'book', 'code',
  'sparkles', 'rocket', 'compass', 'video', 'layers', 'gamepad'
];

export const BUILDER_ACCENTS = [
  '#3b82f6', '#8b5cf6', '#ec4899', '#ef4444',
  '#f97316', '#22c55e', '#14b8a6', '#eab308'
];

export const BUILDER_CATEGORIES = [
  'Web Apps', 'Productivity', 'Entertainment', 'Social', 'Education', 'Creative', 'Developer', 'Utilities'
];

export function _renderStarsHtml(rating, size = 12) {
  const full = Math.round(Number(rating) || 5);
  let out = '<span class="vas-stars">';
  for (let i = 1; i <= 5; i++) {
    out += getUiIconSvg(i <= full ? 'star-filled' : 'star', { size });
  }
  out += '</span>';
  return out;
}
