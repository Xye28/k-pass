// Small helpers shared by the citation styles.
import { isBlankAuthor } from '../names.js';

export function realAuthors(list) {
  return (list || []).filter((a) => !isBlankAuthor(a));
}

export function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
}

export function editionLabel(edition) {
  const e = String(edition || '').trim();
  if (!e) return '';
  if (/^\d+$/.test(e)) return Number(e) === 1 ? '' : `${ordinal(Number(e))} ed.`;
  const m = e.match(/^(\d+)(st|nd|rd|th)?\b/i);
  if (m && Number(m[1]) === 1) return '';
  if (/\bed\.?$/i.test(e)) return e.replace(/\bed$/i, 'ed.');
  return `${e} ed.`;
}

export function splitPages(pages) {
  const p = String(pages || '').trim();
  const m = p.match(/^(\w+)\s*[-–—]+\s*(\w+)$/);
  return m ? { first: m[1], last: m[2], range: true } : { first: p, last: '', range: false };
}

export function doiUrl(doi) {
  return doi ? `https://doi.org/${doi}` : '';
}

// Title text used in the citation (Chinese sources may use pinyin in APA).
export function mainTitle(s, preferRomanized) {
  const t = preferRomanized && s.isChinese && s.titleRomanized ? s.titleRomanized : s.title;
  return String(t || '').trim();
}

const SHORT_STOP = new Set(['of', 'on', 'in', 'for', 'and', 'or', 'but', 'nor', 'with', 'to', 'from', 'by',
  'about', 'at', 'as', 'into', 'over', 'under', 'between', 'through', 'during', 'without', 'within', 'vs',
  'versus', 'toward', 'towards', 'upon', 'among', 'against', 'after', 'before', 'since', 'until']);
const ARTICLES = new Set(['a', 'an', 'the']);
const bare = (w) => w.toLowerCase().replace(/[^\p{L}]/gu, '');

// Short title for an in-text citation: drop the subtitle; if still long, keep the
// opening phrase (up to the first preposition/conjunction, at most four words).
export function shortTitle(t) {
  const main = String(t || '').split(/:\s/)[0].trim();
  const words = main.split(/\s+/).filter(Boolean);
  if (words.length <= 5) return main;
  let cut = words.length;
  for (let i = 2; i < words.length; i++) {
    if (SHORT_STOP.has(bare(words[i]))) { cut = i; break; }
  }
  const out = words.slice(0, Math.min(cut, 4));
  while (out.length > 1 && (ARTICLES.has(bare(out[out.length - 1])) || SHORT_STOP.has(bare(out[out.length - 1])))) out.pop();
  return out.join(' ');
}

export function sortableTitle(t) {
  return String(t || '').toLowerCase().replace(/^[\s"“'‘(\[]+/, '').replace(/^(the|an|a)\s+/, '');
}

// Sort keys are compared with plain < (not localeCompare, which ignores separators).
// \u0001 ends an author list, \u0002 separates authors: "nothing precedes something".
export const KEY_END = '\u0001';
export const KEY_SEP = '\u0002';

export function keyText(s) {
  return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
