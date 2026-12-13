import appRegistry from '../../core/AppRegistry.js';
import appPackageManager from '../../core/AppPackageManager.js';
import soundEngine from '../../core/SoundEngine.js';
import notificationManager from '../../core/NotificationManager.js';
import { getUiIconSvg, renderIconInto } from '../../ui/IconRegistry.js';
import { BUILDER_GLYPHS, BUILDER_ACCENTS, BUILDER_CATEGORIES } from './constants.js';

export function renderCreateView(ctx, wrap) {
  const { state, mainEl, openUninstallModal, renderSidebar, renderMain } = ctx;
      const isEdit = Boolean(state.editingCustomId);
      const head = document.createElement('div');
      head.className = 'vas-page-head';
      head.innerHTML = `
        <div>
          <div class="vas-page-kicker">Custom Web App Builder</div>
          <h1 class="vas-page-title">${isEdit ? 'Edit Custom App' : 'Create a Web App'}</h1>
          <p class="vas-page-sub">Turn any URL into a standalone VaultOS desktop app with its own icon, dock entry, and dedicated window.</p>
        </div>
      `;
      if (isEdit) {
        const cancelEdit = document.createElement('button');
        cancelEdit.type = 'button';
        cancelEdit.className = 'vas-btn';
        cancelEdit.textContent = 'Cancel Edit';
        cancelEdit.addEventListener('click', () => {
          state.editingCustomId = null;
          state.builderState = { name: '', url: '', category: 'Web Apps', compatMode: true, iconMode: 'favicon', glyph: 'globe', accent: '#3b82f6', error: '' };
          renderMain();
        });
        head.appendChild(cancelEdit);
      }
      wrap.appendChild(head);

      const grid = document.createElement('div');
      grid.className = 'vas-builder-grid';

      // Left: Form
      const form = document.createElement('form');
      form.className = 'vas-panel';

      const nameField = document.createElement('div');
      nameField.className = 'vas-field';
      nameField.innerHTML = `<label class="vas-label">App Name</label>`;
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'vas-input';
      nameInput.placeholder = 'e.g., Reddit, Khan Academy, Chess.com';
      nameInput.maxLength = 48;
      nameInput.value = state.builderState.name;
      nameField.appendChild(nameInput);

      const urlField = document.createElement('div');
      urlField.className = 'vas-field';
      urlField.innerHTML = `<label class="vas-label">Website URL</label>`;
      const urlInput = document.createElement('input');
      urlInput.type = 'text';
      urlInput.className = 'vas-input';
      urlInput.placeholder = 'https://www.chess.com';
      urlInput.value = state.builderState.url;
      urlField.appendChild(urlInput);

      const catField = document.createElement('div');
      catField.className = 'vas-field';
      catField.innerHTML = `<label class="vas-label">Category</label>`;
      const catSelect = document.createElement('select');
      catSelect.className = 'vas-select';
      for (const c of BUILDER_CATEGORIES) {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        if (c === state.builderState.category) opt.selected = true;
        catSelect.appendChild(opt);
      }
      catSelect.addEventListener('change', () => {
        state.builderState.category = catSelect.value;
        updatePreview();
      });
      catField.appendChild(catSelect);

      // Compatibility View Toggle
      const compatRow = document.createElement('div');
      compatRow.className = 'vas-toggle-row';
      compatRow.innerHTML = `
        <div>
          <div class="vas-toggle-title">Use Compatibility View</div>
          <div class="vas-toggle-sub">Recommended for full web apps that do not allow standard inline embedding.</div>
        </div>
      `;
      const compatCheck = document.createElement('input');
      compatCheck.type = 'checkbox';
      compatCheck.checked = state.builderState.compatMode;
      compatCheck.style.cssText = 'width:18px;height:18px;accent-color:#3b82f6;cursor:pointer;';
      compatCheck.addEventListener('change', () => {
        state.builderState.compatMode = compatCheck.checked;
        updatePreview();
      });
      compatRow.appendChild(compatCheck);

      // Icon Mode
      const iconModeField = document.createElement('div');
      iconModeField.className = 'vas-field';
      iconModeField.innerHTML = `<label class="vas-label">App Icon Style</label>`;
      const seg = document.createElement('div');
      seg.className = 'vas-seg';
      const favBtn = document.createElement('button');
      favBtn.type = 'button';
      favBtn.className = 'vas-seg-btn' + (state.builderState.iconMode === 'favicon' ? ' is-active' : '');
      favBtn.textContent = 'Auto Website Favicon';
      const glyphModeBtn = document.createElement('button');
      glyphModeBtn.type = 'button';
      glyphModeBtn.className = 'vas-seg-btn' + (state.builderState.iconMode === 'glyph' ? ' is-active' : '');
      glyphModeBtn.textContent = 'Custom Icon & Color';
      seg.append(favBtn, glyphModeBtn);
      iconModeField.appendChild(seg);

      // Custom Glyph + Swatches container
      const customIconBox = document.createElement('div');
      customIconBox.style.display = state.builderState.iconMode === 'glyph' ? 'flex' : 'none';
      customIconBox.style.flexDirection = 'column';
      customIconBox.style.gap = '12px';

      const glyphGrid = document.createElement('div');
      glyphGrid.className = 'vas-glyph-grid';
      for (const g of BUILDER_GLYPHS) {
        const gb = document.createElement('button');
        gb.type = 'button';
        gb.className = 'vas-glyph-btn' + (state.builderState.glyph === g ? ' is-active' : '');
        gb.innerHTML = getUiIconSvg(g, { size: 17 });
        gb.addEventListener('click', () => {
          state.builderState.glyph = g;
          glyphGrid.querySelectorAll('.vas-glyph-btn').forEach((el) => el.classList.remove('is-active'));
          gb.classList.add('is-active');
          updatePreview();
        });
        glyphGrid.appendChild(gb);
      }

      const swatchRow = document.createElement('div');
      swatchRow.className = 'vas-swatch-row';
      for (const hex of BUILDER_ACCENTS) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'vas-swatch' + (state.builderState.accent === hex ? ' is-active' : '');
        sw.style.background = hex;
        sw.addEventListener('click', () => {
          state.builderState.accent = hex;
          swatchRow.querySelectorAll('.vas-swatch').forEach((el) => el.classList.remove('is-active'));
          sw.classList.add('is-active');
          updatePreview();
        });
        swatchRow.appendChild(sw);
      }

      customIconBox.append(glyphGrid, swatchRow);

      favBtn.addEventListener('click', () => {
        state.builderState.iconMode = 'favicon';
        favBtn.classList.add('is-active');
        glyphModeBtn.classList.remove('is-active');
        customIconBox.style.display = 'none';
        updatePreview();
      });
      glyphModeBtn.addEventListener('click', () => {
        state.builderState.iconMode = 'glyph';
        glyphModeBtn.classList.add('is-active');
        favBtn.classList.remove('is-active');
        customIconBox.style.display = 'flex';
        updatePreview();
      });

      const errorBox = document.createElement('div');
      errorBox.className = 'vas-error';
      errorBox.style.display = state.builderState.error ? 'block' : 'none';
      errorBox.textContent = state.builderState.error;

      const submitBtn = document.createElement('button');
      submitBtn.type = 'submit';
      submitBtn.className = 'vas-btn vas-btn--primary';
      submitBtn.style.height = '38px';
      submitBtn.textContent = isEdit ? 'Save App Changes' : 'Create & Install to Desktop';

      form.addEventListener('submit', (e) => {
        e.preventDefault();
        soundEngine.playClick();
        const res = isEdit
          ? appPackageManager.updateCustomWebApp(state.editingCustomId, state.builderState)
          : appPackageManager.createCustomWebApp(state.builderState);

        if (res.error) {
          state.builderState.error = res.error;
          errorBox.style.display = 'block';
          errorBox.textContent = res.error;
          return;
        }

        notificationManager.notify({
          title: isEdit ? `${res.app.name} Updated` : `${res.app.name} Installed`,
          message: isEdit ? 'Your custom web app settings have been saved.' : 'Added to your Desktop and App Launcher.',
          type: 'success',
          duration: 3000
        });
        state.editingCustomId = null;
        state.builderState = { name: '', url: '', category: 'Web Apps', compatMode: true, iconMode: 'favicon', glyph: 'globe', accent: '#3b82f6', error: '' };
        renderSidebar();
        renderMain();
      });

      form.append(nameField, urlField, catField, compatRow, iconModeField, customIconBox, errorBox, submitBtn);

      // Right: Live Preview Panel
      const previewPanel = document.createElement('div');
      previewPanel.className = 'vas-panel';
      previewPanel.innerHTML = `<h3 class="vas-panel-title">Live Desktop Preview</h3>`;

      const previewStage = document.createElement('div');
      previewStage.className = 'vas-preview-stage';
      const previewTileHost = document.createElement('div');
      const previewLabel = document.createElement('div');
      previewLabel.className = 'vas-preview-label';
      previewStage.append(previewTileHost, previewLabel);

      const previewMeta = document.createElement('div');
      previewMeta.style.cssText = 'font-size:12px;color:#8c8ca2;line-height:1.5;';

      previewPanel.append(previewStage, previewMeta);

      const updatePreview = () => {
        const displayName = state.builderState.name.trim() || 'My Web App';
        previewLabel.textContent = displayName;
        previewTileHost.innerHTML = '';

        let host = '';
        try {
          const raw = state.builderState.url.trim();
          const full = raw && !/^https?:\/\//i.test(raw) ? 'https://' + raw : raw;
          if (full) host = new URL(full).hostname;
        } catch { host = ''; }

        const tile = document.createElement('div');
        tile.style.cssText = `width:58px;height:58px;border-radius:14px;display:flex;align-items:center;justify-content:center;background:linear-gradient(145deg,#1d1930,#0a0814);border:1px solid rgba(255,255,255,0.16);box-shadow:0 10px 24px rgba(0,0,0,0.45),inset 0 1px 0 rgba(255,255,255,0.16);overflow:hidden;position:relative;`;

        const renderGlyphFallback = () => {
          tile.innerHTML = '';
          tile.style.background = `radial-gradient(circle at 25% 20%, ${state.builderState.accent}55, #11111c 78%)`;
          tile.style.borderColor = `${state.builderState.accent}88`;
          tile.innerHTML = getUiIconSvg(state.builderState.glyph || 'globe', { size: 28, color: '#f8fafc' });
        };

        if (state.builderState.iconMode === 'favicon' && host) {
          const img = document.createElement('img');
          img.src = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=128`;
          img.alt = displayName;
          img.referrerPolicy = 'no-referrer';
          img.style.cssText = 'width:34px;height:34px;object-fit:contain;border-radius:6px;';
          img.addEventListener('error', renderGlyphFallback);
          tile.appendChild(img);
        } else {
          renderGlyphFallback();
        }
        previewTileHost.appendChild(tile);

        previewMeta.textContent = `${state.builderState.category} · ${state.builderState.compatMode ? 'Compatibility View Window' : 'Direct Embed Window'}${host ? ' · ' + host.replace(/^www\./, '') : ''}`;
      };

      nameInput.addEventListener('input', () => {
        state.builderState.name = nameInput.value;
        state.builderState.error = '';
        errorBox.style.display = 'none';
        updatePreview();
      });
      urlInput.addEventListener('input', () => {
        state.builderState.url = urlInput.value;
        state.builderState.error = '';
        errorBox.style.display = 'none';
        updatePreview();
      });

      updatePreview();
      grid.append(form, previewPanel);
      wrap.appendChild(grid);

      // Existing Custom Apps list below
      const customs = appPackageManager.getCustomWebApps();
      if (customs.length) {
        const listSec = document.createElement('section');
        listSec.innerHTML = `<div class="vas-section-head"><h2 class="vas-section-title">Your Custom Web Apps (${customs.length})</h2></div>`;
        const list = document.createElement('div');
        list.className = 'vas-lib-list';

        for (const c of customs) {
          const row = document.createElement('div');
          row.className = 'vas-lib-row';
          const ico = document.createElement('div');
          ico.className = 'vas-lib-icon';
          renderIconInto(ico, c.id, { size: 38 });
          const info = document.createElement('div');
          info.className = 'vas-lib-info';
          info.innerHTML = `<div class="vas-lib-name">${c.name}</div><div class="vas-lib-meta">${c.url} · ${c.compatMode !== false ? 'Compat' : 'Direct'}</div>`;

          const acts = document.createElement('div');
          acts.className = 'vas-lib-actions';

          const openBtn = document.createElement('button');
          openBtn.type = 'button';
          openBtn.className = 'vas-btn vas-btn--open vas-btn--sm';
          openBtn.textContent = 'Open';
          openBtn.addEventListener('click', () => appRegistry.launch(c.id));

          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'vas-btn vas-btn--sm';
          editBtn.textContent = 'Edit';
          editBtn.addEventListener('click', () => {
            state.editingCustomId = c.id;
            state.builderState = {
              name: c.name,
              url: c.url,
              category: c.category || 'Web Apps',
              compatMode: c.compatMode !== false,
              iconMode: c.iconMode || 'favicon',
              glyph: c.glyph || 'globe',
              accent: c.accent || '#3b82f6',
              error: ''
            };
            mainEl.scrollTop = 0;
            renderMain();
          });

          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'vas-btn vas-btn--danger vas-btn--sm';
          delBtn.textContent = 'Uninstall';
          delBtn.addEventListener('click', () => openUninstallModal(c.id, c.name));

          acts.append(openBtn, editBtn, delBtn);
          row.append(ico, info, acts);
          list.appendChild(row);
        }

        listSec.appendChild(list);
        wrap.appendChild(listSec);
      }
    };

