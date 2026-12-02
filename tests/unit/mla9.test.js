import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mla9, mlaPages } from '../../src/core/styles/mla9.js';
import { toPlain, toHtml } from '../../src/core/richtext.js';
import * as F from './fixtures.js';

const plain = (s) => toPlain(mla9.entry(s));
const html = (s) => toHtml(mla9.entry(s));
const cite = (s, page) => toPlain(mla9.inText(s, page));

test('metadata', () => {
  assert.equal(mla9.id, 'mla9');
  assert.equal(mla9.heading, 'Works Cited');
});
test('book', () => {
  assert.equal(plain(F.book), 'Smith, John Andrew. The Art of Citation. 2nd ed., Oxford University Press, 2020.');
  assert.ok(html(F.book).includes('<i>The Art of Citation</i>'));
});
test('journal', () => {
  assert.equal(plain(F.journal), 'Smith, John, and Mary-Ann Lee. “Learning to Cite.” Journal of Writing, vol. 12, no. 3, 2019, pp. 45-67, https://doi.org/10.1234/jw.2019.003.');
  assert.ok(html(F.journal).includes('<i>Journal of Writing</i>, vol. 12'));
});
test('chapter', () =>
  assert.equal(plain(F.chapter), 'Smith, John. “Citing in Context.” Handbook of Writing, edited by Mary Lee and Kim Park, Academic Press, 2018, pp. 10-25.'));
test('webpage', () =>
  assert.equal(plain(F.webpage), 'Smith, John. “How to Cite a Website.” Cite Guide, 5 Mar. 2023, example.com/cite.'));
test('webpage with access date', () =>
  assert.ok(plain({ ...F.webpage, accessed: { year: 2026, month: 11, day: 20 } }).endsWith('example.com/cite. Accessed 20 Nov. 2026.')));
test('news', () =>
  assert.equal(plain(F.news), 'Smith, John. “Schools Adopt New Rules.” The Boston Globe, 2 Jan. 2024, example.com/news.'));
test('video', () =>
  assert.equal(plain(F.video), '“The Scientific Revolution.” YouTube, uploaded by Crash Course, 12 July 2019, www.youtube.com/watch?v=abc.'));
test('Chinese book keeps characters, no comma in name', () => {
  assert.equal(plain(F.chineseBook), 'Wang Xiaoming. 数学之美 [The beauty of mathematics]. Posts & Telecom Press, 2012.');
  assert.ok(html(F.chineseBook).includes('<i>数学之美</i> [The beauty of mathematics]'));
});
test('three authors use et al.', () => assert.ok(plain(F.threeAuthors).startsWith('Smith, John, et al. ')));
test('question mark title', () =>
  assert.equal(plain(F.questionJournal), 'Lee, Mary. “Why Cite?” Journal of Writing, 2021.'));
test('page ranges follow MLA inclusive-number rule', () => {
  assert.equal(mlaPages('103-104'), 'pp. 103-04');
  assert.equal(mlaPages('395-401'), 'pp. 395-401');
  assert.equal(mlaPages('89-135'), 'pp. 89-135');
  assert.equal(mlaPages('1608–1774'), 'pp. 1608-774');
  assert.equal(mlaPages('12'), 'p. 12');
  assert.equal(mlaPages(''), '');
});
test('sparse source', () => {
  const out = plain(F.sparseWebpage);
  assert.equal(out, '“Untitled Page.”');
  assert.ok(!/undefined|null|, ,|,\./.test(out));
});
test('in-text', () => {
  assert.equal(cite(F.book, '15'), '(Smith 15)');
  assert.equal(cite(F.journal, '45'), '(Smith and Lee 45)');
  assert.equal(cite(F.threeAuthors, '12'), '(Smith et al. 12)');
  assert.equal(cite(F.book), '(Smith)');
  assert.equal(cite(F.webpageNoAuthor), '(“How to Cite a Website”)');
  assert.equal(cite(F.chineseBook, '23'), '(Wang 23)');
});
test('in-text for a book without author is italic', () =>
  assert.equal(toHtml(mla9.inText({ ...F.book, authors: [] })), '(<i>The Art of Citation</i>)'));
test('video in-text uses the title, matching the entry that starts with the title', () =>
  assert.equal(cite(F.video), '(“The Scientific Revolution”)'));

test('a translation left over after unticking "Chinese source" is not shown', () => {
  const s = { ...F.webpage, titleTranslation: 'Old translation' };
  assert.ok(!plain(s).includes('Old translation'));
  assert.ok(!plain({ ...F.book, titleTranslation: 'Old translation' }).includes('Old translation'));
});

const who = { ...F.webpage, authors: [{ kind: 'org', family: 'World Health Organization', given: '', original: '' }],
  title: 'Climate change', containerTitle: 'World Health Organization' };
test('organization that is also the website is not repeated as author', () => {
  assert.equal(plain(who), '“Climate Change.” World Health Organization, 5 Mar. 2023, example.com/cite.');
  assert.equal(cite(who), '(“Climate Change”)');
});
test('long titles are shortened in no-author in-text citations', () =>
  assert.equal(cite({ ...F.news, authors: [], title: 'The effects of social media on teenage sleep quality' }), '(“The Effects”)'));
