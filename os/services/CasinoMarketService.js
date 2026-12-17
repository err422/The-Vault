/**
 * @fileoverview Vault Exchange — Hybrid Autonomous + Player-Driven Virtual Stock Market.
 * Combines a deterministic global 5-second epoch price wave (identical across all clients)
 * with live Firebase RTDB player order impact (`casino/mkt/t/$sym`, CompactCodec encoded)
 * so real player buying & selling visibly moves live ticker rates!
 * @module os/services/CasinoMarketService
 */

import {
  encodeCasinoMarketTicker,
  decodeCasinoMarketTicker,
} from '../core/CompactCodec.js';
import casinoService from './CasinoService.js';

export const MARKET_TICKERS = [
  { symbol: 'VLT',  name: 'Vault Corp',      sector: 'Core OS',      base: 120,  vol: 0.032, color: '#f5c84c', seed: 11 },
  { symbol: 'OBS',  name: 'Obsidian Labs',   sector: 'R&D',          base: 84,   vol: 0.048, color: '#a78bfa', seed: 29 },
  { symbol: 'AURA', name: 'Aurora Shaders',  sector: 'Graphics',     base: 46,   vol: 0.068, color: '#38bdf8', seed: 47 },
  { symbol: 'CHM',  name: 'Chime Audio',     sector: 'Synthesizers', base: 32,   vol: 0.055, color: '#fb7185', seed: 67 },
  { symbol: 'BLZ',  name: 'Blaze Silicon',   sector: 'Compute',      base: 195,  vol: 0.075, color: '#fb923c', seed: 89 },
  { symbol: 'GLD',  name: 'Obsidian Bullion',sector: 'Reserve',      base: 260,  vol: 0.018, color: '#eab308', seed: 113 },
];

const EPOCH_MS = 5000;
const IMPACT_HALF_LIFE_MS = 12 * 60 * 1000; // Player trade pressure decays gently over ~12 min

function hashEpoch(epoch, seed) {
  let x = (epoch * 2654435761 + seed * 1597334677) >>> 0;
  x = ((x ^ (x >>> 16)) * 0x45d9f3b) >>> 0;
  x = ((x ^ (x >>> 16)) * 0x45d9f3b) >>> 0;
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295; // 0..1
}

/**
 * Computes the deterministic autonomous baseline price at a given 5-second epoch.
 * Smooth multi-harmonic macro wave + bounded stochastic micro-steps.
 */
function autonomousPriceAtEpoch(meta, epoch) {
  const macro =
    Math.sin((epoch + meta.seed * 7) / 42) * meta.vol * 2.8 +
    Math.cos((epoch + meta.seed * 13) / 115) * meta.vol * 3.6 +
    Math.sin((epoch + meta.seed * 3) / 14) * meta.vol * 1.1;

  // Short-window pseudo-random walk averaged over 6 steps for realistic organic candle texture
  let micro = 0;
  for (let k = 0; k < 6; k++) {
    const r = (hashEpoch(epoch - k, meta.seed) - 0.5) * 2;
    micro += r * meta.vol * 0.42 * (1 - k * 0.12);
  }
  const factor = Math.max(0.35, 1 + macro + micro);
  return Math.max(2, Math.round(meta.base * factor * 100) / 100);
}

class CasinoMarketService {
  constructor() {
    this._initialized = false;
    this._listeners = new Set();
    this._timer = null;
    this._firebaseRef = null;
    this._firebaseHandler = null;
    this._cloudAvailable = false;
    // Per-symbol live player impact state from Firebase (or local mirror)
    this._impacts = new Map();
    this._tradeTape = [];
    for (const t of MARKET_TICKERS) {
      this._impacts.set(t.symbol, { impact: 0, volume: 0, netFlow: 0, updatedAt: 0 });
    }
  }

  init() {
    if (this._initialized) return;
    this._initialized = true;

    casinoService.setPortfolioValuator((portfolio) => {
      let sum = 0;
      for (const [sym, pos] of Object.entries(portfolio || {})) {
        const px = this.getCurrentPrice(sym);
        sum += (Number(pos?.shares) || 0) * px;
      }
      return sum;
    });

    this._attachFirebase();
    this._timer = setInterval(() => this._notify(), EPOCH_MS);
  }

  _pushTapeEntry(entry) {
    this._tradeTape.unshift({
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...entry,
    });
    if (this._tradeTape.length > 24) this._tradeTape.length = 24;
  }

  _attachFirebase() {
    if (!window.database || this._firebaseRef) return;
    try {
      const ref = window.database.ref('casino/mkt/t');
      let initialLoad = true;
      const onVal = (snap) => {
        const val = snap.val() || {};
        this._cloudAvailable = true;
        for (const t of MARKET_TICKERS) {
          if (val[t.symbol]) {
            const prev = this._impacts.get(t.symbol) || { impact: 0, volume: 0, updatedAt: 0 };
            const next = decodeCasinoMarketTicker(val[t.symbol]);
            this._impacts.set(t.symbol, next);

            if (!initialLoad && next.updatedAt > (prev.updatedAt || 0) && next.volume > (prev.volume || 0)) {
              const dVol = Math.max(10, Math.round(next.volume - (prev.volume || 0)));
              const dImp = Math.round((next.impact - (prev.impact || 0)) * 100) / 100;
              // Skip if we already logged this exact timestamp locally
              const dup = this._tradeTape.some((e) => e.symbol === t.symbol && Math.abs(e.ts - next.updatedAt) < 1200);
              if (!dup && dVol > 0) {
                const px = this.getCurrentPrice(t.symbol);
                this._pushTapeEntry({
                  symbol: t.symbol,
                  side: dImp >= 0 ? 'buy' : 'sell',
                  shares: px > 0 ? Math.round((dVol / px) * 100) / 100 : 0,
                  price: px,
                  notional: dVol,
                  impactDelta: dImp,
                  actor: 'Lounge Trader',
                  ts: next.updatedAt || Date.now(),
                });
              }
            }
          }
        }
        initialLoad = false;
        this._notify();
      };
      ref.on('value', onVal, () => {
        this._cloudAvailable = false;
      });
      this._firebaseRef = ref;
      this._firebaseHandler = onVal;
    } catch {
      this._cloudAvailable = false;
    }
  }

  subscribe(fn) {
    this.init();
    this._listeners.add(fn);
    try { fn(this.getSnapshot()); } catch {}
    return () => this._listeners.delete(fn);
  }

  _notify() {
    const snap = this.getSnapshot();
    for (const fn of this._listeners) {
      try { fn(snap); } catch {}
    }
  }

  _decayedImpactPct(symbol, now = Date.now()) {
    const rec = this._impacts.get(symbol);
    if (!rec || !rec.impact) return 0;
    const age = Math.max(0, now - (rec.updatedAt || now));
    const decay = Math.pow(0.5, age / IMPACT_HALF_LIFE_MS);
    return Math.max(-45, Math.min(85, rec.impact * decay));
  }

  getCurrentPrice(symbol, now = Date.now()) {
    const meta = MARKET_TICKERS.find((t) => t.symbol === symbol);
    if (!meta) return 0;
    const epoch = Math.floor(now / EPOCH_MS);
    const autoPx = autonomousPriceAtEpoch(meta, epoch);
    const impactPct = this._decayedImpactPct(symbol, now);
    return Math.max(1, Math.round(autoPx * (1 + impactPct / 100) * 100) / 100);
  }

  /**
   * Generates OHLC-style candle series for the chosen symbol & lookback steps.
   */
  getSeries(symbol, count = 48, stepEpochs = 1) {
    const meta = MARKET_TICKERS.find((t) => t.symbol === symbol);
    if (!meta) return [];
    const now = Date.now();
    const curEpoch = Math.floor(now / EPOCH_MS);
    const curImpactPct = this._decayedImpactPct(symbol, now);
    const series = [];

    for (let i = count - 1; i >= 0; i--) {
      const e = curEpoch - i * stepEpochs;
      // Blend player impact smoothly toward present
      const impactWeight = Math.max(0, 1 - i / Math.max(12, count * 0.65));
      const mult = 1 + (curImpactPct * impactWeight) / 100;
      const o = Math.max(1, Math.round(autonomousPriceAtEpoch(meta, e - stepEpochs) * mult * 100) / 100);
      const c = Math.max(1, Math.round(autonomousPriceAtEpoch(meta, e) * mult * 100) / 100);
      const mid = autonomousPriceAtEpoch(meta, Math.floor(e - stepEpochs / 2)) * mult;
      const wick = Math.max(0.2, Math.abs(c - o) * 0.45 + meta.base * meta.vol * 0.25);
      const h = Math.round((Math.max(o, c, mid) + wick) * 100) / 100;
      const l = Math.max(0.5, Math.round((Math.min(o, c, mid) - wick) * 100) / 100);
      series.push({ epoch: e, ts: e * EPOCH_MS, open: o, close: c, high: h, low: l });
    }
    return series;
  }

  getSnapshot() {
    const now = Date.now();
    const epoch = Math.floor(now / EPOCH_MS);
    const quotes = MARKET_TICKERS.map((meta) => {
      const price = this.getCurrentPrice(meta.symbol, now);
      const prevAuto = autonomousPriceAtEpoch(meta, epoch - 12); // ~1 min ago
      const impactPct = this._decayedImpactPct(meta.symbol, now);
      const prevPx = Math.max(1, prevAuto * (1 + (impactPct * 0.7) / 100));
      const changePct = Math.round(((price - prevPx) / prevPx) * 10000) / 100;
      const rec = this._impacts.get(meta.symbol) || { volume: 0, netFlow: 0 };
      return {
        ...meta,
        price,
        changePct,
        impactPct: Math.round(impactPct * 100) / 100,
        volume: rec.volume || 0,
        netFlow: rec.netFlow || 0,
      };
    });
    return {
      quotes,
      tradeTape: [...this._tradeTape],
      cloudSynced: this._cloudAvailable,
      updatedAt: now,
    };
  }

  /**
   * Executes a Buy or Sell order through CasinoService AND pushes player market impact
   * to Firebase RTDB (compact encoded) so other players see the price shift live!
   */
  async placeOrder({ symbol, side, shares }) {
    this.init();
    const price = this.getCurrentPrice(symbol);
    const result = casinoService.executeStockTrade({ symbol, side, shares, price });
    if (!result.ok) return result;

    const notional = Math.round(result.shares * price);
    // Log-scaled price impact: 500 VC moves ~0.55%, 5,000 VC moves ~1.6%, 50,000 VC moves ~3.2%
    const rawDelta = Math.min(8, Math.log10(1 + notional / 180) * 1.15);
    const signedDelta = side === 'buy' ? rawDelta : -rawDelta;
    const now = Date.now();

    // Optimistic local impact update
    const cur = this._impacts.get(symbol) || { impact: 0, volume: 0, netFlow: 0, updatedAt: now };
    const decayed = this._decayedImpactPct(symbol, now);
    const nextLocal = {
      impact: Math.max(-45, Math.min(85, Math.round((decayed + signedDelta) * 100) / 100)),
      volume: (cur.volume || 0) + notional,
      netFlow: Math.round(((cur.netFlow || 0) * 0.85 + (side === 'buy' ? notional : -notional)) * 100) / 100,
      updatedAt: now,
    };
    this._impacts.set(symbol, nextLocal);
    this._pushTapeEntry({
      symbol,
      side,
      shares: result.shares,
      price,
      notional,
      impactDelta: Math.round(signedDelta * 100) / 100,
      actor: 'You',
      ts: now,
    });
    this._notify();

    // Push compact player order pressure to Firebase RTDB
    if (window.database && storeUidSafe()) {
      try {
        await window.database.ref(`casino/mkt/t/${symbol}`).transaction((existing) => {
          const prev = decodeCasinoMarketTicker(existing);
          const age = Math.max(0, now - (prev.updatedAt || now));
          const dec = prev.impact * Math.pow(0.5, age / IMPACT_HALF_LIFE_MS);
          const nextImpact = Math.max(-45, Math.min(85, dec + signedDelta));
          return encodeCasinoMarketTicker({
            impact: nextImpact,
            volume: (prev.volume || 0) + notional,
            netFlow: (prev.netFlow || 0) * 0.85 + (side === 'buy' ? notional : -notional),
            updatedAt: now,
          });
        });
      } catch {
        // Clean local-only fallback if casino/mkt rules aren't published yet
      }
    }

    return { ...result, price, impactDelta: Math.round(signedDelta * 100) / 100 };
  }
}

function storeUidSafe() {
  try {
    return casinoService.getSnapshot().uid;
  } catch {
    return null;
  }
}

const casinoMarketService = new CasinoMarketService();
export default casinoMarketService;
