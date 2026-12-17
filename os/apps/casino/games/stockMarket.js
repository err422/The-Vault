/**
 * @fileoverview Vault Exchange — Sleek Obsidian & 24k Gold Wealth-App Trading Desk.
 * Features:
 * - 6 live tickers with embedded mini SVG sparklines and owned badges
 * - High-DPI glowing pulse Line & Candlestick chart with interactive hover/touch
 *   crosshair tooltip (exact price + timestamp) and live pulsing beacon
 * - Entry-price dashed gold reference line + live unrealized P/L overlay badge
 * - Interactive SVG Portfolio Allocation Donut (hover/click slices to inspect)
 * - Live Player Trade Tape streaming recent buy/sell fills & price impact
 * @module os/apps/casino/games/stockMarket
 */

import casinoService, { formatChips, formatShortChips } from '../../../services/CasinoService.js';
import casinoMarketService from '../../../services/CasinoMarketService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { burstSparkles, shakeElement, showCasinoToast } from '../shared/casinoFx.js';

function createSparklineSVG(series, color) {
  if (!series || series.length < 2) return '';
  const vals = series.map((s) => s.close);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(0.01, max - min);
  const w = 88;
  const h = 24;
  const pts = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * w;
    const y = h - 3 - ((v - min) / span) * (h - 6);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  const fillPts = `0,${h} ${pts} ${w},${h}`;
  return `
    <svg class="oc-mkt-spark-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" aria-hidden="true">
      <polygon points="${fillPts}" fill="${color}" opacity="0.14"/>
      <polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
}

function fmtClock(ts) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function mountStockMarket(container) {
  let activeSymbol = 'VLT';
  let chartStyle = 'line'; // line | candle
  let timeframe = 1; // 1 = 5s ticks, 3 = 15s, 12 = 1m
  let side = 'buy';
  let orderVc = 200;
  let statusMsg = '';
  let statusTone = 'neutral';
  let hoverIndex = -1;
  let hoveredDonutSym = '';
  let lastSeries = [];
  let lastPos = null;

  const CW = 660;
  const CH = 290;
  const dpr = Math.min(2, window.devicePixelRatio || 1);

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'oc-mkt-layout';

  // Top 6-Ticker Rail with Mini SVG Sparklines
  const tickerGrid = document.createElement('div');
  tickerGrid.className = 'oc-mkt-tickers';

  // Main 2-column wealth desk
  const desk = document.createElement('div');
  desk.className = 'oc-game-split oc-mkt-desk';

  const chartCol = document.createElement('div');
  chartCol.className = 'oc-mkt-chart-col';

  const quoteHead = document.createElement('div');
  quoteHead.className = 'oc-mkt-quote-head';

  const chartToolbar = document.createElement('div');
  chartToolbar.className = 'oc-mkt-toolbar';
  chartToolbar.innerHTML = `
    <div class="oc-seg-row" data-tf-row>
      <button type="button" class="oc-btn-subtle is-active" data-tf="1">Live 4m</button>
      <button type="button" class="oc-btn-subtle" data-tf="3">12m</button>
      <button type="button" class="oc-btn-subtle" data-tf="12">45m</button>
    </div>
    <div class="oc-seg-row" data-style-row>
      <button type="button" class="oc-btn-subtle is-active" data-cs="line">Pulse Line</button>
      <button type="button" class="oc-btn-subtle" data-cs="candle">Candles</button>
    </div>
  `;

  // Chart Stage Wrapper (hosts High-DPI Canvas + Live P/L Overlay Badge + Crosshair Tooltip)
  const chartStage = document.createElement('div');
  chartStage.className = 'oc-mkt-chart-stage';

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  canvas.className = 'oc-mkt-canvas';

  const pnlOverlay = document.createElement('div');
  pnlOverlay.className = 'oc-mkt-pnl-overlay tabular-nums';
  pnlOverlay.style.display = 'none';

  const crosshairTip = document.createElement('div');
  crosshairTip.className = 'oc-mkt-crosshair-tip tabular-nums';
  crosshairTip.style.display = 'none';

  chartStage.append(canvas, pnlOverlay, crosshairTip);

  // Wealth Sub-Grid: Portfolio Allocation Donut + Holdings List
  const wealthBottom = document.createElement('div');
  wealthBottom.className = 'oc-mkt-wealth-grid';

  const donutCard = document.createElement('div');
  donutCard.className = 'oc-mkt-donut-card';

  const portfolioCard = document.createElement('div');
  portfolioCard.className = 'oc-mkt-portfolio';

  wealthBottom.append(donutCard, portfolioCard);
  chartCol.append(quoteHead, chartToolbar, chartStage, wealthBottom);

  // Right Column: Order Ticket + Live Player Trade Tape
  const ticketCol = document.createElement('div');
  ticketCol.className = 'oc-game-side';

  const ticket = document.createElement('div');
  ticket.className = 'oc-bet-console oc-mkt-ticket';

  const sideTabs = document.createElement('div');
  sideTabs.className = 'oc-seg-row';
  const buyTab = document.createElement('button');
  buyTab.type = 'button';
  buyTab.className = 'oc-btn-subtle is-active';
  buyTab.textContent = 'Buy';
  const sellTab = document.createElement('button');
  sellTab.type = 'button';
  sellTab.className = 'oc-btn-subtle';
  sellTab.textContent = 'Sell';
  sideTabs.append(buyTab, sellTab);

  const amtLabel = document.createElement('div');
  amtLabel.className = 'oc-bet-header';
  const amtTitle = document.createElement('span');
  amtTitle.className = 'oc-muted-label';
  const amtAvail = document.createElement('span');
  amtAvail.className = 'oc-muted-label tabular-nums';
  amtLabel.append(amtTitle, amtAvail);

  const amtInput = document.createElement('input');
  amtInput.type = 'number';
  amtInput.min = '1';
  amtInput.step = '25';
  amtInput.className = 'oc-bet-input tabular-nums';
  amtInput.value = String(orderVc);

  const pctRow = document.createElement('div');
  pctRow.className = 'oc-seg-row';
  [25, 50, 75, 100].forEach((pct) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'oc-btn-subtle';
    b.textContent = `${pct}%`;
    b.addEventListener('click', () => {
      const snap = casinoService.getSnapshot();
      const px = casinoMarketService.getCurrentPrice(activeSymbol);
      if (side === 'buy') {
        orderVc = Math.max(10, Math.floor((snap.balance * pct) / 100));
      } else {
        const pos = snap.portfolio?.[activeSymbol];
        const maxVal = Math.floor((pos?.shares || 0) * px);
        orderVc = Math.max(0, Math.floor((maxVal * pct) / 100));
      }
      amtInput.value = String(orderVc);
      try { soundEngine.playClick(); } catch {}
      render();
    });
    pctRow.appendChild(b);
  });

  const estEl = document.createElement('div');
  estEl.className = 'oc-mkt-est tabular-nums';

  const submitBtn = document.createElement('button');
  submitBtn.type = 'button';
  submitBtn.className = 'oc-btn-gold oc-btn-main';

  const statusEl = document.createElement('div');
  statusEl.className = 'oc-mkt-status';

  ticket.append(sideTabs, amtLabel, amtInput, pctRow, estEl, submitBtn, statusEl);

  // Live Player Trade Tape Card
  const tapeCard = document.createElement('div');
  tapeCard.className = 'oc-side-note oc-mkt-tape-card';

  ticketCol.append(ticket, tapeCard);
  desk.append(chartCol, ticketCol);
  root.append(tickerGrid, desk);
  container.appendChild(root);

  function getChartBounds(series, pos) {
    let minP = Infinity;
    let maxP = -Infinity;
    for (const s of series) {
      if (s.low < minP) minP = s.low;
      if (s.high > maxP) maxP = s.high;
    }
    if (pos?.avgCost > 0) {
      minP = Math.min(minP, pos.avgCost);
      maxP = Math.max(maxP, pos.avgCost);
    }
    const span = Math.max(1, maxP - minP);
    minP -= span * 0.12;
    maxP += span * 0.12;
    return { minP, maxP, padL: 14, padR: 60, padT: 22, padB: 24 };
  }

  function drawChart(series, pos) {
    lastSeries = series;
    lastPos = pos;
    const ctx = canvas.getContext('2d');
    if (!ctx || !series.length) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, CW, CH);

    const { minP, maxP, padL, padR, padT, padB } = getChartBounds(series, pos);
    const plotW = CW - padL - padR;
    const plotH = CH - padT - padB;
    const toX = (i) => padL + (i / Math.max(1, series.length - 1)) * plotW;
    const toY = (p) => padT + ((maxP - p) / Math.max(0.01, maxP - minP)) * plotH;

    // Subtle luxury wealth backdrop gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, CH);
    bgGrad.addColorStop(0, '#101420');
    bgGrad.addColorStop(1, '#090b12');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, CW, CH);

    // Horizontal grid & price axis
    ctx.strokeStyle = 'rgba(245, 200, 76, 0.06)';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.48)';
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 4; g++) {
      const pVal = minP + ((maxP - minP) * (4 - g)) / 4;
      const y = toY(pVal);
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(CW - padR, y);
      ctx.stroke();
      ctx.fillText(pVal.toFixed(1), CW - padR + 7, y);
    }

    // User Entry Price Dashed Gold Reference Line
    if (pos && pos.shares > 0.001 && pos.avgCost > 0) {
      const ey = toY(pos.avgCost);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(245, 200, 76, 0.82)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(padL, ey);
      ctx.lineTo(CW - padR, ey);
      ctx.stroke();
      ctx.setLineDash([]);

      // Entry price pill right on the Y axis
      ctx.fillStyle = '#d4a233';
      ctx.beginPath();
      ctx.roundRect(CW - padR + 2, ey - 9, 54, 18, 4);
      ctx.fill();
      ctx.fillStyle = '#0c0d14';
      ctx.font = '800 9px "JetBrains Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`AVG ${pos.avgCost.toFixed(1)}`, CW - padR + 29, ey + 0.5);
      ctx.restore();
    }

    const rising = series[series.length - 1].close >= series[0].open;
    const accent = rising ? '#34d399' : '#f87171';

    if (chartStyle === 'line') {
      const grad = ctx.createLinearGradient(0, padT, 0, CH - padB);
      grad.addColorStop(0, rising ? 'rgba(52,211,153,0.26)' : 'rgba(248,113,113,0.24)');
      grad.addColorStop(0.75, rising ? 'rgba(52,211,153,0.03)' : 'rgba(248,113,113,0.03)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.beginPath();
      series.forEach((pt, i) => {
        const x = toX(i);
        const y = toY(pt.close);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(toX(series.length - 1), CH - padB);
      ctx.lineTo(toX(0), CH - padB);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      series.forEach((pt, i) => {
        const x = toX(i);
        const y = toY(pt.close);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.shadowColor = accent;
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();

      // Live glowing pulse beacon on the final point
      const lastX = toX(series.length - 1);
      const lastY = toY(series[series.length - 1].close);
      ctx.beginPath();
      ctx.arc(lastX, lastY, 8.5, 0, Math.PI * 2);
      ctx.fillStyle = rising ? 'rgba(52,211,153,0.24)' : 'rgba(248,113,113,0.24)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(lastX, lastY, 4, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    } else {
      const cw = Math.max(4.5, (plotW / series.length) * 0.64);
      series.forEach((c, i) => {
        const x = toX(i);
        const up = c.close >= c.open;
        const col = up ? '#34d399' : '#f87171';
        ctx.strokeStyle = col;
        ctx.fillStyle = col;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x, toY(c.high));
        ctx.lineTo(x, toY(c.low));
        ctx.stroke();

        const topY = toY(Math.max(c.open, c.close));
        const botY = toY(Math.min(c.open, c.close));
        ctx.fillRect(x - cw / 2, topY, cw, Math.max(2, botY - topY));
      });
    }

    // Interactive Hover Crosshair Guide & Highlight Point
    if (hoverIndex >= 0 && hoverIndex < series.length) {
      const pt = series[hoverIndex];
      const hx = toX(hoverIndex);
      const hy = toY(pt.close);

      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = 'rgba(245, 200, 76, 0.6)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hx, padT);
      ctx.lineTo(hx, CH - padB);
      ctx.moveTo(padL, hy);
      ctx.lineTo(CW - padR, hy);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(hx, hy, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f5c84c';
      ctx.fill();
      ctx.strokeStyle = '#090a10';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();

      crosshairTip.style.display = '';
      crosshairTip.innerHTML = `
        <strong>${pt.close.toFixed(2)} VC</strong>
        <span>${fmtClock(pt.ts)}</span>
        <small>H ${pt.high.toFixed(1)} · L ${pt.low.toFixed(1)}</small>
      `;
      const pctX = (hx / CW) * 100;
      const pctY = (hy / CH) * 100;
      crosshairTip.style.left = `${Math.min(78, Math.max(12, pctX))}%`;
      crosshairTip.style.top = `${Math.max(10, pctY - 12)}%`;
    } else {
      crosshairTip.style.display = 'none';
    }

    ctx.restore();
  }

  function renderAllocationDonut(cas, mkt) {
    const entries = Object.entries(cas.portfolio || {})
      .filter(([, p]) => (p?.shares || 0) > 0.001)
      .map(([sym, pos]) => {
        const meta = mkt.quotes.find((q) => q.symbol === sym);
        const px = meta?.price || casinoMarketService.getCurrentPrice(sym);
        return {
          sym,
          name: meta?.name || sym,
          color: meta?.color || '#f5c84c',
          value: pos.shares * px,
          shares: pos.shares,
        };
      })
      .sort((a, b) => b.value - a.value);

    const total = entries.reduce((s, e) => s + e.value, 0);
    donutCard.replaceChildren();

    const head = document.createElement('div');
    head.className = 'oc-mkt-pf-head';
    head.innerHTML = `<span>Portfolio Allocation</span><span class="tabular-nums">${entries.length} Asset${entries.length === 1 ? '' : 's'}</span>`;
    donutCard.appendChild(head);

    if (!entries.length || total <= 0) {
      const empty = document.createElement('div');
      empty.className = 'oc-mkt-donut-empty';
      empty.innerHTML = `
        <svg viewBox="0 0 110 110" class="oc-donut-svg" aria-hidden="true">
          <circle cx="55" cy="55" r="40" fill="none" stroke="rgba(245,200,76,0.14)" stroke-width="14"/>
        </svg>
        <div class="oc-muted-label">Buy shares to visualize your live portfolio allocation ring.</div>
      `;
      donutCard.appendChild(empty);
      return;
    }

    const r = 40;
    const circ = 2 * Math.PI * r;
    let offset = 0;
    const focused = entries.find((e) => e.sym === hoveredDonutSym) || null;

    const svgWrap = document.createElement('div');
    svgWrap.className = 'oc-mkt-donut-wrap';
    const slicesMarkup = entries.map((e) => {
      const frac = e.value / total;
      const dash = Math.max(2, frac * circ - 1.5);
      const seg = `<circle class="oc-donut-slice${e.sym === activeSymbol ? ' is-selected' : ''}" data-donut-sym="${e.sym}" cx="55" cy="55" r="${r}" fill="none" stroke="${e.color}" stroke-width="${e.sym === hoveredDonutSym ? 16 : 13}" stroke-dasharray="${dash.toFixed(2)} ${(circ - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 55 55)"/>`;
      offset += frac * circ;
      return seg;
    }).join('');

    svgWrap.innerHTML = `
      <div class="oc-donut-ring-box">
        <svg viewBox="0 0 110 110" class="oc-donut-svg">${slicesMarkup}</svg>
        <div class="oc-donut-center tabular-nums">
          <span>${focused ? focused.sym : 'TOTAL'}</span>
          <strong>${focused ? `${Math.round((focused.value / total) * 100)}%` : formatShortChips(total)}</strong>
        </div>
      </div>
      <div class="oc-donut-legend tabular-nums">
        ${entries.map((e) => `
          <button type="button" class="oc-donut-leg-item${e.sym === activeSymbol ? ' is-active' : ''}" data-donut-sym="${e.sym}">
            <span class="oc-donut-dot" style="background:${e.color}"></span>
            <strong>${e.sym}</strong>
            <span>${Math.round((e.value / total) * 100)}%</span>
          </button>
        `).join('')}
      </div>
    `;

    svgWrap.querySelectorAll('[data-donut-sym]').forEach((el) => {
      const sym = el.getAttribute('data-donut-sym');
      el.addEventListener('pointerenter', () => {
        if (hoveredDonutSym !== sym) {
          hoveredDonutSym = sym;
          renderAllocationDonut(casinoService.getSnapshot(), casinoMarketService.getSnapshot());
        }
      });
      el.addEventListener('pointerleave', () => {
        if (hoveredDonutSym) {
          hoveredDonutSym = '';
          renderAllocationDonut(casinoService.getSnapshot(), casinoMarketService.getSnapshot());
        }
      });
      el.addEventListener('click', () => {
        activeSymbol = sym;
        try { soundEngine.playClick(); } catch {}
        render();
      });
    });

    donutCard.appendChild(svgWrap);
  }

  function renderTradeTape(mkt) {
    const tape = mkt.tradeTape || [];
    tapeCard.innerHTML = `
      <div class="oc-mkt-tape-head">
        <span class="oc-side-note-title">Live Player Trade Tape</span>
        <span class="oc-mkt-live-dot">${mkt.cloudSynced ? '● SYNCED' : '● LOCAL'}</span>
      </div>
      <div class="oc-mkt-tape-list tabular-nums">
        ${tape.length ? tape.slice(0, 8).map((t) => `
          <div class="oc-mkt-tape-row">
            <span class="oc-tape-side ${t.side === 'buy' ? 'is-up' : 'is-down'}">${t.side.toUpperCase()}</span>
            <strong>${t.symbol}</strong>
            <span class="oc-tape-val">${formatShortChips(t.notional)} VC</span>
            <span class="oc-tape-imp ${t.impactDelta >= 0 ? 'is-up' : 'is-down'}">${t.impactDelta >= 0 ? '+' : ''}${Number(t.impactDelta || 0).toFixed(2)}%</span>
          </div>
        `).join('') : '<div class="oc-muted-label">Place a trade to watch live player flow move the tape and rates.</div>'}
      </div>
    `;
  }

  function render() {
    const mkt = casinoMarketService.getSnapshot();
    const cas = casinoService.getSnapshot();
    const activeQ = mkt.quotes.find((q) => q.symbol === activeSymbol) || mkt.quotes[0];
    const activePos = cas.portfolio?.[activeQ.symbol] || null;

    // 6 Ticker Cards with Mini SVG Sparklines
    tickerGrid.replaceChildren();
    for (const q of mkt.quotes) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const heldPos = cas.portfolio?.[q.symbol];
      btn.className = `oc-mkt-ticker-btn${q.symbol === activeSymbol ? ' is-active' : ''}${heldPos?.shares > 0.001 ? ' is-owned' : ''}`;
      const up = q.changePct >= 0;
      const sparkSeries = casinoMarketService.getSeries(q.symbol, 18, 1);
      const sparkHtml = createSparklineSVG(sparkSeries, up ? '#34d399' : '#f87171');

      btn.innerHTML = `
        <div class="oc-mkt-tk-top">
          <strong>${q.symbol}</strong>
          <span class="tabular-nums ${up ? 'is-up' : 'is-down'}">${up ? '+' : ''}${q.changePct.toFixed(1)}%</span>
        </div>
        <div class="oc-mkt-tk-mid">
          <span class="oc-mkt-tk-px tabular-nums">${q.price.toFixed(2)}</span>
          ${heldPos?.shares > 0.001 ? `<span class="oc-mkt-tk-held tabular-nums">${heldPos.shares.toFixed(1)}sh</span>` : ''}
        </div>
        ${sparkHtml}
      `;
      btn.addEventListener('click', () => {
        activeSymbol = q.symbol;
        hoverIndex = -1;
        statusMsg = '';
        try { soundEngine.playClick(); } catch {}
        render();
      });
      tickerGrid.appendChild(btn);
    }

    // Active Quote Wealth Header
    const up = activeQ.changePct >= 0;
    const impactSign = activeQ.impactPct >= 0 ? '+' : '';
    quoteHead.innerHTML = `
      <div>
        <div class="oc-mkt-q-name oc-serif-sub">${activeQ.name} <span class="oc-muted-label">${activeQ.symbol} · ${activeQ.sector}</span></div>
        <div class="oc-mkt-q-price tabular-nums">
          <span>${activeQ.price.toFixed(2)} VC</span>
          <small class="${up ? 'is-up' : 'is-down'}">${up ? '▲' : '▼'} ${Math.abs(activeQ.changePct).toFixed(2)}%</small>
        </div>
      </div>
      <div class="oc-mkt-q-meta tabular-nums">
        <span>Player Flow: <strong class="${activeQ.impactPct >= 0 ? 'is-up' : 'is-down'}">${impactSign}${activeQ.impactPct.toFixed(1)}%</strong></span>
        <span>24h Vol: <strong>${formatShortChips(activeQ.volume)} VC</strong></span>
      </div>
    `;

    // Live Unrealized P/L Overlay Badge on the Chart when holding shares
    if (activePos && activePos.shares > 0.001 && activePos.avgCost > 0) {
      const mktVal = activePos.shares * activeQ.price;
      const costVal = activePos.shares * activePos.avgCost;
      const pnl = mktVal - costVal;
      const pnlPct = costVal > 0 ? (pnl / costVal) * 100 : 0;
      pnlOverlay.style.display = '';
      pnlOverlay.className = `oc-mkt-pnl-overlay tabular-nums ${pnl >= 0 ? 'is-up' : 'is-down'}`;
      pnlOverlay.innerHTML = `
        <span>ENTRY ${activePos.avgCost.toFixed(2)}</span>
        <strong>${pnl >= 0 ? '+' : ''}${Math.round(pnl).toLocaleString()} VC (${pnl >= 0 ? '+' : ''}${pnlPct.toFixed(1)}%)</strong>
      `;
    } else {
      pnlOverlay.style.display = 'none';
    }

    drawChart(casinoMarketService.getSeries(activeQ.symbol, 48, timeframe), activePos);
    renderAllocationDonut(cas, mkt);
    renderTradeTape(mkt);

    // Order ticket
    buyTab.classList.toggle('is-active', side === 'buy');
    sellTab.classList.toggle('is-active', side === 'sell');
    amtTitle.textContent = side === 'buy' ? 'Order Size (VC)' : 'Sell Value (VC)';
    amtAvail.textContent = side === 'buy'
      ? `Cash: ${formatChips(cas.balance)}`
      : `Held: ${(activePos?.shares || 0).toFixed(2)} sh (${formatChips((activePos?.shares || 0) * activeQ.price)})`;

    const estShares = activeQ.price > 0 ? orderVc / activeQ.price : 0;
    estEl.textContent = `≈ ${estShares.toFixed(2)} shares of ${activeQ.symbol} @ ${activeQ.price.toFixed(2)} VC`;
    submitBtn.textContent = side === 'buy' ? `Buy ${activeQ.symbol}` : `Sell ${activeQ.symbol}`;
    submitBtn.className = side === 'buy' ? 'oc-btn-gold oc-btn-main' : 'oc-btn-outline oc-btn-main';
    statusEl.textContent = statusMsg;
    statusEl.className = `oc-mkt-status is-${statusTone}`;

    // Portfolio positions list
    const entries = Object.entries(cas.portfolio || {}).filter(([, p]) => (p?.shares || 0) > 0.001);
    portfolioCard.replaceChildren();
    const pHead = document.createElement('div');
    pHead.className = 'oc-mkt-pf-head';
    pHead.innerHTML = `<span>Your Holdings</span><span class="tabular-nums oc-gold-text">${formatChips(cas.portfolioValue)}</span>`;
    portfolioCard.appendChild(pHead);

    if (!entries.length) {
      const empty = document.createElement('div');
      empty.className = 'oc-muted-label';
      empty.textContent = 'No open positions yet. Buy any ticker to ride autonomous waves and player momentum.';
      portfolioCard.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'oc-mkt-pf-list';
      for (const [sym, pos] of entries) {
        const px = casinoMarketService.getCurrentPrice(sym);
        const val = pos.shares * px;
        const cost = pos.shares * pos.avgCost;
        const pnl = val - cost;
        const row = document.createElement('div');
        row.className = 'oc-mkt-pf-row tabular-nums';
        row.innerHTML = `
          <div><strong>${sym}</strong> <span class="oc-muted-label">${pos.shares.toFixed(2)} sh @ ${pos.avgCost.toFixed(1)}</span></div>
          <div>
            <span>${formatChips(val)}</span>
            <span class="${pnl >= 0 ? 'is-up' : 'is-down'}"> (${pnl >= 0 ? '+' : ''}${Math.round(pnl)})</span>
          </div>
        `;
        const quickSell = document.createElement('button');
        quickSell.type = 'button';
        quickSell.className = 'oc-btn-subtle';
        quickSell.textContent = 'Sell All';
        quickSell.addEventListener('click', async () => {
          const res = await casinoMarketService.placeOrder({ symbol: sym, side: 'sell', shares: pos.shares });
          statusTone = res.ok ? 'win' : 'lose';
          statusMsg = res.ok
            ? `Sold ${res.shares.toFixed(2)} ${sym} for ${formatChips(res.proceeds)} (${res.realizedNet >= 0 ? '+' : ''}${res.realizedNet} VC)`
            : res.error;
          if (res.ok) {
            burstSparkles(quickSell, { count: 10 });
            showCasinoToast(root, statusMsg, res.realizedNet >= 0 ? 'win' : 'gold');
          } else {
            shakeElement(quickSell);
          }
          render();
        });
        row.appendChild(quickSell);
        list.appendChild(row);
      }
      portfolioCard.appendChild(list);
    }
  }

  // Interactive Hover & Touch Crosshair Handlers on Canvas
  function updateCrosshairFromClientX(clientX) {
    if (!lastSeries.length) return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((clientX - rect.left) / Math.max(1, rect.width)) * CW;
    const padL = 14;
    const padR = 60;
    const plotW = CW - padL - padR;
    const norm = Math.max(0, Math.min(1, (relX - padL) / Math.max(1, plotW)));
    const idx = Math.round(norm * (lastSeries.length - 1));
    if (idx !== hoverIndex) {
      hoverIndex = idx;
      drawChart(lastSeries, lastPos);
    }
  }
  canvas.addEventListener('pointermove', (e) => updateCrosshairFromClientX(e.clientX));
  canvas.addEventListener('pointerdown', (e) => updateCrosshairFromClientX(e.clientX));
  canvas.addEventListener('pointerleave', () => {
    hoverIndex = -1;
    drawChart(lastSeries, lastPos);
  });

  buyTab.addEventListener('click', () => { side = 'buy'; statusMsg = ''; render(); });
  sellTab.addEventListener('click', () => { side = 'sell'; statusMsg = ''; render(); });
  amtInput.addEventListener('input', () => {
    orderVc = Math.max(0, Math.floor(Number(amtInput.value) || 0));
    render();
  });

  submitBtn.addEventListener('click', async () => {
    const px = casinoMarketService.getCurrentPrice(activeSymbol);
    if (orderVc <= 0 || px <= 0) {
      shakeElement(amtInput);
      showCasinoToast(root, 'Enter a positive Vault Chip order size.', 'lose');
      return;
    }
    const shares = orderVc / px;
    const res = await casinoMarketService.placeOrder({ symbol: activeSymbol, side, shares });
    statusTone = res.ok ? 'win' : 'lose';
    if (res.ok) {
      statusMsg = side === 'buy'
        ? `Bought ${res.shares.toFixed(2)} ${activeSymbol} for ${formatChips(res.cost)} (Rate pushed +${Math.abs(res.impactDelta)}%)`
        : `Sold ${res.shares.toFixed(2)} ${activeSymbol} for ${formatChips(res.proceeds)} (${res.realizedNet >= 0 ? '+' : ''}${res.realizedNet} VC)`;
      burstSparkles(submitBtn, { count: 12 });
      showCasinoToast(root, statusMsg, 'win');
    } else {
      statusMsg = res.error;
      shakeElement(submitBtn);
      showCasinoToast(root, res.error, 'lose');
    }
    render();
  });

  chartToolbar.querySelectorAll('[data-tf]').forEach((b) => {
    b.addEventListener('click', () => {
      timeframe = Number(b.dataset.tf);
      hoverIndex = -1;
      chartToolbar.querySelectorAll('[data-tf]').forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    });
  });
  chartToolbar.querySelectorAll('[data-cs]').forEach((b) => {
    b.addEventListener('click', () => {
      chartStyle = b.dataset.cs;
      chartToolbar.querySelectorAll('[data-cs]').forEach((x) => x.classList.toggle('is-active', x === b));
      render();
    });
  });

  const unsubMkt = casinoMarketService.subscribe(render);
  const unsubCas = casinoService.subscribe(render);

  return () => {
    unsubMkt?.();
    unsubCas?.();
  };
}
