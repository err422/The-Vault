import studyDataService from '../../services/StudyDataService.js';
import { escapeHtml } from '../../services/StudyExportService.js';

export function deckMasteryPct(deck) {
  const cards = deck?.cards || [];
  if (cards.length === 0) return 0;
  const total = cards.reduce((acc, c) => acc + Math.max(0, Math.min(4, (Number(c.box) || 1) - 1)), 0);
  return Math.round((total / (cards.length * 4)) * 100);
}

export function shuffleArr(arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function normalizeAnswer(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isFuzzyMatch(guess, expected) {
  const a = normalizeAnswer(guess);
  const b = normalizeAnswer(expected);
  if (!a || !b) return false;
  if (a === b) return true;
  if (b.length >= 6 && (b.includes(a) && a.length >= Math.max(4, b.length * 0.55))) return true;
  // Simple 1-edit distance tolerance for short terms
  if (Math.abs(a.length - b.length) <= 1 && Math.min(a.length, b.length) >= 4) {
    let diffs = 0;
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] !== b[j]) {
        diffs++;
        if (diffs > 1) return false;
        if (a.length > b.length) i++;
        else if (b.length > a.length) j++;
        else { i++; j++; }
      } else { i++; j++; }
    }
    return true;
  }
  return false;
}

export function parseImportedCards(text, delimiterMode = 'auto') {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean);
  const cards = [];
  for (const line of lines) {
    let sep = '\t';
    if (delimiterMode === 'tab') sep = '\t';
    else if (delimiterMode === 'comma') sep = ',';
    else if (delimiterMode === 'semicolon') sep = ';';
    else if (delimiterMode === 'dash') sep = ' - ';
    else {
      if (line.includes('\t')) sep = '\t';
      else if (line.includes(' - ')) sep = ' - ';
      else if (line.includes(';')) sep = ';';
      else if (line.includes(',')) sep = ',';
      else if (line.includes(':')) sep = ':';
      else continue;
    }
    const idx = line.indexOf(sep);
    if (idx === -1) continue;
    const front = line.slice(0, idx).trim().replace(/^["']|["']$/g, '');
    const back = line.slice(idx + sep.length).trim().replace(/^["']|["']$/g, '');
    if (front && back) {
      cards.push({
        id: studyDataService.makeId('card'),
        front: front.slice(0, 500),
        back: back.slice(0, 800),
        box: 1,
        nextReviewAt: 0,
        correct: 0,
        wrong: 0
      });
    }
  }
  return cards;
}

export function buildExportHtml(deck) {
      const rows = (deck.cards || [])
        .map((c, i) => `<tr><td style="width:36px;">${i + 1}</td><td><strong>${escapeHtml(c.front)}</strong></td><td>${escapeHtml(c.back)}</td></tr>`)
        .join('');
      return `<h2>${escapeHtml(deck.title)} (${deck.cards.length} terms)</h2>
        <table><thead><tr><th>#</th><th>Term</th><th>Definition</th></tr></thead><tbody>${rows}</tbody></table>`;
    };
