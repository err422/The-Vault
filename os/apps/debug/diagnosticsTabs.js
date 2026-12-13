import store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import windowManager from '../../core/WindowManager.js';
import workspaceManager from '../../core/WorkspaceManager.js';
import deviceModeManager from '../../core/DeviceModeManager.js';
import debugTelemetryHub from '../../core/DebugTelemetryHub.js';
import soundEngine from '../../core/SoundEngine.js';
import { BRIDGE_CHANNEL, getDefaultWebOrigin, getWebOriginLabel, isSecondaryOriginLocked } from '../../core/WebEndpoints.js';
import { _fmtTime, drawFpsCanvas, makePanel, makeBtn, makeKv } from './helpers.js';

export function renderBusTab(ctx) {
  const { main, state, renderMain } = ctx;
      const ctrls = document.createElement('div');
      ctrls.className = 'vdbg-controls';
      const filterIn = document.createElement('input');
      filterIn.className = 'vdbg-input';
      filterIn.placeholder = 'Filter events...';
      filterIn.value = state.busFilter;
      filterIn.addEventListener('input', () => {
        state.busFilter = filterIn.value;
        populateBusList();
      });
      const pauseBtn = makeBtn(state.busPaused ? 'Resume' : 'Pause', () => {
        state.busPaused = !state.busPaused;
        renderMain();
      });
      const clearBtn = makeBtn('Clear', () => {
        debugTelemetryHub.clearBusEvents();
        populateBusList();
      });
      ctrls.append(filterIn, pauseBtn, clearBtn);

      const busPanel = makePanel('Live OS Event Bus', ctrls);
      const busList = document.createElement('div');
      busList.className = 'vdbg-log-list';

      const populateBusList = () => {
        busList.replaceChildren();
        const q = state.busFilter.trim().toLowerCase();
        const items = debugTelemetryHub.getBusEvents().filter((e) =>
          !q || e.event.toLowerCase().includes(q) || e.preview.toLowerCase().includes(q)
        );
        if (!items.length) {
          const empty = document.createElement('div');
          empty.style.cssText = 'padding:14px;color:#6c7089;';
          empty.textContent = 'No bus events recorded yet.';
          busList.appendChild(empty);
          return;
        }
        for (const item of items.slice(0, 120)) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(item.ts);
          const ev = document.createElement('span');
          ev.className = 'vdbg-ev';
          ev.textContent = item.event;
          const pay = document.createElement('span');
          pay.textContent = item.preview;
          row.append(ts, ev, pay);
          busList.appendChild(row);
        }
      };
      populateBusList();
      busPanel.appendChild(busList);

      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      // Store State Snapshot
      const storePanel = makePanel('Store State Snapshot', makeBtn('Refresh', () => renderMain()));
      const storePre = document.createElement('pre');
      storePre.className = 'vdbg-pre';
      try {
        storePre.textContent = JSON.stringify(store.snapshot(), null, 2);
      } catch {
        storePre.textContent = 'Unable to serialize Store snapshot.';
      }
      storePanel.appendChild(storePre);

      // Uncaught Errors
      const errPanel = makePanel('Error & Rejection Log', makeBtn('Clear', () => {
        debugTelemetryHub.clearErrors();
        renderMain();
      }));
      const errList = document.createElement('div');
      errList.className = 'vdbg-log-list';
      const errs = debugTelemetryHub.getErrors();
      if (!errs.length) {
        const ok = document.createElement('div');
        ok.style.cssText = 'padding:14px;color:#6ee7b7;';
        ok.textContent = 'Zero uncaught runtime errors in this session.';
        errList.appendChild(ok);
      } else {
        for (const err of errs) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(err.ts);
          const type = document.createElement('span');
          type.className = 'vdbg-err';
          type.textContent = err.type.toUpperCase();
          const msg = document.createElement('span');
          msg.textContent = `${err.message}${err.source ? ' (' + err.source + ')' : ''}`;
          row.append(ts, type, msg);
          errList.appendChild(row);
        }
      }
      errPanel.appendChild(errList);

      grid2.append(storePanel, errPanel);
      main.append(busPanel, grid2);
    };

export function renderPerfTab(ctx) {
  const { main, state, renderMain } = ctx;
      const grid4 = document.createElement('div');
      grid4.className = 'vdbg-grid-4';

      const makeMetricCard = (title, val, sub) => {
        const c = makePanel(title);
        const v = document.createElement('div');
        v.className = 'vdbg-metric-val';
        v.textContent = val;
        const s = document.createElement('div');
        s.className = 'vdbg-metric-sub';
        s.textContent = sub;
        c.append(v, s);
        return { card: c, valEl: v };
      };

      const mem = performance.memory;
      const heapStr = mem ? `${(mem.usedJSHeapSize / 1048576).toFixed(1)} MB` : 'N/A';
      const heapSub = mem ? `Limit ${(mem.jsHeapSizeLimit / 1048576).toFixed(0)} MB` : 'Browser hides heap info';

      const fpsCard = makeMetricCard('Live Frame Rate', `${debugTelemetryHub.getCurrentFps()} FPS`, 'Target 60 FPS');
      const heapCard = makeMetricCard('JS Heap Memory', heapStr, heapSub);
      const domCard = makeMetricCard('DOM Nodes', String(document.getElementsByTagName('*').length), `${windowManager.getAllWindows().length} open windows`);
      const uptimeSec = Math.max(0, Math.round((Date.now() - debugTelemetryHub.getBootTime()) / 1000));
      const upCard = makeMetricCard('Session Uptime', `${uptimeSec}s`, `${workspaceManager.getAllWorkspaces().length} spaces`);

      state.activeFpsValEl = fpsCard.valEl;
      state.activeHeapValEl = heapCard.valEl;
      grid4.append(fpsCard.card, heapCard.card, domCard.card, upCard.card);

      const chartPanel = makePanel('Real-Time FPS Profiler (0 – 90 FPS)', makeBtn('Refresh DOM Count', () => renderMain()));
      const canvas = document.createElement('canvas');
      canvas.className = 'vdbg-canvas';
      state.activeFpsCanvas = canvas;
      chartPanel.appendChild(canvas);

      const gpuPanel = makePanel('Graphics, Shader & Shell Environment');
      gpuPanel.append(
        makeKv('Shell Mode', `${deviceModeManager.getMode()} (bucket: ${deviceModeManager.getDeviceBucket()})`),
        makeKv('Active Theme', settingsManager.get('theme') || 'obsidian'),
        makeKv('Wallpaper', settingsManager.get('wallpaper') || 'default'),
        makeKv('Shader Quality', settingsManager.get('shaderQuality') || 'auto'),
        makeKv('Potato Mode / Reduced Motion', `${Boolean(settingsManager.get('potatoMode'))} / ${Boolean(settingsManager.get('reducedMotion'))}`),
        makeKv('Viewport & DPR', `${window.innerWidth} x ${window.innerHeight} @ ${(window.devicePixelRatio || 1).toFixed(2)}x`)
      );

      main.append(grid4, chartPanel, gpuPanel);
      requestAnimationFrame(() => drawFpsCanvas(canvas));
    };

export function renderNetworkTab(ctx) {
  const { main, state, renderMain } = ctx;
      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      const proxyPanel = makePanel('Proxy Bridge & Transport');
      const curOrigin = getDefaultWebOrigin();
      proxyPanel.append(
        makeKv('Active Web Origin', curOrigin),
        makeKv('Server Label', getWebOriginLabel(curOrigin)),
        makeKv('Secondary Origin Locked', String(isSecondaryOriginLocked())),
        makeKv('Bridge Channel', BRIDGE_CHANNEL),
        makeKv('Network Online', String(navigator.onLine !== false)),
        makeKv('Captured Bridge Packets', String(debugTelemetryHub.getPackets().length))
      );

      const fbPanel = makePanel('Firebase Auth & RTDB Sync');
      const session = store.getState('session') || {};
      fbPanel.append(
        makeKv('Firebase SDK Loaded', String(Boolean(window.firebase && window.database))),
        makeKv('Signed In', String(Boolean(session.isLoggedIn))),
        makeKv('Active Account', session.displayName ? `@${session.displayName}` : 'Guest (Local Only)'),
        makeKv('Admin Verified (Live)', String(state.isAdminVerified)),
        makeKv('Active Sync Bucket', deviceModeManager.getDeviceBucket()),
        makeKv('Active Broadcast', debugTelemetryHub.getActiveAnnouncement()?.message || 'None')
      );

      grid2.append(proxyPanel, fbPanel);

      const pktPanel = makePanel('Recent Bridge Packets', makeBtn('Clear', () => {
        debugTelemetryHub.clearPackets();
        renderMain();
      }));
      const list = document.createElement('div');
      list.className = 'vdbg-log-list';
      const pkts = debugTelemetryHub.getPackets();
      if (!pkts.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding:14px;color:#6c7089;';
        empty.textContent = 'Open a Vault Browser tab in Compatibility View to stream live bridge packets.';
        list.appendChild(empty);
      } else {
        for (const pkt of pkts.slice(0, 80)) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(pkt.ts);
          const st = document.createElement('span');
          st.className = 'vdbg-ev';
          st.textContent = `${pkt.dir.toUpperCase()} ${pkt.step}`;
          const sum = document.createElement('span');
          sum.textContent = `${pkt.origin} ${pkt.summary}`;
          row.append(ts, st, sum);
          list.appendChild(row);
        }
      }
      pktPanel.appendChild(list);
      main.append(grid2, pktPanel);
    };

