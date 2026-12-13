/** External music URL & custom radio stream parsers. */
import { MUSIC_ARTWORK } from './catalog.js';

export function parseExternalMusicUrl(rawInput, customTitle = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { error: 'Paste a SoundCloud track or playlist link first.' };
  }

  let parsed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return { error: 'That does not look like a valid web link.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only HTTP and HTTPS links are supported.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  const path = parsed.pathname || '/';

  if (
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtu.be'
  ) {
    return {
      error: 'YouTube playback has been disabled for now. Paste a SoundCloud link, tune Live Radio, or upload MP3/FLAC/WAV files instead.'
    };
  }

  if (host === 'soundcloud.com' || host === 'm.soundcloud.com') {
    const segments = path.split('/').filter(Boolean);
    const blockedFirst = new Set(['discover', 'stream', 'search', 'you', 'upload', 'stations', 'charts', 'pro']);
    if (segments.length < 2 || blockedFirst.has(segments[0].toLowerCase())) {
      return {
        error: 'Paste a direct SoundCloud track or playlist link (for example: soundcloud.com/artist/track-name).'
      };
    }

    const cleanScUrl = `https://soundcloud.com/${segments.join('/')}`;
    const rawArtist = decodeURIComponent(segments[0]).replace(/[-_]+/g, ' ');
    const rawTrackSlug = decodeURIComponent(segments[segments[1] === 'sets' ? 2 : 1] || segments[1]).replace(/[-_]+/g, ' ');
    const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase()).trim();

    const id = `sc-${segments.join('-').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48)}`;
    return {
      track: {
        id,
        source: 'soundcloud',
        title: (customTitle.trim() || titleCase(rawTrackSlug) || 'SoundCloud Track').slice(0, 110),
        artist: `${titleCase(rawArtist) || 'SoundCloud'} · SoundCloud`,
        url: cleanScUrl,
        videoId: '',
        playlistId: '',
        artwork: MUSIC_ARTWORK.synthwave,
        accent: '#f97316',
        duration: 0,
        isLive: false,
        createdAt: Date.now()
      }
    };
  }

  return {
    error: 'Supported links: SoundCloud tracks and playlists (soundcloud.com/artist/track).'
  };
}

/**
 * Validates a custom live radio stream URL (HTTPS/HTTP Icecast/MP3/AAC/OGG).
 */
export function parseCustomRadioUrl(rawInput, stationName = '') {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) return { error: 'Enter a direct HTTPS audio stream URL.' };
  let parsed;
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    parsed = new URL(withProto);
  } catch {
    return { error: 'Enter a valid stream URL (for example: https://ice1.somafm.com/groovesalad-128-mp3).' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { error: 'Only HTTP and HTTPS audio streams are allowed.' };
  }
  const title = (stationName.trim() || parsed.hostname.replace(/^www\./, '')).slice(0, 80);
  const id = `radio-custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    track: {
      id,
      source: 'radio',
      genre: 'lofi',
      title,
      artist: 'Custom Radio Stream',
      url: parsed.href,
      backupUrl: '',
      artwork: MUSIC_ARTWORK.space,
      accent: '#38bdf8',
      duration: 0,
      isLive: true,
      createdAt: Date.now()
    }
  };
}

export function _loadScriptOnce(id, src) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve();
        return;
      }
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error(`Failed to load ${src}`)), { once: true });
      return;
    }
    const script = document.createElement('script');
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = 'true';
      resolve();
    };
    script.onerror = () => reject(new Error(`Could not load external API: ${src}`));
    document.head.appendChild(script);
  });
}

