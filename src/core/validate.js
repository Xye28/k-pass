// Teaching mode: point out missing or suspicious information before it reaches the citation.
import { realAuthors } from './styles/shared.js';
import { hasCJK } from './names.js';
import { isValidDate } from './dates.js';

const ONLINE = new Set(['webpage', 'news', 'video']);

export function checkSource(s, styleId) {
  const issues = [];
  const add = (field, level, key) => issues.push({ field, level, key });
  const str = (v) => String(v ?? '').trim();
  const authors = realAuthors(s.authors);

  if (!str(s.title)) add('title', 'warn', 'issue.noTitle');
  if (authors.length === 0) add('authors', 'info', 'issue.noAuthor');
  for (const field of ['date', 'accessed']) {
    if (!isValidDate(s[field])) add(field, 'warn', 'issue.badDate');
  }
  if (styleId === 'apa7' && !s.date?.year) add('date', 'info', 'issue.noDateApa');
  if (s.type === 'journal' && !str(s.volume)) add('volume', 'warn', 'issue.noVolume');
  if (ONLINE.has(s.type) && !str(s.url)) add('url', 'warn', 'issue.noUrl');
  if (styleId === 'apa7' && !s.isChinese) {
    const capitalised = str(s.title).split(/\s+/).filter((w) => /^[A-Z][a-z]/.test(w));
    if (capitalised.length >= 3) add('title', 'info', 'issue.apaSentenceCase');
  }
  if (s.isChinese && styleId === 'apa7' && !str(s.titleRomanized)) add('titleRomanized', 'warn', 'issue.needPinyin');
  if (s.isChinese && authors.some((a) => a.kind === 'person' && (hasCJK(a.family) || hasCJK(a.given)))) {
    add('authors', 'warn', 'issue.needAuthorPinyin');
  }
  return issues;
}
