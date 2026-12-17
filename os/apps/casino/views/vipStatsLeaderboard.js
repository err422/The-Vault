/**
 * @fileoverview VIP Tiers & Cosmetics Shop, Profit/Loss Equity Curve & Bet Log,
 * and Global Richest Leaderboard for Obsidian Casino.
 * @module os/apps/casino/views/vipStatsLeaderboard
 */

import casinoService, {
  VIP_TIERS,
  CASINO_SHOP_ITEMS,
  CASINO_MILESTONE_COSMETICS,
  GAME_LABELS,
  formatChips,
  formatShortChips,
} from '../../../services/CasinoService.js';
import soundEngine from '../../../core/SoundEngine.js';
import { createAvatarEl } from '../../../ui/IconRegistry.js';
import { resolveNameStyleClass } from '../../../services/SocialService.js';

export function mountVipStatsHub(container, { initialTab = 'vip', onShareWin }) {
  let subTab = initialTab; // vip | stats | leaderboard
  let historyFilter = 'all';
  let shopNotice = '';

  container.innerHTML = '';
  const root = document.createElement('div');
  root.className = 'oc-hub-root';

  const tabBar = document.createElement('div');
  tabBar.className = 'oc-seg-row oc-hub-tabs';
  const tabs = [
    { id: 'vip', label: 'VIP & Cosmetics Shop' },
    { id: 'stats', label: 'Stats & Bet History' },
    { id: 'leaderboard', label: 'Global Richest' },
  ];
  const tabBtns = new Map();
  for (const t of tabs) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'oc-btn-subtle';
    b.textContent = t.label;
    b.addEventListener('click', () => {
      subTab = t.id;
      try { soundEngine.playClick(); } catch {}
      if (t.id === 'leaderboard') casinoService.fetchGlobalLeaderboard();
      render();
    });
    tabBtns.set(t.id, b);
    tabBar.appendChild(b);
  }

  const body = document.createElement('div');
  body.className = 'oc-hub-body';

  root.append(tabBar, body);
  container.appendChild(root);

  if (subTab === 'leaderboard') {
    casinoService.fetchGlobalLeaderboard();
  }

  function render() {
    const snap = casinoService.getSnapshot();
    for (const [id, b] of tabBtns.entries()) {
      b.classList.toggle('is-active', id === subTab);
    }
    body.replaceChildren();

    if (subTab === 'vip') renderVipAndShop(body, snap);
    else if (subTab === 'stats') renderStatsAndHistory(body, snap);
    else renderLeaderboard(body, snap);
  }

  function renderVipAndShop(target, snap) {
    const { current, next, progressPct } = snap.vip;

    const tierCard = document.createElement('div');
    tierCard.className = 'oc-panel-card';
    tierCard.innerHTML = `
      <div class="oc-card-head-row">
        <div>
          <div class="oc-section-heading">${current.name} VIP · Tier ${current.badge}</div>
          <div class="oc-muted-label tabular-nums">
            Lifetime Wagered: ${formatChips(snap.totalWagered)} · Table Limit: ${formatChips(current.maxBet)}
            ${next ? ` · ${formatChips(Math.max(0, next.minWagered - snap.totalWagered))} to ${next.name}` : ' · Max Tier Reached'}
          </div>
        </div>
        <div class="oc-vip-pct tabular-nums">${progressPct}%</div>
      </div>
      <div class="oc-progress-track"><div class="oc-progress-fill" style="width:${progressPct}%"></div></div>
      <div class="oc-vip-ladder">
        ${VIP_TIERS.map((t) => `
          <div class="oc-vip-step${t.id === current.id ? ' is-current' : snap.totalWagered >= t.minWagered ? ' is-done' : ''} tabular-nums">
            <strong style="color:${t.color}">${t.name}</strong>
            <span>Limit ${formatShortChips(t.maxBet)}</span>
            <small>${formatShortChips(t.minWagered)} wagered</small>
          </div>
        `).join('')}
      </div>
      <div class="oc-vip-milestones">
        ${CASINO_MILESTONE_COSMETICS.map((ms) => {
          const unlocked = snap.unlockedMilestones.includes(ms.id);
          return `<div class="oc-ms-row"><span>${ms.label}</span><span class="${unlocked ? 'is-up' : 'oc-muted-label'}">${unlocked ? 'Unlocked ✓' : 'Locked'}</span></div>`;
        }).join('')}
      </div>
    `;
    target.appendChild(tierCard);

    if (shopNotice) {
      const n = document.createElement('div');
      n.className = 'oc-result-banner is-win';
      n.textContent = shopNotice;
      target.appendChild(n);
    }

    const shopSec = document.createElement('div');
    shopSec.className = 'oc-panel-card';
    shopSec.innerHTML = `
      <div class="oc-card-head-row">
        <div>
          <div class="oc-section-heading">VIP Cosmetics Boutique</div>
          <div class="oc-muted-label">Spend Vault Chips on exclusive Obsidian Profile styles, titles, tags &amp; card effects.</div>
        </div>
        <span class="oc-gold-text tabular-nums">${formatChips(snap.balance)}</span>
      </div>
    `;
    const grid = document.createElement('div');
    grid.className = 'oc-shop-grid';

    for (const item of CASINO_SHOP_ITEMS) {
      const owned = snap.ownedShopItems.includes(item.id);
      const card = document.createElement('div');
      card.className = `oc-shop-card${owned ? ' is-owned' : ''}`;
      card.innerHTML = `
        <div class="oc-shop-top">
          <strong>${item.name}</strong>
          <span class="oc-gold-text tabular-nums">${owned ? 'Owned' : formatChips(item.price)}</span>
        </div>
        <p class="oc-muted-label">${item.desc}</p>
      `;

      const btn = document.createElement('button');
      btn.type = 'button';
      if (owned) {
        btn.className = 'oc-btn-outline';
        btn.textContent = 'Equip to Profile';
        btn.addEventListener('click', async () => {
          const res = await casinoService.equipCosmeticItem(item);
          shopNotice = res.ok ? `Equipped "${item.name}" on your Profile!` : res.error;
          render();
        });
      } else {
        btn.className = 'oc-btn-gold';
        btn.disabled = snap.balance < item.price;
        btn.textContent = `Buy · ${formatShortChips(item.price)} VC`;
        btn.addEventListener('click', () => {
          const res = casinoService.purchaseShopItem(item.id);
          shopNotice = res.ok ? `Purchased "${item.name}"! Click Equip to show it off in Profile & Vault Chat.` : res.error;
          render();
        });
      }
      card.appendChild(btn);
      grid.appendChild(card);
    }

    shopSec.appendChild(grid);
    target.appendChild(shopSec);
  }

  function renderStatsAndHistory(target, snap) {
    const winRate = snap.gamesPlayed > 0 ? Math.round((snap.winsCount / snap.gamesPlayed) * 100) : 0;

    const kpiRow = document.createElement('div');
    kpiRow.className = 'oc-kpi-grid tabular-nums';
    const kpis = [
      ['Net Worth', formatChips(snap.netWorth), ''],
      ['Total Profit', `${snap.totalProfit >= 0 ? '+' : ''}${formatChips(snap.totalProfit)}`, snap.totalProfit >= 0 ? 'is-up' : 'is-down'],
      ['Biggest Win', formatChips(snap.biggestWin), 'oc-gold-text'],
      ['Win Rate', `${winRate}% (${snap.winsCount}/${snap.gamesPlayed})`, ''],
      ['Current / Best Streak', `${snap.winStreak} / ${snap.bestStreak}`, ''],
      ['1v1 Duel Wins', String(snap.duelWins), ''],
    ];
    for (const [lbl, val, cls] of kpis) {
      const box = document.createElement('div');
      box.className = 'oc-kpi-box';
      box.innerHTML = `<span class="oc-muted-label">${lbl}</span><strong class="${cls}">${val}</strong>`;
      kpiRow.appendChild(box);
    }
    target.appendChild(kpiRow);

    // Profit/Loss Equity Curve Canvas
    const chartCard = document.createElement('div');
    chartCard.className = 'oc-panel-card';
    chartCard.innerHTML = `
      <div class="oc-card-head-row">
        <div class="oc-section-heading">Profit / Loss Curve</div>
        <span class="oc-muted-label tabular-nums">Last ${snap.pnlCurve.length} settled rounds</span>
      </div>
    `;
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 170;
    canvas.className = 'oc-pnl-canvas';
    chartCard.appendChild(canvas);
    target.appendChild(chartCard);
    drawPnlCurve(canvas, snap.pnlCurve);

    // Recent Bet Log with Filter + Share Win to Chat
    const logCard = document.createElement('div');
    logCard.className = 'oc-panel-card';
    const logHead = document.createElement('div');
    logHead.className = 'oc-card-head-row';
    logHead.innerHTML = `<div class="oc-section-heading">Recent Bet Log</div>`;

    const sel = document.createElement('select');
    sel.className = 'oc-select oc-select-sm';
    sel.innerHTML = `<option value="all">All Games</option>` + Object.entries(GAME_LABELS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
    sel.value = historyFilter;
    sel.addEventListener('change', () => { historyFilter = sel.value; render(); });
    logHead.appendChild(sel);
    logCard.appendChild(logHead);

    const rows = (snap.history || []).filter((h) => historyFilter === 'all' || h.game === historyFilter);
    if (!rows.length) {
      const empty = document.createElement('div');
      empty.className = 'oc-muted-label';
      empty.textContent = 'No bets recorded yet. Play any table to build your history.';
      logCard.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'oc-log-list tabular-nums';
      for (const h of rows.slice(0, 30)) {
        const row = document.createElement('div');
        row.className = 'oc-log-row';
        const timeStr = h.ts ? new Date(h.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        row.innerHTML = `
          <div class="oc-log-game"><strong>${GAME_LABELS[h.game] || h.game}</strong><small class="oc-muted-label">${timeStr}</small></div>
          <div>Wager ${formatShortChips(h.wager)}</div>
          <div>${h.mult ? `${h.mult}×` : '—'}</div>
          <div class="${h.net > 0 ? 'is-up' : h.net < 0 ? 'is-down' : ''}">${h.net >= 0 ? '+' : ''}${formatShortChips(h.net)} VC</div>
        `;
        if (h.net > 0 && onShareWin) {
          const share = document.createElement('button');
          share.type = 'button';
          share.className = 'oc-btn-subtle';
          share.textContent = 'Share';
          share.addEventListener('click', () => onShareWin(h));
          row.appendChild(share);
        } else {
          const spacer = document.createElement('span');
          row.appendChild(spacer);
        }
        list.appendChild(row);
      }
      logCard.appendChild(list);
    }
    target.appendChild(logCard);
  }

  function renderLeaderboard(target, snap) {
    const card = document.createElement('div');
    card.className = 'oc-panel-card';
    const head = document.createElement('div');
    head.className = 'oc-card-head-row';
    head.innerHTML = `
      <div>
        <div class="oc-section-heading">Global Richest High-Rollers</div>
        <div class="oc-muted-label">Ranked by total Net Worth (Liquid Vault Chips + Live Stock Portfolio)</div>
      </div>
    `;
    const refBtn = document.createElement('button');
    refBtn.type = 'button';
    refBtn.className = 'oc-btn-subtle';
    refBtn.textContent = 'Refresh';
    refBtn.addEventListener('click', () => casinoService.fetchGlobalLeaderboard());
    head.appendChild(refBtn);
    card.appendChild(head);

    if (snap.leaderboardError) {
      const err = document.createElement('div');
      err.className = 'oc-result-banner is-neutral';
      err.textContent = snap.leaderboardError;
      card.appendChild(err);
    }

    if (!snap.leaderboard.length) {
      const empty = document.createElement('div');
      empty.className = 'oc-muted-label';
      empty.textContent = snap.leaderboardLoaded
        ? 'No players ranked yet — play a round while signed in to claim #1!'
        : 'Loading Global Richest Leaderboard...';
      card.appendChild(empty);
    } else {
      const list = document.createElement('div');
      list.className = 'oc-lb-list tabular-nums';
      snap.leaderboard.forEach((row, idx) => {
        const tier = VIP_TIERS.find((t) => t.id === row.vipId) || VIP_TIERS[0];
        const el = document.createElement('div');
        el.className = `oc-lb-row${row.uid === snap.uid ? ' is-me' : ''}`;

        const rank = document.createElement('div');
        rank.className = `oc-lb-rank${idx < 3 ? ` is-top-${idx + 1}` : ''}`;
        rank.textContent = `#${idx + 1}`;

        const av = createAvatarEl(row.avatar || 'av_cipher', { size: 32, frame: row.avatarFrame || 'none' });

        const info = document.createElement('div');
        info.className = 'oc-lb-info';
        const nm = document.createElement('div');
        nm.className = `oc-lb-name ${resolveNameStyleClass(row.nameColor)}`;
        nm.textContent = row.displayName || row.username;
        const sub = document.createElement('div');
        sub.className = 'oc-muted-label';
        sub.textContent = `@${row.username} · ${tier.name} VIP · Best Hit ${formatShortChips(row.biggestWin)}`;
        info.append(nm, sub);

        const worth = document.createElement('div');
        worth.className = 'oc-lb-worth oc-gold-text';
        worth.textContent = formatChips(row.netWorth);

        el.append(rank, av, info, worth);
        list.appendChild(el);
      });
      card.appendChild(list);
    }

    target.appendChild(card);
  }

  const unsub = casinoService.subscribe(render);
  return () => unsub?.();
}

function drawPnlCurve(canvas, points) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const data = points.length >= 2 ? points : [0, points[0] || 0];
  let minV = Math.min(0, ...data);
  let maxV = Math.max(0, ...data);
  if (minV === maxV) { minV -= 100; maxV += 100; }

  const padX = 16;
  const padY = 18;
  const toX = (i) => padX + (i / (data.length - 1)) * (w - padX * 2);
  const toY = (v) => padY + ((maxV - v) / (maxV - minV)) * (h - padY * 2);

  // Zero baseline
  const zY = toY(0);
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(padX, zY);
  ctx.lineTo(w - padX, zY);
  ctx.stroke();
  ctx.setLineDash([]);

  const endVal = data[data.length - 1];
  const color = endVal >= 0 ? '#34d399' : '#f87171';

  const grad = ctx.createLinearGradient(0, padY, 0, h - padY);
  grad.addColorStop(0, endVal >= 0 ? 'rgba(52,211,153,0.22)' : 'rgba(248,113,113,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');

  ctx.beginPath();
  data.forEach((v, i) => {
    const x = toX(i);
    const y = toY(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.lineTo(toX(data.length - 1), h - padY);
  ctx.lineTo(toX(0), h - padY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  data.forEach((v, i) => {
    const x = toX(i);
    const y = toY(v);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.2;
  ctx.stroke();
}
