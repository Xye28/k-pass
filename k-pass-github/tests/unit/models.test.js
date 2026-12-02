import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOURCE_TYPES, FIELDS_BY_TYPE, createSource, normalizeDoi, normalizeIsbn, detectIdentifier,
} from '../../src/core/models.js';

test('source types in display order', () =>
  assert.deepEqual(SOURCE_TYPES, ['book', 'chapter', 'journal', 'webpage', 'news', 'video']));

test('every type has fields, starting with authors and title', () => {
  for (const t of SOURCE_TYPES) assert.deepEqual(FIELDS_BY_TYPE[t].slice(0, 2), ['authors', 'title']);
  assert.ok(FIELDS_BY_TYPE.webpage.includes('accessed'));
  assert.ok(FIELDS_BY_TYPE.chapter.includes('editors'));
});

test('createSource fills every key', () => {
  const s = createSource({ type: 'book' });
  assert.equal(s.type, 'book');
  assert.deepEqual(s.authors, []);
  assert.deepEqual(s.editors, []);
  assert.deepEqual(s.date, { year: null, month: null, day: null });
  assert.deepEqual(s.accessed, { year: null, month: null, day: null });
  assert.equal(s.title, '');
  assert.equal(s.isChinese, false);
  assert.equal(typeof s.id, 'string');
  assert.ok(s.id.length > 8);
  assert.equal(typeof s.createdAt, 'number');
});

test('createSource defaults to webpage, keeps given values, drops unknown keys', () => {
  const s = createSource({ title: 'X', bogus: 1, date: { year: 2020 } });
  assert.equal(s.type, 'webpage');
  assert.equal(s.title, 'X');
  assert.equal('bogus' in s, false);
  assert.deepEqual(s.date, { year: 2020, month: null, day: null });
});

test('createSource gives two sources different ids', () =>
  assert.notEqual(createSource().id, createSource().id));

test('normalizeDoi', () => {
  assert.equal(normalizeDoi('https://doi.org/10.1038/nphys1170'), '10.1038/nphys1170');
  assert.equal(normalizeDoi('http://dx.doi.org/10.1038/nphys1170'), '10.1038/nphys1170');
  assert.equal(normalizeDoi('doi: 10.1038/nphys1170 '), '10.1038/nphys1170');
  assert.equal(normalizeDoi('hello'), null);
  assert.equal(normalizeDoi(''), null);
});

test('normalizeIsbn', () => {
  assert.equal(normalizeIsbn('978-0-306-40615-7'), '9780306406157');
  assert.equal(normalizeIsbn('9780306406158'), null);
  assert.equal(normalizeIsbn('0-306-40615-2'), '0306406152');
  assert.equal(normalizeIsbn('0-8044-2957-X'), '080442957X');
  assert.equal(normalizeIsbn('12345'), null);
});

test('detectIdentifier', () => {
  assert.deepEqual(detectIdentifier('https://x.com/a'), { kind: 'url', value: 'https://x.com/a' });
  assert.deepEqual(detectIdentifier('https://doi.org/10.1038/nphys1170'), { kind: 'doi', value: '10.1038/nphys1170' });
  assert.deepEqual(detectIdentifier('ISBN 978-0-306-40615-7'), { kind: 'isbn', value: '9780306406157' });
  assert.deepEqual(detectIdentifier('nothing'), { kind: null, value: '' });
});
