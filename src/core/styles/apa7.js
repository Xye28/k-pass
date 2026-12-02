// APA 7th edition reference list entries and in-text citations.
import { RunBuilder } from '../richtext.js';
import { MONTHS_EN, normalizeDate } from '../dates.js';
import { apaAuthorName, apaEditorName, initials } from '../names.js';
import { titleCase } from '../titlecase.js';
import {
  realAuthors, editionLabel, splitPages, doiUrl, mainTitle, shortTitle, sortableTitle, keyText, KEY_END, KEY_SEP,
} from './shared.js';

const ITALIC_TITLE = new Set(['book', 'webpage', 'video']);
const FULL_DATE = new Set(['webpage', 'news', 'video']);

function authorList(authors) {
  const names = authors.map(apaAuthorName);
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]}, & ${names[1]}`;
  if (names.length <= 20) return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`;
  return `${names.slice(0, 19).join(', ')}, . . . ${names[names.length - 1]}`;
}

function editorList(editors) {
  const names = editors.map(apaEditorName);
  if (names.length <= 2) return names.join(' & ');
  return `${names.slice(0, -1).join(', ')}, & ${names[names.length - 1]}`;
}

function datePart(s) {
  const { year, month, day } = normalizeDate(s.date);
  if (!year) return '(n.d.)';
  if (!FULL_DATE.has(s.type) || !month) return `(${year})`;
  return `(${year}, ${MONTHS_EN[month - 1]}${day ? ` ${day}` : ''})`;
}

function pagesText(pages, withLabel) {
  const p = splitPages(pages);
  if (!p.first) return '';
  const text = p.range ? `${p.first}–${p.last}` : p.first;
  if (!withLabel) return text;
  return `${p.range ? 'pp.' : 'p.'} ${text}`;
}

function titleRuns(s) {
  const b = new RunBuilder();
  const title = mainTitle(s, true);
  if (!title) return b.runs();
  b.add(title, ITALIC_TITLE.has(s.type));
  if (s.isChinese && s.titleTranslation.trim()) b.add(` [${s.titleTranslation.trim()}]`);
  if (s.type === 'book') {
    const ed = editionLabel(s.edition);
    if (ed) b.add(` (${ed})`);
  }
  if (s.type === 'video') b.add(' [Video]');
  return b.runs();
}

// Everything after the title, before the DOI/URL. Each piece ends with a period.
function sourceRuns(s, authorNames) {
  const b = new RunBuilder();
  const container = s.containerTitle.trim();
  const publisher = s.publisher.trim();
  const addPublisher = () => {
    if (publisher && !authorNames.includes(publisher)) b.add(` ${publisher}`).endWith('.');
  };
  switch (s.type) {
    case 'book':
      addPublisher();
      break;
    case 'chapter': {
      if (container) {
        b.add(' In ');
        const editors = realAuthors(s.editors);
        if (editors.length) b.add(`${editorList(editors)} (${editors.length > 1 ? 'Eds.' : 'Ed.'}), `);
        b.add(container, true);
        const inner = [editionLabel(s.edition), pagesText(s.pages, true)].filter(Boolean).join(', ');
        if (inner) b.add(` (${inner})`);
        b.endWith('.');
      }
      addPublisher();
      break;
    }
    case 'journal': {
      const parts = new RunBuilder();
      if (container) parts.add(container, true);
      if (s.volume.trim()) {
        if (!parts.isEmpty()) parts.add(', ');
        parts.add(s.volume.trim(), true);
        if (s.issue.trim()) parts.add(`(${s.issue.trim()})`);
      }
      const pages = pagesText(s.pages, false);
      if (pages) {
        if (!parts.isEmpty()) parts.add(', ');
        parts.add(pages);
      }
      if (!parts.isEmpty()) b.add(' ').addRuns(parts.runs()).endWith('.');
      break;
    }
    case 'news':
      if (container) b.add(' ').add(container, true).endWith('.');
      break;
    default: // webpage, video
      if (container && !authorNames.includes(container)) b.add(` ${container}`).endWith('.');
  }
  return b.runs();
}

function entry(s) {
  const b = new RunBuilder();
  const authors = realAuthors(s.authors);
  const authorNames = authors.filter((a) => a.kind === 'org').map((a) => a.family);
  const title = titleRuns(s);
  if (authors.length) {
    b.add(authorList(authors)).endWith('.');
    b.add(` ${datePart(s)}.`);
    if (title.length) b.add(' ').addRuns(title).endWith('.');
  } else {
    if (title.length) b.addRuns(title).endWith('.').add(' ');
    b.add(`${datePart(s)}.`);
  }
  b.addRuns(sourceRuns(s, authorNames));
  const link = s.doi ? doiUrl(s.doi) : s.url.trim();
  if (link) b.add(` ${link}`);
  return b.runs();
}

function inText(s, page = '') {
  const b = new RunBuilder().add('(');
  const authors = realAuthors(s.authors);
  const year = normalizeDate(s.date).year ? String(normalizeDate(s.date).year) : 'n.d.';
  if (authors.length === 0) {
    // Reference list uses sentence case, but APA puts titles in title case in the text.
    const t = titleCase(shortTitle(mainTitle(s, true))) || 'Untitled';
    if (ITALIC_TITLE.has(s.type)) b.add(t, true).add(`, ${year}`);
    else b.add(`“${t},” ${year}`);
  } else {
    const fam = (a) => a.family;
    if (authors.length === 1) b.add(fam(authors[0]));
    else if (authors.length === 2) b.add(`${fam(authors[0])} & ${fam(authors[1])}`);
    else b.add(`${fam(authors[0])} et al.`);
    b.add(`, ${year}`);
  }
  const p = String(page || '').trim();
  if (p) b.add(/^\d/.test(p) ? `, ${pagesText(p, true)}` : `, ${p}`);
  return b.add(')').runs();
}

// APA: letter by letter, author by author; one-author works before co-authored ones; then year.
function sortKey(s) {
  const authors = realAuthors(s.authors);
  const head = authors.length
    ? authors.map((a) => keyText(`${a.family} ${initials(a.given)}`)).join(KEY_SEP)
    : keyText(sortableTitle(mainTitle(s, true)));
  return `${head}${KEY_END}${String(s.date?.year || 0).padStart(4, '0')}${KEY_END}${keyText(sortableTitle(mainTitle(s, true)))}`;
}

export const apa7 = { id: 'apa7', label: 'APA 7', heading: 'References', entry, inText, sortKey };
