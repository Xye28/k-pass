// Title case (MLA) and sentence case (APA helper button).

const MINOR = new Set([
  'a', 'an', 'the',
  'and', 'but', 'for', 'nor', 'or', 'so', 'yet',
  'to', 'as', 'about', 'above', 'across', 'after', 'against', 'along', 'among', 'around', 'at',
  'before', 'behind', 'below', 'beneath', 'beside', 'between', 'beyond', 'by', 'down', 'during',
  'except', 'from', 'in', 'inside', 'into', 'like', 'near', 'of', 'off', 'on', 'onto', 'out',
  'outside', 'over', 'past', 'since', 'through', 'throughout', 'till', 'toward', 'towards', 'under',
  'underneath', 'until', 'up', 'upon', 'via', 'with', 'within', 'without', 'per', 'vs', 'v',
]);

const LETTER = /\p{L}/u;
const LATIN = /[A-Za-z]/;

// "iPhone", "NASA", "McDonald": any capital after the first letter means "leave it alone".
function hasInnerCaps(word) {
  const letters = Array.from(word).filter((c) => LETTER.test(c));
  return letters.slice(1).some((c) => c !== c.toLowerCase());
}

function capitalize(word) {
  const i = Array.from(word).findIndex((c) => LETTER.test(c));
  if (i < 0) return word;
  const chars = Array.from(word);
  chars[i] = chars[i].toUpperCase();
  return chars.join('');
}

function core(word) {
  return word.toLowerCase().replace(/[^\p{L}]/gu, '');
}

// Split into segments at colons / dashes so each subtitle starts fresh.
function segments(s) {
  return String(s || '').split(/(:\s+|\s[—–]\s|\?\s+|!\s+)/);
}

function mapWords(seg, fn) {
  const parts = seg.split(/(\s+)/);
  const wordIdx = parts.map((p, i) => (p.trim() ? i : -1)).filter((i) => i >= 0);
  const first = wordIdx[0];
  const last = wordIdx[wordIdx.length - 1];
  return parts.map((p, i) => (p.trim() ? fn(p, i === first, i === last) : p)).join('');
}

function titlePart(part, force) {
  if (!LATIN.test(part) || hasInnerCaps(part)) return part;
  if (!force && MINOR.has(core(part))) return part.toLowerCase();
  return capitalize(part);
}

export function titleCase(s) {
  return segments(s)
    .map((seg, si) => (si % 2 ? seg : mapWords(seg, (word, isFirst, isLast) =>
      word.split('-').map((part, pi) => titlePart(part, pi === 0 ? (isFirst || isLast) : false)).join('-'))))
    .join('');
}

export function sentenceCase(s) {
  return segments(s)
    .map((seg, si) => (si % 2 ? seg : mapWords(seg, (word, isFirst) => {
      if (!LATIN.test(word) || hasInnerCaps(word) || word === 'I') return word;
      return isFirst ? capitalize(word.toLowerCase()) : word.toLowerCase();
    })))
    .join('');
}
