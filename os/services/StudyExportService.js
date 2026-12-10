/**
 * ============================================================================
 *  StudyExportService.js — Offline LaTeX/Markdown Engine, Rich-Text Copy,
 *  PDF/Print Worksheet Pipeline & Shared Study Paper Mode Tokens
 * ============================================================================
 *  100% client-side, zero AI APIs, zero external CDN dependencies.
 * ============================================================================
 */

const STUDY_STYLE_ID = 'vault-study-suite-common-styles';

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ── Client-Side LaTeX Math Renderer (Zero External CDNs) ────────────────────

const TEX_SYMBOLS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ',
  tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  pm: '±', mp: '∓', times: '×', div: '÷', cdot: '·', ast: '∗', star: '⋆',
  le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈',
  equiv: '≡', sim: '∼', simeq: '≃', propto: '∝', infty: '∞', partial: '∂',
  nabla: '∇', sum: '∑', prod: '∏', int: '∫', oint: '∮',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃',
  therefore: '∴', because: '∵', degree: '°', circ: '°', angle: '∠',
  perp: '⊥', parallel: '∥', ldots: '…', cdots: '⋯', vdots: '⋮',
  quad: '&emsp;', qquad: '&emsp;&emsp;'
};

function readBraceGroup(str, startIdx) {
  if (str[startIdx] !== '{') {
    return { content: str[startIdx] || '', next: startIdx + 1 };
  }
  let depth = 0;
  let i = startIdx;
  while (i < str.length) {
    if (str[i] === '{') depth++;
    else if (str[i] === '}') {
      depth--;
      if (depth === 0) {
        return { content: str.slice(startIdx + 1, i), next: i + 1 };
      }
    }
    i++;
  }
  return { content: str.slice(startIdx + 1), next: str.length };
}

function renderTexInner(src) {
  let out = '';
  let i = 0;
  const s = String(src || '').trim();

  while (i < s.length) {
    const ch = s[i];

    // Escaped commands
    if (ch === '\\') {
      // Spacing shortcuts \, \; \! \:
      if (',;:! '.includes(s[i + 1] || '')) {
        out += s[i + 1] === '!' ? '' : '&thinsp;';
        i += 2;
        continue;
      }
      if (s[i + 1] === '\\') {
        out += '<br>';
        i += 2;
        continue;
      }
      if ('{}_%$&#'.includes(s[i + 1] || '')) {
        out += escapeHtml(s[i + 1]);
        i += 2;
        continue;
      }

      const match = s.slice(i + 1).match(/^[a-zA-Z]+/);
      if (!match) {
        out += '\\';
        i += 1;
        continue;
      }
      const cmd = match[0];
      i += 1 + cmd.length;

      // Skip whitespace before arguments
      while (i < s.length && s[i] === ' ') i++;

      if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
        const num = readBraceGroup(s, i);
        i = num.next;
        while (i < s.length && s[i] === ' ') i++;
        const den = readBraceGroup(s, i);
        i = den.next;
        out += `<span class="vmath-frac"><span class="vmath-num">${renderTexInner(num.content)}</span><span class="vmath-den">${renderTexInner(den.content)}</span></span>`;
        continue;
      }

      if (cmd === 'sqrt') {
        let rootIdx = '';
        if (s[i] === '[') {
          const close = s.indexOf(']', i);
          if (close !== -1) {
            rootIdx = `<sup class="vmath-root-idx">${renderTexInner(s.slice(i + 1, close))}</sup>`;
            i = close + 1;
          }
        }
        const body = readBraceGroup(s, i);
        i = body.next;
        out += `<span class="vmath-sqrt">${rootIdx}<span class="vmath-rad">√</span><span class="vmath-rad-body">${renderTexInner(body.content)}</span></span>`;
        continue;
      }

      if (cmd === 'text' || cmd === 'mathrm' || cmd === 'operatorname') {
        const body = readBraceGroup(s, i);
        i = body.next;
        out += `<span class="vmath-rm">${escapeHtml(body.content)}</span>`;
        continue;
      }

      if (cmd === 'mathbf' || cmd === 'textbf') {
        const body = readBraceGroup(s, i);
        i = body.next;
        out += `<strong class="vmath-rm">${renderTexInner(body.content)}</strong>`;
        continue;
      }

      if (cmd === 'vec' || cmd === 'hat' || cmd === 'bar' || cmd === 'overline') {
        const body = readBraceGroup(s, i);
        i = body.next;
        const accent = cmd === 'vec' ? '→' : cmd === 'hat' ? '^' : '‾';
        out += `<span class="vmath-accent"><span class="vmath-accent-mark">${accent}</span><span>${renderTexInner(body.content)}</span></span>`;
        continue;
      }

      if (cmd === 'left' || cmd === 'right') {
        const delim = s[i] || '';
        i += 1;
        if (delim !== '.') out += escapeHtml(delim);
        continue;
      }

      if (cmd === 'begin') {
        const envGrp = readBraceGroup(s, i);
        i = envGrp.next;
        const endToken = `\\end{${envGrp.content}}`;
        const endPos = s.indexOf(endToken, i);
        const body = endPos !== -1 ? s.slice(i, endPos) : s.slice(i);
        i = endPos !== -1 ? endPos + endToken.length : s.length;
        const rows = body.trim().split(/\\\\/).map((r) =>
          `<tr>${r.split('&').map((cell) => `<td>${renderTexInner(cell)}</td>`).join('')}</tr>`
        ).join('');
        const isParen = envGrp.content === 'pmatrix';
        const isBracket = envGrp.content === 'bmatrix';
        const l = isParen ? '(' : isBracket ? '[' : '';
        const r = isParen ? ')' : isBracket ? ']' : '';
        out += `<span class="vmath-matrix">${l ? `<span class="vmath-delim">${l}</span>` : ''}<table>${rows}</table>${r ? `<span class="vmath-delim">${r}</span>` : ''}</span>`;
        continue;
      }

      if (['sin', 'cos', 'tan', 'csc', 'sec', 'cot', 'log', 'ln', 'lim', 'max', 'min', 'exp', 'det'].includes(cmd)) {
        out += `<span class="vmath-op">${cmd}</span>`;
        continue;
      }

      if (TEX_SYMBOLS[cmd]) {
        const cls = ['sum', 'prod', 'int', 'oint'].includes(cmd) ? ' class="vmath-bigop"' : '';
        out += `<span${cls}>${TEX_SYMBOLS[cmd]}</span>`;
        continue;
      }

      out += `<span class="vmath-rm">${escapeHtml(cmd)}</span>`;
      continue;
    }

    if (ch === '^' || ch === '_') {
      const tag = ch === '^' ? 'sup' : 'sub';
      i += 1;
      while (i < s.length && s[i] === ' ') i++;
      const grp = readBraceGroup(s, i);
      i = grp.next;
      out += `<${tag} class="vmath-script">${renderTexInner(grp.content)}</${tag}>`;
      continue;
    }

    if (ch === '{') {
      const grp = readBraceGroup(s, i);
      i = grp.next;
      out += renderTexInner(grp.content);
      continue;
    }

    if (/[a-zA-Z]/.test(ch)) {
      out += `<var class="vmath-var">${ch}</var>`;
      i += 1;
      continue;
    }

    if ('+-=<>'.includes(ch)) {
      out += `<span class="vmath-bin"> ${escapeHtml(ch)} </span>`;
      i += 1;
      continue;
    }

    out += escapeHtml(ch);
    i += 1;
  }

  return out;
}

export function renderLatexToHtml(tex, { display = false } = {}) {
  const rendered = renderTexInner(tex);
  return display
    ? `<div class="vmath-block" role="math" aria-label="${escapeHtml(tex)}">${rendered}</div>`
    : `<span class="vmath-inline" role="math" aria-label="${escapeHtml(tex)}">${rendered}</span>`;
}

// ── Markdown + LaTeX Renderer (XSS-Safe) ───────────────────────────────────

function renderInlineMarkdown(rawLine) {
  const placeholders = [];
  const stash = (html) => {
    const token = `\uE000${placeholders.length}\uE001`;
    placeholders.push(html);
    return token;
  };

  let text = String(rawLine ?? '');

  // Inline code first (protects $ inside code)
  text = text.replace(/`([^`]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));

  // Inline LaTeX $...$
  text = text.replace(/\$([^$\n]+?)\$/g, (_, tex) => stash(renderLatexToHtml(tex, { display: false })));

  // Escape remaining raw HTML
  text = escapeHtml(text);

  // Bold, italic, strikethrough, highlight
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  text = text.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  text = text.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  text = text.replace(/_([^_]+)_/g, '<em>$1</em>');
  text = text.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  text = text.replace(/==([^=]+)==/g, '<mark>$1</mark>');

  // Safe links [label](https://...)
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) =>
    `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`
  );

  // Restore placeholders
  return text.replace(/\uE000(\d+)\uE001/g, (_, idx) => placeholders[Number(idx)] || '');
}

export function renderMarkdownWithMath(markdown) {
  const raw = String(markdown ?? '').replace(/\r\n/g, '\n');
  const lines = raw.split('\n');
  const html = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (/^\s*```/.test(line)) {
      const lang = line.trim().slice(3).trim();
      const buf = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
      }
      i++; // consume closing fence
      html.push(`<pre class="vmd-pre"><code${lang ? ` data-lang="${escapeHtml(lang)}"` : ''}>${escapeHtml(buf.join('\n'))}</code></pre>`);
      continue;
    }

    // Block LaTeX $$ ... $$
    if (/^\s*\$\$/.test(line)) {
      const trimmed = line.trim();
      if (trimmed.length > 4 && trimmed.endsWith('$$')) {
        html.push(renderLatexToHtml(trimmed.slice(2, -2), { display: true }));
        i++;
        continue;
      }
      const buf = [];
      const firstRest = trimmed.slice(2);
      if (firstRest) buf.push(firstRest);
      i++;
      while (i < lines.length && !lines[i].trim().endsWith('$$')) {
        buf.push(lines[i]);
        i++;
      }
      if (i < lines.length) {
        const lastPart = lines[i].trim().slice(0, -2);
        if (lastPart) buf.push(lastPart);
        i++;
      }
      html.push(renderLatexToHtml(buf.join('\n'), { display: true }));
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      html.push('<hr>');
      i++;
      continue;
    }

    // Headings
    const hMatch = line.match(/^\s*(#{1,6})\s+(.+)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      html.push(`<h${lvl}>${renderInlineMarkdown(hMatch[2])}</h${lvl}>`);
      i++;
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        qLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      html.push(`<blockquote>${qLines.map(renderInlineMarkdown).join('<br>')}</blockquote>`);
      continue;
    }

    // Markdown Table
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:-]+\|[\s|:-]*$/.test(lines[i + 1])) {
      const parseCells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const headers = parseCells(line);
      i += 2;
      const bodyRows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) {
        bodyRows.push(parseCells(lines[i]));
        i++;
      }
      const thead = `<thead><tr>${headers.map((h) => `<th>${renderInlineMarkdown(h)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${bodyRows.map((r) => `<tr>${r.map((c) => `<td>${renderInlineMarkdown(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      html.push(`<div class="vmd-table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }

    // Unordered / Checklist
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        const itemText = lines[i].replace(/^\s*[-*+]\s+/, '');
        const chk = itemText.match(/^\[([ xX])\]\s+(.*)$/);
        if (chk) {
          const checked = chk[1].toLowerCase() === 'x';
          items.push(`<li class="vmd-task"><span class="vmd-chk ${checked ? 'is-checked' : ''}">${checked ? '☑' : '☐'}</span> ${renderInlineMarkdown(chk[2])}</li>`);
        } else {
          items.push(`<li>${renderInlineMarkdown(itemText)}</li>`);
        }
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${renderInlineMarkdown(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i++;
      }
      html.push(`<ol>${items.join('')}</ol>`);
      continue;
    }

    // Paragraph (gather contiguous non-special lines)
    const pLines = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*(#{1,6}\s|```|\$\$|>\s?|[-*+]\s|\d+\.\s|([-*_])\2{2,}\s*$)/.test(lines[i])
    ) {
      pLines.push(lines[i]);
      i++;
    }
    html.push(`<p>${pLines.map(renderInlineMarkdown).join('<br>')}</p>`);
  }

  return html.join('\n');
}

// ── Copy Rich Text for Google Docs & Microsoft Word ────────────────────────

export async function copyRichText(htmlFragment, plainTextFallback = '') {
  const fullHtml = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    body{font-family:Georgia,'Times New Roman',serif;font-size:11pt;line-height:1.5;color:#111827;}
    h1,h2,h3{font-family:'Helvetica Neue',Arial,sans-serif;color:#111827;margin:14pt 0 6pt;}
    table{border-collapse:collapse;width:100%;margin:10pt 0;}
    th,td{border:1px solid #cbd5e1;padding:6pt 8pt;text-align:left;}
    th{background:#f1f5f9;font-weight:700;}
    blockquote{border-left:3px solid #64748b;margin:8pt 0;padding-left:10pt;color:#334155;}
    code,pre{font-family:Consolas,'Courier New',monospace;background:#f8fafc;}
    .vbib-item{padding-left:36pt;text-indent:-36pt;margin-bottom:8pt;}
  </style></head><body>${htmlFragment}</body></html>`;

  const plain = plainTextFallback || htmlFragment.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  if (navigator.clipboard && window.ClipboardItem) {
    try {
      const item = new window.ClipboardItem({
        'text/html': new Blob([fullHtml], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' })
      });
      await navigator.clipboard.write([item]);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  try {
    const holder = document.createElement('div');
    holder.contentEditable = 'true';
    holder.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;background:#fff;color:#111;';
    holder.innerHTML = htmlFragment;
    document.body.appendChild(holder);
    const range = document.createRange();
    range.selectNodeContents(holder);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('copy');
    sel.removeAllRanges();
    holder.remove();
    return true;
  } catch {
    try {
      await navigator.clipboard.writeText(plain);
      return true;
    } catch {
      return false;
    }
  }
}

// ── Print / Save as PDF via Hidden Iframe (Zero Popup Blockers) ────────────

export function printStudyDocument({ title = 'Study Sheet', subtitle = '', html = '' }) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
  document.body.appendChild(frame);

  const docHtml = `<!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <title>${escapeHtml(title)}</title>
    <style>
      @page { margin: 0.7in; }
      * { box-sizing: border-box; }
      body {
        font-family: 'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        color: #111827;
        background: #ffffff;
        font-size: 11pt;
        line-height: 1.55;
        margin: 0;
      }
      .print-header {
        border-bottom: 2px solid #1e293b;
        padding-bottom: 10px;
        margin-bottom: 18px;
        display: flex;
        justify-content: space-between;
        align-items: baseline;
        gap: 16px;
      }
      .print-title { font-size: 18pt; font-weight: 700; margin: 0; color: #0f172a; }
      .print-sub { font-size: 9.5pt; color: #475569; margin: 0; }
      h1 { font-size: 15pt; margin: 16px 0 8px; color: #0f172a; }
      h2 { font-size: 12.5pt; margin: 14px 0 6px; color: #1e293b; border-bottom: 1px solid #e2e8f0; padding-bottom: 3px; }
      h3 { font-size: 11pt; margin: 10px 0 4px; color: #334155; }
      p { margin: 0 0 10px; }
      ul, ol { margin: 0 0 10px; padding-left: 22px; }
      li { margin-bottom: 4px; }
      blockquote { border-left: 3px solid #64748b; margin: 10px 0; padding: 4px 12px; color: #334155; background: #f8fafc; }
      pre { background: #f8fafc; border: 1px solid #cbd5e1; padding: 10px; border-radius: 6px; font-family: 'JetBrains Mono', Consolas, monospace; font-size: 9.5pt; white-space: pre-wrap; }
      code { font-family: 'JetBrains Mono', Consolas, monospace; font-size: 9.5pt; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; }
      table { width: 100%; border-collapse: collapse; margin: 12px 0; page-break-inside: avoid; }
      th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; }
      th { background: #f1f5f9; font-weight: 700; }
      .vbib-item { padding-left: 36pt; text-indent: -36pt; margin-bottom: 10pt; font-family: Georgia, 'Times New Roman', serif; }
      .vmath-inline { font-family: Georgia, 'Cambria Math', serif; font-style: italic; }
      .vmath-block { font-family: Georgia, 'Cambria Math', serif; text-align: center; margin: 12px 0; font-size: 13pt; }
      .vmath-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 2px; font-size: 0.9em; }
      .vmath-num { border-bottom: 1px solid currentColor; padding: 0 3px; line-height: 1.15; }
      .vmath-den { padding: 0 3px; line-height: 1.15; }
      .vmath-sqrt { display: inline-flex; align-items: baseline; }
      .vmath-rad-body { border-top: 1px solid currentColor; padding: 0 2px; }
      .vmath-rm, .vmath-op { font-style: normal; }
      .vmath-matrix { display: inline-flex; align-items: center; vertical-align: middle; }
      .vmath-matrix table { width: auto; margin: 0 2px; border: none; }
      .vmath-matrix td { border: none; padding: 2px 6px; text-align: center; }
    </style>
  </head>
  <body>
    <header class="print-header">
      <h1 class="print-title">${escapeHtml(title)}</h1>
      <p class="print-sub">${escapeHtml(subtitle || new Date().toLocaleDateString())}</p>
    </header>
    <main>${html}</main>
  </body>
  </html>`;

  const win = frame.contentWindow;
  if (!win) {
    frame.remove();
    return false;
  }
  win.document.open();
  win.document.write(docHtml);
  win.document.close();

  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch (err) {
      console.warn('[StudyExportService] Print failed:', err);
    } finally {
      setTimeout(() => frame.remove(), 1200);
    }
  }, 160);
  return true;
}

// ── Shared VaultOS Study Suite + Light Paper Mode Styles ───────────────────

export function injectStudyCommonStyles() {
  if (document.getElementById(STUDY_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STUDY_STYLE_ID;
  style.textContent = `
    .vstudy-root {
      --st-bg: var(--vault-bg-primary, #0b0b12);
      --st-sidebar: var(--vault-bg-secondary, #10101a);
      --st-surface: var(--vault-surface-raised, rgba(255, 255, 255, 0.04));
      --st-surface-2: var(--vault-surface-hover, rgba(255, 255, 255, 0.07));
      --st-border: var(--vault-border-subtle, rgba(255, 255, 255, 0.09));
      --st-border-strong: var(--vault-border-default, rgba(255, 255, 255, 0.16));
      --st-text: var(--vault-text-primary, #f4f4f7);
      --st-text-2: var(--vault-text-secondary, #a1a1aa);
      --st-text-muted: var(--vault-text-muted, #71717a);
      --st-accent: var(--vault-accent-primary, #8b5cf6);
      --st-accent-soft: var(--vault-accent-soft, rgba(139, 92, 246, 0.18));
      --st-accent-border: var(--vault-accent-border, rgba(139, 92, 246, 0.45));
      --st-ok: #10b981;
      --st-ok-bg: rgba(16, 185, 129, 0.14);
      --st-warn: #f59e0b;
      --st-warn-bg: rgba(245, 158, 11, 0.15);
      --st-bad: #ef4444;
      --st-bad-bg: rgba(239, 68, 68, 0.15);
      --st-info: #0ea5e9;
      --st-info-bg: rgba(14, 165, 233, 0.15);
      --st-input-bg: rgba(0, 0, 0, 0.24);
      --st-font-display: 'Plus Jakarta Sans', var(--vault-font-sans, system-ui, sans-serif);
      --st-font-body: 'DM Sans', var(--vault-font-sans, system-ui, sans-serif);
      --st-font-mono: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace;

      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      background: var(--st-bg);
      color: var(--st-text);
      font-family: var(--st-font-body);
      font-size: 13.5px;
      line-height: 1.5;
      overflow: hidden;
      position: relative;
    }

    .vstudy-root.is-paper {
      --st-bg: #faf8f3;
      --st-sidebar: #f3efe6;
      --st-surface: #ffffff;
      --st-surface-2: #f1ece0;
      --st-border: #e5e0d5;
      --st-border-strong: #cfc7b8;
      --st-text: #1e293b;
      --st-text-2: #475569;
      --st-text-muted: #64748b;
      --st-accent: #5b21b6;
      --st-accent-soft: rgba(91, 33, 182, 0.1);
      --st-accent-border: rgba(91, 33, 182, 0.35);
      --st-ok: #047857;
      --st-ok-bg: rgba(4, 120, 87, 0.11);
      --st-warn: #b45309;
      --st-warn-bg: rgba(180, 83, 9, 0.12);
      --st-bad: #b91c1c;
      --st-bad-bg: rgba(185, 28, 28, 0.11);
      --st-info: #0369a1;
      --st-info-bg: rgba(3, 105, 161, 0.11);
      --st-input-bg: #ffffff;
      color-scheme: light;
    }

    .vstudy-root * { box-sizing: border-box; }

    .vstudy-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 14px;
      background: var(--st-sidebar);
      border-bottom: 1px solid var(--st-border);
      flex-shrink: 0;
      flex-wrap: wrap;
    }

    .vstudy-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }

    .vstudy-title {
      font-family: var(--st-font-display);
      font-size: 15px;
      font-weight: 700;
      letter-spacing: -0.02em;
      color: var(--st-text);
      margin: 0;
      white-space: nowrap;
    }

    .vstudy-tabs {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      background: var(--st-input-bg);
      border: 1px solid var(--st-border);
      padding: 3px;
      border-radius: 9px;
    }

    .vstudy-tab {
      border: none;
      background: transparent;
      color: var(--st-text-2);
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      padding: 5px 11px;
      border-radius: 6px;
      cursor: pointer;
      transition: background 140ms ease, color 140ms ease;
      white-space: nowrap;
    }

    .vstudy-tab:hover { color: var(--st-text); }
    .vstudy-tab.is-active {
      background: var(--st-accent);
      color: #ffffff;
    }

    .vstudy-actions {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }

    .vstudy-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 8px;
      border: 1px solid var(--st-border-strong);
      background: var(--st-surface);
      color: var(--st-text);
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background 140ms ease, border-color 140ms ease, transform 100ms ease;
      white-space: nowrap;
    }
    .vstudy-btn:hover { background: var(--st-surface-2); border-color: var(--st-accent-border); }
    .vstudy-btn:active { transform: scale(0.98); }
    .vstudy-btn--primary {
      background: var(--st-accent);
      border-color: var(--st-accent);
      color: #ffffff;
    }
    .vstudy-btn--primary:hover { filter: brightness(1.08); background: var(--st-accent); }
    .vstudy-btn--paper.is-on {
      background: #fef3c7;
      border-color: #d97706;
      color: #78350f;
    }
    .vstudy-btn--danger {
      color: var(--st-bad);
      border-color: rgba(239, 68, 68, 0.35);
    }

    .vstudy-input, .vstudy-select, .vstudy-textarea {
      width: 100%;
      padding: 8px 10px;
      border-radius: 8px;
      border: 1px solid var(--st-border-strong);
      background: var(--st-input-bg);
      color: var(--st-text);
      font-family: inherit;
      font-size: 13px;
      outline: none;
      transition: border-color 140ms ease;
    }
    .vstudy-input:focus, .vstudy-select:focus, .vstudy-textarea:focus {
      border-color: var(--st-accent);
    }

    .vstudy-card {
      background: var(--st-surface);
      border: 1px solid var(--st-border);
      border-radius: 12px;
      padding: 14px;
    }

    .vstudy-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.03em;
      padding: 3px 8px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .vstudy-badge--ok { background: var(--st-ok-bg); color: var(--st-ok); }
    .vstudy-badge--warn { background: var(--st-warn-bg); color: var(--st-warn); }
    .vstudy-badge--bad { background: var(--st-bad-bg); color: var(--st-bad); }
    .vstudy-badge--info { background: var(--st-info-bg); color: var(--st-info); }

    .vstudy-toast {
      position: absolute;
      bottom: 14px;
      right: 14px;
      z-index: 40;
      padding: 8px 13px;
      border-radius: 9px;
      background: var(--st-text);
      color: var(--st-bg);
      font-size: 12px;
      font-weight: 600;
      box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
      pointer-events: none;
      animation: vstudy-fade 150ms ease;
    }
    @keyframes vstudy-fade {
      from { opacity: 0; transform: translateY(6px); }
      to { opacity: 1; transform: translateY(0); }
    }

    /* Rendered Markdown & Client-Side LaTeX Math */
    .vmd-preview {
      color: var(--st-text);
      line-height: 1.65;
      font-size: 14px;
      word-break: break-word;
    }
    .vmd-preview h1 { font-family: var(--st-font-display); font-size: 21px; margin: 14px 0 8px; font-weight: 800; letter-spacing: -0.02em; }
    .vmd-preview h2 { font-family: var(--st-font-display); font-size: 17px; margin: 14px 0 6px; font-weight: 700; border-bottom: 1px solid var(--st-border); padding-bottom: 4px; }
    .vmd-preview h3 { font-family: var(--st-font-display); font-size: 14.5px; margin: 12px 0 4px; font-weight: 700; }
    .vmd-preview p { margin: 0 0 10px; }
    .vmd-preview ul, .vmd-preview ol { margin: 0 0 10px; padding-left: 22px; }
    .vmd-preview li { margin-bottom: 4px; }
    .vmd-preview li.vmd-task { list-style: none; margin-left: -18px; }
    .vmd-preview blockquote {
      margin: 10px 0;
      padding: 8px 12px;
      border-left: 3px solid var(--st-accent);
      background: var(--st-surface);
      color: var(--st-text-2);
      border-radius: 0 8px 8px 0;
    }
    .vmd-preview pre.vmd-pre {
      background: var(--st-input-bg);
      border: 1px solid var(--st-border);
      padding: 10px 12px;
      border-radius: 8px;
      overflow-x: auto;
      font-family: var(--st-font-mono);
      font-size: 12px;
      line-height: 1.5;
    }
    .vmd-preview code {
      font-family: var(--st-font-mono);
      font-size: 0.9em;
      background: var(--st-surface-2);
      padding: 1px 5px;
      border-radius: 4px;
    }
    .vmd-preview pre code { background: transparent; padding: 0; }
    .vmd-preview mark { background: rgba(245, 158, 11, 0.28); color: inherit; padding: 0 3px; border-radius: 3px; }
    .vmd-preview hr { border: none; border-top: 1px solid var(--st-border); margin: 14px 0; }
    .vmd-table-wrap { overflow-x: auto; margin: 10px 0; }
    .vmd-preview table { width: 100%; border-collapse: collapse; font-size: 13px; }
    .vmd-preview th, .vmd-preview td { border: 1px solid var(--st-border-strong); padding: 7px 10px; text-align: left; vertical-align: top; }
    .vmd-preview th { background: var(--st-surface-2); font-weight: 700; }

    .vmath-inline {
      font-family: Georgia, 'Cambria Math', 'Times New Roman', serif;
      font-size: 1.04em;
      padding: 0 2px;
    }
    .vmath-block {
      font-family: Georgia, 'Cambria Math', 'Times New Roman', serif;
      font-size: 1.18em;
      text-align: center;
      padding: 10px 12px;
      margin: 10px 0;
      background: var(--st-surface);
      border: 1px solid var(--st-border);
      border-radius: 9px;
      overflow-x: auto;
    }
    .vmath-var { font-style: italic; }
    .vmath-rm, .vmath-op { font-style: normal; }
    .vmath-op { margin: 0 2px; }
    .vmath-bin { font-style: normal; }
    .vmath-bigop { font-size: 1.35em; vertical-align: middle; font-style: normal; margin: 0 2px; }
    .vmath-frac {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      vertical-align: middle;
      margin: 0 3px;
      font-size: 0.9em;
    }
    .vmath-num { border-bottom: 1.25px solid currentColor; padding: 0 4px 1px; line-height: 1.15; }
    .vmath-den { padding: 1px 4px 0; line-height: 1.15; }
    .vmath-sqrt { display: inline-flex; align-items: baseline; margin: 0 2px; }
    .vmath-rad { font-style: normal; font-size: 1.15em; }
    .vmath-rad-body { border-top: 1.25px solid currentColor; padding: 0 3px; }
    .vmath-root-idx { font-size: 0.7em; margin-right: -3px; }
    .vmath-script { font-size: 0.76em; }
    .vmath-accent { display: inline-flex; flex-direction: column; align-items: center; line-height: 1; }
    .vmath-accent-mark { font-size: 0.7em; line-height: 0.6; font-style: normal; }
    .vmath-matrix { display: inline-flex; align-items: center; vertical-align: middle; }
    .vmath-delim { font-size: 1.8em; font-style: normal; font-weight: 300; line-height: 1; }
    .vmath-matrix table { width: auto; border: none; margin: 0 2px; }
    .vmath-matrix td { border: none; padding: 2px 6px; text-align: center; }

    /* Shared Modal Overlay inside Study Apps */
    .vstudy-modal-bg {
      position: absolute;
      inset: 0;
      background: rgba(5, 5, 10, 0.68);
      backdrop-filter: blur(4px);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 16px;
      z-index: 30;
    }
    .vstudy-modal {
      width: min(480px, 100%);
      max-height: 88%;
      overflow-y: auto;
      background: var(--st-sidebar);
      border: 1px solid var(--st-border-strong);
      border-radius: 14px;
      padding: 18px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.5);
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .vstudy-modal h3 {
      margin: 0;
      font-family: var(--st-font-display);
      font-size: 16px;
      font-weight: 700;
    }
  `;
  document.head.appendChild(style);
}

export function showStudyToast(rootEl, message) {
  if (!rootEl) return;
  rootEl.querySelector('.vstudy-toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'vstudy-toast';
  toast.textContent = message;
  rootEl.appendChild(toast);
  setTimeout(() => toast.remove(), 2200);
}
