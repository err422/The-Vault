/**
 * ============================================================================
 *  AppPackageManager.js — Unified Store Catalog, Install/Uninstall & Sync
 * ============================================================================
 *  Manages the full lifecycle of VaultOS applications:
 *   - Built-in system apps (uninstallable except `app-store` and `settings`)
 *   - 4 Vault Original native mini-apps (Pomodoro, Pixel Canvas, Synth, Tasks)
 *   - 10 Curated standalone Web Apps (YouTube, Spotify, Discord, etc.)
 *   - User-created Custom Web Apps (any URL + favicon/custom icon + compatibility toggle)
 *   - Installable Activity Hub items from `Data/games.json`
 *   - Sarcastic VaultOS ratings & reviews + user-submitted reviews
 *   - Full Firebase cloud sync hydration via `SettingsManager`
 * ============================================================================
 */

import store from './Store.js';
import appRegistry from './AppRegistry.js';
import windowManager from './WindowManager.js';
import settingsManager from './SettingsManager.js';
import notificationManager from './NotificationManager.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from './Version.js';
import { registerDynamicAppIcon, unregisterDynamicAppIcon } from '../ui/IconRegistry.js';

import FocusPomodoroApp from '../apps/FocusPomodoroApp.js';
import PixelCanvasApp from '../apps/PixelCanvasApp.js';
import SynthSoundboardApp from '../apps/SynthSoundboardApp.js';
import QuickTasksApp from '../apps/QuickTasksApp.js';
import VaultCardsApp from '../apps/VaultCardsApp.js';
import GradeLabApp from '../apps/GradeLabApp.js';
import ScienceLabApp from '../apps/ScienceLabApp.js';
import EssayForgeApp from '../apps/EssayForgeApp.js';
import BitLabApp from '../apps/BitLabApp.js';
import { createStandaloneWebAppManifest } from '../apps/WebAppHost.js';

export const PROTECTED_APP_IDS = new Set(['app-store', 'settings']);
const HIDDEN_FROM_STORE = new Set(['vault-plus-admin']);

const MINI_APP_MANIFESTS = new Map([
  [FocusPomodoroApp.id, FocusPomodoroApp],
  [PixelCanvasApp.id, PixelCanvasApp],
  [SynthSoundboardApp.id, SynthSoundboardApp],
  [QuickTasksApp.id, QuickTasksApp],
  [VaultCardsApp.id, VaultCardsApp],
  [GradeLabApp.id, GradeLabApp],
  [ScienceLabApp.id, ScienceLabApp],
  [EssayForgeApp.id, EssayForgeApp],
  [BitLabApp.id, BitLabApp]
]);

const CURATED_WEB_APP_DEFS = [
  {
    id: 'web-youtube',
    name: 'YouTube',
    url: 'https://www.youtube.com',
    category: 'Entertainment',
    tagline: 'Videos, study playlists, and accidental 3-hour rabbit holes.',
    description: 'Watch tutorials, lofi study streams, and video essays in a clean standalone window with zero browser tab clutter.',
    developer: 'Google LLC · Web Wrapper',
    version: '2.4',
    size: '1.2 MB',
    rating: 4.8,
    ratingCount: 14820,
    accent: '#ef4444',
    compatMode: true,
    highlights: [
      'Dedicated standalone window without distracting browser tabs',
      'Instant Compatibility View and Direct Frame switching',
      'One-click fullscreen theater playback'
    ],
    reviews: [
      { author: 'lofi_survivor', rating: 5, date: '2d ago', title: 'Saved my finals week', body: 'Opened it for a 6-minute calculus explanation. Somehow learned how medieval trebuchets work too. 10/10.' },
      { author: 'tab_hoarder99', rating: 4, date: '1w ago', title: 'Cleaner than 47 browser tabs', body: 'Having YouTube as its own desktop window stops me from losing my music in a sea of tabs.' },
      { author: 'chromebook_fan', rating: 5, date: '2w ago', title: 'My fan only cried a little', body: 'Loaded fast and didn’t even make my desk warm enough to fry an egg.' }
    ]
  },
  {
    id: 'web-spotify',
    name: 'Spotify',
    url: 'https://open.spotify.com',
    category: 'Entertainment',
    tagline: 'Playlists, podcasts, and main-character study soundtracks.',
    description: 'Keep Spotify Web Player pinned right on your VaultOS desktop or dock. Perfect companion while writing notes, coding, or running Pomodoro sprints.',
    developer: 'Spotify AB · Web Wrapper',
    version: '2.1',
    size: '1.1 MB',
    rating: 4.7,
    ratingCount: 11240,
    accent: '#22c55e',
    compatMode: true,
    highlights: [
      'Standalone player window that stays tucked in your dock',
      'Built-in compatibility rendering with one-click view switching',
      'Pairs smoothly with Focus Pomodoro sprints'
    ],
    reviews: [
      { author: 'aux_cord_ceo', rating: 5, date: '3d ago', title: 'Essential dock resident', body: 'Stays pinned next to Notes and never accidentally gets closed when I rage-close browser tabs.' },
      { author: 'night_owl', rating: 4, date: '9d ago', title: 'Clean glass vibes', body: 'Matches the VaultOS obsidian dark theme like it was born here.' }
    ]
  },
  {
    id: 'web-discord',
    name: 'Discord',
    url: 'https://discord.com/app',
    category: 'Social',
    tagline: 'Group chats, study servers, and midnight voice calls.',
    description: 'Run Discord in its own dedicated VaultOS app window so you can stay connected without keeping extra browser windows open.',
    developer: 'Discord Inc. · Web Wrapper',
    version: '2.3',
    size: '1.4 MB',
    rating: 4.6,
    ratingCount: 9840,
    accent: '#6366f1',
    compatMode: true,
    highlights: [
      'Dedicated desktop icon and dock presence',
      'Smooth embedded web view with alternate server fallback',
      'Quick handoff to Vault Browser whenever needed'
    ],
    reviews: [
      { author: 'ping_victim', rating: 5, date: '1d ago', title: '@everyone approved', body: 'Now I can ignore 43 unread server pings in a separate, much classier window.' },
      { author: 'study_guild', rating: 4, date: '6d ago', title: 'Solid standalone wrapper', body: 'Works way nicer than digging through open tabs every five minutes.' }
    ]
  },
  {
    id: 'web-docs',
    name: 'Google Docs',
    url: 'https://docs.google.com',
    category: 'Productivity',
    tagline: 'Essays, lab reports, and frantic 11:58 PM submissions.',
    description: 'Launch Google Docs as a distraction-free desktop writing app. Draft essays, collaborate on group slides, and switch smoothly between Compatibility or Direct view.',
    developer: 'Google Workspace · Web Wrapper',
    version: '2.0',
    size: '1.0 MB',
    rating: 4.8,
    ratingCount: 8310,
    accent: '#3b82f6',
    compatMode: false,
    highlights: [
      'Direct-mode default for fast cloud login and editing',
      'Optional Compatibility View toggle right in the app bar',
      'Opens in a clean full-height document window'
    ],
    reviews: [
      { author: 'deadline_wizard', rating: 5, date: '4d ago', title: 'Typed 1,400 words in 40 minutes', body: 'Nothing motivates like a blank white page and a ticking Pomodoro ring.' },
      { author: 'group_project_solo', rating: 5, date: '11d ago', title: 'Carrying my team since 2024', body: 'Version history still proves I wrote 98% of the lab report.' }
    ]
  },
  {
    id: 'web-photopea',
    name: 'Photopea',
    url: 'https://www.photopea.com',
    category: 'Creative',
    tagline: 'Full layer-based PSD, XCF, and image editor in a window.',
    description: 'Edit PSDs, remove backgrounds, design thumbnails, and tweak color grading with a pro-grade raster & vector editor right inside VaultOS.',
    developer: 'Photopea · Web Wrapper',
    version: '2.2',
    size: '1.3 MB',
    rating: 4.9,
    ratingCount: 7420,
    accent: '#14b8a6',
    compatMode: true,
    highlights: [
      'Supports PSD, Sketch, XD, PNG, SVG, and RAW workflows',
      'Full-window canvas layout with one-click fullscreen',
      'Zero subscription fee and instant launch'
    ],
    reviews: [
      { author: 'layer_0_copy_final', rating: 5, date: '2d ago', title: 'Saved me $60 a month', body: 'Edited my poster, made a meme, and exported a crisp PNG without selling a kidney to Adobe.' },
      { author: 'pixel_perfection', rating: 5, date: '1w ago', title: 'Ridiculously capable', body: 'Runs shockingly well inside a VaultOS window.' }
    ]
  },
  {
    id: 'web-desmos',
    name: 'Desmos',
    url: 'https://www.desmos.com/calculator',
    category: 'Education',
    tagline: 'Interactive graphing calculator for algebra through calculus.',
    description: 'Plot functions, animate sliders, visualize derivatives, and check your homework graphs instantly alongside VaultMath.',
    developer: 'Desmos Studio · Web Wrapper',
    version: '1.9',
    size: '0.9 MB',
    rating: 4.9,
    ratingCount: 6150,
    accent: '#16a34a',
    compatMode: false,
    highlights: [
      'Fast direct-load graphing canvas with compatibility fallback',
      'Resize side-by-side with Quick Tasks or Notes',
      'Supports sliders, inequalities, and polar plots'
    ],
    reviews: [
      { author: 'sine_wave_enjoyer', rating: 5, date: '5d ago', title: 'Passed Pre-Calc because of this', body: 'Drew a parabola, then accidentally spent 25 minutes animating a smiley face with equations.' },
      { author: 'ap_calc_survivor', rating: 5, date: '2w ago', title: 'Instant math sanity check', body: 'Pairing this next to VaultMath feels like a cheat code.' }
    ]
  },
  {
    id: 'web-wikipedia',
    name: 'Wikipedia',
    url: 'https://en.wikipedia.org',
    category: 'Education',
    tagline: 'The free encyclopedia (and your favorite citation launchpad).',
    description: 'Research topics, browse citations, and jump down late-night knowledge rabbit holes in a dedicated reading window.',
    developer: 'Wikimedia · Web Wrapper',
    version: '1.8',
    size: '0.8 MB',
    rating: 4.8,
    ratingCount: 5490,
    accent: '#94a3b8',
    compatMode: true,
    highlights: [
      'Clean distraction-free reference window',
      'Smooth built-in Compatibility View support',
      'Great side-by-side companion for Notes'
    ],
    reviews: [
      { author: 'scroll_bottom_citations', rating: 5, date: '3d ago', title: 'Pro tip: cite the footnotes', body: 'My teacher said don’t cite Wikipedia. So I just clicked reference [14] like a scholar.' }
    ]
  },
  {
    id: 'web-codepen',
    name: 'CodePen',
    url: 'https://codepen.io',
    category: 'Developer',
    tagline: 'Front-end playground for HTML, CSS, JS, and shader experiments.',
    description: 'Prototype layouts, test CSS tricks, and explore community UI pens in a standalone developer window.',
    developer: 'CodePen · Web Wrapper',
    version: '2.0',
    size: '1.1 MB',
    rating: 4.7,
    ratingCount: 4120,
    accent: '#e2e8f0',
    compatMode: true,
    highlights: [
      'Standalone coding sandbox outside your main browser',
      'Toggle Compatibility or Direct mode with a single click',
      'Fullscreen editor support'
    ],
    reviews: [
      { author: 'css_center_div', rating: 5, date: '6d ago', title: 'Finally centered a div', body: 'Only took 19 flexbox properties and a brief existential crisis.' }
    ]
  },
  {
    id: 'web-twitch',
    name: 'Twitch',
    url: 'https://www.twitch.tv',
    category: 'Entertainment',
    tagline: 'Live video streams, creative channels, and cozy coworking.',
    description: 'Keep your favorite stream running in a compact corner window while working on your VaultOS desktop.',
    developer: 'Twitch Interactive · Web Wrapper',
    version: '2.1',
    size: '1.2 MB',
    rating: 4.5,
    ratingCount: 6830,
    accent: '#9333ea',
    compatMode: true,
    highlights: [
      'Resizable corner-friendly live stream window',
      'Built-in alternate server fallback switching',
      'Fullscreen player mode'
    ],
    reviews: [
      { author: 'second_monitor_vibes', rating: 4, date: '4d ago', title: 'Pocket second monitor', body: 'Snap it to the right half of the desktop while grinding Clicker Heroes.' }
    ]
  },
  {
    id: 'web-notion',
    name: 'Notion',
    url: 'https://www.notion.so',
    category: 'Productivity',
    tagline: 'All-in-one workspace for wikis, syllabi, and life dashboards.',
    description: 'Run your Notion workspace like a native desktop app with quick dock pinning and instant window switching.',
    developer: 'Notion Labs · Web Wrapper',
    version: '2.0',
    size: '1.1 MB',
    rating: 4.7,
    ratingCount: 5290,
    accent: '#cbd5e1',
    compatMode: false,
    highlights: [
      'Direct-mode default for seamless account sessions',
      'Optional Compatibility View toggle in the top app bar',
      'Pin to Dock for instant workspace access'
    ],
    reviews: [
      { author: 'aesthetic_planner', rating: 5, date: '5d ago', title: 'Spent 3 hours decorating my to-do list', body: 'Did zero actual homework, but my semester dashboard belongs in a museum.' }
    ]
  }
];

const CATALOG_METADATA = {
  // ── 4 Brand-New Vault Original Native Mini-Apps ───────────────────────
  'focus-pomodoro': {
    id: 'focus-pomodoro',
    name: 'Focus Pomodoro',
    section: 'mini-app',
    category: 'Originals',
    tagline: 'Precision timer paired with a live Web Audio ambient soundscape.',
    description: 'Lock in with customizable Focus, Short Break, and Long Break intervals, an animated circular progress ring, daily streak tracking, and 4 zero-download procedural soundscapes (Brown Noise, Soft Rain, Fireplace, Deep Drone) synthesized right in your browser.',
    developer: 'Vault Originals',
    version: '1.0',
    size: '148 KB',
    rating: 4.9,
    ratingCount: 3840,
    accent: '#f97316',
    featuredImage: '/src/assets/images/store_card_focus_studio_1796778262444.jpg',
    highlights: [
      'Procedural Web Audio mixer: Brown Noise, Soft Rain, Fireplace & Deep Drone',
      'Custom Focus / Break durations with live SVG ring & session streak',
      'Soft harmonic completion chime with zero external audio downloads'
    ],
    reviews: [
      { author: 'finals_boss', rating: 5, date: '1d ago', title: 'Brown noise + 25m sprints = magic', body: 'Blocked out the entire hallway and finished a 5-page paper without checking my phone once.' },
      { author: 'procrastination_pro', rating: 5, date: '4d ago', title: 'Actually made me start', body: 'The soft rain synth is genuinely better than half the paid focus apps out there.' },
      { author: 'chromebook_zen', rating: 5, date: '1w ago', title: 'Zero lag, zero ads', body: 'Runs completely offline in Web Audio and weighs less than a single meme PNG.' }
    ]
  },
  'pixel-canvas': {
    id: 'pixel-canvas',
    name: 'Pixel Canvas',
    section: 'mini-app',
    category: 'Creative',
    tagline: 'Crisp pixel-art & sprite studio with mirror mode and PNG export.',
    description: 'Sketch retro game sprites, custom icons, and pixel illustrations on 16×16, 24×24, or 32×32 grids. Includes Pencil, Eraser, Flood Fill, Eyedropper, Horizontal Symmetry Mirror, Undo/Redo history, curated palettes, PNG download, and VirtualFS save.',
    developer: 'Vault Originals',
    version: '1.0',
    size: '164 KB',
    rating: 4.9,
    ratingCount: 2910,
    accent: '#ec4899',
    highlights: [
      '16×16, 24×24, and 32×32 pixel grids with crisp nearest-neighbor rendering',
      'Pencil, Eraser, Flood Fill, Eyedropper, Mirror X symmetry & 30-step Undo/Redo',
      'Export crisp upscaled PNGs or save projects directly to VaultFS'
    ],
    reviews: [
      { author: 'sprite_smith', rating: 5, date: '2d ago', title: 'Mirror X is pure dopamine', body: 'Made an entire sci-fi helmet sprite in 4 minutes flat. Flood fill works like a dream.' },
      { author: 'doodle_during_lecture', rating: 5, date: '5d ago', title: 'Better than MS Paint', body: 'My notebook margins are finally safe. The Obsidian Neon palette slaps.' }
    ]
  },
  'synth-soundboard': {
    id: 'synth-soundboard',
    name: 'Synth & Soundboard',
    section: 'mini-app',
    category: 'Creative',
    tagline: '16 Web Audio FX pads, playable poly-synth, and live oscilloscope.',
    description: 'Trigger 16 synthesized sound effects and meme stingers (Airhorn, Vine Boom, Bruh Drop, Rimshot, Retro Coin, Victory Fanfare, Glitch Zap, and more), jam on a 13-key polyphonic synth keyboard, tweak waveforms and pitch, and watch your sound waves dance on a live oscilloscope.',
    developer: 'Vault Originals',
    version: '1.0',
    size: '176 KB',
    rating: 4.8,
    ratingCount: 4290,
    accent: '#a855f7',
    highlights: [
      '16 instant synthesized FX & meme pads with keyboard triggers',
      'Playable 1-octave polyphonic synthesizer (Sine, Triangle, Sawtooth, Square)',
      'Real-time Web Audio AnalyserNode oscilloscope with master pitch & volume'
    ],
    reviews: [
      { author: 'vine_boom_enthusiast', rating: 5, date: '1d ago', title: 'Worth installing for the Vine Boom alone', body: 'My roommate said something mildly questionable and I hit Pad 2 in 0.3 seconds. Legendary.' },
      { author: 'bedroom_producer', rating: 5, date: '3d ago', title: 'Shockingly legit synth', body: 'Sawtooth bassline + live oscilloscope looks straight out of a studio rack.' }
    ]
  },
  'quick-tasks': {
    id: 'quick-tasks',
    name: 'Quick Tasks',
    section: 'mini-app',
    category: 'Productivity',
    tagline: 'Drag-and-drop Homework & Sprint Kanban with Markdown export.',
    description: 'Organize assignments, exam prep, and personal goals across To Do, In Progress, and Done columns. Filter by priority, tag by class subject, drag cards across stages, and export a clean Markdown checklist directly into your Vault Documents folder.',
    developer: 'Vault Originals',
    version: '1.0',
    size: '132 KB',
    rating: 4.8,
    ratingCount: 2640,
    accent: '#3b82f6',
    highlights: [
      'Three-column drag-and-drop Kanban board (To Do, In Progress, Done)',
      'Subject tags, priority indicators, due dates, and instant search filtering',
      'One-click Markdown export directly to VaultFS Documents/tasks.md'
    ],
    reviews: [
      { author: 'ap_chem_warrior', rating: 5, date: '2d ago', title: 'Moving a card to Done feels incredible', body: 'Finally stopped writing homework on the back of my hand in blue ballpoint pen.' },
      { author: 'clean_desk_club', rating: 5, date: '1w ago', title: 'Zero bloat', body: 'Opens instantly, saves locally, and exports clean Markdown to Notes.' }
    ]
  },

  // ── 5 VaultOS Education Suite Installable Native Apps ─────────────────
  'vault-cards': {
    id: 'vault-cards',
    name: 'VaultCards',
    section: 'mini-app',
    category: 'Education',
    tagline: 'Flashcards & spaced-repetition studio with Quiz, Match, Written & Quizlet import.',
    description: 'Master AP terms, SAT vocabulary, and custom study decks completely offline. Flip cards with Leitner spaced repetition, drill with Multiple Choice, timed Match grids, and Written Recall, paste-import from Quizlet or CSV, share decks via 24-hour codes, and export to Google Docs or print-ready PDF worksheets.',
    developer: 'Vault Education',
    version: '1.0',
    size: '168 KB',
    rating: 4.9,
    ratingCount: 5180,
    accent: '#8b5cf6',
    highlights: [
      'Flip SRS mastery, Multiple Choice Quiz, timed Match Grid & Written Recall modes',
      'Preloaded AP World History, SAT Vocab & Periodic Elements starter decks + Quizlet/CSV paste import',
      '24-hour deck share codes, Copy for Google Docs, Print Study Sheet & Light Paper toggle'
    ],
    reviews: [
      { author: 'apush_survivor', rating: 5, date: '1d ago', title: 'Pasted my Quizlet set in 2 seconds', body: 'Match mode + Paper Mode saved my eyes during a 1 AM study grind.' },
      { author: 'sat_vocab_grind', rating: 5, date: '3d ago', title: 'Offline and zero paywalls', body: 'No annoying study limits or popups. Just clean spaced repetition.' }
    ]
  },
  'grade-lab': {
    id: 'grade-lab',
    name: 'GradeLab',
    section: 'mini-app',
    category: 'Education',
    tagline: 'Weighted & unweighted GPA tracker plus "What do I need on the final?" solver.',
    description: 'Track courses across multiple semesters with Regular (4.0), Honors (+0.5), and AP/IB (+1.0) GPA scales. Switch to the Final Exam Calculator to slide current grade, target grade, and exam weight with an instant What-If score projection table, Docs copy, and printable PDF report.',
    developer: 'Vault Education',
    version: '1.0',
    size: '124 KB',
    rating: 4.9,
    ratingCount: 4410,
    accent: '#10b981',
    highlights: [
      'Multi-semester Weighted & Unweighted GPA calculator (Regular, Honors, AP/IB)',
      'Interactive Final Exam Needed calculator with sliders, presets & What-If score table',
      'Cloud-synced with Firebase accounts, Copy for Docs, Print PDF & Light Paper toggle'
    ],
    reviews: [
      { author: 'finals_calculator', rating: 5, date: '2d ago', title: 'Answered the most stressful question fast', body: 'Found out I only need an 84% on my AP Bio final to keep an A. Instant relief.' }
    ]
  },
  'science-lab': {
    id: 'science-lab',
    name: 'ScienceLab',
    section: 'mini-app',
    category: 'Education',
    tagline: '118-element Periodic Table, Molar Mass, Equation Balancer, Physics & Biology lab.',
    description: 'An all-in-one offline STEM workbench: explore all 118 elements with electron configurations and a nested-formula Molar Mass parser, balance chemical equations with stoichiometry tables, solve Physics kinematics & Ohm’s/series-parallel circuits, and inspect interactive SVG Cell/Mitosis diagrams plus Monohybrid & Dihybrid Punnett Squares.',
    developer: 'Vault Education',
    version: '1.0',
    size: '236 KB',
    rating: 5.0,
    ratingCount: 6290,
    accent: '#06b6d4',
    highlights: [
      'Complete 118-element Periodic Table with category filters & nested Molar Mass calculator',
      'Exact Chemical Equation Balancer + Stoichiometry mole/gram ratio helper',
      'Physics Kinematics & Circuit Solver + interactive Biology SVG diagrams & Punnett Squares'
    ],
    reviews: [
      { author: 'stoich_enjoyer', rating: 5, date: '1d ago', title: 'Balanced Fe2O3 + CO instantly', body: 'Having molar mass, kinematics, and Punnett squares in one offline window is huge.' }
    ]
  },
  'essay-forge': {
    id: 'essay-forge',
    name: 'EssayForge',
    section: 'mini-app',
    category: 'Education',
    tagline: 'Essay Outliner with readability stats plus MLA 9, APA 7 & Chicago 17 citations.',
    description: 'Draft structured essays with thesis, body paragraphs, and conclusion sections alongside live word-goal tracking and Flesch-Kincaid Grade Level readability stats. Build properly formatted MLA 9, APA 7, and Chicago 17 citations, generate an alphabetized bibliography, and copy rich formatted text straight into Google Docs or Word.',
    developer: 'Vault Education',
    version: '1.0',
    size: '154 KB',
    rating: 4.8,
    ratingCount: 3920,
    accent: '#f59e0b',
    highlights: [
      'Structured Essay Outliner with live word goal bar, reading time & Flesch-Kincaid stats',
      'MLA 9, APA 7, and Chicago 17 citation builder for websites, books, journals & videos',
      'Copy formatted bibliography with italics & hanging indents for Google Docs/Word + Print PDF'
    ],
    reviews: [
      { author: 'ap_lang_writer', rating: 5, date: '2d ago', title: 'Hanging indents paste right into Docs', body: 'No more fighting sketchy citation websites full of popups before midnight.' }
    ]
  },
  'bit-lab': {
    id: 'bit-lab',
    name: 'BitLab',
    section: 'mini-app',
    category: 'Education',
    tagline: 'Binary, Hex, ASCII converter & interactive Logic Gate / Half-Adder workbench.',
    description: 'Built for AP Computer Science Principles & CS students: toggle interactive 8-bit register switches to watch Binary, Unsigned Decimal, Two’s Complement, Hex, and Octal update live; encode/decode text with a searchable ASCII table; and wire interactive AND/OR/XOR/NAND/NOR/NOT gates & a Half-Adder with live Truth Tables.',
    developer: 'Vault Education',
    version: '1.0',
    size: '138 KB',
    rating: 4.9,
    ratingCount: 3150,
    accent: '#3b82f6',
    highlights: [
      'Interactive 8-bit switches with live Binary, Decimal, Hex, Octal & Two’s Complement',
      'Instant Text ↔ Binary / Hex / Decimal ASCII encoder & clickable reference chart',
      'Interactive Logic Gate & Half-Adder simulator with live Truth Table highlighting'
    ],
    reviews: [
      { author: 'ap_csp_coder', rating: 5, date: '4d ago', title: 'Makes two’s complement click', body: 'Flipping the MSB bit and seeing the signed value change live helped me ace my quiz.' }
    ]
  },

  // ── Built-In Core VaultOS Apps ────────────────────────────────────────
  'vault-hub': {
    id: 'vault-hub',
    name: 'Vault Hub',
    section: 'builtin',
    category: 'Social',
    tagline: 'Community lobby, live activity pulse, and Vault quick launch.',
    description: 'Your social command center inside VaultOS. Catch up with friends, explore featured community updates, and jump into shared sessions.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '420 KB',
    rating: 4.7,
    ratingCount: 5120,
    accent: '#8b5cf6',
    highlights: ['Live community activity feed', 'Quick social status & friend presence', 'Direct Vault shortcuts'],
    reviews: [
      { author: 'vault_regular', rating: 5, date: '4d ago', title: 'Home base', body: 'First thing I open after unlocking the desktop.' }
    ]
  },
  browser: {
    id: 'browser',
    name: 'Vault Browser',
    section: 'builtin',
    category: 'Utilities',
    tagline: 'Multi-tab desktop web browser with Speed Dial and Incognito mode.',
    description: 'Browse the web with multi-tab management, custom speed dials, private Incognito sessions, and one-click Pin to Desktop shortcuts.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '890 KB',
    rating: 4.8,
    ratingCount: 12410,
    accent: '#38bdf8',
    highlights: ['Clean multi-tab interface with Compatibility View', 'Incognito mode with DuckDuckGo default', 'Custom speed dials & keyboard shortcuts'],
    reviews: [
      { author: 'tab_navigator', rating: 5, date: '2d ago', title: 'Carries the whole OS', body: 'Pinning my favorite study sites straight to the desktop saves me so much time.' }
    ]
  },
  games: {
    id: 'games',
    name: 'Activity Hub',
    section: 'builtin',
    category: 'Web Apps',
    tagline: 'Interactive browser catalog with instant sandboxed viewing.',
    description: 'Browse curated interactive HTML5 web projects and canvas modules with instant search, favorites, and recent history.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '540 KB',
    rating: 4.9,
    ratingCount: 16200,
    accent: '#a855f7',
    highlights: ['Curated interactive HTML5 web catalog', 'Instant live search & favorites shelf', 'Runs inside an isolated sandbox frame'],
    reviews: [
      { author: 'canvas_builder', rating: 5, date: '1d ago', title: 'Fast and organized', body: 'Quick search and favorites make jumping back into projects effortless.' }
    ]
  },
  'ugs-hub': {
    id: 'ugs-hub',
    name: 'UGS Hub',
    section: 'builtin',
    category: 'Web Apps',
    tagline: 'Nearly 3,000 standalone HTML5 web applets from the UGS community archive.',
    description: 'Browse and open the UGS community single-file HTML5 archive directly inside VaultOS or pop any item out into a clean browser tab, complete with A–Z jump filtering, favorites, and recent history.',
    developer: 'UGS Community · VaultOS Integration',
    version: '1.0',
    size: '42 KB',
    rating: 4.9,
    ratingCount: 4120,
    accent: '#10b981',
    highlights: ['~2,956 standalone HTML5 applets streamed via jsDelivr', 'Readable cleaned titles, A–Z filter, search & favorites', 'Open inside VaultOS or pop out to a new tab in one click'],
    reviews: []
  },
  'file-explorer': {
    id: 'file-explorer',
    name: 'File Explorer',
    section: 'builtin',
    category: 'System',
    tagline: 'Manage your VaultFS folders, notes, exports, and pixel art.',
    description: 'Navigate your virtual filesystem, organize folders, preview saved files, and open documents directly in Notes.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '310 KB',
    rating: 4.6,
    ratingCount: 3890,
    accent: '#60a5fa',
    highlights: ['Full VirtualFS directory navigation', 'Create, rename, and delete files & folders', 'Seamless integration with Notes, Pixel Canvas & Quick Tasks'],
    reviews: [
      { author: 'tidy_folders', rating: 5, date: '5d ago', title: 'Where all my pixel art lives', body: 'Fast, clean, and does exactly what a file manager should.' }
    ]
  },
  terminal: {
    id: 'terminal',
    name: 'Terminal',
    section: 'builtin',
    category: 'Developer',
    tagline: 'Interactive shell for power users, file ops, and Vault easter eggs.',
    description: 'Run commands against VirtualFS, inspect system diagnostics, and flex your hacker aesthetic in an authentic monospace console.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '280 KB',
    rating: 4.9,
    ratingCount: 4410,
    accent: '#22c55e',
    highlights: ['Real VirtualFS command support (`ls`, `cd`, `cat`, `mkdir`)', 'Command history & crisp monospace typography', 'Hidden VaultOS system utilities'],
    reviews: [
      { author: 'root_wannabe', rating: 5, date: '3d ago', title: 'Makes me look busy in class', body: 'Typing `ls -la` with full confidence while actually planning my Minecraft base.' }
    ]
  },
  notes: {
    id: 'notes',
    name: 'Notes',
    section: 'builtin',
    category: 'Productivity',
    tagline: 'Live Markdown + LaTeX math study notes with templates, Docs copy & PDF export.',
    description: 'Capture lecture notes with live Markdown & LaTeX math rendering, one-click Cornell Notes / Lab Report / Essay Outline / Formula Sheet templates, 24-hour share codes, Light Paper reading mode, Google Docs rich copy, and print-ready PDF export.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '280 KB',
    rating: 4.9,
    ratingCount: 5420,
    accent: '#fbbf24',
    highlights: ['Live Write / Split / Preview Markdown editor with offline LaTeX math', 'Built-in Cornell Notes, Lab Report, Essay Outline & Formula Sheet templates', '24-hour note share codes, Copy for Google Docs, Print PDF & Paper Mode'],
    reviews: [
      { author: 'lecture_scribe', rating: 5, date: '1d ago', title: 'Cornell template + LaTeX preview is awesome', body: 'Finally takes math equations cleanly and prints like a real study guide.' }
    ]
  },
  calculator: {
    id: 'calculator',
    name: 'Calculator',
    section: 'builtin',
    category: 'Utilities',
    tagline: 'Clean desktop calculator for fast everyday arithmetic.',
    description: 'Quick keyboard-friendly arithmetic without opening a heavyweight math suite.',
    developer: 'VaultOS Core',
    version: '2.4',
    size: '110 KB',
    rating: 4.6,
    ratingCount: 2780,
    accent: '#94a3b8',
    highlights: ['Full keyboard input support', 'Compact floating window footprint', 'Zero clutter'],
    reviews: [
      { author: 'double_check_7plus8', rating: 5, date: '1w ago', title: 'Confirmed 7 + 8 is still 15', body: 'Never trust mental math under exam stress.' }
    ]
  },
  'vault-math': {
    id: 'vault-math',
    name: 'VaultMath',
    section: 'builtin',
    category: 'Education',
    tagline: 'Interactive math toolkit, solver, and study companion.',
    description: 'Solve expressions, explore math tools, and speed through STEM problem sets inside VaultOS.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '390 KB',
    rating: 4.8,
    ratingCount: 5620,
    accent: '#818cf8',
    highlights: ['Built-in STEM & algebra utilities', 'Designed for fast side-by-side homework sessions', 'Works offline'],
    reviews: [
      { author: 'algebra_escape_artist', rating: 5, date: '3d ago', title: 'Actual lifesaver', body: 'Saved me from staring at a quadratic equation for 40 minutes.' }
    ]
  },
  'system-monitor': {
    id: 'system-monitor',
    name: 'System Monitor',
    section: 'builtin',
    category: 'System',
    tagline: 'Live window processes, memory stats, and performance telemetry.',
    description: 'Keep tabs on running VaultOS applications, inspect active windows, and terminate misbehaving tasks.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '215 KB',
    rating: 4.7,
    ratingCount: 2340,
    accent: '#10b981',
    highlights: ['Live process list of running windows', 'Performance & hardware readout', 'One-click task termination'],
    reviews: [
      { author: 'ram_detective', rating: 5, date: '5d ago', title: 'Caught my 14 tabs red-handed', body: 'Now I have scientific proof of why my Chromebook sounds like a Boeing 737.' }
    ]
  },
  profile: {
    id: 'profile',
    name: 'Profile',
    section: 'builtin',
    category: 'Social',
    tagline: 'Manage your Vault account, avatar, bio, and cloud sync status.',
    description: 'Customize your public VaultOS identity, inspect friends, and verify cloud preference syncing across devices.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '330 KB',
    rating: 4.7,
    ratingCount: 3180,
    accent: '#c084fc',
    highlights: ['Cloud account management & avatar customization', 'Friends list & presence indicators', 'Synced preferences overview'],
    reviews: [
      { author: 'cloud_nomad', rating: 5, date: '4d ago', title: 'Syncs my setup everywhere', body: 'Logged in on a different laptop and all my installed apps came right back.' }
    ]
  },
  about: {
    id: 'about',
    name: 'About VaultOS',
    section: 'builtin',
    category: 'System',
    tagline: 'System release notes, version history, and OS credits.',
    description: `Read what is new in ${VAULTOS_VERSION_LABEL}, explore changelog highlights, and inspect your desktop build details.`,
    developer: 'VaultOS Core',
    version: VAULTOS_VERSION,
    size: '160 KB',
    rating: 4.8,
    ratingCount: 1940,
    accent: '#a78bfa',
    highlights: [`Full ${VAULTOS_VERSION_LABEL} changelog`, 'Build & environment summary', 'Quick release highlights'],
    reviews: [
      { author: 'changelog_reader', rating: 5, date: '1w ago', title: 'The 2AM dev energy is unmatched', body: 'Actually fun to read release notes for once.' }
    ]
  },
  settings: {
    id: 'settings',
    name: 'Settings',
    section: 'builtin',
    category: 'System',
    tagline: 'GPU wallpapers, themes, dock physics, sound, and privacy.',
    description: 'Configure every detail of VaultOS — from real-time WebGL wallpapers and accent palettes to dock magnification, sound effects, and cloud sync.',
    developer: 'VaultOS Core',
    version: '2.5',
    size: '620 KB',
    rating: 4.9,
    ratingCount: 7850,
    accent: '#64748b',
    highlights: ['Real-time WebGL GPU live wallpapers & living photos', 'Dock, desktop icon sizing, and theme accents', 'System Essential — protected from accidental uninstall'],
    reviews: [
      { author: 'wallpaper_addict', rating: 5, date: '2d ago', title: 'Liquid Obsidian shader is unreal', body: 'Spent 20 minutes just previewing GPU wallpapers in full-screen peek.' }
    ]
  },
  'app-store': {
    id: 'app-store',
    name: 'Vault App Store',
    section: 'builtin',
    category: 'System',
    tagline: 'Editorial storefront for Vault Originals, Web Apps, Activity Hub & Custom Apps.',
    description: 'Discover native mini-apps, standalone web apps, installable Activity Hub items, and build your own custom URL apps.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '480 KB',
    rating: 5.0,
    ratingCount: 8910,
    accent: '#3b82f6',
    highlights: ['Editorial Today showcase & curated collections', 'Installable mini-apps, web apps, and Activity Hub items', 'Built-in Custom Web App Builder'],
    reviews: [
      { author: 'glow_up_witness', rating: 5, date: 'Just now', title: 'Finally looks like a real App Store', body: 'Remember what this used to look like? We do not speak of those dark times anymore.' }
    ]
  },
  music: {
    id: 'music',
    name: 'Vault Music',
    section: 'builtin',
    category: 'Entertainment',
    tagline: 'Obsidian audio studio for YouTube, SoundCloud, Live Radio, Local FLAC/MP3 & Focus Beats.',
    description: 'Listen across YouTube (including normalized YouTube Music links), SoundCloud tracks, 12 resilient HTTPS live radio stations with automatic backup failover, persistent IndexedDB local audio uploads, and offline procedural lofi beats — complete with a 5-band native EQ, independent 4-layer ambient soundscape channel, live spectrum visualizer, Sleep Timer, and Zen Mode.',
    developer: 'VaultOS Core',
    version: '3.0',
    size: '520 KB',
    rating: 4.9,
    ratingCount: 11420,
    accent: '#f43f5e',
    featuredImage: '/src/assets/images/music_cover_lofi_1796783625700.jpg',
    highlights: [
      'YouTube & SoundCloud link hub plus 12 resilient Live Radio channels with backup relay failover',
      'Persistent IndexedDB local MP3/WAV/OGG/FLAC library & custom cross-source playlists',
      '5-Band Web Audio EQ, independent Rain/Vinyl/Fireplace/Brown ambient channel, Zen Mode & Sleep Timer'
    ],
    reviews: [
      { author: 'lofi_desk_ceo', rating: 5, date: '1d ago', title: 'Replaced 4 open browser tabs', body: 'Having my YouTube links, SomaFM radio, and local MP3s in one obsidian studio that syncs with the top bar is unreal.' },
      { author: 'late_night_coder', rating: 5, date: '3d ago', title: 'The Lofi Tape EQ + Rain channel hits different', body: 'Midnight Rhodes procedural beats even work completely offline when the school Wi-Fi gives up.' }
    ]
  }
};

// Merge curated web apps into unified catalog map
for (const def of CURATED_WEB_APP_DEFS) {
  CATALOG_METADATA[def.id] = {
    ...def,
    section: 'web-app'
  };
}

const STAFF_PICK_GAME_TITLES = [
  'Buckshot Roulette',
  'UltraKill',
  'Minecraft',
  'Run 3',
  'Kour.io',
  'Diablo 1'
];

function _slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'app';
}

function _isLikelyLocalOrDirectGameUrl(url) {
  const s = String(url || '').trim();
  if (!s) return true;
  if (!/^https?:\/\//i.test(s)) return true; // relative path like Games/...
  try {
    const u = new URL(s);
    if (u.origin === window.location.origin) return true;
    if (/thewebvault|the-game-vault|github\.io|itch\.io|crazygames/i.test(u.hostname)) return false;
  } catch { /* ignore */ }
  return true;
}

class AppPackageManager {
  constructor() {
    this._builtinManifests = new Map();
    this._gamesCache = null;
    this._gamesPromise = null;
    this._initialized = false;
  }

  /**
   * Called once during Kernel boot with all core built-in app manifests.
   * Registers installed core apps, installed mini-apps, curated web apps,
   * custom web apps, and installed games based on SettingsManager state.
   */
  init(coreManifests = []) {
    for (const manifest of coreManifests) {
      if (manifest?.id) {
        this._builtinManifests.set(manifest.id, manifest);
      }
    }

    this.syncFromSettings({ silent: true });

    if (!this._initialized) {
      this._initialized = true;
      store.on('settings:changed', ({ key }) => {
        // Hydrate when Firebase cloud sync replaces full settings (key === null)
        // or when any package key changes externally
        if (
          key === null ||
          key === 'installedCatalogApps' ||
          key === 'uninstalledBuiltinApps' ||
          key === 'customWebApps' ||
          key === 'installedGames'
        ) {
          this.syncFromSettings({ silent: true });
        }
      });
    }
  }

  isProtected(appId) {
    return PROTECTED_APP_IDS.has(appId);
  }

  getCuratedWebAppDefs() {
    return CURATED_WEB_APP_DEFS.slice();
  }

  getMiniAppCatalog() {
    return [
      'vault-cards',
      'grade-lab',
      'science-lab',
      'essay-forge',
      'bit-lab',
      'focus-pomodoro',
      'pixel-canvas',
      'synth-soundboard',
      'quick-tasks'
    ]
      .map((id) => CATALOG_METADATA[id])
      .filter(Boolean);
  }

  getBuiltinCatalog() {
    return Object.values(CATALOG_METADATA).filter(
      (item) => item.section === 'builtin' && !HIDDEN_FROM_STORE.has(item.id)
    );
  }

  getAllStoreItems() {
    const items = [];
    for (const item of Object.values(CATALOG_METADATA)) {
      if (HIDDEN_FROM_STORE.has(item.id)) continue;
      items.push(item);
    }
    return items;
  }

  getCustomWebApps() {
    const raw = settingsManager.get('customWebApps');
    return Array.isArray(raw) ? raw : [];
  }

  getInstalledGames() {
    const raw = settingsManager.get('installedGames');
    return Array.isArray(raw) ? raw : [];
  }

  getCatalogItem(appId) {
    if (CATALOG_METADATA[appId]) return CATALOG_METADATA[appId];

    const custom = this.getCustomWebApps().find((c) => c.id === appId);
    if (custom) {
      return {
        id: custom.id,
        name: custom.name,
        section: 'custom-web',
        category: custom.category || 'Web Apps',
        url: custom.url,
        compatMode: custom.compatMode !== false,
        iconMode: custom.iconMode || 'favicon',
        glyph: custom.glyph || 'globe',
        accent: custom.accent || '#8b5cf6',
        tagline: `Custom standalone web app for ${this._safeHost(custom.url)}`,
        description: `Created with the Vault Custom Web App Builder. Launches ${custom.url} inside its own dedicated window (${custom.compatMode !== false ? 'Compatibility View enabled' : 'Direct mode'}).`,
        developer: 'Custom Web App',
        version: '1.0',
        size: '0.4 MB',
        rating: 5.0,
        ratingCount: 1,
        highlights: [
          `Target URL: ${custom.url}`,
          custom.compatMode !== false ? 'Opens in Compatibility View by default' : 'Opens in Direct View by default',
          'Editable anytime from Vault App Store → Library'
        ],
        reviews: []
      };
    }

    const game = this.getInstalledGames().find((g) => g.id === appId);
    if (game) {
      return this._gameToCatalogItem(game);
    }

    return null;
  }

  _safeHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  _gameToCatalogItem(game) {
    const id = game.id || `game-${_slugify(game.title || game.name)}`;
    const title = game.title || game.name || 'Vault Web App';
    const rawRating = Number(game.rating) || 4.6;
    return {
      id,
      name: title,
      section: 'game',
      category: game.category || 'Web Apps',
      url: game.url,
      iconUrl: game.icon || game.iconUrl || '',
      compatMode: game.compatMode === true,
      tagline: game.description || 'Interactive web app installable right to your VaultOS desktop.',
      description: game.description || `Open ${title} in a dedicated standalone VaultOS window with one-click fullscreen and instant desktop launch.`,
      developer: 'Activity Hub',
      version: '1.0',
      size: 'Web Stream',
      rating: Math.min(5, Math.max(3.8, rawRating)),
      ratingCount: 420 + (title.length * 73),
      accent: '#f43f5e',
      highlights: [
        'Launches directly from your Desktop, Dock, or Launcher',
        'Full-bleed standalone app window with 1-click fullscreen',
        'Switch between Direct View and Compatibility View anytime'
      ],
      reviews: [
        {
          author: 'desktop_poweruser',
          rating: 5,
          date: '3d ago',
          title: 'Way better as a desktop app',
          body: `Pinned ${title} straight to my desktop so I can launch it in one click.`
        }
      ]
    };
  }

  isInstalled(appId) {
    if (PROTECTED_APP_IDS.has(appId)) return true;
    if (this._builtinManifests.has(appId)) {
      const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
      return !uninstalled.has(appId);
    }
    const installedCatalog = new Set(settingsManager.get('installedCatalogApps') || []);
    if (installedCatalog.has(appId)) return true;
    if (this.getCustomWebApps().some((c) => c.id === appId)) return true;
    if (this.getInstalledGames().some((g) => g.id === appId)) return true;
    return false;
  }

  getAllInstalledIds() {
    const ids = new Set();
    const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
    for (const id of this._builtinManifests.keys()) {
      if (HIDDEN_FROM_STORE.has(id)) continue;
      if (PROTECTED_APP_IDS.has(id) || !uninstalled.has(id)) {
        ids.add(id);
      }
    }
    for (const id of (settingsManager.get('installedCatalogApps') || [])) {
      ids.add(id);
    }
    for (const c of this.getCustomWebApps()) {
      ids.add(c.id);
    }
    for (const g of this.getInstalledGames()) {
      ids.add(g.id);
    }
    return [...ids];
  }

  /**
   * Reconciles `AppRegistry` and `IconRegistry` with `SettingsManager` state.
   */
  syncFromSettings({ silent = false } = {}) {
    const uninstalledBuiltins = new Set(
      (settingsManager.get('uninstalledBuiltinApps') || []).filter((id) => !PROTECTED_APP_IDS.has(id))
    );
    const installedCatalog = new Set(settingsManager.get('installedCatalogApps') || []);
    const customApps = this.getCustomWebApps();
    const installedGames = this.getInstalledGames();

    const desiredIds = new Set();

    // 1. Built-in apps
    for (const [id, manifest] of this._builtinManifests.entries()) {
      if (PROTECTED_APP_IDS.has(id) || !uninstalledBuiltins.has(id)) {
        desiredIds.add(id);
        if (!appRegistry.hasApp(id)) {
          appRegistry.register(manifest);
        }
      } else if (appRegistry.hasApp(id)) {
        appRegistry.unregister(id);
      }
    }

    // 2. Vault Original Mini-Apps & Curated Web Apps
    for (const id of installedCatalog) {
      if (MINI_APP_MANIFESTS.has(id)) {
        desiredIds.add(id);
        if (!appRegistry.hasApp(id)) {
          appRegistry.register(MINI_APP_MANIFESTS.get(id));
        }
      } else {
        const webDef = CURATED_WEB_APP_DEFS.find((w) => w.id === id);
        if (webDef) {
          desiredIds.add(id);
          if (!appRegistry.hasApp(id)) {
            appRegistry.register(createStandaloneWebAppManifest(webDef));
          }
        }
      }
    }

    // 3. Custom Web Apps
    for (const custom of customApps) {
      desiredIds.add(custom.id);
      this._registerCustomIcon(custom);
      appRegistry.register(createStandaloneWebAppManifest({
        id: custom.id,
        name: custom.name,
        url: custom.url,
        category: custom.category || 'Web Apps',
        icon: custom.id,
        compatMode: custom.compatMode !== false
      }));
    }

    // 4. Installed Games
    for (const game of installedGames) {
      desiredIds.add(game.id);
      let resolvedIcon = '';
      if (game.icon) {
        try {
          resolvedIcon = new URL(game.icon, window.location.href).href;
        } catch {
          resolvedIcon = '';
        }
      }
      registerDynamicAppIcon(game.id, {
        faviconUrl: resolvedIcon,
        glyph: 'gamepad',
        accent: '#f43f5e',
        label: game.title
      });
      appRegistry.register(createStandaloneWebAppManifest({
        id: game.id,
        name: game.title,
        url: game.url,
        category: game.category || 'Games',
        icon: game.id,
        compatMode: game.compatMode === true,
        isGame: true
      }));
    }

    // 5. Remove anything currently registered that shouldn't be installed anymore
    for (const app of appRegistry.getAllApps()) {
      if (!desiredIds.has(app.id)) {
        appRegistry.unregister(app.id);
        unregisterDynamicAppIcon(app.id);
      }
    }

    if (!silent) {
      store.emit('packages:changed', { reason: 'sync' });
    } else {
      store.emit('packages:changed', { reason: 'hydrate' });
    }
  }

  _registerCustomIcon(custom) {
    let faviconUrl = '';
    if (custom.iconMode !== 'glyph') {
      try {
        const host = new URL(custom.url).hostname;
        faviconUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
      } catch {
        faviconUrl = '';
      }
    }
    registerDynamicAppIcon(custom.id, {
      faviconUrl,
      glyph: custom.glyph || 'globe',
      accent: custom.accent || '#8b5cf6',
      label: custom.name
    });
  }

  installApp(appId, { addToDesktop = true } = {}) {
    if (!appId) return false;

    // Built-in app re-install
    if (this._builtinManifests.has(appId)) {
      const uninstalled = (settingsManager.get('uninstalledBuiltinApps') || []).filter((id) => id !== appId);
      settingsManager.set('uninstalledBuiltinApps', uninstalled);
      appRegistry.register(this._builtinManifests.get(appId));
      if (addToDesktop) this._addToDesktopList(appId);
      store.emit('packages:changed', { action: 'install', appId });
      return true;
    }

    // Mini-app or curated web app
    if (MINI_APP_MANIFESTS.has(appId) || CURATED_WEB_APP_DEFS.some((w) => w.id === appId)) {
      const current = new Set(settingsManager.get('installedCatalogApps') || []);
      current.add(appId);
      settingsManager.set('installedCatalogApps', [...current]);

      if (MINI_APP_MANIFESTS.has(appId)) {
        appRegistry.register(MINI_APP_MANIFESTS.get(appId));
      } else {
        const webDef = CURATED_WEB_APP_DEFS.find((w) => w.id === appId);
        if (webDef) appRegistry.register(createStandaloneWebAppManifest(webDef));
      }

      if (addToDesktop) this._addToDesktopList(appId);
      store.emit('packages:changed', { action: 'install', appId });
      return true;
    }

    return false;
  }

  uninstallApp(appId) {
    if (!appId || PROTECTED_APP_IDS.has(appId)) {
      notificationManager.notify({
        title: 'System Essential',
        message: 'App Store and Settings are protected so you can always manage VaultOS.',
        type: 'info',
        duration: 2800
      });
      return false;
    }

    // Close all running instances first
    try {
      const wins = windowManager.getWindowsByApp?.(appId) || [];
      for (const w of wins) {
        windowManager.closeWindow(w.instanceId || w.id);
      }
    } catch { /* ignore */ }

    // Unpin from dock & remove from desktop
    this._removeFromDesktopList(appId);
    this._removeFromDockPinned(appId);

    // Update appropriate persistence bucket
    if (this._builtinManifests.has(appId)) {
      const uninstalled = new Set(settingsManager.get('uninstalledBuiltinApps') || []);
      uninstalled.add(appId);
      settingsManager.set('uninstalledBuiltinApps', [...uninstalled]);
    } else if (MINI_APP_MANIFESTS.has(appId) || CURATED_WEB_APP_DEFS.some((w) => w.id === appId)) {
      const next = (settingsManager.get('installedCatalogApps') || []).filter((id) => id !== appId);
      settingsManager.set('installedCatalogApps', next);
    } else if (this.getCustomWebApps().some((c) => c.id === appId)) {
      const next = this.getCustomWebApps().filter((c) => c.id !== appId);
      settingsManager.set('customWebApps', next);
      unregisterDynamicAppIcon(appId);
    } else if (this.getInstalledGames().some((g) => g.id === appId)) {
      const next = this.getInstalledGames().filter((g) => g.id !== appId);
      settingsManager.set('installedGames', next);
      unregisterDynamicAppIcon(appId);
    }

    appRegistry.unregister(appId);
    store.emit('packages:changed', { action: 'uninstall', appId });
    return true;
  }

  createCustomWebApp({ name, url, category = 'Web Apps', compatMode = true, iconMode = 'favicon', glyph = 'globe', accent = '#8b5cf6' }) {
    const cleanName = String(name || '').trim().slice(0, 48);
    let normalizedUrl = String(url || '').trim();
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    let parsed;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      return { error: 'Enter a valid website URL (for example: https://example.com).' };
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { error: 'Only HTTP and HTTPS web addresses are supported.' };
    }
    if (!cleanName) {
      return { error: 'Give your web app a short name.' };
    }

    const id = `custom-${_slugify(cleanName)}-${Math.random().toString(36).slice(2, 6)}`;
    const record = {
      id,
      name: cleanName,
      url: parsed.href,
      category: String(category || 'Web Apps').slice(0, 28),
      compatMode: Boolean(compatMode),
      iconMode: iconMode === 'glyph' ? 'glyph' : 'favicon',
      glyph: String(glyph || 'globe').slice(0, 24),
      accent: /^#[0-9a-f]{3,8}$/i.test(String(accent || '')) ? accent : '#8b5cf6',
      createdAt: Date.now()
    };

    const next = [...this.getCustomWebApps(), record];
    settingsManager.set('customWebApps', next);
    this._registerCustomIcon(record);
    appRegistry.register(createStandaloneWebAppManifest({
      id: record.id,
      name: record.name,
      url: record.url,
      category: record.category,
      icon: record.id,
      compatMode: record.compatMode
    }));
    this._addToDesktopList(record.id);
    store.emit('packages:changed', { action: 'create-custom', appId: record.id });
    return { app: record };
  }

  updateCustomWebApp(appId, updates) {
    const list = this.getCustomWebApps();
    const idx = list.findIndex((c) => c.id === appId);
    if (idx < 0) return { error: 'Custom app not found.' };

    const cleanName = String(updates.name ?? list[idx].name).trim().slice(0, 48);
    let normalizedUrl = String(updates.url ?? list[idx].url).trim();
    if (normalizedUrl && !/^https?:\/\//i.test(normalizedUrl)) {
      normalizedUrl = 'https://' + normalizedUrl;
    }
    let parsed;
    try {
      parsed = new URL(normalizedUrl);
    } catch {
      return { error: 'Enter a valid HTTP or HTTPS URL.' };
    }
    if (!cleanName) return { error: 'Give your web app a short name.' };

    const updated = {
      ...list[idx],
      name: cleanName,
      url: parsed.href,
      category: String(updates.category || list[idx].category || 'Web Apps').slice(0, 28),
      compatMode: updates.compatMode !== undefined ? Boolean(updates.compatMode) : list[idx].compatMode,
      iconMode: updates.iconMode === 'glyph' ? 'glyph' : 'favicon',
      glyph: String(updates.glyph || list[idx].glyph || 'globe').slice(0, 24),
      accent: /^#[0-9a-f]{3,8}$/i.test(String(updates.accent || '')) ? updates.accent : list[idx].accent
    };

    const next = list.slice();
    next[idx] = updated;
    settingsManager.set('customWebApps', next);
    this._registerCustomIcon(updated);
    appRegistry.register(createStandaloneWebAppManifest({
      id: updated.id,
      name: updated.name,
      url: updated.url,
      category: updated.category,
      icon: updated.id,
      compatMode: updated.compatMode
    }));
    store.emit('packages:changed', { action: 'update-custom', appId: updated.id });
    return { app: updated };
  }

  async fetchGamesCatalog() {
    if (this._gamesCache) return this._gamesCache;
    if (this._gamesPromise) return this._gamesPromise;

    this._gamesPromise = fetch('Data/games.json')
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        const arr = Array.isArray(data) ? data : (Array.isArray(data?.games) ? data.games : []);
        this._gamesCache = arr
          .filter((g) => g && g.title && g.url)
          .map((g) => ({
            id: `game-${_slugify(g.title)}`,
            title: String(g.title),
            description: String(g.description || ''),
            category: String(g.category || 'Interactive'),
            icon: String(g.icon || ''),
            rating: Number(g.rating) || 4.6,
            url: String(g.url)
          }));
        return this._gamesCache;
      })
      .catch((err) => {
        console.warn('[AppPackageManager] Failed to load Data/games.json:', err);
        this._gamesCache = [];
        return [];
      })
      .finally(() => {
        this._gamesPromise = null;
      });

    return this._gamesPromise;
  }

  getStaffPickGames(allGames = []) {
    const picks = [];
    const seen = new Set();
    for (const wanted of STAFF_PICK_GAME_TITLES) {
      const match = allGames.find(
        (g) => g.title.toLowerCase() === wanted.toLowerCase() || g.title.toLowerCase().includes(wanted.toLowerCase())
      );
      if (match && !seen.has(match.id)) {
        seen.add(match.id);
        picks.push(match);
      }
    }
    for (const g of allGames) {
      if (picks.length >= 6) break;
      if (!seen.has(g.id)) {
        seen.add(g.id);
        picks.push(g);
      }
    }
    return picks;
  }

  installGame(gameObj) {
    if (!gameObj?.title || !gameObj?.url) return null;
    const id = gameObj.id || `game-${_slugify(gameObj.title)}`;
    const existing = this.getInstalledGames();
    if (existing.some((g) => g.id === id)) return id;

    const record = {
      id,
      title: String(gameObj.title).slice(0, 60),
      url: String(gameObj.url),
      icon: String(gameObj.icon || ''),
      category: String(gameObj.category || 'Web Apps').slice(0, 32),
      description: String(gameObj.description || '').slice(0, 220),
      rating: Number(gameObj.rating) || 4.7,
      compatMode: !_isLikelyLocalOrDirectGameUrl(gameObj.url)
    };

    settingsManager.set('installedGames', [...existing, record]);

    let resolvedIcon = '';
    if (record.icon) {
      try {
        resolvedIcon = new URL(record.icon, window.location.href).href;
      } catch {
        resolvedIcon = '';
      }
    }
    registerDynamicAppIcon(record.id, {
      faviconUrl: resolvedIcon,
      glyph: 'gamepad',
      accent: '#f43f5e',
      label: record.title
    });

    appRegistry.register(createStandaloneWebAppManifest({
      id: record.id,
      name: record.title,
      url: record.url,
      category: record.category,
      icon: record.id,
      compatMode: record.compatMode,
      isGame: true
    }));

    this._addToDesktopList(record.id);
    store.emit('packages:changed', { action: 'install-game', appId: record.id });
    return record.id;
  }

  // ── Desktop & Dock Integration Helpers ────────────────────────────────
  isOnDesktop(appId) {
    const list = settingsManager.get('desktopApps');
    return Array.isArray(list) && list.includes(appId);
  }

  toggleDesktopIcon(appId) {
    if (this.isOnDesktop(appId)) {
      this._removeFromDesktopList(appId);
      return false;
    }
    this._addToDesktopList(appId);
    return true;
  }

  _addToDesktopList(appId) {
    const current = Array.isArray(settingsManager.get('desktopApps'))
      ? settingsManager.get('desktopApps').slice()
      : [];
    if (!current.includes(appId)) {
      current.push(appId);
      settingsManager.set('desktopApps', current);
    }
  }

  _removeFromDesktopList(appId) {
    const current = settingsManager.get('desktopApps');
    if (Array.isArray(current) && current.includes(appId)) {
      settingsManager.set('desktopApps', current.filter((id) => id !== appId));
    }
  }

  isPinnedToDock(appId) {
    const list = settingsManager.get('dockPinnedApps');
    return Array.isArray(list) && list.includes(appId);
  }

  togglePinToDock(appId) {
    const current = Array.isArray(settingsManager.get('dockPinnedApps'))
      ? settingsManager.get('dockPinnedApps').slice()
      : [];
    if (current.includes(appId)) {
      settingsManager.set('dockPinnedApps', current.filter((id) => id !== appId));
      return false;
    }
    current.push(appId);
    settingsManager.set('dockPinnedApps', current);
    return true;
  }

  _removeFromDockPinned(appId) {
    const current = settingsManager.get('dockPinnedApps');
    if (Array.isArray(current) && current.includes(appId)) {
      settingsManager.set('dockPinnedApps', current.filter((id) => id !== appId));
    }
  }

  // ── Reviews & Ratings ──────────────────────────────────────────────────
  getUserReviewsMap() {
    const map = settingsManager.get('userStoreReviews');
    return map && typeof map === 'object' ? map : {};
  }

  getCombinedReviews(appId) {
    const item = this.getCatalogItem(appId);
    const base = Array.isArray(item?.reviews) ? item.reviews : [];
    const userMap = this.getUserReviewsMap();
    const mine = userMap[appId];
    if (!mine) return base;
    return [
      {
        author: window.AuthCore?.currentUsername || 'You',
        rating: mine.rating,
        date: 'Your Review',
        title: mine.title,
        body: mine.body,
        isMine: true
      },
      ...base
    ];
  }

  submitReview(appId, { rating, title, body }) {
    const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating) || 5)));
    const cleanTitle = String(title || '').trim().slice(0, 72);
    const cleanBody = String(body || '').trim().slice(0, 320);
    if (!cleanTitle || !cleanBody) return false;

    const current = { ...this.getUserReviewsMap() };
    current[appId] = {
      rating: cleanRating,
      title: cleanTitle,
      body: cleanBody,
      updatedAt: Date.now()
    };
    settingsManager.set('userStoreReviews', current);
    store.emit('packages:changed', { action: 'review', appId });
    return true;
  }
}

const appPackageManager = new AppPackageManager();
export default appPackageManager;
