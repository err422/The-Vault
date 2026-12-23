# The Web Vault (VaultOS 4.7.0)

> A modular browser-based desktop environment, offline-ready study suite, and web workspace built with Vite, ES modules, and Tailwind CSS.

---

## About

The Web Vault runs **VaultOS** — a full desktop environment inside your browser with floating windows, Virtual Desktops & Multi-Fullscreen Spaces, iOS-style multi-page mobile home screens, live WebGL wallpapers, a virtual filesystem, a multi-tab browser with Chrome-modeled DevTools, cross-iframe keyboard shortcuts, an offline Education Suite, creative & productivity apps, an audio studio, and optional Firebase account sync.

Guest sessions stay 100% local in your browser (`localStorage` and `IndexedDB`), while optional accounts sync your preferences, installed apps, mobile home layouts, study decks, notes, grades, bell schedules, and profile across devices.

---

## Highlights

### Desktop & Window Environment
- **Desktop Virtual Screens & Multi-Fullscreen Spaces**: Add up to 6 custom-named Desktops, drag windows between screens in the Windows Task View strip (`F3`), and run multiple fullscreen apps as dedicated swipeable Spaces without reloading open iframes.
- **iOS-Style Mobile Home Pages**: Zero-scroll horizontal home screen pages on phones and iPads with Today Widgets on the far left, App Library on the far right, interactive page dots + Search pill above the Dock, and jiggle drag-to-edge reordering.
- **Cross-Iframe Keyboard Shortcuts & Keybinder**: Relays global VaultOS shortcuts (Quick Switch, Launcher, Spaces, Hold-Esc, Browser tabs, DevTools, Study Mode, Lock) out of proxied tabs and local frames, with custom rebinding in Settings.
- **Vault Browser DevTools & Hidden Debug Console**: Chrome-style bottom/side DevTools drawer (Elements, Console, Network, Application, Sources) plus a hidden Obsidian Mission Control Debug Console with live-verified Admin tools.
- **Window Manager & Multitasking**: Resizable windows, Snap Layouts, Mission Control overview, keyboard window switcher, and a responsive **Touch Shell** for mobile and tablets.
- **Hold Esc to Exit Fullscreen**: Quick `Esc` taps stay inside apps and menus while holding `Esc` (~1.2s) exits fullscreen cleanly (toggleable in Settings).
- **One-Click Study Mode**: Hide the unified Activity Hub (UGS + Zen.ggs) and Obsidian Casino across the desktop, dock, launcher, and touch shell in a single click without deleting your pins.
- **Desktop Widgets & Live Wallpapers**: Customizable widgets including **Exam & Assignment Countdown**, Pomodoro, clock, and notes, paired with real-time WebGL shader wallpapers.
- **Pre-Boot Tab Cloaking & Launch Gate**: Zero-flash `<head>` tab cloaking with 11 built-in school & Google disguises, custom domain auto-favicon resolver, `about:blank` / Blob URL / downloadable local `.html` / Google Sites mirror launchers, popup-blocker recovery, Anti-Close protection, Quick Switch panic key, and instant re-access in Settings, Control Center, Lock Screen, and `?setup=1`.
- **Retro Boot & Setup Wizard**: Late-90s CRT BIOS POST / LILO boot experience and a guided first-run Setup Wizard with **Balanced** or **Student Study** desktop layouts.

### VaultOS Education Suite (100% Offline, Zero AI APIs)
Installable from the **Vault App Store** (or pre-installed via the Student Setup Wizard layout), with Light Paper reading mode, Google Docs rich-text copy, print-ready PDF exports, Firebase sync, and 24-hour expiring share codes:
- **VaultCards** — Flashcards & Leitner spaced-repetition studio with Multiple Choice, timed Match Grid, Written Recall, starter decks (AP terms, SAT vocab, elements), and Quizlet/CSV paste import.
- **GradeLab** — Multi-semester Weighted & Unweighted GPA tracker (Regular, Honors, AP/IB) plus an interactive *"What do I need on the final?"* calculator.
- **ScienceLab** — 118-element Periodic Table, nested Molar Mass parser, exact Chemical Equation Balancer & stoichiometry helper, Physics kinematics/circuit solver, and Biology diagrams & Punnett squares.
- **EssayForge** — Structured essay outliner with word-goal progress and Flesch-Kincaid readability stats, plus MLA 9, APA 7, and Chicago 17 bibliography builder.
- **BitLab** — Interactive 8-bit Binary/Decimal/Hex/Octal/Two's Complement workbench, ASCII encoder, and live Logic Gate & Half-Adder simulator.
- **Vault Notes 3.0** *(Built-in)* — Live Write/Split/Preview Markdown editor with offline LaTeX math rendering, Cornell Notes / Lab Report / Essay / Formula templates, 24-hour share codes, Google Docs copy, and PDF export.
- **VaultMath** *(Built-in)* — Interactive math toolkit and equation companion.

### Core & Store Apps
- **Vault App Store 3.0**: Install Vault Originals (**Focus Pomodoro**, **Pixel Canvas**, **Synth & Soundboard**, **Quick Tasks**), Education Suite apps, curated standalone web apps, or build your own Custom Web Apps from any URL.
- **Vault Browser**: Multi-tab browser with Speed Dial, Incognito mode, Compatibility View toggle, and the customizable **Bell Schedule** extension with community directory and share codes.
- **Vault Music 3.0**: Unified player supporting YouTube, SoundCloud, 12 live HTTPS radio stations with failover, persistent local audio uploads, procedural lofi beats, 5-band EQ, 4-layer ambient soundscape mixer, Sleep Timer, and Zen Mode.
- **Obsidian Casino & Vault Exchange** *(100% Virtual Play-Money)*: Luxury Obsidian & Gold lounge featuring 11 games (Blackjack, European Roulette, Obsidian Slots, Crash, Mines, Plinko, Video Poker, High-Low, Custom Dice, Prize Wheel, Coin Flip), a live player-influenced virtual Stock Market, WebRTC 1v1 Friend Duels, VIP ranks, VIP Cosmetics Shop, Vault Chat win flex cards, and Global Richest Leaderboard synced via `CompactCodec`.
- **System & Social**: File Explorer (`VirtualFS`), interactive Terminal, System Monitor, Profiles & Friends (requests, presence, badges, privacy controls), Activity Hub, and **UGS Hub**.

---

## Pages

| Page | Description |
|---|---|
| `index.html` | Main VaultOS desktop environment |
| `launcher.html` | Landing page & launch methods guide |
| `drive.html` | Workspace launcher utility |
| `ugs.html` | Standalone UGS Files archive launcher (`about:blank` pop-out, obsidian theme) |
| `terms.html` | Terms of Service & Privacy Policy |
| `404.html` | Custom error page |

---

## Running Locally

### Option 1 — Node.js Dev Server (Recommended)
```bash
git clone https://github.com/err422/The-Vault.git
cd The-Vault
npm install
npm run dev
```
Then open `http://localhost:3000` in your browser.

### Option 2 — Live Server (VS Code)
1. Clone the repository and open the folder in [VS Code](https://code.visualstudio.com/).
2. Install the [Live Server extension](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer).
3. Right-click `index.html` and select **"Open with Live Server"**.

### Option 3 — CodeHS Web-Dev Environment
1. Create a [CodeHS](https://codehs.com) account and open a **Web Development** Sandbox.
2. Embed or load the site with fullscreen enabled (`allowfullscreen`).
3. Opening the CodeHS preview in a separate window is recommended for smooth fullscreen support.

---

## Project Structure

```text
The-Vault/
├── os/
│   ├── apps/          # Built-in & installable native apps (Education Suite, Notes, Browser, Music, etc.)
│   ├── core/          # Kernel, WindowManager, AppPackageManager, VirtualFS, SettingsManager, Store
│   ├── services/      # FirebaseSync, StudyDataService, StudyShareService, StudyExportService, SocialService
│   ├── styles/        # VaultOS desktop, window, theme & responsive stylesheets
│   └── ui/            # Desktop, Dock, StartLauncher, TopMenuBar, WidgetEngine, BootScreen, TouchShell
├── Data/              # Catalog & app data assets
├── JS/                # Auth gate & legacy helper scripts
├── public/            # Static public assets
├── src/               # Storefront & media assets
├── index.html         # VaultOS entry point
├── launcher.html      # Landing page & launcher
├── drive.html         # Workspace launcher
├── ugs.html           # Standalone UGS Files launcher
├── terms.html         # Terms of Service & Privacy Policy
├── 404.html           # Custom 404 page
├── database.rules.json# Firebase Realtime Database security rules
└── server.js          # Local Express static server
```

---

## Built With

- HTML5 & CSS3
- Vanilla JavaScript (ES Modules)
- WebGL & Web Audio API
- Firebase Realtime Database & Auth (optional cloud sync)
- Express (local static server)

---

## Author

**err422** — [github.com/err422](https://github.com/err422)  
**Discord** — [Join The Web Vault Discord](https://discord.gg/Gd3UAGHhn)  
**Contact** — [Ashur.nichols@gmail.com](mailto:Ashur.nichols@gmail.com)
