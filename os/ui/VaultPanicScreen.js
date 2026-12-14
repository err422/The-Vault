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

function injectPanicStyles() {}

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
  wrap.className = "vault-panic-screen relative w-full h-full min-h-full flex items-center justify-center p-[clamp(24px,5vw,60px)] box-border overflow-y-auto [background:radial-gradient(ellipse_at_26%_18%,#26144d_0%,#130b27_46%,#08060e_100%)] text-[#f4f4f7] font-['Segoe_UI',-apple-system,BlinkMacSystemFont,'Inter',Roboto,sans-serif] before:content-[''] before:absolute before:inset-0 before:pointer-events-none before:[background:repeating-linear-gradient(to_bottom,rgba(255,255,255,0.018)_0px,rgba(255,255,255,0.018)_1px,transparent_1px,transparent_4px)]";

  const inner = document.createElement('div');
  inner.className = 'vault-panic__inner relative z-[1] w-[min(100%,640px)]';

  const tagEl = document.createElement('div');
  tagEl.className = 'vault-panic__tag inline-flex items-center gap-2 mb-5 font-mono text-[11px] tracking-[0.14em] uppercase text-[#a78bfa]';
  const dot = document.createElement('span');
  dot.className = 'vault-panic__dot w-[7px] h-[7px] rounded-full bg-[#8b5cf6] shadow-[0_0_10px_rgba(139,92,246,0.8)]';
  const tagText = document.createElement('span');
  tagText.textContent = tag || 'THE WEB VAULT // KERNEL CONFUSION';
  tagEl.append(dot, tagText);

  const face = document.createElement('div');
  face.className = 'vault-panic__face m-0 mb-6 text-[clamp(46px,8vw,84px)] font-light leading-none tracking-[0.03em] text-white [text-shadow:0_8px_34px_rgba(139,92,246,0.35)] select-none';
  face.setAttribute('aria-hidden', 'true');
  face.textContent = '( ._.)';

  const headline = document.createElement('p');
  headline.className = 'vault-panic__headline m-0 mb-[22px] text-[clamp(22px,3.6vw,34px)] font-[350] leading-[1.3] tracking-[-0.015em] text-[#f4f4f7]';
  headline.append(
    document.createTextNode("I don't know WHAT"),
    document.createElement('br'),
    document.createTextNode('the fuck is going on.')
  );

  const copy1 = document.createElement('p');
  copy1.className = 'vault-panic__copy m-0 mb-2 text-[14.5px] leading-[1.55] text-[rgba(244,244,247,0.80)]';
  copy1.textContent = 'Good luck searching for it online though.';

  const copy2 = document.createElement('p');
  copy2.className = 'vault-panic__copy m-0 mb-2 text-[14.5px] leading-[1.55] text-[rgba(244,244,247,0.80)]';
  copy2.textContent = "Here's a useless number that Google has no results for. Try Bing. Just kidding.";

  const codeBox = document.createElement('div');
  codeBox.className = 'vault-panic__code mt-[22px] py-[11px] px-[14px] rounded-[10px] bg-[rgba(10,10,16,0.65)] border border-solid border-white/10 font-mono text-[11.5px] leading-[1.65] text-[#c4b5fd] break-words';
  const line1 = document.createElement('div');
  line1.textContent = `STOP_CODE: ${stopCode}`;
  const line2 = document.createElement('div');
  line2.className = 'vault-panic__code-sub text-[#8f8fa3]';
  line2.textContent = detailLine || 'SOURCE: VAULTOS_RUNTIME';
  codeBox.append(line1, line2);

  const actions = document.createElement('div');
  actions.className = 'vault-panic__actions mt-6 flex flex-wrap gap-[10px]';
  for (const btnSpec of buttons) {
    const btn = document.createElement('button');
    btn.type = 'button';
    const isPrimary = btnSpec.variant === 'primary';
    const variantCls = isPrimary
      ? 'border border-solid border-[rgba(167,139,250,0.55)] bg-[#8b5cf6] text-white hover:bg-[#7c3aed]'
      : 'border border-solid border-white/[0.12] bg-white/[0.05] text-[#e4e4ee] hover:bg-white/10 hover:border-white/[0.22] hover:text-white';
    btn.className = `vault-panic__btn py-[9px] px-4 rounded-[9px] font-[inherit] text-[12.5px] font-semibold cursor-pointer transition-[background,border-color,transform] duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] ${variantCls}`;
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
  overlay.className = 'vault-panic-overlay fixed inset-0 z-[10000] opacity-0 transition-opacity duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] [&.visible]:opacity-100';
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
