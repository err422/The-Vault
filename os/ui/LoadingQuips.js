/**
 * ============================================================================
 *  LoadingQuips.js — Certified Class-Clown Loading Screen Engine
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Why does this file exist? Because staring at "Loading..." feels like
 *  watching school Wi-Fi try to open a Google Doc during 4th period.
 *  Instead of duplicating joke arrays across Games, Browser, Hub, and Store,
 *  every async loader in VaultOS pulls fresh jokes from right here.
 *
 *  RULE OF THE VAULT:
 *  Zero raw emojis in here (we use crisp SVGs for icons and pure comedic
 *  timing for text). Add your own inside jokes to the decks below anytime!
 *
 *  FUTURE-YOU TODO:
 *  - Hook up an optional "Serious Mode" toggle in Settings for when you're
 *    demoing VaultOS to a teacher or college admissions officer.
 *  - Add rare 1-in-50 "golden quips" that make people double-take.
 * ============================================================================
 */

export const LOADING_DECKS = {
  games: [
    'Bribing the game servers with warm Capri Suns...',
    'Convincing JavaScript to behave for five whole seconds...',
    'Downloading more RAM (totally legit, trust)...',
    'Hiding this tab from the imaginary hall monitor...',
    'Sweeping stray semicolons off the arcade floor...',
    'Negotiating peace treaties with the iframe sandbox...',
    'Polishing pixels by hand like it is 1999...',
    'Waking up the hamsters powering the game catalog...',
    'Double-checking that this is definitely "for research"...',
    'Untangling 400 games from a suspiciously small zip file...'
  ],
  hub: [
    'Dusting off the secret catalog shelves...',
    'Sorting games and links like a slightly chaotic librarian...',
    'Checking which websites still remember how to load...',
    'Asking JSON politely to parse on the first try...',
    'Counting every title on my fingers, hold on...'
  ],
  browser: [
    'Telling Scramjet to put on its fake mustache...',
    'Politely ignoring X-Frame-Options like a true gentleman...',
    'Routing packets through at least three vibes...',
    'Convincing the target server we are totally normal...',
    'Warming up the proxy tubes, stand back...'
  ],
  store: [
    'Stocking the Vault shelves with fresh apps...',
    'Checking which apps actually showed up to work today...',
    'Counting dock pins and pretending this is enterprise software...'
  ],
  generic: [
    'Hold up, the code is thinking really hard right now...',
    'Reticulating splines (still no clue what that means)...',
    'Running on caffeine, vibes, and three nested try/catches...',
    'Almost there, do not blink or it gets shy...'
  ]
};

/**
 * Picks a random quip from the requested deck, avoiding immediate repeats.
 * @param {'games'|'hub'|'browser'|'store'|'generic'} [deck='generic']
 * @param {string} [previous='']
 * @returns {string}
 */
export function getLoadingQuip(deck = 'generic', previous = '') {
  const list = LOADING_DECKS[deck] || LOADING_DECKS.generic;
  if (!list.length) return 'Loading...';
  if (list.length === 1) return list[0];

  let candidate = list[Math.floor(Math.random() * list.length)];
  let guard = 0;
  while (candidate === previous && guard < 6) {
    candidate = list[Math.floor(Math.random() * list.length)];
    guard += 1;
  }
  return candidate;
}

/**
 * Starts rotating loading quips into a DOM element until the returned stop()
 * function is called.
 *
 * PLAIN-ENGLISH WORKAROUND RECAP:
 * Remember to ALWAYS call stop() on unmount or load complete, otherwise this
 * interval will keep telling jokes to a ghost DOM node in RAM forever.
 *
 * @param {HTMLElement} targetEl
 * @param {'games'|'hub'|'browser'|'store'|'generic'} [deck='generic']
 * @param {number} [intervalMs=2200]
 * @returns {() => void} cleanup function
 */
export function startQuipCycle(targetEl, deck = 'generic', intervalMs = 2200) {
  if (!targetEl) return () => {};
  let current = getLoadingQuip(deck);
  targetEl.textContent = current;

  const timer = window.setInterval(() => {
    if (!targetEl.isConnected) {
      window.clearInterval(timer);
      return;
    }
    current = getLoadingQuip(deck, current);
    targetEl.textContent = current;
  }, intervalMs);

  return () => window.clearInterval(timer);
}
