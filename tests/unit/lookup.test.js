import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fetchJson } from '../../src/lookup/http.js';
import { parseCrossref, lookupDoi } from '../../src/lookup/crossref.js';
import { parseOpenLibrary, lookupIsbn } from '../../src/lookup/openlibrary.js';

const fixture = (name) => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'));
const okFetch = (data) => async () => ({ ok: true, status: 200, json: async () => data });

test('parseCrossref journal article', () => {
  const s = parseCrossref(fixture('crossref-journal.json'));
  assert.equal(s.type, 'journal');
  assert.equal(s.title, 'Measured measurement: quantum tomography & more');
  assert.equal(s.containerTitle, 'Nature Physics');
  assert.deepEqual(s.authors[0], { kind: 'person', family: 'Aspelmeyer', given: 'Markus', original: '' });
  assert.deepEqual(s.authors[2], { kind: 'org', family: 'Quantum Optics Consortium', given: '', original: '' });
  assert.deepEqual(s.date, { year: 2009, month: 4, day: null });
  assert.equal(s.volume, '5');
  assert.equal(s.issue, '4');
  assert.equal(s.pages, '235-238');
  assert.equal(s.doi, '10.1038/nphys1170');
});
test('parseCrossref chapter keeps editors and book title', () => {
  const s = parseCrossref(fixture('crossref-chapter.json'));
  assert.equal(s.type, 'chapter');
  assert.equal(s.containerTitle, 'Handbook of Writing');
  assert.equal(s.editors.length, 2);
  assert.equal(s.publisher, 'Academic Press');
});
test('lookupDoi returns a full source', async () => {
  let called = '';
  const r = await lookupDoi('https://doi.org/10.1038/nphys1170', {
    fetchFn: async (url) => { called = url; return { ok: true, status: 200, json: async () => fixture('crossref-journal.json') }; },
  });
  assert.equal(called, 'https://api.crossref.org/works/10.1038%2Fnphys1170');
  assert.equal(r.ok, true);
  assert.equal(r.source.title, 'Measured measurement: quantum tomography & more');
  assert.equal(typeof r.source.id, 'string');
});
test('lookupDoi rejects an invalid DOI without fetching', async () => {
  const r = await lookupDoi('nope', { fetchFn: () => { throw new Error('should not fetch'); } });
  assert.deepEqual(r, { ok: false, error: 'invalidId' });
});

test('fetchJson: offline', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: async () => { throw new TypeError('Failed to fetch'); } }), { ok: false, error: 'offline' }));
test('fetchJson: 404', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: async () => ({ ok: false, status: 404, json: async () => ({}) }) }), { ok: false, error: 'notFound' }));
test('fetchJson: 500', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: async () => ({ ok: false, status: 500, json: async () => ({}) }) }), { ok: false, error: 'bad' }));
test('fetchJson: timeout', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: () => new Promise(() => {}), timeoutMs: 50 }), { ok: false, error: 'timeout' }));
test('fetchJson: invalid JSON', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: async () => ({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad'); } }) }), { ok: false, error: 'bad' }));
test('fetchJson: success', async () =>
  assert.deepEqual(await fetchJson('x', { fetchFn: okFetch({ a: 1 }) }), { ok: true, data: { a: 1 } }));

test('parseOpenLibrary', () => {
  const s = parseOpenLibrary(fixture('openlibrary.json'), '9780306406157');
  assert.equal(s.type, 'book');
  assert.equal(s.title, 'Thinking in systems: a primer');
  assert.deepEqual(s.authors, [{ kind: 'person', family: 'Meadows', given: 'Donella H.', original: '' }]);
  assert.equal(s.publisher, 'Chelsea Green Publishing');
  assert.deepEqual(s.date, { year: 2008, month: 12, day: 3 });
  assert.equal(parseOpenLibrary({}, '9780306406157'), null);
});
test('lookupIsbn uses the books API and reports notFound on {}', async () => {
  let called = '';
  const ok = await lookupIsbn('978-0-306-40615-7', { fetchFn: async (url) => { called = url; return { ok: true, status: 200, json: async () => fixture('openlibrary.json') }; } });
  assert.equal(called, 'https://openlibrary.org/api/books?bibkeys=ISBN:9780306406157&format=json&jscmd=data');
  assert.equal(ok.ok, true);
  assert.equal(ok.source.publisher, 'Chelsea Green Publishing');
  assert.deepEqual(await lookupIsbn('9780306406157', { fetchFn: okFetch({}) }), { ok: false, error: 'notFound' });
  assert.deepEqual(await lookupIsbn('123', { fetchFn: okFetch({}) }), { ok: false, error: 'invalidId' });
});
test('lookups pass network errors through', async () => {
  const offline = { fetchFn: async () => { throw new TypeError('x'); } };
  assert.deepEqual(await lookupDoi('10.1038/nphys1170', offline), { ok: false, error: 'offline' });
  assert.deepEqual(await lookupIsbn('9780306406157', offline), { ok: false, error: 'offline' });
});
test('parseCrossref survives junk', () => {
  const s = parseCrossref({ message: { title: 'not an array', author: 'x' } });
  assert.equal(s.type, 'journal');
  assert.deepEqual(s.authors, []);
});
