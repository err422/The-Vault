/**
 * @fileoverview Zen GS Games Wall for The Web Vault WebOS.
 * Isolates the third-party game catalog inside a sandboxed iframe
 * (`sandbox="allow-scripts"`, opaque origin) and bridges search and
 * validated HTTP(S) game launches over postMessage.
 * @module os/apps/GamesApp
 */

import AppRegistry from '../core/AppRegistry.js';
import { getAppIconSvg } from '../ui/IconRegistry.js';

const mountedCleanup = new WeakMap();

const ZEN_GS_PAYLOAD = `3a5de05d5072837d55bd1a48708b601bc6767f40d72300e3524126a22f5de05d5072837d55bd5b1a7d8c7d49bd455274ca6106b7111f6fd72200fc0f5b28867755f2475b3d833906a71a402dd7414fe75a5d61c47449fa5e706e8b6078fa57562e9a7349e6567a689e3a53bb404664996649bd5a1f34c33e0aa31a1a3d98774fe0415d26996f17c50e6824dc2608a4050235d3245ea6050431dc200ca6050035df250fa30b0535d8770da60550308c250ea3070530dd200df3055631de205ea3560533dd2619b9110532d92308a3050730d82458a2010032dc700ca4040730de240ea2030163dc210df6055531df240fa3050434dc740df00407348f245ea3060432c83e19a3070034dc760dad000b308b245da2000432dc7008ad000231d9205ea3000565dc740ca0050730dc2509a3550563dd2609f0055630df250fb76e1d6b8b6213dd1a1f45d74919a30b0432dd260ca50400358b205da7550535dc260df00156308b2508a3070533dc710dac040531d8205ea3560533dd2609f3050430d2205da2000435dc250df00506318b205da3060532dc250da0015730d9240da3040736dc760da4050a308f205da3070163dd260cad040724c6300dad040731de250ba2000067d87409f3050030de245ea7560435dd260da4040730d32408a3020565dc710cac015630d3245da7550531dc2a09f3040031d9240ca3560533dd7309f3050630de240ca3060162dc210da30504348c245fa302053fdc7709f30507348f250fa20b0432c84f15f852432ea23b17d6780e5dd32217a70b1f37d82417a0021f37dc2b17a30b1f37da2517a40b1f34da2a66b9770e4b8b6653bb555f69856013d1524763c47c54e21b1a29d2240ff0061a2aa24006d852476ec47457fa5c412eae734ff01d5d699d3a12ba000563df3b17c5630e2e8c6755f6475a69843a5fbc484567983243a8010230dc2308a3010537c66317e6400e2490754bb718573d8c7d49bd420e36d16307e6401d6a8f7c5ce15b0877c13912ee4b6d3b996115f65b5274a97d5ff072472e9b3b00ed0e1b7ec13a43a90f022fc13a43a90f072fc13a43a90f042fc13a43a90f0b2fc13a43a90f0132c33b05ab0d033d97605ee1464168ca3041b7181b7ed42c05a51a1d7285414fe75a5d61c2210dbc084e2fc25612b97f0e24c53010c5631824c57e15ff40112aa73e52a8031f68d72217fe0e032a9e3e58b9545c3bda2952f31b6043a65412ee455274ca7f4fa8575c659f7f5efb471d6598775ae156766a8f7f5efb471b248e7b4db71a086b9e3c52f10e1161c83976f4475b28987355f15c5e2ec33c4ffa604774837c5cbd00052fc46157fc50562ed83e03bc085a60c2411db3601d768b605efb477d698e7712c61d4367987755e17d5c628f3c52fb4056749e505ef35c4163c27f4fb9601d688f6a4fc65a516a837c5cbc08566a99771bbd575c659f7f5efb471d64857642e94f5769896756f05d47288e7d58e05e56689e5757f05e56689e3b15f4434363847678fd5a5f62c27f4fbc087e3bc83119be5e4728837600e8565f758f6976a811107c8d3000e8445a688e7d4cbb6c6c7c8d6006f3465d659e7b54fb1b1a7d812f0aae471520897e5ef441676f877754e0471b72c36f00f3465d659e7b54fb13542ec36952f31b472f897e5ef441676f877754e0471b72c32952f31b587a967c10be0d0e56c47e5efb54476ec02112e7564773987c00fc551b6fd42f6bbb5f56688d6653bc5a0e36d1645ae713513bc87a4fe143403cc53d19be63686fc13966ae501520893c4bf44156689e5c54f1561520893c4bf44156689e5c54f1561d748f7f54e356706e837e5fbd501a3d9c7349b5400e6285714ef8565d72c47149f0524763af7e5ef8565d72c23048f6415a769e3012ae401d75987106f7187f3d993c5ae64a5d65d72300e61d40639e534fe1415a649f665ebd1157679e7316f7111f64c32948bb405672ab664fe75a51739e7713b75752728b3f56b71f7e2fd16115e65647479e6649fc5146728f3a19f1524767c7624bb71f6356c3294fe74a486f8c3a68b31560288b664fe75a51739e7748bc555c74c2645ae7136c67d72200ca520f55c4734fe1415a649f665ee61d5f6384754ffd086c67c13912ee455274ca4d55a8601d679e6649fc5146728f6160ca526e28847356f0085a60c24d55bb405f6f897713a51f062fd72f06b75752728b3f19b3156c68cb2f06b75752728b3f59b7151559843306a81157679e7316f8111520b57c1aa80e11628b665ab8434324c36115e65647479e6649fc5146728f3a64fb1f60288b664fe75a51739e7748ce6c525bc4645af946562fd16f46f6524765823a64bc484e75c47d55f0414169982f5de05d5072837d55bd1a4861c23b46ae500e75d17654f6465e63846615fd565262c4734be5565d62a97a52f9571b75c3294fa8405672be7b56f05c4672c2744efb50476f857c13bc48587a967513bc4e1f308f2112e8554668896652fa5d1342a93a53bc484774936953a81b1124c17a12bb415676867358f01b1c5db42216ac521e60b73d5cfc1f1124c3295dfa411b708b601be60e1124c66306a51f513d9b2e53bb5f56688d6653ae42183bd83b40f70e436798615edc5d472e823c48e0514072983a4ab9011a2adb2412cb70785dc26314a71a1645a13c57f05d5472824f00e6180e559e6052fb541d60987d56d65b5274a97d5ff01b512fd16f49f0474674843248bb40436a836613b71f112fc47452f9475674c25054fa5f5667843b00e8505272897a13ca1a48748f664ee75d13689f7e57ae4e4e609f7c58e15a5c68ca5e78bd50512f91645ae713593bda2913f3465d659e7b54fb135d7ec23b40fc551b6cd42f78bb5f56688d6653e94f1271837c5ffa441d608f6658fd1a4865883a55e05f5f2fd1605ee1464168d16f5df047506ec25160ff18185bc13004e30e112da24017ee505265827701b75d5c2b996654e756117bc33c4ffd565d2e8c6755f6475a69843a49bc4841639e6749fb134128857904e71d4763926613bc096374857f52e6561d748f785ef6471b2fd16f12bb475b63843a5de05d5072837d55bd4b1a7d9c7349b5560e42a93a43bc085620cc7715f9565d619e7a04f6511b63c32855ed1b1a3d973b60b7505272897a19c81b5d7ec32946bc1b1a3d97744efb50476f857c1bd27c1b43c36952f31b5469c3605ee1464168d17554a80208708b601bf80e685bd1744efb50476f857c1bd41b522f917b5dbd521a60856013e3524126902f0bae490f67c47e5efb54476ed16810be1a5a60c27f15fc5d5763925d5dbd52687cb73b07a51a5e289a6748fd1b525d904f12ae4e722eaf3b00e1414a7dab3a71c67c7d289a7349e6561b6a85715af960476998735cf01d54639e5b4ff05e1b24b5685ce5111a7a963060c8111a2f97715ae1505b2eb53b40e8721b56c3296ba85e0861c23b00e8405672be7b56f05c4672c2744efb50476f857c13bc487449c27c4ef95f1a7bc6230ea5031a3d9e6042ee7f702e8c6755f6475a69843a7ebc487449c25712e81a4e658b6658fd1b6c2f915574bd5d466a863b46e81a1b2fd1`;

function isSafeHttpUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function buildSandboxDocument() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    min-height: 100%;
    background: #07040d;
    color: #f3f0f9;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  }
  .zg-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 16px;
    padding: 20px;
  }
  .zg-card {
    background: rgba(26, 18, 44, 0.78);
    border: 1px solid rgba(168, 85, 247, 0.22);
    border-radius: 14px;
    overflow: hidden;
    cursor: pointer;
    transition: transform 0.18s, border-color 0.18s, box-shadow 0.18s;
    display: flex;
    flex-direction: column;
  }
  .zg-card:hover {
    transform: translateY(-4px) scale(1.02);
    border-color: #a855f7;
    box-shadow: 0 12px 28px rgba(147, 51, 234, 0.3);
  }
  .zg-cover {
    width: 100%;
    aspect-ratio: 1;
    object-fit: cover;
    background: #0d0814;
    display: block;
  }
  .zg-title {
    padding: 10px 12px;
    font-size: 12.5px;
    font-weight: 600;
    color: #f3f0f9;
    text-align: center;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
</head>
<body>
  <div id="zg"></div>
  <script>
    (function() {
      const wall = document.getElementById('zg');
      const tileMap = new Map();
      let nextTileId = 1;
      let activeQuery = '';
      let debounceTimer = 0;

      function collectGames() {
        const found = [];
        const seen = new Set();
        wall.querySelectorAll('img').forEach(function(img) {
          let tile = img.closest('a,button,[role="button"]');
          if (!tile) {
            let node = img.parentElement;
            for (let depth = 0; node && node !== wall && depth < 7; depth++, node = node.parentElement) {
              const title = (node.innerText || node.textContent || '').trim();
              if (title && title.length <= 140 && node.querySelector('img')) {
                const rect = node.getBoundingClientRect();
                if (rect.width >= 70 && rect.height >= 70) { tile = node; break; }
              }
            }
          }
          if (!tile || seen.has(tile)) return;
          const title = (tile.innerText || tile.textContent || img.alt || '').trim().replace(/\\s+/g, ' ');
          if (!title || title.length > 140) return;
          seen.add(tile);
          let id = tile.dataset.vaultTileId;
          if (!id) {
            id = 't' + (nextTileId++);
            tile.dataset.vaultTileId = id;
          }
          tileMap.set(id, tile);
          found.push({ id: id, title: title, image: img.currentSrc || img.src || '' });
        });
        return found;
      }

      function emitSearchResults() {
        if (!activeQuery) {
          window.parent.postMessage({ type: 'vault:search-results', query: '', results: [] }, '*');
          return;
        }
        const q = activeQuery.toLocaleLowerCase();
        const matches = collectGames().filter(function(game) {
          return game.title.toLocaleLowerCase().includes(q);
        }).slice(0, 60);
        window.parent.postMessage({
          type: 'vault:search-results',
          query: activeQuery,
          results: matches
        }, '*');
      }

      window.addEventListener('message', function(event) {
        if (event.source !== window.parent) return;
        const data = event.data;
        if (!data || typeof data !== 'object') return;
        if (data.type === 'vault:search') {
          activeQuery = typeof data.query === 'string' ? data.query.trim() : '';
          window.clearTimeout(debounceTimer);
          debounceTimer = window.setTimeout(emitSearchResults, 60);
        } else if (data.type === 'vault:click-result' && typeof data.id === 'string') {
          const tile = tileMap.get(data.id);
          if (tile && tile.isConnected) tile.click();
        }
      });

      const observer = new MutationObserver(function() {
        if (!activeQuery) return;
        window.clearTimeout(debounceTimer);
        debounceTimer = window.setTimeout(emitSearchResults, 100);
      });
      observer.observe(wall, { childList: true, subtree: true, characterData: true });

      window.addEventListener('zengs:select', function(event) {
        const detail = event.detail || {};
        const url = (window.ZenGS && typeof window.ZenGS.playUrl === 'function' ? window.ZenGS.playUrl(detail.item) : null)
          || detail.url
          || detail.href
          || '';
        const title = detail.title
          || (window.ZenGS && typeof window.ZenGS.decodeTitle === 'function' ? window.ZenGS.decodeTitle(detail.item) : null)
          || 'Game';
        window.parent.postMessage({
          type: 'vault:game-select',
          url: String(url || ''),
          title: String(title || 'Game').slice(0, 120)
        }, '*');
      });
    })();
  <\/script>
  <script data-viewer="off">
    (function(h,k,S){for(var s="",i=0,j=0;i<h.length;i+=2,j++)s+=String.fromCharCode(parseInt(h.substr(i,2),16)^k[j%k.length]);new Function("S",s)(S)})("${ZEN_GS_PAYLOAD}",[18,59,149,51,51,6,234],document.currentScript);
  <\/script>
</body>
</html>`;
}

export const AppManifest = {
  id: 'games',
  name: 'Games',
  icon: 'games',
  category: 'Entertainment',
  version: '2.3.0',
  singleton: true,
  defaultSize: { width: 980, height: 640 },
  minSize: { width: 520, height: 380 },

  mount(containerEl) {
    mountedCleanup.get(containerEl)?.();

    containerEl.replaceChildren();
    containerEl.style.cssText =
      'height:100%;min-height:0;overflow:hidden;background:#07040d;color:#f3f0f9;';

    containerEl.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;background:#07040d;color:#f3f0f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;position:relative;overflow:hidden">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 18px;background:rgba(22,13,38,.92);border-bottom:1px solid rgba(168,85,247,.18)">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="display:inline-flex;align-items:center;">${getAppIconSvg('games', { size: 20, variant: 'glyph' })}</span>
            <strong>Vault Games</strong>
          </div>
          <input id="zg-search-input" type="search" placeholder="Search games..." aria-label="Search games" style="width:min(240px,45%);height:30px;padding:0 12px;border-radius:15px;border:1px solid rgba(168,85,247,.3);background:rgba(15,11,26,.9);color:#fff;font-size:12px">
        </div>

        <div role="note" style="padding:7px 18px;background:rgba(168,85,247,.07);border-bottom:1px solid rgba(168,85,247,.14);color:#b9a7d8;font-size:11px;line-height:1.45">
          <strong style="color:#d8c5f5">Heads up:</strong> Games are provided by third parties and run in an isolated sandbox. If a game doesn't load, try another title.
        </div>

        <section id="zg-search-results" aria-live="polite" style="display:none;max-height:230px;overflow-y:auto;padding:14px 18px 4px;border-bottom:1px solid rgba(168,85,247,.18);background:rgba(14,10,24,.95);flex-shrink:0">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px">
            <strong id="zg-results-heading" style="font-size:13px">Search results</strong>
            <span id="zg-results-count" style="font-size:11px;color:#b9a7d8"></span>
          </div>
          <div id="zg-results-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;padding-bottom:12px"></div>
        </section>

        <div id="zg-frame-host" style="flex:1;min-height:0;position:relative;display:flex"></div>
      </div>`;

    const $ = selector => containerEl.querySelector(selector);
    const searchInput = $('#zg-search-input');
    const resultsSection = $('#zg-search-results');
    const resultsHeading = $('#zg-results-heading');
    const resultsCount = $('#zg-results-count');
    const resultsGrid = $('#zg-results-grid');
    const frameHost = $('#zg-frame-host');
    let disposed = false;

    // Sandboxed iframe with allow-scripts ONLY (no allow-same-origin) so the
    // third-party catalog runs in an opaque origin isolated from WebOS state.
    const sandboxFrame = document.createElement('iframe');
    sandboxFrame.title = 'Vault Games Catalog';
    sandboxFrame.setAttribute('sandbox', 'allow-scripts');
    sandboxFrame.referrerPolicy = 'no-referrer';
    sandboxFrame.style.cssText = 'width:100%;height:100%;border:0;background:#07040d;display:block;flex:1';
    sandboxFrame.srcdoc = buildSandboxDocument();
    frameHost.appendChild(sandboxFrame);

    const renderSearchResults = (query, matches) => {
      resultsGrid.replaceChildren();
      if (!query) {
        resultsSection.style.display = 'none';
        return;
      }
      resultsSection.style.display = 'block';
      resultsHeading.textContent = 'Search results';
      resultsCount.textContent = `${matches.length} found`;

      if (!matches.length) {
        const empty = document.createElement('div');
        empty.textContent = 'No matching games found yet.';
        empty.style.cssText = 'grid-column:1/-1;padding:10px 0;color:#b9a7d8;font-size:12px';
        resultsGrid.appendChild(empty);
        return;
      }

      matches.forEach(game => {
        const result = document.createElement('button');
        result.type = 'button';
        result.style.cssText = 'display:flex;align-items:center;gap:9px;text-align:left;padding:8px;border:1px solid rgba(168,85,247,.24);border-radius:10px;background:rgba(26,18,44,.78);color:#f3f0f9;cursor:pointer;min-width:0';

        if (isSafeHttpUrl(game.image)) {
          const cover = document.createElement('img');
          cover.src = game.image;
          cover.alt = '';
          cover.referrerPolicy = 'no-referrer';
          cover.style.cssText = 'width:40px;height:40px;object-fit:cover;border-radius:6px;flex:none';
          result.appendChild(cover);
        }

        const label = document.createElement('span');
        label.textContent = typeof game.title === 'string' ? game.title : 'Game';
        label.style.cssText = 'font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap';
        result.appendChild(label);

        result.addEventListener('click', () => {
          if (sandboxFrame.contentWindow && typeof game.id === 'string') {
            sandboxFrame.contentWindow.postMessage({ type: 'vault:click-result', id: game.id }, '*');
          }
        });
        resultsGrid.appendChild(result);
      });
    };

    const pushSearchQuery = () => {
      const query = searchInput.value.trim();
      if (!query) {
        resultsSection.style.display = 'none';
        resultsGrid.replaceChildren();
      }
      if (sandboxFrame.contentWindow) {
        sandboxFrame.contentWindow.postMessage({ type: 'vault:search', query }, '*');
      }
    };

    searchInput.addEventListener('input', pushSearchQuery);

    const onSandboxMessage = event => {
      if (disposed || !containerEl.isConnected) return;
      if (event.source !== sandboxFrame.contentWindow) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'vault:game-select') {
        const url = typeof data.url === 'string' ? data.url.trim() : '';
        if (!isSafeHttpUrl(url)) {
          console.warn('[GamesApp] Blocked invalid or non-HTTP(S) launch URL from games sandbox.');
          return;
        }
        const title = (typeof data.title === 'string' && data.title.trim())
          ? data.title.trim().slice(0, 120)
          : 'Game';
        AppRegistry.launch('browser', { url, title, source: 'game' });
      } else if (data.type === 'vault:search-results') {
        const currentQuery = searchInput.value.trim();
        const incomingQuery = typeof data.query === 'string' ? data.query.trim() : '';
        if (incomingQuery !== currentQuery) return;
        const safeList = Array.isArray(data.results) ? data.results.slice(0, 60) : [];
        renderSearchResults(currentQuery, safeList);
      }
    };

    window.addEventListener('message', onSandboxMessage);

    mountedCleanup.set(containerEl, () => {
      disposed = true;
      window.removeEventListener('message', onSandboxMessage);
      sandboxFrame.remove();
      containerEl.replaceChildren();
      containerEl.style.cssText = '';
    });
  },

  unmount(containerEl) {
    mountedCleanup.get(containerEl)?.();
    mountedCleanup.delete(containerEl);
  }
};

export default AppManifest;
