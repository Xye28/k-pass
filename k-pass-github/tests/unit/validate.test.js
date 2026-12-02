import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSource } from '../../src/core/validate.js';
import { createSource } from '../../src/core/models.js';
import * as F from './fixtures.js';

const keys = (s, style = 'apa7') => checkSource(s, style).map((i) => i.key);

test('complete journal has no issues in either style', () => {
  assert.deepEqual(checkSource(F.journal, 'apa7'), []);
  assert.deepEqual(checkSource(F.journal, 'mla9'), []);
});
test('missing title is a warning', () => {
  const issue = checkSource(createSource({ type: 'book', authors: F.book.authors, date: F.book.date }), 'apa7')
    .find((i) => i.key === 'issue.noTitle');
  assert.deepEqual(issue, { field: 'title', level: 'warn', key: 'issue.noTitle' });
});
test('no authors is info', () => assert.ok(keys(F.webpageNoAuthor).includes('issue.noAuthor')));
test('APA without year mentions n.d.; MLA does not', () => {
  const s = { ...F.book, date: { year: null, month: null, day: null } };
  assert.ok(keys(s, 'apa7').includes('issue.noDateApa'));
  assert.ok(!keys(s, 'mla9').includes('issue.noDateApa'));
});
test('journal without volume', () => assert.ok(keys({ ...F.journal, volume: '' }).includes('issue.noVolume')));
test('online sources without URL', () => {
  for (const s of [F.webpage, F.news, F.video]) assert.ok(keys({ ...s, url: '' }).includes('issue.noUrl'), s.type);
  assert.ok(!keys({ ...F.book, url: '' }).includes('issue.noUrl'));
});
test('APA title in Title Case gets a sentence-case hint', () => {
  assert.ok(keys({ ...F.book, title: 'The Art Of Citation' }).includes('issue.apaSentenceCase'));
  assert.ok(!keys({ ...F.book, title: 'The Art Of Citation' }, 'mla9').includes('issue.apaSentenceCase'));
});
test('Chinese source without pinyin title in APA', () =>
  assert.ok(keys({ ...F.chineseBook, titleRomanized: '' }).includes('issue.needPinyin')));
test('Chinese author written in characters needs pinyin', () => {
  const s = { ...F.chineseBook, authors: [{ kind: 'person', family: '王', given: '小明', original: '王小明' }] };
  assert.ok(keys(s).includes('issue.needAuthorPinyin'));
  assert.ok(!keys(F.chineseBook).includes('issue.needAuthorPinyin'));
});
