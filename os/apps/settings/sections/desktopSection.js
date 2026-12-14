import settingsManager, {
  BUILT_IN_PRESETS,
  DEFAULT_DOCK_PINNED_APPS
} from '../../../core/SettingsManager.js';
import deviceModeManager, { SHELL_MODES } from '../../../core/DeviceModeManager.js';
import { getUiIconSvg, getAppIconSvg } from '../../../ui/IconRegistry.js';
import { DOCK_APP_CHOICES, escapeHtml, renderSwitch, VSET_CLS } from '../constants.js';

export function buildDesktopSection(s) {
        const modePref = deviceModeManager.getPreference();
        const activeMode = deviceModeManager.getMode();
        const activeModeLabel = SHELL_MODES.find((m) => m.id === activeMode)?.label || 'Desktop';
        const activeWidgets = Array.isArray(s.desktopWidgets) ? s.desktopWidgets : [];
        const dockPinned = Array.isArray(s.dockPinnedApps) && s.dockPinnedApps.length > 0
          ? s.dockPinnedApps
          : [...DEFAULT_DOCK_PINNED_APPS];
        const pinnedSet = new Set(dockPinned);
        const orderedChoices = [
          ...dockPinned.map((id) => DOCK_APP_CHOICES.find((c) => c.id === id)).filter(Boolean),
          ...DOCK_APP_CHOICES.filter((c) => !pinnedSet.has(c.id))
        ];
        const customPresets = Array.isArray(s.workspacePresets) ? s.workspacePresets : [];
        const dockPos = s.dockPosition || 'bottom';
        const topBarStyle = s.topBarStyle || 'full';
        const topBarDensity = s.topBarDensity || 'standard';
        const greetingAlign = s.desktopGreetingAlign === 'center' ? 'center' : 'left';

        return `
          <div class="${VSET_CLS.header}">
            <h2 class="${VSET_CLS.headerH2}">Desktop &amp; Dock</h2>
            <p class="${VSET_CLS.headerP}">Desktop widgets, custom greeting header, Dock position &amp; apps, Top Menu Bar style, and saved Workspace Presets.</p>
          </div>

          <div class="${VSET_CLS.group}" data-search="desktop widgets studio gallery edit sonoma clock pomodoro todo calendar countdown friends stats mantra system">
            <div class="${VSET_CLS.groupLabel}">Desktop Widgets Studio</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Wallpaper Widgets (${activeWidgets.length} placed)</div>
                  <div class="${VSET_CLS.rowDesc}">Add, drag with snap guides, resize (S / M / L), or remove interactive frosted-glass widgets directly on your desktop. You can also right-click the desktop &rarr; Edit Widgets.</div>
                </div>
                <button type="button" id="vset-edit-widgets-btn" class="${VSET_CLS.btnPrimary}">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Edit Widgets</span>
                </button>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="desktop greeting header banner title subtitle wallpaper alignment welcome">
            <div class="${VSET_CLS.groupLabel}">Desktop Greeting Header</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Show Greeting on Wallpaper</div>
                  <div class="${VSET_CLS.rowDesc}">Display a clean time-aware or custom headline across the top of your desktop wallpaper.</div>
                </div>
                ${renderSwitch('vset-greeting-enabled', Boolean(s.desktopGreetingEnabled), 'Show Greeting on Wallpaper')}
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div>
                    <div class="${VSET_CLS.rowDesc}" style="margin:0 0 5px;">Custom Title (blank = auto time greeting)</div>
                    <input type="text" id="vset-greeting-title" class="${VSET_CLS.input}" maxlength="60" placeholder="Good morning, Explorer" value="${escapeHtml(s.desktopGreetingTitle || '')}">
                  </div>
                  <div>
                    <div class="${VSET_CLS.rowDesc}" style="margin:0 0 5px;">Subtitle / Daily Note</div>
                    <input type="text" id="vset-greeting-sub" class="${VSET_CLS.input}" maxlength="90" placeholder="Focus mode · Make something cool." value="${escapeHtml(s.desktopGreetingSubtitle || '')}">
                  </div>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Header Alignment</div>
                  <div class="${VSET_CLS.rowDesc}">Place the greeting on the left side or centered over your wallpaper.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  ${['left', 'center'].map(al => `
                    <button type="button" class="${VSET_CLS.segBtn} ${greetingAlign === al ? 'active' : ''}" data-greeting-align="${al}" style="text-transform:capitalize;">${al}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="workspace presets study focus cyber studio minimal calm save custom share code export import sync">
            <div class="${VSET_CLS.groupLabel}">Workspace Presets &amp; Share Codes</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">One-Click Desktop Presets</div>
                  <div class="${VSET_CLS.rowDesc}">Switch your entire desktop theme, ambient backdrop, Dock layout, Top Bar, and widget set in one click.</div>
                </div>
                <div class="${VSET_CLS.presetGrid}">
                  ${BUILT_IN_PRESETS.map(p => `
                    <div class="${VSET_CLS.presetCard}">
                      <div>
                        <div class="${VSET_CLS.presetName}">${escapeHtml(p.name)}</div>
                        <div class="${VSET_CLS.presetDesc}">${escapeHtml(p.desc)}</div>
                      </div>
                      <button type="button" class="${VSET_CLS.btn}" data-apply-preset="${p.id}" style="align-self:flex-start;">Apply Preset</button>
                    </div>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Your Saved Presets</div>
                  <div class="${VSET_CLS.rowDesc}">Snapshot your current wallpaper, widgets, Dock, and Top Bar so you can jump back anytime (synced to Firebase when signed in).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="text" id="vset-new-preset-name" class="${VSET_CLS.input}" style="flex:1;" maxlength="36" placeholder="Name your current setup (e.g. Late Night Coding)...">
                  <button type="button" id="vset-save-preset-btn" class="${VSET_CLS.btnPrimary}">Save Current</button>
                </div>
                ${customPresets.length > 0 ? `
                  <div class="${VSET_CLS.customPresets}">
                    ${customPresets.map(cp => `
                      <div class="${VSET_CLS.customPresetRow}">
                        <div class="${VSET_CLS.rowTitle}" style="font-size:12.5px;">${escapeHtml(cp.name)}</div>
                        <div style="display:flex;gap:6px;">
                          <button type="button" class="${VSET_CLS.miniBtn}" data-apply-preset="${escapeHtml(cp.id)}">Apply</button>
                          <button type="button" class="${VSET_CLS.miniBtn}" data-delete-preset="${escapeHtml(cp.id)}" style="color:#f87171;">Delete</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                ` : `<div class="${VSET_CLS.rowDesc}">No custom presets saved yet.</div>`}
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Shareable Desktop Setup Code</div>
                  <div class="${VSET_CLS.rowDesc}">Copy a compact code to share your desktop personalization with friends or move between devices.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="vset-copy-share-code" class="${VSET_CLS.btn}">Copy My Setup Code</button>
                  <input type="text" id="vset-import-share-input" class="${VSET_CLS.input}" style="flex:1;min-width:180px;" placeholder="Paste VAULT-SETUP-1:... code here">
                  <button type="button" id="vset-import-share-btn" class="${VSET_CLS.btnPrimary}">Apply Code</button>
                </div>
                <div id="vset-share-status" class="${VSET_CLS.statusMsg}"></div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="dock position bottom left right auto hide always visible icon size magnification hover pinned apps order">
            <div class="${VSET_CLS.groupLabel}">Floating Dock</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Dock Position</div>
                  <div class="${VSET_CLS.rowDesc}">Anchor the desktop Dock along the bottom, left, or right edge of your screen.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  ${['bottom', 'left', 'right'].map(pos => `
                    <button type="button" class="${VSET_CLS.segBtn} ${dockPos === pos ? 'active' : ''}" data-dock-pos="${pos}" style="text-transform:capitalize;">${pos}</button>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Dock Auto-Hide</div>
                  <div class="${VSET_CLS.rowDesc}">Hide the dock to maximize screen space; brush the dock edge to peek. Turn OFF to keep it always visible.</div>
                </div>
                ${renderSwitch('vset-dock-autohide', s.dockAutoHide !== false, 'Dock Auto-Hide')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Dock Icon Size</div>
                  <div class="${VSET_CLS.rowDesc}">Fine-tune dock tile scale from sleek (34px) to chunky (56px).</div>
                </div>
                <div class="${VSET_CLS.sliderWrap}">
                  <input type="range" id="vset-dock-size" class="${VSET_CLS.slider}" min="34" max="56" step="2" value="${s.dockIconSize ?? 42}">
                  <span class="${VSET_CLS.monoVal}" id="vset-dock-size-val">${s.dockIconSize ?? 42}px</span>
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Hover Magnification</div>
                  <div class="${VSET_CLS.rowDesc}">Lift and scale dock icons on pointer hover (automatically paused when Reduced Motion is ON).</div>
                </div>
                ${renderSwitch('vset-dock-mag', s.dockMagnification !== false, 'Hover Magnification')}
              </div>
              <div class="${VSET_CLS.rowStack}">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                  <div class="${VSET_CLS.rowInfo}">
                    <div class="${VSET_CLS.rowTitle}">Pinned Dock Apps &amp; Order</div>
                    <div class="${VSET_CLS.rowDesc}">Choose which apps stay pinned to the Desktop Dock and arrange their exact order.</div>
                  </div>
                  <button type="button" id="vset-dock-reset-pinned" class="${VSET_CLS.miniBtn}">Reset Default</button>
                </div>
                <div class="${VSET_CLS.dockOrderList}">
                  ${orderedChoices.map(app => {
                    const idx = dockPinned.indexOf(app.id);
                    const isPin = idx !== -1;
                    return `
                      <div class="${VSET_CLS.dockOrderRow}">
                        <label class="${VSET_CLS.dockOrderLeft}" style="cursor:pointer;">
                          <input type="checkbox" class="vset-dock-pin-chk" value="${app.id}" ${isPin ? 'checked' : ''} style="accent-color:var(--vault-accent-primary);">
                          ${getAppIconSvg(app.id, { size: 18 })}
                          <span>${escapeHtml(app.name)}</span>
                        </label>
                        <div class="${VSET_CLS.dockOrderBtns}">
                          <button type="button" class="${VSET_CLS.miniBtn}" data-dock-move="up" data-dock-app="${app.id}" ${!isPin || idx === 0 ? 'disabled' : ''} title="Move earlier">Up</button>
                          <button type="button" class="${VSET_CLS.miniBtn}" data-dock-move="down" data-dock-app="${app.id}" ${!isPin || idx === dockPinned.length - 1 ? 'disabled' : ''} title="Move later">Down</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="top menu bar style floating minimal full density compact standard comfortable">
            <div class="${VSET_CLS.groupLabel}">Top Menu Bar</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Menu Bar Style</div>
                  <div class="${VSET_CLS.rowDesc}">Switch between edge-to-edge Full bar, Floating rounded bar, or transparent Minimal bar.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  ${[
                    { id: 'full', label: 'Full' },
                    { id: 'floating', label: 'Floating' },
                    { id: 'minimal', label: 'Minimal' }
                  ].map(st => `
                    <button type="button" class="${VSET_CLS.segBtn} ${topBarStyle === st.id ? 'active' : ''}" data-topbar-style="${st.id}">${st.label}</button>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Menu Bar Density</div>
                  <div class="${VSET_CLS.rowDesc}">Adjust top bar height and spacing from Compact (28px) to Comfortable (36px).</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  ${['compact', 'standard', 'comfortable'].map(dn => `
                    <button type="button" class="${VSET_CLS.segBtn} ${topBarDensity === dn ? 'active' : ''}" data-topbar-density="${dn}" style="text-transform:capitalize;">${dn}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="interface mode form factor auto desktop ipad ipados tablet phone mobile shell layout">
            <div class="${VSET_CLS.groupLabel}">Interface Mode</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.rowStack}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Device Shell Form Factor</div>
                  <div class="${VSET_CLS.rowDesc}">Automatically adapts between Desktop, iPadOS, and Phone shells — or lock to a specific interface (${modePref === 'auto' ? `Auto active: ${activeModeLabel}` : `Locked to ${activeModeLabel}`}).</div>
                </div>
                <div class="${VSET_CLS.segmented}" style="width:fit-content;flex-wrap:wrap;">
                  ${SHELL_MODES.map(m => `
                    <button type="button" class="${VSET_CLS.segBtn} ${modePref === m.id ? 'active' : ''}" data-shell-mode-val="${m.id}">${m.label}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="${VSET_CLS.group}" data-search="desktop icon size small medium large snap grid freeform tidy up">
            <div class="${VSET_CLS.groupLabel}">Desktop Icons</div>
            <div class="${VSET_CLS.panel}">
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Desktop Icon Size</div>
                  <div class="${VSET_CLS.rowDesc}">Instantly resizes icon tiles, labels, and column grid spacing.</div>
                </div>
                <div class="${VSET_CLS.segmented}">
                  ${['small', 'medium', 'large'].map(sz => `
                    <button type="button" class="${VSET_CLS.segBtn} ${s.desktopIconSize === sz ? 'active' : ''}" data-icon-sz="${sz}" style="text-transform:capitalize;">${sz}</button>
                  `).join('')}
                </div>
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Snap Icons to Grid</div>
                  <div class="${VSET_CLS.rowDesc}">Turn OFF for freeform pixel placement anywhere on your desktop.</div>
                </div>
                ${renderSwitch('vset-snap-grid', s.snapToGrid !== false, 'Snap Icons to Grid')}
              </div>
              <div class="${VSET_CLS.row}">
                <div class="${VSET_CLS.rowInfo}">
                  <div class="${VSET_CLS.rowTitle}">Tidy Up Desktop</div>
                  <div class="${VSET_CLS.rowDesc}">Re-aligns scattered freeform icons back into clean vertical columns.</div>
                </div>
                <button type="button" id="vset-tidy-btn" class="${VSET_CLS.btn}">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Tidy Up Now</span>
                </button>
              </div>
            </div>
          </div>
        `;
}
