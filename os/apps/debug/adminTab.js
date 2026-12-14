import store from '../../core/Store.js';
import settingsManager from '../../core/SettingsManager.js';
import debugTelemetryHub from '../../core/DebugTelemetryHub.js';
import appRegistry from '../../core/AppRegistry.js';
import soundEngine from '../../core/SoundEngine.js';
import onboardingEngine from '../../ui/OnboardingEngine.js';
import { getChaosChance, setChaosChance, triggerChaos } from '../../core/VaultChaos.js';
import holidayManager, { getHolidayOverride, setHolidayOverride } from '../../core/HolidayManager.js';
import {
  PRIMARY_WEB_ORIGIN,
  SECONDARY_WEB_ORIGIN,
  getDefaultWebOrigin,
  isSecondaryOriginLocked,
  saveDefaultWebOrigin,
} from '../../core/WebEndpoints.js';
import { VAULTOS_VERSION } from '../../core/Version.js';
import { VDBG, _buildSanitizedBundle, _fmtTime, makePanel, makeBtn } from './helpers.js';

export function renderAdminTab(ctx) {
  const { main, state, renderMain } = ctx;
      if (!state.isAdminVerified) {
        const lockPanel = makePanel('Admin Access Required');
        const msg = document.createElement('div');
        msg.textContent = 'Live Firebase check did not find admin privileges for this account.';
        lockPanel.appendChild(msg);
        main.appendChild(lockPanel);
        return;
      }

      const statusBanner = document.createElement('div');
      statusBanner.className = `${VDBG.status} ${state.adminStatusIsErr ? 'is-err' : ''}`.trim();
      statusBanner.textContent = state.adminStatusText;

      const setAdminStatus = (msg, isErr = false) => {
        state.adminStatusText = msg;
        state.adminStatusIsErr = isErr;
        statusBanner.className = `${VDBG.status} ${isErr ? 'is-err' : ''}`.trim();
        statusBanner.textContent = msg;
      };

      const grid2 = document.createElement('div');
      grid2.className = VDBG.grid2;

      // 1. Live RTDB User & Membership Lookup
      const lookupPanel = makePanel('Live Firebase User & Membership Lookup', makeBtn('Vault+ Admin', () => {
        if (appRegistry.hasApp('vault-plus-admin')) appRegistry.launch('vault-plus-admin');
      }, 'vdbg-btn--amber'));
      const lookupRow = document.createElement('div');
      lookupRow.className = VDBG.controls;
      const lookupIn = document.createElement('input');
      lookupIn.className = VDBG.input;
      lookupIn.style.flex = '1';
      lookupIn.placeholder = 'Enter @username or Firebase UID...';
      const lookupBtn = makeBtn('Inspect User', async () => {
        const raw = lookupIn.value.trim();
        if (!raw || !window.database) return;
        setAdminStatus('Querying Firebase RTDB...');
        try {
          let uid = raw;
          if (raw.startsWith('@') || /^[a-z0-9_]{3,20}$/i.test(raw)) {
            const cleanName = raw.replace(/^@/, '').toLowerCase();
            const mapSnap = await window.database.ref(`usernames/${cleanName}`).once('value');
            if (mapSnap.val()) uid = String(mapSnap.val());
          }
          const [userSnap, profSnap] = await Promise.all([
            window.database.ref(`users/${uid}`).once('value'),
            window.database.ref(`profiles/${uid}`).once('value')
          ]);
          const u = userSnap.val();
          if (!u) {
            state.adminLookupResult = `No user record found for "${raw}".`;
            setAdminStatus('User not found.', true);
          } else {
            state.adminLookupResult = JSON.stringify({
              uid,
              username: u.username || null,
              displayName: u.displayName || null,
              admin: u.admin === true,
              membership: u.membership || null,
              lastLogin: u.lastLogin ? new Date(u.lastLogin).toISOString() : null,
              profilePrivacy: profSnap.val()?.privacy || null
            }, null, 2);
            setAdminStatus(`Loaded user record for ${uid}.`);
          }
          renderMain();
        } catch (err) {
          setAdminStatus(`RTDB lookup failed: ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--primary');
      lookupRow.append(lookupIn, lookupBtn);
      const lookupPre = document.createElement('pre');
      lookupPre.className = VDBG.pre;
      lookupPre.style.maxHeight = '160px';
      lookupPre.textContent = state.adminLookupResult || 'Search any username or UID to inspect Firebase user & Vault+ membership flags.';
      lookupPanel.append(lookupRow, lookupPre);

      // 2. Global Broadcast & System Version Control
      const sysPanel = makePanel('Global Broadcast & System Version');
      const annRow = document.createElement('div');
      annRow.className = VDBG.controls;
      const annInput = document.createElement('input');
      annInput.className = VDBG.input;
      annInput.style.flex = '1';
      annInput.maxLength = 260;
      annInput.placeholder = 'Global broadcast banner message...';
      annInput.value = debugTelemetryHub.getActiveAnnouncement()?.message || '';
      const annLevel = document.createElement('select');
      annLevel.className = VDBG.select;
      for (const lv of ['info', 'warning', 'critical']) {
        const opt = document.createElement('option');
        opt.value = lv;
        opt.textContent = lv.toUpperCase();
        if (debugTelemetryHub.getActiveAnnouncement()?.level === lv) opt.selected = true;
        annLevel.appendChild(opt);
      }
      const postAnnBtn = makeBtn('Broadcast', async () => {
        const msg = annInput.value.trim();
        if (!msg || !window.database) return;
        try {
          await window.database.ref('System/announcement').set({
            message: msg.slice(0, 260),
            level: annLevel.value,
            updatedAt: Date.now(),
            by: window.AuthCore?.currentUsername || 'admin'
          });
          setAdminStatus('Global announcement published to System/announcement.');
        } catch (err) {
          setAdminStatus(`Broadcast failed (deploy updated database.rules.json): ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--amber');
      const clearAnnBtn = makeBtn('Clear Banner', async () => {
        if (!window.database) return;
        try {
          await window.database.ref('System/announcement').remove();
          annInput.value = '';
          setAdminStatus('Global announcement cleared.');
        } catch (err) {
          setAdminStatus(`Clear failed: ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--danger');
      annRow.append(annInput, annLevel, postAnnBtn, clearAnnBtn);

      const verRow = document.createElement('div');
      verRow.className = VDBG.controls;
      const verInput = document.createElement('input');
      verInput.className = VDBG.input;
      verInput.placeholder = 'System/latestVersion (e.g. 3.9.0)';
      verInput.value = state.adminLatestVersionVal;
      const setVerBtn = makeBtn('Update System/latestVersion', async () => {
        const v = verInput.value.trim();
        if (!/^\d+\.\d+\.\d+$/.test(v)) {
          setAdminStatus('Version must match semver like 3.9.0', true);
          return;
        }
        try {
          await window.database.ref('System/latestVersion').set(v);
          state.adminLatestVersionVal = v;
          setAdminStatus(`Updated System/latestVersion to ${v}.`);
        } catch (err) {
          setAdminStatus(`Version update failed (deploy updated database.rules.json): ${err?.message || err}`, true);
        }
      }, 'vdbg-btn--primary');
      verRow.append(verInput, setVerBtn);
      sysPanel.append(annRow, verRow);

      grid2.append(lookupPanel, sysPanel);

      // 3. Proxy Origin Switcher, Chaos, Flags & Export
      const opsPanel = makePanel('Proxy Origin, Feature Flags, Chaos & Diagnostics Export');
      const opsRow1 = document.createElement('div');
      opsRow1.className = VDBG.controls;
      opsRow1.append(
        makeBtn(`Use Primary (${new URL(PRIMARY_WEB_ORIGIN).hostname})`, () => {
          saveDefaultWebOrigin(PRIMARY_WEB_ORIGIN);
          setAdminStatus(`Default proxy origin set to ${PRIMARY_WEB_ORIGIN}`);
        }),
        makeBtn(`Use Secondary (${new URL(SECONDARY_WEB_ORIGIN).hostname})`, () => {
          saveDefaultWebOrigin(SECONDARY_WEB_ORIGIN);
          setAdminStatus(`Default proxy origin set to ${SECONDARY_WEB_ORIGIN}`);
        }),
        makeBtn('Export Sanitized JSON Bundle', () => {
          const bundle = _buildSanitizedBundle();
          const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `vaultos-diagnostics-${VAULTOS_VERSION}-${Date.now()}.json`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          setAdminStatus('Downloaded sanitized diagnostic JSON bundle.');
        }, 'vdbg-btn--primary')
      );

      const opsRow2 = document.createElement('div');
      opsRow2.className = VDBG.controls;
      opsRow2.append(
        makeBtn('Trigger VaultChaos', () => {
          triggerChaos();
          setAdminStatus('VaultChaos celebration triggered locally.');
        }, 'vdbg-btn--amber'),
        makeBtn(`Chaos Chance: ${getChaosChance()}% -> Cycle`, () => {
          const cur = getChaosChance();
          const next = cur === 0 ? 1 : cur === 1 ? 10 : cur === 10 ? 50 : 0;
          setChaosChance(next);
          setAdminStatus(`Local VaultChaos chance set to ${next}%.`);
          renderMain();
        }),
        makeBtn(`Desktop Debug Icon: ${settingsManager.get('showDebugAppOnDesktop') ? 'ON' : 'OFF'}`, () => {
          const next = !Boolean(settingsManager.get('showDebugAppOnDesktop'));
          settingsManager.set('showDebugAppOnDesktop', next);
          setAdminStatus(`Show Debug Console icon on Desktop & Home set to ${next ? 'ON' : 'OFF'}.`);
          renderMain();
        }),
        makeBtn(`Holiday Gate: ${getHolidayOverride().toUpperCase()} -> Cycle`, () => {
          const cur = getHolidayOverride();
          const next = cur === 'auto' ? 'force' : cur === 'force' ? 'off' : 'auto';
          setHolidayOverride(next);
          setAdminStatus(`Holiday seasonal gate set to ${next.toUpperCase()} (${holidayManager.getState().season ? 'active' : 'dormant'}).`);
          renderMain();
        }),
        makeBtn('Trigger Snow & Sleigh', () => {
          holidayManager.triggerSnowFlurry(1.5);
          holidayManager.triggerSleighFlyby();
          setAdminStatus('Triggered holiday snow flurry & sleigh flyby.');
        }),
        makeBtn('Force Reset Onboarding', async () => {
          try {
            await onboardingEngine.resetAllOnboarding?.();
            localStorage.removeItem('vaultos_onboarding_done');
            setAdminStatus('Onboarding flags cleared. Reload or open Settings to replay.');
          } catch (err) {
            setAdminStatus(`Reset onboarding failed: ${err?.message || err}`, true);
          }
        }, 'vdbg-btn--danger')
      );
      opsPanel.append(opsRow1, opsRow2);

      // 4. Raw Bridge Packet Inspector
      const pktCtrls = document.createElement('div');
      pktCtrls.className = VDBG.controls;
      const pktIn = document.createElement('input');
      pktIn.className = VDBG.input;
      pktIn.placeholder = 'Filter step/origin...';
      pktIn.value = state.packetFilter;
      pktIn.addEventListener('input', () => {
        state.packetFilter = pktIn.value;
        populateRawPackets();
      });
      pktCtrls.append(
        pktIn,
        makeBtn(state.packetPaused ? 'Resume' : 'Pause', () => { state.packetPaused = !state.packetPaused; renderMain(); }),
        makeBtn('Clear', () => { debugTelemetryHub.clearPackets(); populateRawPackets(); })
      );
      const rawPanel = makePanel('Raw Bridge Packet Inspector', pktCtrls);
      const rawList = document.createElement('div');
      rawList.className = VDBG.logList;
      const populateRawPackets = () => {
        rawList.replaceChildren();
        const q = state.packetFilter.trim().toLowerCase();
        const list = debugTelemetryHub.getPackets().filter((p) =>
          !q || p.step.toLowerCase().includes(q) || p.origin.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q)
        );
        if (!list.length) {
          const e = document.createElement('div');
          e.style.cssText = 'padding:12px;color:#6c7089;';
          e.textContent = 'No matching bridge packets captured.';
          rawList.appendChild(e);
          return;
        }
        for (const p of list) {
          const row = document.createElement('div');
          row.className = VDBG.logRow;
          const ts = document.createElement('span');
          ts.className = VDBG.ts;
          ts.textContent = _fmtTime(p.ts);
          const ev = document.createElement('span');
          ev.className = VDBG.ev;
          ev.textContent = `[${p.dir}] ${p.step}`;
          const sum = document.createElement('span');
          sum.textContent = `${p.instanceId ? p.instanceId + ' ' : ''}${p.summary}`;
          row.append(ts, ev, sum);
          rawList.appendChild(row);
        }
      };
      populateRawPackets();
      rawPanel.appendChild(rawList);

      main.append(statusBanner, grid2, opsPanel, rawPanel);
    };

