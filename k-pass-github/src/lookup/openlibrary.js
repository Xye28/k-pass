// ISBN lookup through the free Open Library Books API.
import { fetchJson } from './http.js';
import { createSource, normalizeIsbn } from '../core/models.js';
import { parseNameString, hasCJK } from '../core/names.js';
import { parseDate } from '../core/dates.js';

export function parseOpenLibrary(json, isbn) {
  const book = json?.[`ISBN:${isbn}`];
  if (!book || typeof book !== 'object') return null;
  const title = [book.title, book.subtitle].filter(Boolean).join(': ');
  return {
    type: 'book',
    title,
    isChinese: hasCJK(title),
    authors: (Array.isArray(book.authors) ? book.authors : []).map((a) => parseNameString(a?.name)).filter((a) => a.family),
    publisher: String(book.publishers?.[0]?.name ?? ''),
    date: parseDate(book.publish_date),
  };
}

export async function lookupIsbn(input, opts = {}) {
  const isbn = normalizeIsbn(input);
  if (!isbn) return { ok: false, error: 'invalidId' };
  const res = await fetchJson(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`, opts);
  if (!res.ok) return res;
  const parsed = parseOpenLibrary(res.data, isbn);
  if (!parsed) return { ok: false, error: 'notFound' };
  return { ok: true, source: createSource(parsed) };
}
