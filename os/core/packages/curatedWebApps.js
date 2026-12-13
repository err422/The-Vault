/** Curated standalone Web App definitions for the VaultOS App Store. */

export const PROTECTED_APP_IDS = new Set(['app-store', 'settings']);
export const HIDDEN_FROM_STORE = new Set(['vault-plus-admin']);

export const CURATED_WEB_APP_DEFS = [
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

