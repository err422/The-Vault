import windowManager from '../../core/WindowManager.js';
import workspaceManager from '../../core/WorkspaceManager.js';
import virtualFS from '../../core/VirtualFS.js';
import shortcutManager from '../../core/ShortcutManager.js';
import soundEngine from '../../core/SoundEngine.js';
import { _fmtTime, makePanel, makeBtn, makeKv } from './helpers.js';

export function renderStorageTab(ctx) {
  const { main, state, renderMain } = ctx;
      // localStorage Table
      const lsPanel = makePanel('localStorage Inspector', makeBtn('Refresh', () => renderMain()));
      const lsWrap = document.createElement('div');
      lsWrap.style.cssText = 'max-height:220px;overflow:auto;';
      const table = document.createElement('table');
      table.className = 'vdbg-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Key</th><th>Size</th><th>Preview</th><th>Action</th></tr>';
      const tbody = document.createElement('tbody');
      const keys = Object.keys(localStorage).sort();
      for (const k of keys) {
        const val = localStorage.getItem(k) || '';
        const tr = document.createElement('tr');
        const tdK = document.createElement('td');
        tdK.textContent = k;
        const tdS = document.createElement('td');
        tdS.textContent = `${val.length} B`;
        const tdP = document.createElement('td');
        tdP.textContent = val.slice(0, 85) + (val.length > 85 ? '...' : '');
        const tdA = document.createElement('td');
        tdA.appendChild(makeBtn('Delete', () => {
          localStorage.removeItem(k);
          renderMain();
        }, 'vdbg-btn--danger'));
        tr.append(tdK, tdS, tdP, tdA);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      lsWrap.appendChild(table);
      lsPanel.appendChild(lsWrap);

      // IndexedDB & VFS
      const grid2 = document.createElement('div');
      grid2.className = 'vdbg-grid-2';

      const idbPanel = makePanel('IndexedDB Databases');
      const idbBody = document.createElement('div');
      idbBody.style.cssText = 'font-family:var(--vault-font-mono,monospace);font-size:11.5px;color:#b8bdd4;';
      idbBody.textContent = 'Querying IndexedDB...';
      idbPanel.appendChild(idbBody);
      if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
        indexedDB.databases().then((dbs) => {
          if (state.disposed || !idbBody.isConnected) return;
          idbBody.replaceChildren();
          if (!dbs.length) {
            idbBody.textContent = 'No IndexedDB databases found.';
            return;
          }
          for (const db of dbs) {
            idbBody.appendChild(makeKv(db.name || '(unnamed)', `v${db.version || 1}`));
          }
        }).catch(() => {
          if (idbBody.isConnected) idbBody.textContent = 'IndexedDB enumeration restricted by browser.';
        });
      } else {
        idbBody.textContent = 'indexedDB.databases() not supported in this browser.';
      }

      const vfsPanel = makePanel('VirtualFS Tree Explorer', makeBtn('Reload Tree', () => {
        state.vfsEntriesCache = [];
        renderMain();
      }));
      const vfsList = document.createElement('div');
      vfsList.className = 'vdbg-log-list';
      vfsList.style.maxHeight = '170px';
      const vfsPreview = document.createElement('pre');
      vfsPreview.className = 'vdbg-pre';
      vfsPreview.style.maxHeight = '120px';
      vfsPreview.textContent = state.selectedVfsPreview || 'Click a file in VirtualFS to preview its contents.';

      const populateVfs = async () => {
        if (!state.vfsEntriesCache.length) {
          const collected = [];
          const walk = async (dirPath, depth = 0) => {
            if (depth > 4 || collected.length > 120) return;
            try {
              const items = await virtualFS.list(dirPath);
              for (const item of items) {
                collected.push({ ...item, depth });
                if (item.type === 'dir') {
                  await walk(item.path, depth + 1);
                }
              }
            } catch {}
          };
          await walk('/');
          state.vfsEntriesCache = collected;
        }
        if (state.disposed || !vfsList.isConnected) return;
        vfsList.replaceChildren();
        for (const item of state.vfsEntriesCache) {
          const row = document.createElement('div');
          row.style.cssText = 'padding:4px 9px;border-bottom:1px solid rgba(255,255,255,0.04);cursor:pointer;display:flex;justify-content:space-between;';
          const name = document.createElement('span');
          name.textContent = `${'  '.repeat(item.depth)}${item.type === 'dir' ? '[DIR] ' : ''}${item.path}`;
          name.style.color = item.type === 'dir' ? '#a78bfa' : '#d6d9e8';
          row.appendChild(name);
          if (item.type !== 'dir') {
            row.addEventListener('click', async () => {
              try {
                const txt = await virtualFS.readFile(item.path);
                state.selectedVfsPreview = `${item.path}\n---\n${String(txt || '').slice(0, 1500)}`;
                vfsPreview.textContent = state.selectedVfsPreview;
              } catch (err) {
                vfsPreview.textContent = `Error reading ${item.path}: ${err.message}`;
              }
            });
          }
          vfsList.appendChild(row);
        }
      };
      populateVfs();
      vfsPanel.append(vfsList, vfsPreview);

      grid2.append(idbPanel, vfsPanel);
      main.append(lsPanel, grid2);
    };

export function renderWindowsTab(ctx) {
  const { main, renderMain } = ctx;
      const winPanel = makePanel('Live Window Z-Index & Workspace Inspector', makeBtn('Refresh', () => renderMain()));
      const table = document.createElement('table');
      table.className = 'vdbg-table';
      const thead = document.createElement('thead');
      thead.innerHTML = '<tr><th>Instance</th><th>App</th><th>Space</th><th>State</th><th>Z</th><th>Actions</th></tr>';
      const tbody = document.createElement('tbody');
      const wins = windowManager.getAllWindows().sort((a, b) => (b.zIndex || 0) - (a.zIndex || 0));
      const activeWs = workspaceManager.getActiveWorkspaceId();
      for (const w of wins) {
        const tr = document.createElement('tr');
        const cells = [w.instanceId, w.appId, w.workspaceId || 'desktop-1', w.state, String(w.zIndex || 0)];
        for (const c of cells) {
          const td = document.createElement('td');
          td.textContent = c;
          tr.appendChild(td);
        }
        const actTd = document.createElement('td');
        const actRow = document.createElement('div');
        actRow.className = 'vdbg-controls';
        actRow.append(
          makeBtn('Focus', () => { windowManager.focusWindow(w.instanceId); renderMain(); }),
          w.workspaceId !== activeWs
            ? makeBtn('Pull Here', () => { windowManager.moveWindowToWorkspace(w.instanceId, activeWs); renderMain(); })
            : document.createTextNode(''),
          makeBtn('Close', () => { windowManager.closeWindow(w.instanceId); renderMain(); }, 'vdbg-btn--danger')
        );
        actTd.appendChild(actRow);
        tr.appendChild(actTd);
        tbody.appendChild(tr);
      }
      table.append(thead, tbody);
      winPanel.appendChild(table);

      // Shortcut Tester
      const keyPanel = makePanel('Shortcut Tester & Recent Triggers');
      const testBtns = document.createElement('div');
      testBtns.className = 'vdbg-controls';
      for (const def of shortcutManager.getDefinitions().slice(0, 8)) {
        testBtns.appendChild(makeBtn(`${def.label} (${def.combo})`, () => {
          shortcutManager.executeAction(def.id, { source: 'debug-tester' });
          renderMain();
        }));
      }
      const trigList = document.createElement('div');
      trigList.className = 'vdbg-log-list';
      const triggers = shortcutManager.getRecentTriggers();
      if (!triggers.length) {
        const empty = document.createElement('div');
        empty.style.cssText = 'padding:12px;color:#6c7089;';
        empty.textContent = 'Press any VaultOS shortcut (even inside a proxied browser tab) to see live relay telemetry here.';
        trigList.appendChild(empty);
      } else {
        for (const t of triggers) {
          const row = document.createElement('div');
          row.className = 'vdbg-log-row';
          const ts = document.createElement('span');
          ts.className = 'vdbg-ts';
          ts.textContent = _fmtTime(t.ts);
          const act = document.createElement('span');
          act.className = 'vdbg-ev';
          act.textContent = t.actionId;
          const det = document.createElement('span');
          det.textContent = `${t.combo}  [source: ${t.source}]`;
          row.append(ts, act, det);
          trigList.appendChild(row);
        }
      }
      keyPanel.append(testBtns, trigList);
      main.append(winPanel, keyPanel);
    };

