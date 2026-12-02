// DOI lookup through the free Crossref REST API.
import { fetchJson, stripTags } from './http.js';
import { createSource, normalizeDoi } from '../core/models.js';
import { fixCase, hasCJK } from '../core/names.js';

const TYPE_MAP = {
  'journal-article': 'journal', book: 'book', monograph: 'book', 'edited-book': 'book',
  'reference-book': 'book', 'book-chapter': 'chapter', 'book-section': 'chapter', 'book-part': 'chapter',
};

const first = (v) => (Array.isArray(v) ? String(v[0] ?? '') : typeof v === 'string' ? v : '');
const list = (v) => (Array.isArray(v) ? v : []);

function toAuthor(a) {
  if (a && !a.family && a.name) return { kind: 'org', family: stripTags(a.name), given: '', original: '' };
  return { kind: 'person', family: fixCase(stripTags(a?.family)), given: fixCase(stripTags(a?.given)), original: '' };
}

export function parseCrossref(json) {
  const m = json?.message ?? json ?? {};
  const parts = list(m.issued?.['date-parts'] ?? m.published?.['date-parts'])[0] || [];
  const title = stripTags(first(m.title));
  return {
    type: TYPE_MAP[m.type] || 'journal',
    title,
    isChinese: hasCJK(title),
    containerTitle: stripTags(first(m['container-title'])),
    authors: list(m.author).map(toAuthor).filter((a) => a.family),
    editors: list(m.editor).map(toAuthor).filter((a) => a.family),
    date: { year: parts[0] ?? null, month: parts[1] ?? null, day: parts[2] ?? null },
    volume: String(m.volume ?? ''),
    issue: String(m.issue ?? ''),
    pages: String(m.page ?? ''),
    publisher: stripTags(m.publisher),
    doi: normalizeDoi(m.DOI) || '',
  };
}

export async function lookupDoi(input, opts = {}) {
  const doi = normalizeDoi(input);
  if (!doi) return { ok: false, error: 'invalidId' };
  const res = await fetchJson(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, opts);
  if (!res.ok) return res;
  try {
    return { ok: true, source: createSource({ ...parseCrossref(res.data), doi }) };
  } catch {
    return { ok: false, error: 'bad' };
  }
}
