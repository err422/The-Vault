import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../os/core/Version.js';
import { createLazyManifest } from '../os/core/lazyManifest.js';
import {
  validateUsername,
  validateEmail,
  evaluatePasswordStrength,
  sanitizeHandleBase,
} from '../os/shared/auth/authValidation.js';
import { formatUgsTitle } from '../os/apps/ugs-hub/titleFormatter.js';
import {
  normalizeGameKey,
  mergeUnifiedCatalog,
  resolveItemProvider
} from '../os/apps/games/unifiedCatalog.js';
import { solveExpression } from '../os/apps/math/MathCAS.js';
import { solveTriangle, computeStatistics, convertUnit } from '../os/apps/math/MathUtilities.js';
import {
  sanitizeStudioMediaUrl,
  normalizeStudioRecipe,
  encodeRecipeCode,
  decodeRecipeCode
} from '../os/ui/wallpapers/studio/recipe.js';
import { CORE_APP_MANIFESTS, MINI_APP_MANIFESTS } from '../os/core/appCatalog.js';
import { isAppIconKey } from '../os/ui/IconRegistry.js';
import {
  CODEC_VERSION,
  encodeSettings,
  decodeSettings,
  encodeProfileCache,
  decodeProfileCache,
  encodeCasinoState,
  decodeCasinoState,
  encodeCasinoLeaderboardEntry,
  decodeCasinoLeaderboardEntry,
  encodeCasinoMarketTicker,
  decodeCasinoMarketTicker,
  getCodecStats
} from '../os/core/CompactCodec.js';
import cacheManager from '../os/core/CacheManager.js';
import BootRunner from '../os/core/BootRunner.js';
import {
  CLOAK_PRESETS,
  DEFAULT_GOOGLE_SITES_URL,
  sanitizeExternalUrl,
  resolveCustomFaviconInput,
  resolveCloakIdentity,
  normalizePrebootConfig,
  buildCloakedWrapperHtml,
  buildAboutBlankBookmarklet
} from '../os/core/cloakEngine.js';
import { evaluateSpotlightQuery } from '../os/core/spotlightMath.js';
import {
  COSMETIC_ITEMS,
  OBSIDIAN_CRATES,
  WINDOW_BORDERS,
  CURSOR_TRAILS,
  BOOT_THEMES,
  RARITIES,
} from '../os/core/cosmeticsCatalog.js';
import {
  createDailyChallengeEngine,
  getStreakMultiplier,
  pickFeaturedGame,
} from '../os/apps/games/dailyChallenges.js';
import {
  createInitialChessState,
  applyChessMove,
} from '../os/apps/vault-versus/chessEngine.js';
import {
  LIVE_ONLINE_TTL_MS,
  LIVE_ONLINE_SESSION_REGEX,
  generateAnonymousSessionId,
  countActiveOnlineSessions,
  resolveDisplayedOnlineCount,
  formatOnlineCount,
} from '../os/services/LiveOnlineService.js';
import {
  PRIMARY_WEB_ORIGIN,
  SECONDARY_WEB_ORIGIN,
  getAlternateWebOrigin,
} from '../os/core/WebEndpoints.js';
import {
  COLD_START_WARMUP_MS,
  getColdStartGoDelay,
} from '../os/core/WebBridgeClient.js';

test('VaultOS version follows 3-digit semantic versioning and consistent label', () => {
  assert.match(VAULTOS_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(VAULTOS_VERSION_LABEL, `VaultOS ${VAULTOS_VERSION}`);
});

test('authValidation enforces username, email, handle, and password strength rules', () => {
  assert.equal(validateUsername('vault_dev99'), null);
  assert.ok(typeof validateUsername('ab') === 'string');
  assert.ok(typeof validateUsername('bad user!') === 'string');

  assert.equal(validateEmail('user@example.com'), null);
  assert.ok(typeof validateEmail('not-an-email') === 'string');

  assert.equal(evaluatePasswordStrength('StrongPass1234!').score, 4);
  assert.equal(evaluatePasswordStrength('123').score, 1);
  assert.equal(sanitizeHandleBase('  Cool User!! '), 'Cool_User');
});

test('formatUgsTitle formats concatenated UGS filenames into clean titles', () => {
  assert.equal(formatUgsTitle('clsubwaysurfers.html'), 'Subway Surfers');
  assert.equal(formatUgsTitle('clgeometrydashlite.html'), 'Geometry Dash Lite');
  assert.equal(formatUgsTitle('clslope.html'), 'Slope');
});

test('unifiedCatalog deduplicates UGS & Zen.ggs entries and resolves per-game provider', () => {
  assert.equal(normalizeGameKey('1v1.LOL'), normalizeGameKey('1v1 LOL'));
  assert.equal(normalizeGameKey("Papa's Pizzeria"), normalizeGameKey('Papas Pizzeria'));
  assert.notEqual(normalizeGameKey('Run 2'), normalizeGameKey('Run 3'));

  const merged = mergeUnifiedCatalog(
    [
      { id: 'cl1v1lol', title: '1v1 LOL' },
      { id: 'clslope', title: 'Slope' },
      { id: 'clugsonly', title: 'UGS Exclusive' }
    ],
    [
      { title: '1v1.LOL', lower: '1v1.lol' },
      { title: 'Slope', lower: 'slope' },
      { title: 'Zen Exclusive', lower: 'zen exclusive' }
    ]
  );

  // 4 unique games total — duplicates collapsed into 1 entry each
  assert.equal(merged.length, 4);
  const lol = merged.find((g) => g.key === '1v1lol');
  assert.equal(lol.providerCount, 2);
  assert.equal(lol.title, '1v1.LOL');
  assert.equal(resolveItemProvider(lol, 'ugs', {}), 'ugs');
  assert.equal(resolveItemProvider(lol, 'zen', {}), 'zen');
  assert.equal(resolveItemProvider(lol, 'ugs', { '1v1lol': 'zen' }), 'zen');

  const zenOnly = merged.find((g) => g.key === 'zenexclusive');
  assert.equal(zenOnly.providerCount, 1);
  assert.equal(resolveItemProvider(zenOnly, 'ugs', {}), 'zen');
});

test('MathCAS & MathUtilities modular engines evaluate accurately', () => {
  const linear = solveExpression('2x + 6 = 14');
  assert.equal(linear.error, undefined);
  assert.ok(JSON.stringify(linear).includes('4'));

  const deriv = solveExpression('x^3', 'derivative');
  assert.equal(deriv.error, undefined);
  assert.ok(JSON.stringify(deriv).includes('3'));

  const tri = solveTriangle({ a: 3, b: 4, c: 5 });
  assert.equal(Math.round(tri.solutions[0].area), 6);

  const stats = computeStatistics('2, 4, 4, 6');
  assert.equal(stats.mean, 4);

  const conv = convertUnit('length', 'm', 'cm', '2.5');
  assert.equal(conv.value, 250);
});

test('createLazyManifest loads on demand, mounts, caches, and cleans up', async () => {
  let loadCalls = 0;
  let mountedWith = null;
  let unmounted = false;

  const manifest = createLazyManifest(
    { id: 'test-app', name: 'Test App', icon: 'notes' },
    async () => {
      loadCalls += 1;
      return {
        default: {
          mount(el, ctx) {
            mountedWith = { el, ctx };
            return () => { unmounted = true; };
          },
        },
      };
    }
  );

  // Lightweight mock DOM container
  const fakeContainer = {
    innerHTML: '',
    isConnected: true,
    replaceChildren() { this.innerHTML = ''; },
  };

  manifest.mount(fakeContainer, { instanceId: 'win-1' });
  await new Promise((r) => setTimeout(r, 15));

  assert.equal(loadCalls, 1);
  assert.equal(mountedWith.ctx.instanceId, 'win-1');

  manifest.unmount(fakeContainer);
  assert.equal(unmounted, true);

  // Second mount reuses cached module without reloading
  manifest.mount(fakeContainer, { instanceId: 'win-2' });
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(loadCalls, 1);
  assert.equal(mountedWith.ctx.instanceId, 'win-2');
});

test('architecture invariants: zero createElement("style") in os/ and no legacy JS/Shared files', () => {
  const root = process.cwd();
  const osDir = path.join(root, 'os');
  const legacyDir = path.join(root, 'JS', 'Shared');

  if (fs.existsSync(legacyDir)) {
    const remaining = fs.readdirSync(legacyDir).filter((f) => f.endsWith('.js'));
    assert.equal(remaining.length, 0, `Legacy JS/Shared files remain: ${remaining.join(', ')}`);
  }

  const stack = [osDir];
  const offenders = [];
  while (stack.length > 0) {
    const dir = stack.pop();
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        if (/createElement\s*\(\s*['"]style['"]\s*\)/.test(src)) {
          offenders.push(path.relative(root, full));
        }
      }
    }
  }
  assert.deepEqual(offenders, []);
});

test('Wallpaper Studio recipe supports Topography engine and sanitizes media URLs', () => {
  assert.equal(sanitizeStudioMediaUrl('https://cdn.example.com/bg.mp4'), 'https://cdn.example.com/bg.mp4');
  assert.equal(sanitizeStudioMediaUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeStudioMediaUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeStudioMediaUrl('https://example.com/a)b"c'), '');

  const normalized = normalizeStudioRecipe({
    engine: 'topo',
    topoStyle: 'cartography',
    mediaUrl: 'javascript:evil()'
  });
  assert.equal(normalized.engine, 'topo');
  assert.equal(normalized.topoStyle, 'cartography');
  assert.equal(normalized.mediaUrl, '');
  assert.equal(normalized.fx.shaderClick, true);

  const code = encodeRecipeCode({
    engine: 'topo',
    topoStyle: 'ridges',
    mediaUrl: 'https://media.example.com/loop.mp4',
    fx: { click: 'none', shaderClick: false }
  });
  const decoded = decodeRecipeCode(code);
  assert.equal(decoded.engine, 'topo');
  assert.equal(decoded.topoStyle, 'ridges');
  assert.equal(decoded.mediaUrl, 'https://media.example.com/loop.mp4');
  assert.equal(decoded.fx.shaderClick, false);
});

test('Every app in appCatalog has a bespoke dark-glass tile icon', () => {
  const allApps = [...CORE_APP_MANIFESTS, ...MINI_APP_MANIFESTS.values()];
  const missing = allApps.filter((m) => !isAppIconKey(m.icon)).map((m) => `${m.id} (${m.icon})`);
  assert.deepEqual(missing, []);
});

test('CompactCodec compresses settings, elides defaults, rounds sliders, and decodes legacy blobs', () => {
  const sample = {
    theme: 'light',
    accent: 'emerald',
    wallpaper: 'live-northern-aurora',
    customWallpaperUrl: 'https://cdn.example.com/my-cool-bg.webp',
    wallpaperDim: 0.34567,
    liveWallpaperSpeed: 1.2599,
    potatoMode: true,
    dockPosition: 'left',
    fontFamily: 'mono',
    lockClockFont: 'pixel',
    lockBackdropBlur: 18
  };

  const packed = encodeSettings(sample, Object.keys(sample));
  assert.equal(packed._v, CODEC_VERSION);
  assert.equal(packed.th, 'th:lt');
  assert.equal(packed.ac, 'ac:em');
  assert.equal(packed.wp, 'wp:02');
  assert.equal(packed.wu, 'https://cdn.example.com/my-cool-bg.webp');
  assert.equal(packed.wd, 0.35);
  assert.equal(packed.ls, 1.26);
  assert.equal(packed.pm, true);

  const unpacked = decodeSettings(packed);
  assert.equal(unpacked.theme, 'light');
  assert.equal(unpacked.accent, 'emerald');
  assert.equal(unpacked.wallpaper, 'live-northern-aurora');
  assert.equal(unpacked.customWallpaperUrl, 'https://cdn.example.com/my-cool-bg.webp');
  assert.equal(unpacked.wallpaperDim, 0.35);
  assert.equal(unpacked.potatoMode, true);
  assert.equal(unpacked.dockPosition, 'left');
  assert.equal(unpacked.fontFamily, 'mono');

  // Legacy verbose Firebase record decodes cleanly without data loss
  const legacy = {
    theme: 'dark',
    accent: 'crimson',
    wallpaper: 'cyberpunk-grid',
    potatoMode: false
  };
  const decodedLegacy = decodeSettings(legacy);
  assert.equal(decodedLegacy.theme, 'dark');
  assert.equal(decodedLegacy.accent, 'crimson');
  assert.equal(decodedLegacy.wallpaper, 'cyberpunk-grid');
  assert.equal(decodedLegacy.potatoMode, false);

  // Unknown shorthand falls back cleanly to default instead of passing a broken code
  const unknown = decodeSettings({ _v: 1, wp: 'wp:999', th: 'th:weird' });
  assert.equal(unknown.wallpaper, 'live-liquid-obsidian');
  assert.equal(unknown.theme, 'dark');

  // Profile cache round-trip
  const prof = encodeProfileCache({
    username: 'ashur',
    displayName: 'Ashur',
    avatar: 'av_cipher',
    avatarFrame: 'neon',
    banner: 'nebula',
    accentColor: '#8b5cf6',
    nameColor: 'gold',
    title: 'founder',
    tags: ['dev', 'og'],
    crewTag: 'VLT',
    cardEffect: 'holo'
  });
  const profDecoded = decodeProfileCache(prof);
  assert.equal(profDecoded.username, 'ashur');
  assert.equal(profDecoded.avatar, 'av_cipher');
  assert.equal(profDecoded.crewTag, 'VLT');
  assert.deepEqual(profDecoded.tags, ['dev', 'og']);

  // Byte savings & registry stats check
  const compactBytes = JSON.stringify(packed).length;
  const verboseBytes = JSON.stringify(sample).length;
  assert.ok(compactBytes < verboseBytes, `Expected compact (${compactBytes}B) < verbose (${verboseBytes}B)`);
  const stats = getCodecStats();
  assert.equal(stats.version, CODEC_VERSION);
  assert.ok(stats.mappedKeys > 60);
  assert.ok(stats.mappedWallpapers >= 30);
  assert.ok(stats.mappedCasinoGames >= 11);

  // Obsidian Casino CompactCodec round-trips (state, leaderboard, market ticker)
  const casinoSample = {
    rev: 1770000123456,
    balance: 14250,
    totalWagered: 48500,
    totalWon: 61750,
    totalProfit: 13250,
    biggestWin: 4500,
    winStreak: 4,
    bestStreak: 9,
    gamesPlayed: 64,
    winsCount: 35,
    dailyStreak: 5,
    lastDailyDate: '2026-12-17',
    lastFreeSpinAt: 1770000000000,
    lastRefillAt: 0,
    lastBailoutAt: 0,
    duelWins: 3,
    ownedShopItems: ['cas-name-gold', 'cas-tag-vip'],
    unlockedMilestones: ['ms-silver-tag'],
    portfolio: { VLT: { shares: 12.5, avgCost: 118.4 }, GLD: { shares: 2, avgCost: 245 } },
    history: [{ game: 'blackjack', wager: 250, net: 375, mult: 2.5, ts: 1770000100000 }],
    pnlCurve: [0, 250, 900, 13250],
    gameBreakdown: { blackjack: { played: 20, net: 2100 }, market: { played: 8, net: 4200 } }
  };
  const packedCasino = encodeCasinoState(casinoSample);
  assert.equal(packedCasino._v, CODEC_VERSION);
  assert.equal(packedCasino.b, 14250);
  assert.ok(JSON.stringify(packedCasino).length < JSON.stringify(casinoSample).length);
  const unpackedCasino = decodeCasinoState(packedCasino);
  assert.equal(unpackedCasino.balance, 14250);
  assert.equal(unpackedCasino.totalWagered, 48500);
  assert.equal(unpackedCasino.portfolio.VLT.shares, 12.5);
  assert.equal(unpackedCasino.history[0].game, 'blackjack');
  assert.equal(unpackedCasino.gameBreakdown.market.net, 4200);

  const lbPacked = encodeCasinoLeaderboardEntry({
    uid: 'u1', username: 'whale', displayName: 'Whale', avatar: 'av_cipher',
    netWorth: 250000, vipId: 'platinum', biggestWin: 50000, duelWins: 7, updatedAt: 1770000000000
  });
  const lbUnpacked = decodeCasinoLeaderboardEntry(lbPacked);
  assert.equal(lbUnpacked.vipId, 'platinum');
  assert.equal(lbUnpacked.netWorth, 250000);

  const mkPacked = encodeCasinoMarketTicker({ impact: 12.345, volume: 980, netFlow: 42.1, updatedAt: 1770000000000 });
  const mkUnpacked = decodeCasinoMarketTicker(mkPacked);
  assert.equal(mkUnpacked.impact, 12.35);
  assert.equal(mkUnpacked.volume, 980);
  assert.equal(mkUnpacked.netFlow, 42.1);
});

test('CacheManager stores prefs/profile with 7-day TTL, detects expiry, and purges corrupt entries', () => {
  const mem = new Map();
  const prevStorage = globalThis.localStorage;
  globalThis.localStorage = {
    get length() { return mem.size; },
    key(i) { return [...mem.keys()][i] ?? null; },
    getItem(k) { return mem.has(k) ? mem.get(k) : null; },
    setItem(k, v) { mem.set(k, String(v)); },
    removeItem(k) { mem.delete(k); }
  };

  try {
    const rev = 1770000000000;
    assert.equal(cacheManager.writePrefs('uid_1', { rev, account: { _v: 1, th: 'lt' } }), true);
    const hit = cacheManager.readPrefs('uid_1');
    assert.equal(hit.rev, rev);
    assert.equal(hit.account.th, 'lt');

    assert.equal(cacheManager.writeProfile('uid_1', { username: 'ashur', displayName: 'Ashur', avatar: 'av_cipher' }, rev), true);
    const profHit = cacheManager.readProfile('uid_1');
    assert.equal(profHit.profile.username, 'ashur');
    assert.equal(profHit.profile.avatar, 'av_cipher');

    // Inject a corrupt entry and an expired entry, then inspectHealth should purge both
    mem.set('vaultos_cache_prefs_v1:broken', '{not valid json');
    mem.set('vaultos_cache_prefs_v1:old', JSON.stringify({
      s: 1,
      cv: CODEC_VERSION,
      uid: 'old',
      ts: Date.now() - cacheManager.TTL_MS * 3,
      rev: 1,
      acc: {}
    }));

    const health = cacheManager.inspectHealth();
    assert.equal(health.available, true);
    assert.equal(health.purgedStale, 2);
    assert.equal(health.vaultCacheEntries, 4);

    cacheManager.clearUser('uid_1');
    assert.equal(cacheManager.readPrefs('uid_1'), null);
    assert.equal(cacheManager.readProfile('uid_1'), null);
  } finally {
    if (prevStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prevStorage;
  }
});

test('BootRunner handles parallel groups, optional timeouts, required failures, and retryFailed', async () => {
  let failOnce = true;
  const startedParallel = [];

  const runner = new BootRunner([
    {
      id: 'core',
      label: 'Core',
      required: true,
      run: () => 'Core ok'
    },
    {
      id: 'p1',
      label: 'Parallel A',
      required: false,
      parallelGroup: 'net',
      run: async () => {
        startedParallel.push('p1');
        await new Promise((r) => setTimeout(r, 15));
        return 'A done';
      }
    },
    {
      id: 'p2',
      label: 'Parallel B (slow optional)',
      required: false,
      parallelGroup: 'net',
      timeoutMs: 25,
      run: async () => {
        startedParallel.push('p2');
        await new Promise((r) => setTimeout(r, 120));
        return 'too late';
      }
    },
    {
      id: 'flaky-req',
      label: 'Flaky Required',
      required: true,
      run: () => {
        if (failOnce) {
          failOnce = false;
          throw new Error('Temporary hiccup');
        }
        return 'Recovered';
      }
    }
  ]);

  const first = await runner.run();
  assert.deepEqual(startedParallel, ['p1', 'p2']);
  assert.equal(first.ok, false);
  assert.equal(first.failedRequired.length, 1);
  assert.equal(first.failedRequired[0].id, 'flaky-req');

  const p2Task = first.tasks.find((t) => t.id === 'p2');
  assert.equal(p2Task.status, 'warn');

  const retried = await runner.retryFailed();
  assert.equal(retried.ok, true);
  assert.equal(retried.failedRequired.length, 0);
  const reqTask = retried.tasks.find((t) => t.id === 'flaky-req');
  assert.equal(reqTask.status, 'ok');
  assert.equal(reqTask.detail, 'Recovered');
});

test('cloakEngine presets, auto-favicon resolution, local HTML export, and CompactCodec privacy fields work cleanly', () => {
  const ids = CLOAK_PRESETS.map((p) => p.id);
  for (const required of [
    'none', 'docs', 'classroom', 'drive', 'slides',
    'canvas', 'schoology', 'clever', 'khan', 'gmail', 'calendar', 'search', 'custom'
  ]) {
    assert.ok(ids.includes(required), `Missing cloak preset: ${required}`);
  }

  assert.equal(DEFAULT_GOOGLE_SITES_URL, 'https://sites.google.com/view/classroom-project1/home');
  assert.equal(sanitizeExternalUrl('classroom.google.com'), 'https://classroom.google.com/');
  assert.equal(sanitizeExternalUrl('javascript:alert(1)', 'https://fallback.test'), 'https://fallback.test');
  assert.equal(
    resolveCustomFaviconInput('desmos.com'),
    'https://www.google.com/s2/favicons?domain=desmos.com&sz=64'
  );
  assert.equal(
    resolveCustomFaviconInput('https://example.com/custom.png'),
    'https://example.com/custom.png'
  );
  assert.equal(resolveCustomFaviconInput('javascript:evil()'), '');

  const customIdentity = resolveCloakIdentity({
    presetId: 'custom',
    customTitle: 'AP Bio Notes',
    customIcon: 'desmos.com'
  });
  assert.equal(customIdentity.title, 'AP Bio Notes');
  assert.equal(customIdentity.slug, 'ap-bio-notes');
  assert.ok(customIdentity.icon.includes('domain=desmos.com'));

  const html = buildCloakedWrapperHtml({
    presetId: 'custom',
    customTitle: 'Notes <script>alert(1)</script>',
    customIcon: 'desmos.com',
    targetUrl: 'https://vault.example.com/?cloaked=1',
    antiCloseEnabled: true,
    quickSwitchEnabled: true,
    quickSwitchCombo: 'Shift+Escape',
    quickSwitchUrl: 'https://classroom.google.com',
    isLocalFile: true
  });
  assert.ok(html.includes('<title>Notes &lt;script&gt;alert(1)&lt;/script&gt;</title>'));
  assert.ok(html.includes('beforeunload'));
  assert.ok(html.includes('shift+escape'));
  assert.ok(html.includes('Connection Required'));
  assert.ok(html.includes('https://vault.example.com/?cloaked=1'));

  const norm = normalizePrebootConfig({
    completed: true,
    presetId: 'schoology',
    aboutBlankMode: 'auto',
    antiCloseEnabled: true
  });
  assert.equal(norm.resolvedTitle, 'Home | Schoology');
  assert.equal(norm.googleSitesUrl, DEFAULT_GOOGLE_SITES_URL);

  const encoded = encodeSettings(
    {
      tabAppearancePreset: 'khan',
      aboutBlankMode: 'auto',
      aboutBlankRedirectUrl: 'https://docs.google.com',
      googleSitesUrl: DEFAULT_GOOGLE_SITES_URL,
      antiCloseEnabled: true,
      cloakSyncToAccount: true
    },
    ['tabAppearancePreset', 'aboutBlankMode', 'aboutBlankRedirectUrl', 'googleSitesUrl', 'antiCloseEnabled', 'cloakSyncToAccount']
  );
  assert.equal(encoded.tap, 'tp:kh');
  assert.equal(encoded.abm, 'ab:au');
  assert.equal(encoded.ace, true);
  assert.equal(encoded.csa, true);
  const decoded = decodeSettings(encoded);
  assert.equal(decoded.tabAppearancePreset, 'khan');
  assert.equal(decoded.aboutBlankMode, 'auto');
  assert.equal(decoded.antiCloseEnabled, true);
  assert.equal(decoded.cloakSyncToAccount, true);

  const bm = buildAboutBlankBookmarklet({
    presetId: 'docs',
    targetUrl: 'https://vault.example.com/'
  });
  assert.ok(bm.startsWith('javascript:'));
  assert.ok(decodeURIComponent(bm).includes('about:blank'));
  assert.ok(decodeURIComponent(bm).includes('https://vault.example.com/'));
});

test('Spotlight 2.0 math and unit converter evaluates expressions safely with zero eval', () => {
  const arith = evaluateSpotlightQuery('(12 + 8) * 3 / 4');
  assert.equal(arith?.value, 15);

  const pct = evaluateSpotlightQuery('15% of 240');
  assert.equal(pct?.value, 36);

  const temp = evaluateSpotlightQuery('100 c to f');
  assert.equal(temp?.value, 212);

  const dist = evaluateSpotlightQuery('5 km to miles');
  assert.ok(dist && Math.abs(dist.value - 3.106855) < 0.01);

  const data = evaluateSpotlightQuery('2 gb to mb');
  assert.equal(data?.value, 2048);

  // Unsafe JS payloads must return null
  assert.equal(evaluateSpotlightQuery('process.exit(1)'), null);
  assert.equal(evaluateSpotlightQuery('window.alert(1)'), null);
});

test('VaultOS 4.7 cosmetics catalog defines 3 themed crates, borders, cursor trails, and 4 boot themes', () => {
  assert.equal(OBSIDIAN_CRATES.length, 3);
  assert.equal(BOOT_THEMES.length, 4);
  assert.ok(WINDOW_BORDERS.length >= 6);
  assert.ok(CURSOR_TRAILS.length >= 6);
  assert.ok(COSMETIC_ITEMS.length >= 24);
  assert.ok(RARITIES.mythic && RARITIES.common);
});

test('Activity Hub Daily Challenges tracks streak multipliers, launches, play time, and claims', () => {
  const mem = new Map();
  let awardedChips = 0;
  let awardedKeys = 0;
  const eng = createDailyChallengeEngine({
    storage: {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, v),
    },
    getDate: () => new Date(2026, 11, 18, 12, 0, 0),
    grantChips: (amt) => { awardedChips += amt; },
    grantKeys: (cnt) => { awardedKeys += cnt; },
    onClaimSound: () => {},
  });

  const sampleCatalog = [
    { key: 'slope', title: 'Slope' },
    { key: '1v1lol', title: '1v1.LOL' },
    { key: 'run3', title: 'Run 3' },
  ];
  eng.bindCatalog(sampleCatalog);
  const feat = pickFeaturedGame(sampleCatalog, '2026-12-18');
  assert.ok(feat);

  eng.recordGameLaunch(feat.key);
  eng.recordGameLaunch(sampleCatalog.find((g) => g.key !== feat.key).key);
  eng.recordPlaySeconds(120);

  const snap = eng.getSnapshot();
  assert.equal(snap.claimableCount, 3);
  assert.equal(getStreakMultiplier(1), 1);
  assert.equal(getStreakMultiplier(4), 1.75);
  assert.equal(getStreakMultiplier(10), 2.5);

  assert.equal(eng.claimChallenge('featured').ok, true);
  assert.equal(eng.claimChallenge('explorer').ok, true);
  const last = eng.claimChallenge('session');
  assert.equal(last.ok, true);
  assert.equal(last.streakIncremented, true);
  assert.equal(awardedChips, 750);
  assert.equal(awardedKeys, 2);
});

test('Vault Versus Chess engine enforces legal moves and detects Scholar\'s Mate checkmate', () => {
  let s = createInitialChessState();
  // Illegal pawn jump rejected
  assert.equal(applyChessMove(s, 6, 4, 3, 4), null);
  // 1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#
  s = applyChessMove(s, 6, 4, 4, 4); // e4
  s = applyChessMove(s, 1, 4, 3, 4); // e5
  s = applyChessMove(s, 7, 3, 3, 7); // Qh5
  s = applyChessMove(s, 0, 1, 2, 2); // Nc6
  s = applyChessMove(s, 7, 5, 4, 2); // Bc4
  s = applyChessMove(s, 0, 6, 2, 5); // Nf6
  s = applyChessMove(s, 3, 7, 1, 5); // Qxf7#
  assert.equal(s.status, 'checkmate');
  assert.equal(s.winner, 'w');
});

test('LiveOnlineService counts only fresh anonymous sessions, formats counts, and enforces numeric-only RTDB rules', () => {
  const sidA = generateAnonymousSessionId();
  const sidB = generateAnonymousSessionId();
  assert.match(sidA, LIVE_ONLINE_SESSION_REGEX);
  assert.match(sidB, LIVE_ONLINE_SESSION_REGEX);
  assert.notEqual(sidA, sidB);

  const now = 1_770_000_500_000;
  const sessions = {
    v_active1: now - 5_000,
    v_active2: now - 120_000,
    v_legacyObj: { t: now - 30_000 },
    v_stale: now - LIVE_ONLINE_TTL_MS - 1_000,
    v_ancient: 1000,
    v_futureSpoof: now + 500_000,
    v_badString: 'not-a-timestamp'
  };

  assert.equal(countActiveOnlineSessions(sessions, now), 3);
  assert.equal(countActiveOnlineSessions(null, now, { ownSessionId: sidA, isConnected: true }), 1);
  assert.equal(countActiveOnlineSessions({}, now, { ownSessionId: sidA, isConnected: false }), 0);

  assert.equal(formatOnlineCount(1), '1 online');
  assert.equal(formatOnlineCount(42), '42 online');
  assert.equal(formatOnlineCount(1250), '1,250 online');
  assert.equal(formatOnlineCount(12500), '12.5k online');

  assert.equal(resolveDisplayedOnlineCount({ rtdbCount: 9, apiCount: 3, isOnline: true }), 9);
  assert.equal(resolveDisplayedOnlineCount({ rtdbCount: null, apiCount: 3, isOnline: true }), 3);
  assert.equal(resolveDisplayedOnlineCount({ rtdbCount: null, apiCount: null, isOnline: true }), 1);
  assert.equal(resolveDisplayedOnlineCount({ rtdbCount: 9, apiCount: 3, isOnline: false }), null);

  const rules = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'database.rules.json'), 'utf8'));
  const onlineRule = rules?.rules?.siteStats?.online;
  assert.equal(onlineRule?.['.read'], true);
  assert.ok(onlineRule?.['$sessionId']?.['.validate']?.includes('newData.isNumber()'));
});

test('WebEndpoints failover and WebBridgeClient cold-start warmup guard Vault Browser reliability', () => {
  assert.equal(getAlternateWebOrigin(PRIMARY_WEB_ORIGIN), SECONDARY_WEB_ORIGIN);
  assert.equal(getAlternateWebOrigin(SECONDARY_WEB_ORIGIN), PRIMARY_WEB_ORIGIN);
  assert.equal(getAlternateWebOrigin('https://invalid.example'), SECONDARY_WEB_ORIGIN);

  const warmed = new Set();
  assert.equal(getColdStartGoDelay(PRIMARY_WEB_ORIGIN, warmed), COLD_START_WARMUP_MS);
  assert.ok(COLD_START_WARMUP_MS >= 500);
  warmed.add(PRIMARY_WEB_ORIGIN);
  assert.equal(getColdStartGoDelay(PRIMARY_WEB_ORIGIN, warmed), 0);

  const shellTpl = fs.readFileSync(path.join(process.cwd(), 'os/apps/browser/shellTemplate.js'), 'utf8');
  assert.ok(shellTpl.includes('id="browser-url-form"'), 'Omnibox should be wrapped in a form for mobile Go keyboards');
  assert.ok(shellTpl.includes('enterkeyhint="go"'), 'Omnibox input should specify enterkeyhint="go"');
});



