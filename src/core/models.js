// The Source data model and identifier helpers (DOI, ISBN).
import { normalizeDate } from './dates.js';

export const SOURCE_TYPES = ['book', 'chapter', 'journal', 'webpage', 'news', 'video'];

export const FIELDS_BY_TYPE = {
  book: ['authors', 'title', 'edition', 'publisher', 'date', 'doi', 'url'],
  chapter: ['authors', 'title', 'editors', 'containerTitle', 'edition', 'pages', 'publisher', 'date', 'doi'],
  journal: ['authors', 'title', 'containerTitle', 'volume', 'issue', 'pages', 'date', 'doi', 'url'],
  webpage: ['authors', 'title', 'containerTitle', 'date', 'url', 'accessed'],
  news: ['authors', 'title', 'containerTitle', 'date', 'url'],
  video: ['authors', 'title', 'containerTitle', 'date', 'url'],
};

const STRING_KEYS = ['title', 'titleRomanized', 'titleTranslation', 'containerTitle', 'publisher',
  'edition', 'volume', 'issue', 'pages', 'url', 'doi'];

function newId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function cleanDate(d) {
  return normalizeDate(d);
}

function cleanAuthor(a) {
  return {
    kind: a?.kind === 'org' ? 'org' : 'person',
    family: String(a?.family ?? ''),
    given: String(a?.given ?? ''),
    original: String(a?.original ?? ''),
  };
}

export function createSource(partial = {}) {
  const s = {
    id: partial.id || newId(),
    type: SOURCE_TYPES.includes(partial.type) ? partial.type : 'webpage',
    isChinese: Boolean(partial.isChinese),
    authors: (partial.authors || []).map(cleanAuthor),
    editors: (partial.editors || []).map(cleanAuthor),
    date: cleanDate(partial.date),
    accessed: cleanDate(partial.accessed),
    createdAt: typeof partial.createdAt === 'number' ? partial.createdAt : Date.now(),
  };
  for (const k of STRING_KEYS) s[k] = String(partial[k] ?? '');
  return s;
}

export function normalizeDoi(input) {
  const s = String(input || '').trim()
    .replace(/^doi:\s*/i, '')
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .trim();
  return /^10\.\d{4,9}\/\S+$/.test(s) ? s : null;
}

function isbn10ok(s) {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const c = s[i];
    const v = c === 'X' ? (i === 9 ? 10 : NaN) : Number(c);
    if (Number.isNaN(v)) return false;
    sum += v * (10 - i);
  }
  return sum % 11 === 0;
}

function isbn13ok(s) {
  if (!/^\d{13}$/.test(s)) return false;
  let sum = 0;
  for (let i = 0; i < 13; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
  return sum % 10 === 0;
}

export function normalizeIsbn(input) {
  const s = String(input || '').toUpperCase().replace(/^ISBN(-1[03])?:?\s*/, '').replace(/[\s-]/g, '');
  if (s.length === 10 && isbn10ok(s)) return s;
  if (s.length === 13 && isbn13ok(s)) return s;
  return null;
}

export function detectIdentifier(input) {
  const s = String(input || '').trim();
  const doi = normalizeDoi(s);
  if (doi) return { kind: 'doi', value: doi };
  const isbn = normalizeIsbn(s);
  if (isbn) return { kind: 'isbn', value: isbn };
  if (/^https?:\/\/\S+$/i.test(s)) return { kind: 'url', value: s };
  return { kind: null, value: '' };
}
