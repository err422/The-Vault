/**
 * ============================================================================
 *  LoadingQuips.js — Unified VaultOS Personality & Quips Engine
 * ============================================================================
 *
 *  Serves rotating, zero-emoji quips across every surface of VaultOS:
 *    - Browser New Tab hero (`newTab`)
 *    - Lock & Sign-In Screen (`lock`)
 *    - Retro BIOS / TTY1 Boot Screen (`boot`)
 *    - Desktop Greeting & Focus Widget (`desktop`)
 *    - Loading screens (`games`, `browser`, `hub`, `store`, `generic`)
 *
 *  Respects `seriousMode` in `vault_os_settings_v1` so teachers, demos, or
 *  clean presentations automatically receive calm, understated status copy.
 * ============================================================================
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
    // Class-clown school & Chromebook humor
    'Look busy. The syllabus is definitely in another tab.',
    'Your Chromebook fan just shifted into third gear.',
    '4GB of RAM and a dream. Mostly a dream.',
    'Doing very important research that requires full-screen mode.',
    'The school Wi-Fi has two moods: offline and also offline.',
    'Window switching reflexes sharpened to perfection.',
    'Yes, this counts as computer science coursework.',
    'Currently running on 11% battery and pure optimism.',
    'Definitely finishing that slide deck in five minutes.',

    // Late-night dev & coding inside jokes
    'Works on my machine. Please do not test it on yours.',
    'It is not a bug. It is an undocumented side quest.',
    'Committed directly to main. Living dangerously today.',
    'One missing semicolon away from a completely different evening.',
    'Built at 2am with questionable posture and zero regrets.',
    'git blame says it was me. git blame is a snitch.',
    'Deploying on a Friday afternoon is a lifestyle choice.',
    'Refactored three files to avoid doing the actual task.',
    'Cleared the cache. Emotionally, not just in the browser.',

    // Dry deadpan tech sarcasm (SimCity / Discord / Unix fortune energy)
    'Reticulating splines since 1993.',
    'Now with 14% more pixels than legally required.',
    'Have you tried turning it off and pretending it never happened?',
    'A clean new tab is just a blank canvas for 47 open tabs.',
    'Your bookmarks bar is a museum of things you will read someday.',
    'Loading faster than a meeting that could have been an email.',
    'All tabs are equal, except the one playing audio somewhere.',
    'Zero popups, zero tracking pixels, mild existential commentary.',

    // Older-teen & adult nostalgia, coffee, and life
    'Remember when 128MB of RAM felt like infinite power?',
    'If real life had Ctrl+Z, half of Tuesday would be undone.',
    'Do not pick up the kitchen phone; this page is still loading.',
    'Powered by iced coffee and the illusion of inbox zero.',
    'Somewhere out there, a Windows 98 pipes screensaver is still running.',
    'You have survived 100% of your browser crashes so far.',
    'Please hold while we blow dust out of the cartridge.',
    'Your knees remember dial-up, even if your browser does not.',
    'Adulting is mostly remembering which password needed a symbol.',
    'Wait until you hear how long an MP3 used to take to download.',
    'Check your posture. Unclench your jaw. Drink some water.',
    'Somewhere, a forgotten Neopet is still waiting for an omelet.',

    // Unhinged expansion
    'Another tab. Your Chromebook just sighed in binary.',
    'Welcome back to the void. Tabs multiply when you\'re not looking.',
    'This is fine. Everything is fine. The fan disagrees.',
    'You could close some tabs. Or you could not. Chaos wins.',
    'New tab, same existential dread, same dying battery.',
    'Your browser history called. It wants a restraining order.',
    'Loading the illusion of productivity...',
    'One more tab won\'t hurt. Famous last words of every student.',
    'The void stares back and asks for more RAM.',
    'Fresh tab energy. It will not last.',
    'Congratulations, you found the least useful button.',
    'Your attention span just filed for divorce.',
    'Another window into the abyss. Enjoy the view.',
    'Tabs are free. Dignity is not.',
    'You opened this for a reason. Neither of us remembers it.',
    'The desktop is judging you from behind this tab.',
    'New tab protocol: deny, deflect, doomscroll.',
    'This tab will outlive your current motivation.',
    'Welcome to the party. The party is tabs.'
  ]),

  incognito: dedupeDeck([
    'Sure, "gift shopping." We will both pretend to believe that.',
    'Ah yes, the "I swear I know how to spell this word" window.',
    'Relax. Nobody needs to know you are about to Google "what is 7 times 8".',
    'Oh, going off the grid? Very mysterious. Very dramatic.',
    'Do not worry. We already forgot whatever you are about to type.',
    'Your secret is safe with us. Mostly because we are not writing it down.',
    'Checking how to spell "definitely" in private like a true professional.',
    'No judgment here. Well, maybe a tiny bit of silent eyebrow raising.',
    'Totally normal behavior opening an incognito window right now. Totally normal.',
    'Look at you, international person of mystery on school Wi-Fi.',
    'Whatever weird question you are about to ask, the internet has heard worse.',
    'We hid your Vault Hub status so your friends think you are touching grass.',
    'Do not look over your shoulder. Actually, maybe look over your shoulder.',
    'Ah, the witness protection program for embarrassing search queries.',
    'This window will self-destruct the second you close it. Zero evidence left behind.',
    'Go ahead, look up that symptom you definitely should not self-diagnose.',
    'Not saying you are procrastinating, just noticing the trench coat and sunglasses.',
    'Nothing saved, nothing remembered. Your dignity remains statistically intact.',
    'Opening incognito just to check if your own site works logged out. Classic.',
    'We will keep your secret. Unless you forget to mute the tab.',
    'Private session enabled. History and cookies stay clear.',
    'Private mode engaged. Try not to type your password into the search bar.',
    'Incognito mode: because your regular history is already a war crime.',
    'Nobody is watching. Except the website, the ISP, and your own shame.',
    'Private browsing is just public browsing with extra steps and denial.',
    'This tab dies when you close it. Your search history does not.',
    'You really thought this protected you from yourself?',
    'Incognito: the digital equivalent of whispering in an empty room.',
    'Whatever you\'re about to do, history will still judge you later.',
    'Nice try. The cookies still know.',
    'Private mode activated. Dignity mode remains offline.',
    'Your secrets are safe here. From everyone except the internet.',
    'Incognito doesn\'t make the regret temporary.',
    'We both know this isn\'t for \'research.\'',
    'Closing this tab will not erase what just happened.',
    'The only thing private here is how little you care about privacy.',
    'Incognito: for when regular tabs feel too honest.',
    'Your mom\'s old advice still applies. The browser just lies better.',
    'This mode exists so you can pretend the algorithm doesn\'t know you.',
    'Private browsing: theater for the chronically online.',
    'Whatever you searched, the fan spun up in solidarity.'
  ]),

  lock: dedupeDeck([
    // School & Chromebook
    'Welcome back. Your open tabs missed you.',
    'Totally doing serious academic research right now.',
    'Your Chromebook fan is already bracing for impact.',
    'Pro tip: Alt+L locks this desktop before anyone walks past.',
    'Keeping your desktop safe from wandering eyes since period 3.',

    // Late-night dev
    'Built at 2am. Held together by caffeine and semicolons.',
    'Every single setting actually works now. You are welcome.',
    'Session locked. Your unsaved thoughts remain safely in RAM.',
    'Localhost is quiet. Too quiet.',
    'Zero boxed web forms. 100% certified desktop obsidian.',

    // Deadpan tech
    'Remember to hydrate. Or do not. I am a lock screen.',
    'Unlocking does not automatically answer your unread messages.',
    'Password hint: probably not "password123". Hopefully.',
    'All systems nominal. Coffee levels critically unverified.',
    'Standing by like a polite 1999 screensaver.',

    // Older-teen & adult
    'If you remember burning mix CDs, your back probably hurts today.',
    'Step away, stretch your shoulders, then come right back.',
    'No one is judging the 23 tabs waiting behind this screen.',
    'This lock screen could have been a calendar invite.',
    'Wait a second before unlocking. Enjoy the quiet.',
    'Back from the real world? How were the graphics out there?',
    'Yes, you still have to pay taxes. No, VaultOS cannot do them.',
    'Safe mode for your dignity and your open browser windows.',

    // Unhinged expansion
    'The lock screen missed you. Mostly the free CPU cycles.',
    'Password or die trying. The Chromebook prefers the second option.',
    'Welcome back. Your tabs are still open and still judging.',
    'Time away from the screen did not fix the thermal throttling.',
    'The desktop waited. It has questions about your life choices.',
    'Locked for your protection. Mostly from yourself.',
    'Enter password to resume the slow-motion crash.',
    'The real world has better refresh rates. You came back anyway.',
    'Unlock to continue existing in low power mode.',
    'Your session missed you. The battery did not.',
    'Back already? The void kept your place.',
    'Password accepted. Chaos resumes.',
    'The lock screen is the only part of this OS still functional.',
    'You left. The tabs multiplied. Classic.',
    'Welcome home. Nothing has improved.',
    'Authentication successful. Motivation still pending.',
    'The real world was a side quest. Main story continues here.',
    'Lock screen energy: pure judgment in dark mode.',
    'You returned. The Chromebook is not impressed.'
  ]),

  boot: dedupeDeck([
    'fortune: Never deploy to production on a Friday unless you hate weekends.',
    'fortune: 640K ought to be enough for anybody. (Narrator: It was not.)',
    'fortune: The cloud is just somebody else\'s computer with better AC.',
    'fortune: Warning — coffee buffer underflow detected on /dev/brain0.',
    'fortune: Real programmers count from zero and forget to eat lunch.',
    'fortune: If it compiles on the first try, be deeply suspicious.',
    'fortune: Please refrain from feeding the Chromebook after midnight.',
    'fortune: Press any key to continue. No, not the power button.',
    'fortune: Back in 1999, this boot screen cost $1,899 plus monitor.',
    'fortune: Ctrl+Z does not work on real-world conversations. Verified.',
    'fortune: Have you checked if it is plugged in? Classic.',
    'fortune: Tip — Alt+L locks VaultOS faster than minimizing four windows.',
    'fortune: Loading nostalgia.ko ... 56k modem handshake skipped for your ears.',
    'fortune: Your future self will appreciate a clean desk and a saved file.',
    'fortune: Unix is user-friendly; it is just picky about its friends.',
    'fortune: Notice — three tabs are still playing lo-fi beats somewhere.',
    'fortune: Memory check failed. Continuing anyway because we have standards.',
    'fortune: Initializing the illusion that this Chromebook can run anything.',
    'fortune: Kernel panic avoided by pure spite and duct tape.',
    'fortune: Mounting /dev/null as your future plans.',
    'fortune: Loading drivers for hardware that gave up years ago.',
    'fortune: BIOS version: \'please stop opening tabs\'.',
    'fortune: Checking for updates... none exist that will save you.',
    'fortune: The system is ready. You are not.',
    'fortune: Boot sequence complete. Existential dread loaded successfully.',
    'fortune: RAM detected: insufficient. Proceeding with confidence.',
    'fortune: Thermal sensors report the laptop is already done with you.',
    'fortune: Starting services: procrastination, denial, Chrome tabs.',
    'fortune: Welcome to VaultOS. Please lower your expectations.',
    'fortune: Hardware self-test: everything is on fire but functional.',
    'fortune: Loading user profile: sleep-deprived and optimistic.',
    'fortune: The fan has entered the chat and it is not happy.',
    'fortune: System clock set to \'later\'.',
    'fortune: Initializing dark mode as a lifestyle choice.',
    'fortune: Boot complete. The void awaits your password.'
  ]),

  desktop: dedupeDeck([
    'Focus on what matters today. Or reorganize your dock twice.',
    'One task at a time. Forty-two browser tabs optional.',
    'Uncurl your shoulders. Your spine will send a thank-you note.',
    'Small wins still count, even after midnight.',
    'You made it this far without a blue screen of death.',
    'Clean desktop energy. Keep the chaos inside a folder named "Misc 2".',
    'Coffee is not a personality trait, yet here we are.',
    'Reminder: done beats perfect, especially at 11:58pm.',
    'If today feels slow, remember Windows 95 defragging a hard drive.',
    'Ship something small today. Break nothing important.',
    'Everything on your to-do list looks smaller once you start one item.',
    'A calm workspace is half the battle. Snacks are the other half.',
    'Check your water bottle. Yes, the one sitting three feet away.',
    'Quiet focus mode. Notifications can wait five minutes.',
    'Somewhere out there, your 2007 self thinks this setup is sci-fi.',
    'Take a breath. Close the tabs you opened three days ago.',
    'Your wallpaper is the only organized part of this setup.',
    'Desktop icons are just unresolved trauma with shortcuts.',
    'Focus mode activated. The tabs are already plotting against it.',
    'Welcome to the desktop. Please ignore the thermal warnings.',
    'Your files are sorted alphabetically by the order you gave up.',
    'This desktop has seen things. Mostly unfinished assignments.',
    'Minimalism is just procrastination with better aesthetics.',
    'The dock is full of good intentions and abandoned apps.',
    'Desktop cleared. Clutter relocated to your mental RAM.',
    'You organized once. The icons have since staged a coup.',
    'Wallpaper: the only high-resolution thing still working.',
    'Focus banner: you will not maintain this.',
    'Clean surface, chaotic soul. Classic student setup.',
    'The desktop is judging the number of open windows behind it.',
    'Icons arranged by denial and alphabetical regret.',
    'This is your command center. The command is mostly \'later\'.',
    'Desktop ready. Motivation still compiling.',
    'You have a beautiful empty desktop and 47 open tabs. Balance.',
    'The only thing more empty than this desktop is your sleep schedule.'
  ]),

  games: dedupeDeck([
    'Preparing interactive modules and catalog tiles...',
    'Warming up the sandboxed canvas environment...',
    'Syncing your saved favorites and recent items...',
    'Loading interactive catalog index...',
    'Initializing WebGL and HTML5 canvas layers...',
    'Organizing thumbnails and quick-search metadata...',
    'Checking sandbox isolation and viewport scaling...',
    'Almost ready to open your interactive library...'
  ]),

  hub: dedupeDeck([
    'Waking up the Community Hub servers... someone probably forgot to feed them.',
    'Fetching unread messages and dramatic friend requests...',
    'Connecting to the Lounge... act natural.',
    'Polishing everyone\'s custom avatar frames...',
    'Syncing live presence... yes, they can see you are online.',
    'Checking who is "studying" vs. actually playing Slope...',
    'Brewing fresh group-chat chaos...',
    'Loading messages that definitely could have been one text...',
    'Dusting off the virtual breakroom couch...',
    'Synchronizing inside jokes across multiple time zones...',
    'Dialing into the chatroom without kicking anyone off the landline...',
    'Checking who changed their nickname again...',
    'Syncing friend statuses: online, idle, or lying...',
    'Loading the group chat where no one is actually listening...',
    'Fetching messages from people who are also not doing homework...',
    'Scanning for anyone still awake at this hour...',
    'Updating presence: focused and in the zone...',
    'Connecting to the workspace where friends pretend to be productive...',
    'Loading DMs that should have stayed unread...',
    'Checking who left you on read for academic reasons...',
    'Fetching the channel where everyone shares links...',
    'Syncing notifications you will ignore until tomorrow...',
    'Loading the friends list. Most of them are ghosts now...',
    'Verifying who is actually online and who just forgot to log off...',
    'Pulling status updates from the chronically online...',
    'Connecting to the group that only talks at 2 AM...',
    'Loading chat history. Regret included free of charge...',
    'Scanning for study buddies who are currently online...',
    'Fetching the channel where productivity goes to die...',
    'Updating the roster of people who said \'five more minutes\'...',
    'Hub ready. Social battery is not.'
  ]),

  browser: dedupeDeck([
    'Opening a fresh browsing session...',
    'Preparing your workspace tab...',
    'Warming up the page renderer...',
    'Negotiating TLS handshakes with extreme politeness...',
    'Sweeping away cookie banners so you do not have to...',
    'Asking DNS politely where that website lives...',
    'Untangling fiber-optic cables one millisecond at a time...',
    'Remembering dial-up so you appreciate this two-second load...',
    'Establishing a fast connection to the web page...',
    'Summoning HTML, CSS, and at least 14 megabytes of JavaScript...',
    'Fetching the internet. All of it looks fine, mostly...',
    'Warming up the browser tab engine...',
    'Loading the page. Your patience is the real bottleneck...',
    'Fetching resources from a server that also needs a nap...',
    'Parsing scripts that could have been a static image...',
    'Downloading trackers so the internet can know you better...',
    'Rendering a site designed by someone who hates batteries...',
    'Waiting for the CDN to remember it exists...',
    'Loading ads first, content never...',
    'Compiling enough JavaScript to heat a small room...',
    'Resolving DNS while your attention span expires...',
    'Fetching the page. Estimated time: one existential crisis...',
    'Loading fonts that weigh more than the actual content...',
    'Connecting to the internet. The internet is unimpressed...',
    'Downloading the same 3MB of framework code for the 40th time...',
    'Waiting for the spinner to finish spinning into the void...',
    'Parsing cookies that know more about you than your parents...',
    'Loading the site. Please do not refresh. It will only make it worse...',
    'Fetching more JavaScript. Always more JavaScript...',
    'Initializing the part where the page pretends to be fast...',
    'Browser ready. The web is not.'
  ]),

  store: dedupeDeck([
    'Stocking the Vault App Store shelves...',
    'Polishing shiny new desktop icons...',
    'Checking which apps you forgot to pin to your dock...',
    'Sorting utilities from distractions... poorly...',
    'Inspecting packages for unnecessary subscription tiers (found zero)...',
    'Unpacking fresh software without a single "restart required" prompt...',
    'Curating tools that actually fit inside 100% of your screen...',
    'Organizing the digital aisle by vibes and utility...',
    'Loading apps you will install and never open again...',
    'Fetching recommendations based on your worst habits...',
    'Cataloging software that will further destroy your battery...',
    'Scanning for tools that promise productivity and deliver tabs...',
    'Loading the store. Your free space is already scared...',
    'Sorting by \'most likely to be abandoned in a week\'...',
    'Fetching updates for apps you forgot existed...',
    'Preparing the illusion of choice among identical utilities...',
    'Loading featured apps. Featured in how quickly they drain RAM...',
    'Checking for anything that does not require an account...',
    'Sorting free from freemium from \'why is this $4.99\'...',
    'Loading the section where good intentions go to die...',
    'Fetching the apps that will sit in your dock forever unused...',
    'Scanning categories: utilities, web apps, and pure focus...',
    'Preparing install buttons that lead to disappointment...',
    'Loading reviews written by people who never used the app...',
    'Sorting by size so you know which one kills the Chromebook first...',
    'Fetching the storefront of broken promises...',
    'Store ready. Your storage is not.'
  ]),

  generic: dedupeDeck([
    'Bootstrapping modules... totally knew what we were doing at 2am.',
    'Loading... please do not aggressively spam-click the dock.',
    'Spinning up the VaultOS runtime...',
    'Reticulating splines and double-checking the semicolons...',
    'Brewing digital espresso for the main thread...',
    'Teaching the CPU to count to 60 every second...',
    'Aligning glassmorphism layers to sub-pixel perfection...',
    'Consulting the ancient Stack Overflow scrolls...',
    'Waiting politely for the garbage collector to finish sweeping...',
    'Almost there. Appreciate the brief pause in a noisy world...',
    'Almost ready. Or at least close enough to pretend.',
    'Processing... the universe is still compiling.',
    'Please wait while nothing particularly useful happens...',
    'Loading in progress. Your expectations should not be.',
    'Working on it. Define \'it\' however you like.',
    'Still loading. The spinner is the only honest part of this OS.',
    'Please stand by while the application considers existing...',
    'Loading... this may take longer than your remaining battery.',
    'Almost there. \'There\' is a flexible concept.',
    'Please wait. Or don\'t. The result will be the same.',
    'Loading sequence initiated. Hope is optional.',
    'Still thinking. Or at least the progress bar is.',
    'Please hold. The app is having a moment.',
    'Loading... do not refresh. It already hates you.',
    'Working... results may vary and probably will.',
    'Please wait while we pretend this is optimized...',
    'Loading complete is a myth we tell ourselves.',
    'Still going. The fan is the real progress indicator.',
    'Almost done. Famous last words of every loading screen.'
  ])
};

export const HOLIDAY_DECKS = {
  newTab: dedupeDeck([
    'Warm lights, quiet snow, and at least 14 tabs still open before winter break.',
    'Untangling 400 feet of warm-white fairy lights in the background.',
    'Compiling snowballs at 60 frames per second.',
    'Running on peppermint cocoa and the faint hope of a snow day.',
    'The fireplace is crackling. Your laptop fan is harmonizing with it.',
    'Definitely finishing that last assignment before winter break starts.',
    'Checking the weather forecast for a 0.2-inch miracle.',
    'All is calm, all is bright, except the 28 tabs waiting in the background.',
    'Warm mug nearby. Cold glass outside. Clean obsidian inside.',
    'Wrapped in a blanket, debugging by fairy light.'
  ]),
  lock: dedupeDeck([
    'Step back into the warmth. Your tabs kept the fireplace going.',
    'Quiet winter evening. Enter your credentials to return.',
    'Snow is still falling gently behind this lock screen.',
    'Keeping your workspace cozy and safe from wandering eyes.',
    'Warm cocoa status: unverified. Desktop status: ready.'
  ]),
  boot: dedupeDeck([
    'fortune: Mounting /dev/northpole ... 24.12 TB of holiday cheer verified.',
    'fortune: Checking Naughty/Nice ledger ... entry marked "ships clean code".',
    'fortune: Warning — hot cocoa buffer critically low on /dev/mug0.',
    'fortune: Untangling /etc/fairy-lights.conf without a single knot.',
    'fortune: Snowfall daemon calibrated for quiet winter nights.',
    'fortune: Wishing you zero merge conflicts and a warm December.',
    'fortune: Sleigh telemetry nominal. Local fireplace crackling softly.'
  ]),
  desktop: dedupeDeck([
    'Quiet snowfall, warm lights, and one calm task at a time.',
    'Cozy December mode active. Open Winter Lounge in the top bar for Hearth Lofi.',
    'Unclench your shoulders, grab something warm, and enjoy the quiet.',
    'Fairy lights up, distractions down. Cozy focus season.',
    'A calm winter desk makes December nights feel twice as peaceful.',
    'Warm tungsten glow, crisp snow outside, clean obsidian inside.',
    'Slow down for a minute. Even the snowflakes are taking their time.'
  ]),
  hub: dedupeDeck([
    'Warming up the winter lounge... cocoa mugs queued.',
    'Syncing December presence across snowy time zones...',
    'Checking who is studying and who already clocked out for winter break...',
    'Hanging virtual fairy lights across the group chat...'
  ]),
  browser: dedupeDeck([
    'Gliding across snowy fiber-optic cables...',
    'Warming up the renderer by the fireplace...',
    'Negotiating a very polite winter TLS handshake...'
  ]),
  store: dedupeDeck([
    'Dusting light snow off the Vault App Store shelves...',
    'Wrapping fresh desktop tools with zero subscription strings attached...'
  ]),
  generic: dedupeDeck([
    'Warming up the hot cocoa buffer...',
    'Untangling warm-white fairy lights...',
    'Calibrating gentle snowfall physics...',
    'Cozying up the VaultOS runtime...'
  ])
};

/**
 * Pick a random quip from a named deck without repeating the previous one.
 * Automatically switches to calm professional copy when Serious Mode is enabled,
 * and blends cozy December quips during Holiday Mode.
 */
export function getLoadingQuip(deck = 'generic', previous = '') {
  const serious = isSeriousMode();
  const useHoliday = !serious && isHolidayEnabled() && HOLIDAY_DECKS[deck] && Math.random() < 0.72;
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
    title = 'Click for a fresh quote'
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
 * Returns a stop() cleanup function that clears timers and click listeners.
 */
export function startQuipCycle(targetEl, deck = 'generic', intervalMs = 2400) {
  if (!targetEl) return () => {};

  let current = getLoadingQuip(deck);
  let fadeTimer = null;
  targetEl.textContent = current;
  targetEl.style.transition = 'opacity 180ms ease';
  targetEl.style.cursor = 'pointer';
  targetEl.title = 'Click for another quip';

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
