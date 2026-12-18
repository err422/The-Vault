import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../Version.js';

export const CATALOG_METADATA_PART1 = {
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
    tagline: 'Unified UGS & Zen.ggs HTML5 catalog with A–Z search and source switching.',
    description: 'Browse thousands of deduplicated HTML5 games and web applets from both UGS and Zen.ggs in one fast monogram A–Z library, with per-game provider switching, Perf Boost, favorites, and recent history.',
    developer: 'VaultOS Core · UGS Community',
    version: '4.5',
    size: '540 KB',
    rating: 4.9,
    ratingCount: 20320,
    accent: '#a855f7',
    highlights: ['Unified UGS + Zen.ggs catalog with automatic deduplication', 'Switch providers per game whenever a title exists in both sources', 'Fast A–Z monogram grid, Perf Boost, favorites & sandboxed player'],
    reviews: [
      { author: 'canvas_builder', rating: 5, date: '1d ago', title: 'Fast and organized', body: 'Everything in one clean A–Z hub with zero duplicates and instant source switching.' }
    ]
  },
};
