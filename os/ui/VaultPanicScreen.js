/**
 * ============================================================================
 *  VaultPanicScreen.js — In-OS Vault "( ._.)" Crash & BSOD Screen
 * ============================================================================
 *
 *  2AM DEV JOURNAL:
 *  Your legendary "( ._.)" error page, weaponized as a reusable VaultOS
 *  component! Two modes:
 *   1. `renderAppCrash(containerEl, opts)`: catches broken app mounts inside
 *      a window so users see your iconic Vault BSOD + Retry/Close buttons
 *      instead of a sad blank void.
 *   2. `triggerFullScreenPanic(opts)`: full-viewport Vault BSOD overlay you
 *      can preview anytime by typing `bsod` or `panic` in Vault Terminal.
 *
 *  FUTURE-YOU TODO:
 *  - Add an optional fake "Collecting error info... 100% (lol jk)" progress
 *    tick counter if you ever want extra BSOD drama.
 * ============================================================================
 */

function injectPanicStyles() {
  if (document.getElementById('vault-panic-styles')) return;
  const s = document.createElement('style');
  s.id = 'vault-panic-styles';
  s.textContent = `
    .vault-panic-screen {
      position: relative;
      width: 100%;
      height: 100%;
      min-height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: clamp(24px, 5vw, 60px);
      box-sizing: border-box;
      overflow-y: auto;
      background:
        radial-gradient(ellipse at 26% 18%, #26144d 0%, #130b27 46%, #08060e 100%);
      color: #f4f4f7;
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, 'Inter', Roboto, sans-serif;
    }
    .vault-panic-screen::before {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      background: repeating-linear-gradient(
        to bottom,
        rgba(255, 255, 255, 0.018) 0px,
        rgba(255, 255, 255, 0.018) 1px,
        transparent 1px,
        transparent 4px
      );
    }
    .vault-panic-overlay {
      position: fixed;
      inset: 0;
      z-index: 10000;
      opacity: 0;
      transition: opacity 150ms cubic-bezier(0.16, 1, 0.3, 1);
    }
    .vault-panic-overlay.visible {
      opacity: 1;
    }
    .vault-panic__inner {
      position: relative;
      z-index: 1;
      width: min(100%, 640px);
    }
    .vault-panic__tag {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 20px;
      font-family: var(--vault-font-mono, ui-monospace, monospace);
      font-size: 11px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #a78bfa;
    }
    .vault-panic__dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #8b5cf6;
      box-shadow: 0 0 10px rgba(139, 92, 246, 0.8);
    }
    .vault-panic__face {
      margin: 0 0 24px 0;
      font-size: clamp(46px, 8vw, 84px);
      font-weight: 300;
      line-height: 1;
      letter-spacing: 0.03em;
      color: #ffffff;
      text-shadow: 0 8px 34px rgba(139, 92, 246, 0.35);
      user-select: none;
    }
    .vault-panic__headline {
      margin: 0 0 22px 0;
      font-size: clamp(22px, 3.6vw, 34px);
      font-weight: 350;
      line-height: 1.3;
      letter-spacing: -0.015em;
      color: #f4f4f7;
    }
    .vault-panic__copy {
      margin: 0 0 8px 0;
      font-size: 14.5px;
      line-height: 1.55;
      color: rgba(244, 244, 247, 0.80);
    }
    .vault-panic__code {
      margin-top: 22px;
      padding: 11px 14px;
      border-radius: 10px;
      background: rgba(10, 10, 16, 0.65);
      border: 1px solid rgba(255, 255, 255, 0.10);
      font-family: var(--vault-font-mono, ui-monospace, monospace);
      font-size: 11.5px;
      line-height: 1.65;
      color: #c4b5fd;
      word-break: break-word;
    }
    .vault-panic__code-sub {
      color: #8f8fa3;
    }
    .vault-panic__actions {
      margin-top: 24px;
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .vault-panic__btn {
      padding: 9px 16px;
      border-radius: 9px;
      font-family: inherit;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
      transition: background 150ms cubic-bezier(0.16, 1, 0.3, 1),
                  border-color 150ms, transform 150ms;
    }
    .vault-panic__btn:active { transform: scale(0.98); }
    .vault-panic__btn--primary {
      border: 1px solid rgba(167, 139, 250, 0.55);
      background: #8b5cf6;
      color: #ffffff;
    }
    .vault-panic__btn--primary:hover { background: #7c3aed; }
    .vault-panic__btn--ghost {
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: #e4e4ee;
    }
    .vault-panic__btn--ghost:hover {
      background: rgba(255, 255, 255, 0.10);
      border-color: rgba(255, 255, 255, 0.22);
      color: #ffffff;
    }
  `;
  document.head.appendChild(s);
}

/**
 * Generates a deliciously useless hex stop code that Google has zero results for.
 */
export function generateUselessCode(seed = 'VAULT') {
  const input = `${seed}:${Date.now().toString(16)}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `0x000F_VAULT_${hex}`;
}

function buildPanicDom({ tag, stopCode, detailLine, buttons }) {
  const wrap = document.createElement('div');
  wrap.className = 'vault-panic-screen';

  const inner = document.createElement('div');
  inner.className = 'vault-panic__inner';

  const tagEl = document.createElement('div');
  tagEl.className = 'vault-panic__tag';
  const dot = document.createElement('span');
  dot.className = 'vault-panic__dot';
  const tagText = document.createElement('span');
  tagText.textContent = tag || 'THE WEB VAULT // KERNEL CONFUSION';
  tagEl.append(dot, tagText);

  const face = document.createElement('div');
  face.className = 'vault-panic__face';
  face.setAttribute('aria-hidden', 'true');
  face.textContent = '( ._.)';

  const headline = document.createElement('p');
  headline.className = 'vault-panic__headline';
  headline.append(
    document.createTextNode("I don't know WHAT"),
    document.createElement('br'),
    document.createTextNode('the fuck is going on.')
  );

  const copy1 = document.createElement('p');
  copy1.className = 'vault-panic__copy';
  copy1.textContent = 'Good luck searching for it online though.';

  const copy2 = document.createElement('p');
  copy2.className = 'vault-panic__copy';
  copy2.textContent = "Here's a useless number that Google has no results for. Try Bing. Just kidding.";

  const codeBox = document.createElement('div');
  codeBox.className = 'vault-panic__code';
  const line1 = document.createElement('div');
  line1.textContent = `STOP_CODE: ${stopCode}`;
  const line2 = document.createElement('div');
  line2.className = 'vault-panic__code-sub';
  line2.textContent = detailLine || 'SOURCE: VAULTOS_RUNTIME';
  codeBox.append(line1, line2);

  const actions = document.createElement('div');
  actions.className = 'vault-panic__actions';
  for (const btnSpec of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `vault-panic__btn vault-panic__btn--${btnSpec.variant || 'ghost'}`;
    btn.textContent = btnSpec.label;
    btn.addEventListener('click', btnSpec.onClick);
    actions.appendChild(btn);
  }

  inner.append(tagEl, face, headline, copy1, copy2, codeBox, actions);
  wrap.appendChild(inner);
  return wrap;
}

/**
 * Renders the Vault "( ._.)" error screen inside an app window container
 * when an app throws during mount().
 */
export function renderAppCrash(containerEl, { appName = 'App', error = null, onReload = null, onClose = null } = {}) {
  if (!containerEl) return;
  injectPanicStyles();

  const stopCode = generateUselessCode(appName);
  const errMsg = error?.message ? String(error.message).slice(0, 140) : 'Unhandled app exception';
  const buttons = [];

  if (typeof onReload === 'function') {
    buttons.push({ label: 'Retry App', variant: 'primary', onClick: onReload });
  }
  if (typeof onClose === 'function') {
    buttons.push({ label: 'Close Window', variant: 'ghost', onClick: onClose });
  }

  containerEl.replaceChildren();
  containerEl.appendChild(
    buildPanicDom({
      tag: `VAULTOS // ${String(appName).toUpperCase()} CRASH`,
      stopCode,
      detailLine: `DETAIL: ${errMsg}`,
      buttons,
    })
  );
}

/**
 * Launches a full-screen Vault "( ._.)" BSOD overlay.
 * Press Esc or click "Return to Desktop" to dismiss cleanly!
 */
export function triggerFullScreenPanic({ source = 'TERMINAL_MANUAL_PANIC', reason = 'User asked for chaos and received it.' } = {}) {
  injectPanicStyles();
  const existing = document.getElementById('vault-fullscreen-panic');
  if (existing) existing.remove();

  const overlay = document.createElement('div');
  overlay.id = 'vault-fullscreen-panic';
  overlay.className = 'vault-panic-overlay';
  overlay.setAttribute('role', 'alertdialog');
  overlay.setAttribute('aria-modal', 'true');

  const dismiss = () => {
    document.removeEventListener('keydown', onKey);
    overlay.classList.remove('visible');
    window.setTimeout(() => overlay.remove(), 160);
  };

  const onKey = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      dismiss();
    }
  };
  document.addEventListener('keydown', onKey);

  const stopCode = generateUselessCode(source);
  overlay.appendChild(
    buildPanicDom({
      tag: 'THE WEB VAULT // KERNEL PANIC',
      stopCode,
      detailLine: `SOURCE: ${source}  //  ${reason}  (Press ESC to escape)`,
      buttons: [
        { label: 'Return to Desktop', variant: 'primary', onClick: dismiss },
        { label: 'Reboot VaultOS', variant: 'ghost', onClick: () => window.location.reload() },
      ],
    })
  );

  document.body.appendChild(overlay);
  requestAnimationFrame(() => overlay.classList.add('visible'));
}

export default { renderAppCrash, triggerFullScreenPanic, generateUselessCode };
