// MLA 9th edition works-cited entries and in-text citations.
import { RunBuilder } from '../richtext.js';
import { MLA_MONTHS, normalizeDate } from '../dates.js';
import { mlaFirstAuthorName, mlaOtherAuthorName } from '../names.js';
import { titleCase } from '../titlecase.js';
import {
  realAuthors, editionLabel, splitPages, doiUrl, mainTitle, shortTitle, sortableTitle, keyText, KEY_END, KEY_SEP,
} from './shared.js';

const ITALIC_TITLE = new Set(['book']);

function authorHead(authors, isChinese) {
  if (authors.length === 1) return mlaFirstAuthorName(authors[0], isChinese);
  if (authors.length === 2) {
    return `${mlaFirstAuthorName(authors[0], isChinese)}, and ${mlaOtherAuthorName(authors[1], isChinese)}`;
  }
  return `${mlaFirstAuthorName(authors[0], isChinese)}, et al.`;
}

function peopleList(list, isChinese) {
  const names = list.map((a) => mlaOtherAuthorName(a, isChinese));
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]} et al.`;
}

export function mlaDate(date) {
  const d = normalizeDate(date);
  if (!d.year) return '';
  if (!d.month) return String(d.year);
  const m = MLA_MONTHS[d.month - 1];
  return d.day ? `${d.day} ${m} ${d.year}` : `${m} ${d.year}`;
}

export function mlaPages(pages) {
  const p = splitPages(pages);
  if (!p.first) return '';
  if (!p.range) return `p. ${p.first}`;
  let last = p.last;
  if (/^\d+$/.test(p.first) && /^\d+$/.test(last) && Number(p.first) >= 100 && p.first.length === last.length) {
    let k = 2;
    while (k < last.length && p.first.slice(0, last.length - k) !== last.slice(0, last.length - k)) k++;
    last = last.slice(-k);
  }
  return `pp. ${p.first}-${last}`;
}

function cleanUrl(url) {
  return String(url || '').trim().replace(/^https?:\/\//i, '');
}

function fmtTitle(s) {
  const t = mainTitle(s, false);
  return s.isChinese ? t : titleCase(t);
}

function titleRuns(s) {
  const b = new RunBuilder();
  const t = fmtTitle(s);
  const translation = s.isChinese ? s.titleTranslation.trim() : '';
  if (!t) return b.runs();
  if (ITALIC_TITLE.has(s.type)) {
    b.add(t, true);
    if (translation) b.add(` [${translation}]`);
    b.endWith('.');
  } else if (translation) {
    b.add(`“${t}” [${translation}].`);
  } else {
    b.add(`“${t}`).endWith('.').add('”');
  }
  return b.runs();
}

// Container elements, in MLA order; each element is a list of runs.
function elements(s, authors) {
  const out = [];
  const text = (t) => (t ? [{ text: t, italic: false }] : null);
  const italic = (t) => (t ? [{ text: t, italic: true }] : null);
  const container = s.containerTitle.trim();
  const containerRuns = italic(s.isChinese ? container : titleCase(container));
  const link = s.doi ? doiUrl(s.doi) : cleanUrl(s.url);
  switch (s.type) {
    case 'book':
      out.push(text(editionLabel(s.edition)), text(s.publisher.trim()), text(mlaDate(s.date)), text(link));
      break;
    case 'chapter': {
      const editors = realAuthors(s.editors);
      out.push(containerRuns,
        text(editors.length ? `edited by ${peopleList(editors, s.isChinese)}` : ''),
        text(editionLabel(s.edition)), text(s.publisher.trim()), text(mlaDate(s.date)),
        text(mlaPages(s.pages)), text(s.doi ? doiUrl(s.doi) : ''));
      break;
    }
    case 'journal':
      out.push(containerRuns,
        text(s.volume.trim() ? `vol. ${s.volume.trim()}` : ''),
        text(s.issue.trim() ? `no. ${s.issue.trim()}` : ''),
        text(mlaDate(s.date)), text(mlaPages(s.pages)), text(link));
      break;
    case 'video':
      out.push(containerRuns,
        text(authors.length ? `uploaded by ${peopleList(authors, s.isChinese)}` : ''),
        text(mlaDate(s.date)), text(link));
      break;
    default: // webpage, news
      out.push(containerRuns, text(mlaDate(s.date)), text(link));
  }
  return out.filter(Boolean);
}

// MLA: when an organization is both author and website/publisher, skip the author element.
function citedAuthors(s) {
  const authors = realAuthors(s.authors);
  const container = s.containerTitle.trim().toLowerCase();
  if (authors.length === 1 && authors[0].kind === 'org' && container && authors[0].family.trim().toLowerCase() === container) return [];
  return authors;
}

function entry(s) {
  const b = new RunBuilder();
  const authors = citedAuthors(s);
  if (authors.length && s.type !== 'video') b.add(authorHead(authors, s.isChinese)).endWith('.');
  const title = titleRuns(s);
  if (title.length) {
    if (!b.isEmpty()) b.add(' ');
    b.addRuns(title);
  }
  const els = elements(s, authors);
  if (els.length) {
    if (!b.isEmpty()) b.add(' ');
    els.forEach((runs, i) => {
      if (i) b.add(', ');
      b.addRuns(runs);
    });
    b.endWith('.');
  }
  const acc = mlaDate(s.accessed);
  if (acc) b.add(` Accessed ${acc}.`);
  return b.runs();
}

function inText(s, page = '') {
  const b = new RunBuilder().add('(');
  const authors = citedAuthors(s);
  if (authors.length === 0 || s.type === 'video') {
    const t = shortTitle(fmtTitle(s)) || 'Untitled';
    if (ITALIC_TITLE.has(s.type)) b.add(t, true);
    else b.add(`“${t}”`);
  } else if (authors.length === 1) b.add(authors[0].family);
  else if (authors.length === 2) b.add(`${authors[0].family} and ${authors[1].family}`);
  else b.add(`${authors[0].family} et al.`);
  const p = String(page || '').trim().replace(/[–—]/g, '-');
  if (p) b.add(` ${p}`);
  return b.add(')').runs();
}

// MLA: by author (family, then given), then by title.
function sortKey(s) {
  const authors = citedAuthors(s);
  const title = keyText(sortableTitle(mainTitle(s, false)));
  const head = authors.length && s.type !== 'video'
    ? authors.map((a) => keyText(`${a.family} ${a.given}`)).join(KEY_SEP)
    : title;
  return `${head}${KEY_END}${title}`;
}

export const mla9 = { id: 'mla9', label: 'MLA 9', heading: 'Works Cited', entry, inText, sortKey };
