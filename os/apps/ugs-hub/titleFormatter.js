import {
  EXACT_TITLE_OVERRIDES,
  TYPO_FIXES,
  UPPER_ACRONYMS,
  LOWER_CONNECTORS,
  LEXICON,
  MAX_WORD_LEN,
  NON_IO_WORDS,
  PREFERRED_CONNECTORS,
} from './lexicon.js';

function segmentConcatenatedWord(token) {
  const lower = token.toLowerCase();
  if (lower.length <= 3 || LEXICON.has(lower)) return [lower];

  const n = lower.length;
  // dp[i] = { score, prev } where lower score is better
  const dp = new Array(n + 1);
  dp[0] = { score: 0, prev: -1, known: true };

  for (let i = 1; i <= n; i++) {
    let best = { score: Infinity, prev: 0, known: false };
    const startMin = Math.max(0, i - MAX_WORD_LEN);
    for (let j = startMin; j < i; j++) {
      const sub = lower.slice(j, i);
      const len = i - j;
      if (LEXICON.has(sub)) {
        let wordCost;
        if (len === 1) wordCost = sub === 'a' ? 3.2 : 6.0;
        else if (PREFERRED_CONNECTORS.has(sub)) wordCost = len === 2 ? 1.15 : 0.72;
        else if (len === 2) wordCost = 1.9;
        else wordCost = 1.0 - Math.min(0.45, len * 0.04);
        const cand = dp[j].score + wordCost;
        if (cand < best.score) {
          best = { score: cand, prev: j, known: true };
        }
      }
    }
    // Allow absorbing an unknown chunk (proper noun / brand name) instead of fracturing it into letters
    for (let j = Math.max(0, i - 14); j < i; j++) {
      const len = i - j;
      if (len < 2) continue;
      const cand = dp[j].score + 3.6 + len * 0.42;
      if (cand < best.score) {
        best = { score: cand, prev: j, known: false };
      }
    }
    if (!Number.isFinite(best.score)) {
      best = { score: dp[i - 1].score + 7, prev: i - 1, known: false };
    }
    dp[i] = best;
  }

  // Reconstruct segments and merge adjacent unknown fragments
  const rawParts = [];
  let cur = n;
  while (cur > 0) {
    const step = dp[cur];
    rawParts.push({ text: lower.slice(step.prev, cur), known: step.known });
    cur = step.prev;
  }
  rawParts.reverse();

  const merged = [];
  for (const part of rawParts) {
    if (merged.length > 0 && !part.known && !merged[merged.length - 1].known) {
      merged[merged.length - 1].text += part.text;
    } else {
      merged.push({ ...part });
    }
  }

  // Trailing `.io` game suffix check (only when the last segment isn't a real -io word like mario/studio)
  if (lower.endsWith('io') && lower.length >= 6) {
    const lastSeg = merged[merged.length - 1];
    if (!lastSeg || (!NON_IO_WORDS.has(lastSeg.text) && !lastSeg.known)) {
      const stem = lower.slice(0, -2);
      if (!stem.endsWith('t') && !stem.endsWith('c') && !stem.endsWith('n') && !stem.endsWith('s')) {
        const stemParts = segmentConcatenatedWord(stem);
        if (stemParts.length > 0) {
          stemParts[stemParts.length - 1] = stemParts[stemParts.length - 1] + '.io';
          return stemParts;
        }
      }
    }
  }

  // If almost nothing matched dictionary words, keep the original token intact
  const knownChars = merged.reduce((sum, p) => sum + (p.known && p.text.length >= 2 ? p.text.length : 0), 0);
  if (knownChars < n * 0.45) {
    return [lower];
  }

  return merged.map((p) => p.text);
}

function formatSingleWord(word, isFirst) {
  if (!word) return '';
  if (word.endsWith('.io') && word.length > 3) {
    const base = word.slice(0, -3);
    return base.charAt(0).toUpperCase() + base.slice(1) + '.io';
  }
  const lower = word.toLowerCase();
  if (/^\d+(st|nd|rd|th)$/i.test(lower)) return lower;
  if (/^v\d+(\.\d+)*$/i.test(lower)) return lower;
  if (/^\d+[a-z]?$/i.test(lower) && UPPER_ACRONYMS.has(lower)) return lower.toUpperCase();
  if (UPPER_ACRONYMS.has(lower)) return lower.toUpperCase();
  if (lower === 'vs') return 'vs.';
  if (!isFirst && LOWER_CONNECTORS.has(lower)) return lower;
  if (lower === 'papas') return "Papa's";
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function formatUgsTitle(rawFile) {
  let base = String(rawFile || '').trim();
  base = base.replace(/\.html?$/i, '');
  if (/^cl/i.test(base) && base.length > 2) {
    base = base.slice(2);
  }
  base = base.trim();
  if (!base) return String(rawFile || 'Untitled Game');

  const compactKey = base.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (EXACT_TITLE_OVERRIDES[compactKey]) {
    return EXACT_TITLE_OVERRIDES[compactKey];
  }

  for (const [pattern, replacement] of TYPO_FIXES) {
    base = base.replace(pattern, replacement);
  }

  // Preserve parenthetical suffixes like (v10) or (ALT)
  let suffix = '';
  const parenMatch = base.match(/\s*(\([^)]{1,24}\))\s*$/);
  if (parenMatch) {
    suffix = ' ' + parenMatch[1];
    base = base.slice(0, parenMatch.index).trim();
  }

  // Split camelCase, underscores, hyphens, and number boundaries while preserving 2D/3D/1v1/1on1/x3m/ordinals
  let spaced = base
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/\b(2d|3d|4d|n64|ps1|ps2|ww2|1v1|1on1|x3m)\b/gi, (m) => ` ${m} `)
    .replace(/(2d|3d)/gi, ' $1 ')
    .replace(/(\d+)(st|nd|rd|th)(?=[a-z]|$)/gi, ' $1$2 ')
    .replace(/([a-z])(\d)/gi, (m, a, b) => {
      if ((a === 'n' && b === '6') || (a === 'v' || a === 'V')) return a + b;
      return `${a} ${b}`;
    })
    .replace(/(\d)([a-z])/gi, (m, a, b, offset, str) => {
      const rest = str.slice(offset).toLowerCase();
      if (/^(2d|3d|4d|1v1|1on1|\d+(?:st|nd|rd|th)(?:\s|$)|\d+in1(?:\s|$))/.test(rest)) return a + b;
      return `${a} ${b}`;
    })
    .replace(/\s+/g, ' ')
    .trim();

  const rawTokens = spaced.split(' ').filter(Boolean);
  const finalWords = [];

  for (const tok of rawTokens) {
    // Only run dictionary segmentation on purely lowercase alphabetical runs of 5+ chars
    if (/^[a-z]{5,}$/.test(tok) && !UPPER_ACRONYMS.has(tok)) {
      const parts = segmentConcatenatedWord(tok);
      for (const p of parts) finalWords.push(p);
    } else {
      finalWords.push(tok);
    }
  }

  // Handle trailing `ALT` cleanly as `(Alt)`
  if (finalWords.length > 1 && finalWords[finalWords.length - 1].toLowerCase() === 'alt') {
    finalWords.pop();
    suffix = ' (Alt)' + suffix;
  }

  const formatted = finalWords
    .map((w, idx) => formatSingleWord(w, idx === 0))
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();

  return (formatted || base) + suffix;
}

// ---------------------------------------------------------------------------
// 2. Storage, Helpers & Safe Game Loader
// ---------------------------------------------------------------------------

