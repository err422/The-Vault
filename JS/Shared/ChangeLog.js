

const CHANGELOG_VERSION = "2.9.1"; 

const CHANGELOG_ENTRIES = [
  // Most recent changes first
  // badge text: "NEW", "FIX", "IMPROVED", "REMOVED"
  {
    label: "REMOVED",       // badge text: "NEW", "FIX", "IMPROVED", "REMOVED", "NOTICE"
    text: "No more chatbot"
  },
  {
    label: "IMPROVED",
    text: "New accounts page"
  },
  {
    label: "NOTICE",
    text: "JSdeliver hates me, so some games are not working"
  }
];

(function () {
  const STORAGE_KEY = "vault_changelog_seen";

  // Only show if user hasn't seen this version yet 
  // if (localStorage.getItem(STORAGE_KEY) === CHANGELOG_VERSION) return; // Buggy as hell, fix later

  // ---- Build styles ----
  const style = document.createElement("style");
  style.textContent = `
    #vault-changelog-overlay {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.75);
      backdrop-filter: blur(4px);
      z-index: 99999;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: vco-fadein 0.25s ease;
    }
    @keyframes vco-fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }

    #vault-changelog-modal {
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 10px;
      padding: 28px 32px 24px;
      width: min(480px, 90vw);
      box-shadow: 0 8px 40px rgba(0,0,0,0.7);
      animation: vco-slidein 0.28s cubic-bezier(0.22, 1, 0.36, 1);
      font-family: inherit;
      color: #e8e8e8;
    }
    @keyframes vco-slidein {
      from { transform: translateY(18px); opacity: 0; }
      to   { transform: translateY(0);   opacity: 1; }
    }

    #vault-changelog-modal h2 {
      margin: 0 0 4px;
      font-size: 1.25rem;
      font-weight: 700;
      color: #ffffff;
      letter-spacing: 0.02em;
    }

    #vault-changelog-modal .vcl-version {
      font-size: 0.75rem;
      color: #666;
      margin-bottom: 18px;
      display: block;
    }

    #vault-changelog-modal ul {
      list-style: none;
      padding: 0;
      margin: 0 0 22px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    #vault-changelog-modal ul li {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      font-size: 0.9rem;
      line-height: 1.5;
      color: #ccc;
    }

    #vault-changelog-modal .vcl-badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 4px;
      font-size: 0.65rem;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      white-space: nowrap;
      margin-top: 2px;
      flex-shrink: 0;
    }

    .vcl-badge-NEW      { background: #1a3d2b; color: #4ade80; border: 1px solid #4ade8040; }
    .vcl-badge-FIX      { background: #3d1a1a; color: #f87171; border: 1px solid #f8717140; }
    .vcl-badge-IMPROVED { background: #1a2a3d; color: #60a5fa; border: 1px solid #60a5fa40; }
    .vcl-badge-REMOVED  { background: #2d2014; color: #fb923c; border: 1px solid #fb923c40; }
    .vcl-badge-DEFAULT  { background: #2a2a2a; color: #aaa;    border: 1px solid #444;      }
    .vcl-badge-NOTICE   { background: #2a2a2a; color: #fff700; border: 1px solid #fff70058; }

    #vault-changelog-actions { display: flex; flex-direction: column; gap: 8px; }
    #vault-changelog-close {
      display: block;
      width: 100%;
      padding: 10px;
      background: #2a2a2a;
      color: #e8e8e8;
      border: 1px solid #444;
      border-radius: 6px;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
      font-family: inherit;
    }
    #vault-changelog-close:hover {
      background: #333;
      border-color: #666;
    }
  `;
  document.head.appendChild(style);

  // ---- Build HTML ----
  const overlay = document.createElement("div");
  overlay.id = "vault-changelog-overlay";

  const badgeClass = (label) => {
    const known = ["NEW", "FIX", "IMPROVED", "REMOVED", "NOTICE"];
    return known.includes(label.toUpperCase())
      ? `vcl-badge-${label.toUpperCase()}`
      : "vcl-badge-DEFAULT";
  };

  const modal = document.createElement("div");
  modal.id = "vault-changelog-modal";
  modal.setAttribute("role", "dialog");
  modal.setAttribute("aria-modal", "true");
  modal.setAttribute("aria-label", "What's New");

  const heading = document.createElement("h2");
  heading.textContent = "What's New";

  const versionEl = document.createElement("span");
  versionEl.className = "vcl-version";
  versionEl.textContent = "Version " + CHANGELOG_VERSION;

  const list = document.createElement("ul");
  CHANGELOG_ENTRIES.forEach((entry) => {
    const li = document.createElement("li");
    const badge = document.createElement("span");
    badge.className = "vcl-badge " + badgeClass(entry.label);
    badge.textContent = entry.label;
    const text = document.createElement("span");
    text.textContent = entry.text;
    li.append(badge, text);
    list.appendChild(li);
  });

  const actions = document.createElement("div");
  actions.id = "vault-changelog-actions";
  const closeBtn = document.createElement("button");
  closeBtn.id = "vault-changelog-close";
  closeBtn.type = "button";
  closeBtn.textContent = "Got it";
  actions.appendChild(closeBtn);

  modal.append(heading, versionEl, list, actions);
  overlay.appendChild(modal);
  document.body.appendChild(overlay);

  // ---- Close logic ----
  function dismiss() {
    localStorage.setItem(STORAGE_KEY, CHANGELOG_VERSION);
    overlay.style.animation = "vco-fadein 0.2s ease reverse forwards";
    setTimeout(() => overlay.remove(), 200);
  }

  document.getElementById("vault-changelog-close").addEventListener("click", dismiss);

  // Click outside the modal to close
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) dismiss();
  });

  // Escape key to close
  document.addEventListener("keydown", function handler(e) {
    if (e.key === "Escape") {
      dismiss();
      document.removeEventListener("keydown", handler);
    }
  });
})();