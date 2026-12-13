import settingsManager, {
  BUILT_IN_PRESETS,
  DEFAULT_DOCK_PINNED_APPS
} from '../../../core/SettingsManager.js';
import deviceModeManager, { SHELL_MODES } from '../../../core/DeviceModeManager.js';
import { getUiIconSvg, getAppIconSvg } from '../../../ui/IconRegistry.js';
import { DOCK_APP_CHOICES, escapeHtml, renderSwitch } from '../constants.js';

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
          <div class="vset-header">
            <h2>Desktop &amp; Dock</h2>
            <p>Desktop widgets, custom greeting header, Dock position &amp; apps, Top Menu Bar style, and saved Workspace Presets.</p>
          </div>

          <div class="vset-group" data-search="desktop widgets studio gallery edit sonoma clock pomodoro todo calendar countdown friends stats mantra system">
            <div class="vset-group-label">Desktop Widgets Studio</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Wallpaper Widgets (${activeWidgets.length} placed)</div>
                  <div class="vset-row-desc">Add, drag with snap guides, resize (S / M / L), or remove interactive frosted-glass widgets directly on your desktop. You can also right-click the desktop &rarr; Edit Widgets.</div>
                </div>
                <button type="button" id="vset-edit-widgets-btn" class="vset-btn vset-btn--primary">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Edit Widgets</span>
                </button>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="desktop greeting header banner title subtitle wallpaper alignment welcome">
            <div class="vset-group-label">Desktop Greeting Header</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Show Greeting on Wallpaper</div>
                  <div class="vset-row-desc">Display a clean time-aware or custom headline across the top of your desktop wallpaper.</div>
                </div>
                ${renderSwitch('vset-greeting-enabled', Boolean(s.desktopGreetingEnabled), 'Show Greeting on Wallpaper')}
              </div>
              <div class="vset-row vset-row--stack">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                  <div>
                    <div class="vset-row-desc" style="margin:0 0 5px;">Custom Title (blank = auto time greeting)</div>
                    <input type="text" id="vset-greeting-title" class="vset-input" maxlength="60" placeholder="Good morning, Explorer" value="${escapeHtml(s.desktopGreetingTitle || '')}">
                  </div>
                  <div>
                    <div class="vset-row-desc" style="margin:0 0 5px;">Subtitle / Daily Note</div>
                    <input type="text" id="vset-greeting-sub" class="vset-input" maxlength="90" placeholder="Focus mode · Make something cool." value="${escapeHtml(s.desktopGreetingSubtitle || '')}">
                  </div>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Header Alignment</div>
                  <div class="vset-row-desc">Place the greeting on the left side or centered over your wallpaper.</div>
                </div>
                <div class="vset-segmented">
                  ${['left', 'center'].map(al => `
                    <button type="button" class="vset-seg-btn ${greetingAlign === al ? 'active' : ''}" data-greeting-align="${al}" style="text-transform:capitalize;">${al}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="workspace presets study focus cyber studio minimal calm save custom share code export import sync">
            <div class="vset-group-label">Workspace Presets &amp; Share Codes</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">One-Click Desktop Presets</div>
                  <div class="vset-row-desc">Switch your entire desktop theme, ambient backdrop, Dock layout, Top Bar, and widget set in one click.</div>
                </div>
                <div class="vset-preset-grid">
                  ${BUILT_IN_PRESETS.map(p => `
                    <div class="vset-preset-card">
                      <div>
                        <div class="vset-preset-name">${escapeHtml(p.name)}</div>
                        <div class="vset-preset-desc">${escapeHtml(p.desc)}</div>
                      </div>
                      <button type="button" class="vset-btn" data-apply-preset="${p.id}" style="align-self:flex-start;">Apply Preset</button>
                    </div>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Your Saved Presets</div>
                  <div class="vset-row-desc">Snapshot your current wallpaper, widgets, Dock, and Top Bar so you can jump back anytime (synced to Firebase when signed in).</div>
                </div>
                <div style="display:flex;gap:8px;">
                  <input type="text" id="vset-new-preset-name" class="vset-input" style="flex:1;" maxlength="36" placeholder="Name your current setup (e.g. Late Night Coding)...">
                  <button type="button" id="vset-save-preset-btn" class="vset-btn vset-btn--primary">Save Current</button>
                </div>
                ${customPresets.length > 0 ? `
                  <div class="vset-custom-presets">
                    ${customPresets.map(cp => `
                      <div class="vset-custom-preset-row">
                        <div class="vset-row-title" style="font-size:12.5px;">${escapeHtml(cp.name)}</div>
                        <div style="display:flex;gap:6px;">
                          <button type="button" class="vset-mini-btn" data-apply-preset="${escapeHtml(cp.id)}">Apply</button>
                          <button type="button" class="vset-mini-btn" data-delete-preset="${escapeHtml(cp.id)}" style="color:#f87171;">Delete</button>
                        </div>
                      </div>
                    `).join('')}
                  </div>
                ` : `<div class="vset-row-desc">No custom presets saved yet.</div>`}
              </div>
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Shareable Desktop Setup Code</div>
                  <div class="vset-row-desc">Copy a compact code to share your desktop personalization with friends or move between devices.</div>
                </div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;">
                  <button type="button" id="vset-copy-share-code" class="vset-btn">Copy My Setup Code</button>
                  <input type="text" id="vset-import-share-input" class="vset-input" style="flex:1;min-width:180px;" placeholder="Paste VAULT-SETUP-1:... code here">
                  <button type="button" id="vset-import-share-btn" class="vset-btn vset-btn--primary">Apply Code</button>
                </div>
                <div id="vset-share-status" class="vset-status-msg"></div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="dock position bottom left right auto hide always visible icon size magnification hover pinned apps order">
            <div class="vset-group-label">Floating Dock</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Position</div>
                  <div class="vset-row-desc">Anchor the desktop Dock along the bottom, left, or right edge of your screen.</div>
                </div>
                <div class="vset-segmented">
                  ${['bottom', 'left', 'right'].map(pos => `
                    <button type="button" class="vset-seg-btn ${dockPos === pos ? 'active' : ''}" data-dock-pos="${pos}" style="text-transform:capitalize;">${pos}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Auto-Hide</div>
                  <div class="vset-row-desc">Hide the dock to maximize screen space; brush the dock edge to peek. Turn OFF to keep it always visible.</div>
                </div>
                ${renderSwitch('vset-dock-autohide', s.dockAutoHide !== false, 'Dock Auto-Hide')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Dock Icon Size</div>
                  <div class="vset-row-desc">Fine-tune dock tile scale from sleek (34px) to chunky (56px).</div>
                </div>
                <div class="vset-slider-wrap">
                  <input type="range" id="vset-dock-size" class="vset-slider" min="34" max="56" step="2" value="${s.dockIconSize ?? 42}">
                  <span class="vset-mono-val" id="vset-dock-size-val">${s.dockIconSize ?? 42}px</span>
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Hover Magnification</div>
                  <div class="vset-row-desc">Lift and scale dock icons on pointer hover (automatically paused when Reduced Motion is ON).</div>
                </div>
                ${renderSwitch('vset-dock-mag', s.dockMagnification !== false, 'Hover Magnification')}
              </div>
              <div class="vset-row vset-row--stack">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
                  <div class="vset-row-info">
                    <div class="vset-row-title">Pinned Dock Apps &amp; Order</div>
                    <div class="vset-row-desc">Choose which apps stay pinned to the Desktop Dock and arrange their exact order.</div>
                  </div>
                  <button type="button" id="vset-dock-reset-pinned" class="vset-mini-btn">Reset Default</button>
                </div>
                <div class="vset-dock-order-list">
                  ${orderedChoices.map(app => {
                    const idx = dockPinned.indexOf(app.id);
                    const isPin = idx !== -1;
                    return `
                      <div class="vset-dock-order-row">
                        <label class="vset-dock-order-left" style="cursor:pointer;">
                          <input type="checkbox" class="vset-dock-pin-chk" value="${app.id}" ${isPin ? 'checked' : ''} style="accent-color:var(--vault-accent-primary);">
                          ${getAppIconSvg(app.id, { size: 18 })}
                          <span>${escapeHtml(app.name)}</span>
                        </label>
                        <div class="vset-dock-order-btns">
                          <button type="button" class="vset-mini-btn" data-dock-move="up" data-dock-app="${app.id}" ${!isPin || idx === 0 ? 'disabled' : ''} title="Move earlier">Up</button>
                          <button type="button" class="vset-mini-btn" data-dock-move="down" data-dock-app="${app.id}" ${!isPin || idx === dockPinned.length - 1 ? 'disabled' : ''} title="Move later">Down</button>
                        </div>
                      </div>
                    `;
                  }).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="top menu bar style floating minimal full density compact standard comfortable">
            <div class="vset-group-label">Top Menu Bar</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Menu Bar Style</div>
                  <div class="vset-row-desc">Switch between edge-to-edge Full bar, Floating rounded bar, or transparent Minimal bar.</div>
                </div>
                <div class="vset-segmented">
                  ${[
                    { id: 'full', label: 'Full' },
                    { id: 'floating', label: 'Floating' },
                    { id: 'minimal', label: 'Minimal' }
                  ].map(st => `
                    <button type="button" class="vset-seg-btn ${topBarStyle === st.id ? 'active' : ''}" data-topbar-style="${st.id}">${st.label}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Menu Bar Density</div>
                  <div class="vset-row-desc">Adjust top bar height and spacing from Compact (28px) to Comfortable (36px).</div>
                </div>
                <div class="vset-segmented">
                  ${['compact', 'standard', 'comfortable'].map(dn => `
                    <button type="button" class="vset-seg-btn ${topBarDensity === dn ? 'active' : ''}" data-topbar-density="${dn}" style="text-transform:capitalize;">${dn}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="interface mode form factor auto desktop ipad ipados tablet phone mobile shell layout">
            <div class="vset-group-label">Interface Mode</div>
            <div class="vset-panel">
              <div class="vset-row vset-row--stack">
                <div class="vset-row-info">
                  <div class="vset-row-title">Device Shell Form Factor</div>
                  <div class="vset-row-desc">Automatically adapts between Desktop, iPadOS, and Phone shells — or lock to a specific interface (${modePref === 'auto' ? `Auto active: ${activeModeLabel}` : `Locked to ${activeModeLabel}`}).</div>
                </div>
                <div class="vset-segmented" style="width:fit-content;flex-wrap:wrap;">
                  ${SHELL_MODES.map(m => `
                    <button type="button" class="vset-seg-btn ${modePref === m.id ? 'active' : ''}" data-shell-mode-val="${m.id}">${m.label}</button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="vset-group" data-search="desktop icon size small medium large snap grid freeform tidy up">
            <div class="vset-group-label">Desktop Icons</div>
            <div class="vset-panel">
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Desktop Icon Size</div>
                  <div class="vset-row-desc">Instantly resizes icon tiles, labels, and column grid spacing.</div>
                </div>
                <div class="vset-segmented">
                  ${['small', 'medium', 'large'].map(sz => `
                    <button type="button" class="vset-seg-btn ${s.desktopIconSize === sz ? 'active' : ''}" data-icon-sz="${sz}" style="text-transform:capitalize;">${sz}</button>
                  `).join('')}
                </div>
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Snap Icons to Grid</div>
                  <div class="vset-row-desc">Turn OFF for freeform pixel placement anywhere on your desktop.</div>
                </div>
                ${renderSwitch('vset-snap-grid', s.snapToGrid !== false, 'Snap Icons to Grid')}
              </div>
              <div class="vset-row">
                <div class="vset-row-info">
                  <div class="vset-row-title">Tidy Up Desktop</div>
                  <div class="vset-row-desc">Re-aligns scattered freeform icons back into clean vertical columns.</div>
                </div>
                <button type="button" id="vset-tidy-btn" class="vset-btn">
                  ${getUiIconSvg('layout', { size: 14 })}
                  <span>Tidy Up Now</span>
                </button>
              </div>
            </div>
          </div>
        `;
}
