import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apa7 } from '../../src/core/styles/apa7.js';
import { toPlain, toHtml } from '../../src/core/richtext.js';
import * as F from './fixtures.js';

const plain = (s) => toPlain(apa7.entry(s));
const html = (s) => toHtml(apa7.entry(s));
const cite = (s, page) => toPlain(apa7.inText(s, page));

test('metadata', () => {
  assert.equal(apa7.id, 'apa7');
  assert.equal(apa7.heading, 'References');
});
test('book', () => {
  assert.equal(plain(F.book), 'Smith, J. A. (2020). The art of citation (2nd ed.). Oxford University Press.');
  assert.ok(html(F.book).includes('<i>The art of citation</i>'));
});
test('journal uses DOI, en dash and italic volume', () => {
  assert.equal(plain(F.journal), 'Smith, J., & Lee, M.-A. (2019). Learning to cite. Journal of Writing, 12(3), 45–67. https://doi.org/10.1234/jw.2019.003');
  assert.ok(html(F.journal).includes('<i>Journal of Writing</i>, <i>12</i>(3)'));
});
test('chapter', () =>
  assert.equal(plain(F.chapter), 'Smith, J. (2018). Citing in context. In M. Lee & K. Park (Eds.), Handbook of writing (pp. 10–25). Academic Press.'));
test('chapter with one editor uses (Ed.)', () =>
  assert.ok(plain({ ...F.chapter, editors: [F.chapter.editors[0]] }).includes('In M. Lee (Ed.), ')));
test('webpage', () =>
  assert.equal(plain(F.webpage), 'Smith, J. (2023, March 5). How to cite a website. Cite Guide. https://example.com/cite'));
test('webpage without author moves title forward', () =>
  assert.equal(plain(F.webpageNoAuthor), 'How to cite a website. (2023, March 5). Cite Guide. https://example.com/cite'));
test('webpage omits site name when same as author', () =>
  assert.equal(plain({ ...F.video, type: 'webpage', containerTitle: 'Crash Course', url: '' }),
    'Crash Course. (2019, July 12). The scientific revolution.'));
test('news', () =>
  assert.equal(plain(F.news), 'Smith, J. (2024, January 2). Schools adopt new rules. The Boston Globe. https://example.com/news'));
test('video', () =>
  assert.equal(plain(F.video), 'Crash Course. (2019, July 12). The scientific revolution [Video]. YouTube. https://www.youtube.com/watch?v=abc'));
test('Chinese book uses pinyin title and bracketed translation', () => {
  assert.equal(plain(F.chineseBook), 'Wang, X. (2012). Shuxue zhi mei [The beauty of mathematics]. Posts & Telecom Press.');
  assert.ok(html(F.chineseBook).includes('<i>Shuxue zhi mei</i> [The beauty of mathematics]'));
});
test('question mark title gets no extra period', () =>
  assert.equal(plain(F.questionBook), 'Lee, M. (2021). Why cite? Academic Press.'));
test('sparse source has no stray punctuation', () => {
  const out = plain(F.sparseWebpage);
  assert.equal(out, 'Untitled page. (n.d.).');
  assert.ok(!/undefined|null|\(\)|, ,|,\./.test(out));
});
test('journal without volume, issue or pages', () =>
  assert.equal(plain({ ...F.questionJournal }), 'Lee, M. (2021). Why cite? Journal of Writing.'));
test('21+ authors: first 19, ellipsis, last', () => {
  const out = plain(F.manyAuthors);
  assert.ok(out.startsWith('Author1, A., Author2, A.,'));
  assert.ok(out.includes('Author19, A., . . . Author21, A. (2022).'));
  assert.ok(!out.includes('Author20'));
});
test('in-text citations', () => {
  assert.equal(cite(F.book), '(Smith, 2020)');
  assert.equal(cite(F.journal), '(Smith & Lee, 2019)');
  assert.equal(cite(F.threeAuthors), '(Smith et al., 2021)');
  assert.equal(cite(F.book, '15'), '(Smith, 2020, p. 15)');
  assert.equal(cite(F.book, '15-17'), '(Smith, 2020, pp. 15–17)');
  assert.equal(cite({ ...F.book, date: { year: null, month: null, day: null } }), '(Smith, n.d.)');
  assert.equal(cite(F.video), '(Crash Course, 2019)');
});
test('in-text without author uses italic or quoted title in title case', () => {
  assert.equal(toHtml(apa7.inText(F.webpageNoAuthor)), '(<i>How to Cite a Website</i>, 2023)');
  assert.equal(cite({ ...F.news, authors: [] }), '(“Schools Adopt New Rules,” 2024)');
});
test('sortKey uses first author family, else title without leading article', () => {
  assert.equal(apa7.sortKey(F.book).startsWith('smith'), true);
  assert.equal(apa7.sortKey(createUntitledThe()).startsWith('zebra'), true);
});
function createUntitledThe() { return { ...F.sparseWebpage, title: 'The zebra' }; }

test('a translation left over after unticking "Chinese source" is not shown', () => {
  const s = { ...F.book, titleTranslation: 'Old translation' };
  assert.ok(!plain(s).includes('Old translation'));
});

test('journal without a journal name still keeps volume, issue and pages', () =>
  assert.equal(plain({ ...F.journal, containerTitle: '', doi: '' , url: '' }),
    'Smith, J., & Lee, M.-A. (2019). Learning to cite. 12(3), 45–67.'));

test('long titles are shortened in no-author in-text citations', () => {
  const s = { ...F.news, authors: [], title: 'The effects of social media on teenage sleep quality' };
  assert.equal(cite(s), '(“The Effects,” 2024)');
  assert.equal(cite({ ...s, title: 'Sleep: A very long subtitle that goes on' }), '(“Sleep,” 2024)');
});
