/**
 * @fileoverview VaultOS Quips & Status Copy Engine.
 * Serves rotating lines across Browser New Tab, Lock Screen, BIOS Boot,
 * Desktop, and app loaders. Automatically switches to clean copy when
 * Serious Mode is enabled.
 * @module os/ui/LoadingQuips
 */

import { VAULTOS_VERSION_LABEL } from '../core/Version.js';
import { isHolidayEnabled } from '../core/HolidayManager.js';

const SETTINGS_STORAGE_KEY = 'vault_os_settings_v1';

export function isSeriousMode() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed && parsed.seriousMode);
  } catch {
    return false;
  }
}

export const SERIOUS_DECKS = {
  newTab: [
    'Ready when you are.',
    'Search the web or open a saved shortcut.',
    'Clean workspace. Focused session.',
    'Everything you need is one click away.',
    'Fast, private browsing inside VaultOS.'
  ],
  incognito: [
    'Private browsing session active. Local history and presence are paused.',
    'Nothing visited in this window is saved to VaultOS.',
    'Private mode enabled. DuckDuckGo search is active.'
  ],
  lock: [
    'Session locked. Enter your credentials to continue.',
    'VaultOS desktop is ready when you are.',
    'Welcome back to your workspace.',
    'Press Alt+L anytime to lock your desktop.'
  ],
  boot: [
    `${VAULTOS_VERSION_LABEL} runtime ready. Type help in Terminal for system commands.`,
    'System initialized. All core services operational.',
    `Welcome to ${VAULTOS_VERSION_LABEL}. Have a productive session.`
  ],
  desktop: [
    'Focus on what matters today.',
    'Clean desktop, clear priorities.',
    'Ready for your next session.',
    'Stay organized and take it one step at a time.'
  ],
  games: [
    'Loading Activity Hub...',
    'Preparing your interactive catalog...',
    'Initializing graphics canvas...'
  ],
  hub: [
    'Loading Community Hub...',
    'Syncing messages and presence...',
    'Connecting to workspace channels...'
  ],
  browser: [
    'Loading web page...',
    'Establishing connection...',
    'Preparing browser session...'
  ],
  store: [
    'Loading App Store catalog...',
    'Refreshing available apps...'
  ],
  generic: [
    'Loading application...',
    'Preparing workspace...',
    'Almost ready...'
  ]
};

function dedupeDeck(lines) {
  const seen = new Set();
  const out = [];
  for (const raw of lines) {
    if (typeof raw !== 'string') continue;
    const clean = raw.trim();
    if (!clean) continue;
    const norm = clean.toLowerCase().replace(/["'`]/g, '').replace(/\s+/g, ' ');
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(clean);
  }
  return out;
}

export const LOADING_DECKS = {
  newTab: dedupeDeck([
    // Senior year & school survival
    'Canvas says 11:59 PM. That means you do not start until 11:12.',
    'Your Chromebook fan just hit takeoff speed. Clear the runway.',
    '4GB of RAM and a prayer. Mostly a prayer.',
    'School Wi-Fi has two moods: blocked and timed out.',
    'Alt+Tab reflexes faster than the human eye.',
    'Yes, this definitely counts as computer science.',
    'Senioritis hit in October and never left.',
    'That group project partner is not going to open the doc. Just accept it.',
    'Checking your grade calculator to see the exact minimum you need to pass.',
    'Running on 9% battery, zero sleep, and a cold White Monster.',
    'Teacher walking by? Study Mode is literally one click away. You are welcome.',
    'First period should be illegal under the Geneva Conventions.',
    'If you stare at the bell countdown hard enough, it still moves at 1x speed.',
    'Half of high school is pretending your laptop froze while you switch tabs.',
    'AP exams are temporary. A clean desktop is forever.',
    'You have 19 tabs open and you are only using one of them.',
    'Not procrastinating, just letting the ideas marinate until 2 AM.',
    'The substitute teacher does not care. Open whatever you want.',
    'Currently calculating if skipping lunch gives me enough time to finish this.',
    'School Chromebooks were built to run Google Docs and suffer.',
    'One more tab and this thing is going to start smelling like burnt plastic.',
    'Coffee tastes like hot dirt. Crack a Monster and lock in.',
    'Powered by White Monster and terrible time management.',
    'If it is due tomorrow, it is a tomorrow problem. Wait. It is 1 AM.',
    'Do not ask why this site has a whole operating system. I was bored in 4th period.',

    // Dev & playtester lore
    'Zero blatant bugs. Do not rotate your phone 5 times and spam the launcher though.',
    'If you find a bug that requires 14 exact steps on a Tuesday, no you did not.',
    'Works on my Mac. If it breaks on your Chromebook, blame Google.',
    'Built at 2 AM while ignoring an essay that was due three days ago.',
    'My playtesters only find bugs that sound like GTA cheat codes.',
    'Allegedly fixed the bug that stretched the whole site and inverted the colors. Allegedly.',
    'Every time I fix one thing, something completely unrelated starts acting weird.',
    'No frameworks, no investors, just vibes and way too much Monster Energy.',
    'If the UI glitches out, refresh it and pretend we never saw that.',
    'Shipped to production directly from study hall.'
  ]),

  incognito: dedupeDeck([
    'Incognito active. Whatever you are doing stays between you and the RAM.',
    'No history, no presence, no snitching.',
    'Ghost mode on. Even VaultOS is looking the other way.',
    'Nothing in this window gets saved. Close it and it never happened.',
    'Private session running. Go nuts, I am not logging any of this.',
    'Off the record. Your friends list thinks you are being productive.'
  ]),

  lock: dedupeDeck([
    'Locked. Your 24 open tabs are safe from whoever just walked past.',
    'Alt+L saved your ass again.',
    'Back from the real world? Still mid out there?',
    'No one is judging whatever is sitting behind this lock screen.',
    'Built at 2 AM on zero sleep and an irresponsible amount of Monster.',
    'Coffee is overrated. Hydrate or grab a Monster, then unlock.',
    'Wait five seconds before unlocking. Enjoy not looking at Canvas.',
    'Password hint: if it is "password123", please rethink your life choices.',
    'If you rotate your phone 5 times and spam the launcher, it probably will not invert colors anymore.',
    'Locked down tighter than the school Wi-Fi firewall.',
    'Your Chromebook fan finally quieted down. Do not ruin it.',
    'Taking a break or dodging a teacher? Either way, solid play.',
    'Senior year speedrun: lock screen any%.',
    'Your unsaved work is still sitting in RAM. Probably.',
    'Do not forget to check the bell schedule before you pack up early.',
    'Standing by. Try not to forget your own password.'
  ]),

  boot: dedupeDeck([
    'fortune: 0 blatant bugs detected. 17 hyper-specific edge cases ignored.',
    'fortune: Monster Energy levels nominal. Coffee rejected at kernel level.',
    'fortune: Checking Chromebook thermal paste ... status: liquefied.',
    'fortune: Loading 4GB of ambition into 512MB of school RAM.',
    'fortune: Warning - senioritis daemon consuming 94% of CPU.',
    'fortune: Do not rotate your phone 5 times during POST. We fixed it, mostly.',
    'fortune: Bypassing boredom since period 2.',
    'fortune: Canvas assignment due in 14 minutes. Booting games anyway.',
    'fortune: All systems green. Sleep schedule remains permanently offline.',
    'fortune: If this hangs, blame the school Wi-Fi, not my code.'
  ]),

  desktop: dedupeDeck([
    'Do something productive. Or do not. I am not your guidance counselor.',
    'Clean desktop. Chaotic life. Balanced as hell.',
    'Zero coffee, two Monsters, questionable decisions.',
    'Senior year is 10% learning and 90% staring at the bell countdown.',
    'Whatever is due at midnight can wait another ten minutes.',
    'Everything is working right now, so please do not click anything weird.',
    'Look busy. Open Notes next to whatever you are actually doing.',
    'At least your desktop looks like you have your shit together.'
  ]),

  games: dedupeDeck([
    'Loading Activity Hub... definitely a study tool.',
    'Waking up the Chromebook GPU. Pray for it.',
    'Pulling the catalog... look busy if someone walks by.',
    'Loading games so you do not have to stare at a blank Google Doc.',
    'Spinning up the canvas... try not to let the fan give you away.',
    'Fetching the good stuff. Do not blame me if you miss the bell.',
    'Initializing... yes, your GPA can survive one round.',
    'Loading... if this lags, close your 30 background tabs first.'
  ]),

  hub: dedupeDeck([
    'Loading Vault Hub... grabbing the whole catalog.',
    'Pulling links and apps... faster than school Wi-Fi deserves.',
    'Rounding up everything worth opening during a free period.',
    'Syncing the hub... hang tight.',
    'Checking what still loads on this network...',
    'Loading the vault... grab a Monster while this finishes.'
  ]),

  browser: dedupeDeck([
    'Loading page... arguing with the school Wi-Fi.',
    'Opening tab... hopefully this one is not blocked.',
    'Negotiating with a router from 2011...',
    'Fetching the web... faster than Canvas ever loads.',
    'Rendering page... please hold while Chrome eats another gig of RAM.',
    'Connecting... if it times out, the Wi-Fi gave up again.'
  ]),

  store: dedupeDeck([
    'Loading the App Store... zero paywalls, zero bullshit.',
    'Stocking the shelves... everything here is free anyway.',
    'Pulling apps... no account required to browse.',
    'Checking what is new... probably something I coded at 1 AM.'
  ]),

  generic: dedupeDeck([
    'Loading... give it a second.',
    'Booting app... fueled by Monster and spite.',
    'Hang on, waking up the JS bundle...',
    'Loading... still faster than booting a school Chromebook.',
    'Spinning up... if this breaks in some bizarre niche way, tell my playtesters.',
    'Almost there... try not to click it six more times.',
    'Warming up... zero coffee involved in the making of this app.',
    'Loading... pretending to be a real operating system since senior year.'
  ])
};

export const HOLIDAY_DECKS = {
  newTab: dedupeDeck([
    'Winter break countdown is the only math I care about right now.',
    'Snowing outside, finals week inside. Brutal combo.',
    'December mode on. Crack a cold Monster and survive until break.',
    'Fairy lights up, motivation officially checked out until January.',
    'Finals week is temporary. Winter break sleep schedules are legendary.',
    'Cozy snow vibes while you cram a semester of notes in one night.'
  ]),
  lock: dedupeDeck([
    'Snowing on the lock screen. Still have to go to 1st period though.',
    'December Edition active. Counting down the days to winter break.',
    'Quiet snowfall outside, 20 tabs of finals panic behind this screen.',
    'Locked up for a minute. Go grab something cold and take a breather.'
  ]),
  boot: dedupeDeck([
    'fortune: December mode active. Finals week survival probability: 62%.',
    'fortune: Snowfall daemon running. Motivation daemon stopped until January.',
    'fortune: Untangling /etc/fairy-lights.conf without losing my mind.',
    'fortune: Winter break countdown verified. Hang in there.'
  ]),
  desktop: dedupeDeck([
    'Snowfall up, stress down. Almost at winter break.',
    'December mode active. Open Winter Lounge in the top bar for Hearth Lofi.',
    'Survive finals, then sleep for 14 hours straight.'
  ]),
  hub: dedupeDeck([
    'Loading the hub... half the school already mentally left for winter break.',
    'Syncing December mode... snow physics looking clean.'
  ]),
  browser: dedupeDeck([
    'Loading through winter Wi-Fi... somehow slower when it snows.',
    'Opening tab... stay warm out there.'
  ]),
  store: dedupeDeck([
    'Loading the App Store... zero holiday microtransactions.',
    'Checking the shelves... everything is still free.'
  ]),
  generic: dedupeDeck([
    'Loading... winter break is right around the corner.',
    'Calibrating snowfall physics... hang tight.'
  ])
};

/**
 * Pick a random quip from a named deck without repeating the previous one.
 * Automatically switches to calm professional copy when Serious Mode is enabled,
 * and mixes in December lines during Holiday Mode.
 */
export function getLoadingQuip(deck = 'generic', previous = '') {
  const serious = isSeriousMode();
  const useHoliday = !serious && isHolidayEnabled() && HOLIDAY_DECKS[deck] && Math.random() < 0.4;
  const source = serious ? SERIOUS_DECKS : (useHoliday ? HOLIDAY_DECKS : LOADING_DECKS);
  const list = source[deck] || source.generic || SERIOUS_DECKS.generic;
  if (!list || list.length === 0) return 'Loading...';
  if (list.length === 1) return list[0];

  let next = list[Math.floor(Math.random() * list.length)];
  let guard = 0;
  while (next === previous && guard < 8) {
    next = list[Math.floor(Math.random() * list.length)];
    guard++;
  }
  return next;
}

/**
 * Make any quote element click-to-shuffle (and Enter/Space accessible) with a
 * smooth opacity transition. Returns a controller `{ shuffle, refresh, destroy }`.
 */
export function attachQuipShuffler(targetEl, deck = 'generic', options = {}) {
  if (!targetEl) {
    return { shuffle: () => '', refresh: () => '', destroy: () => {} };
  }

  const {
    fadeMs = 135,
    onShuffle = null,
    title = 'Click for another line'
  } = options;

  let current = targetEl.textContent?.trim() || getLoadingQuip(deck);
  let fadeTimer = null;

  targetEl.textContent = current;
  targetEl.style.cursor = 'pointer';
  targetEl.style.transition = `opacity ${fadeMs}ms ease, color 140ms ease`;
  if (!targetEl.hasAttribute('title')) targetEl.setAttribute('title', title);
  if (!targetEl.hasAttribute('role')) targetEl.setAttribute('role', 'button');
  if (!targetEl.hasAttribute('tabindex')) targetEl.setAttribute('tabindex', '0');

  const swapText = (next) => {
    clearTimeout(fadeTimer);
    targetEl.style.opacity = '0';
    fadeTimer = setTimeout(() => {
      if (!targetEl.isConnected) return;
      current = next;
      targetEl.textContent = next;
      targetEl.style.opacity = '1';
      if (typeof onShuffle === 'function') onShuffle(next);
    }, fadeMs);
  };

  const shuffle = () => {
    const next = getLoadingQuip(deck, current);
    swapText(next);
    return next;
  };

  const refresh = () => {
    const next = getLoadingQuip(deck, '');
    current = next;
    targetEl.textContent = next;
    targetEl.style.opacity = '1';
    return next;
  };

  const onClick = (e) => {
    e.stopPropagation();
    shuffle();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      shuffle();
    }
  };

  targetEl.addEventListener('click', onClick);
  targetEl.addEventListener('keydown', onKeyDown);

  return {
    shuffle,
    refresh,
    destroy: () => {
      clearTimeout(fadeTimer);
      targetEl.removeEventListener('click', onClick);
      targetEl.removeEventListener('keydown', onKeyDown);
    }
  };
}

/**
 * Attach a smooth rotating quip cycle to a DOM element (e.g. a loading screen).
 * Also allows clicking the quip to immediately skip to a fresh line.
 */
export function startQuipCycle(targetEl, deck = 'generic', intervalMs = 2400) {
  if (!targetEl) return () => {};

  let current = getLoadingQuip(deck);
  let fadeTimer = null;
  targetEl.textContent = current;
  targetEl.style.transition = 'opacity 180ms ease';
  targetEl.style.cursor = 'pointer';
  targetEl.title = 'Click for another line';

  const advance = () => {
    if (!targetEl.isConnected) {
      cleanup();
      return;
    }
    clearTimeout(fadeTimer);
    targetEl.style.opacity = '0';
    fadeTimer = setTimeout(() => {
      if (!targetEl.isConnected) return;
      current = getLoadingQuip(deck, current);
      targetEl.textContent = current;
      targetEl.style.opacity = '1';
    }, 170);
  };

  const onClick = () => {
    clearInterval(timer);
    advance();
    timer = setInterval(advance, intervalMs);
  };

  targetEl.addEventListener('click', onClick);
  let timer = setInterval(advance, intervalMs);

  const cleanup = () => {
    clearInterval(timer);
    clearTimeout(fadeTimer);
    targetEl.removeEventListener('click', onClick);
  };

  return cleanup;
}
