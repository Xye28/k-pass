import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STYLES, getStyle, formatBibliography } from '../../src/core/styles/index.js';
import { createSource } from '../../src/core/models.js';
import { toPlain } from '../../src/core/richtext.js';

const p = (family, given) => ({ kind: 'person', family, given, original: '' });
const zhang = createSource({ type: 'book', authors: [p('Zhang', 'Wei')], title: 'Z book', date: { year: 2020 } });
const adams = createSource({ type: 'book', authors: [p('Adams', 'Ann')], title: 'A book', date: { year: 2020 } });
const zebra = createSource({ type: 'book', title: 'The zebra', date: { year: 2020 } });

test('registry has both styles', () => assert.deepEqual(Object.keys(STYLES), ['apa7', 'mla9']));
test('getStyle falls back to APA', () => {
  assert.equal(getStyle('mla9').id, 'mla9');
  assert.equal(getStyle('nope').id, 'apa7');
});
test('formatBibliography sorts ignoring a leading article', () => {
  for (const id of ['apa7', 'mla9']) {
    const out = formatBibliography([zhang, adams, zebra], id).map(toPlain);
    assert.ok(out[0].startsWith('Adams'), out[0]);
    assert.ok(/^The zebra/i.test(out[1]), out[1]);
    assert.ok(out[2].startsWith('Zhang'), out[2]);
  }
});
test('formatBibliography of nothing is empty', () => assert.deepEqual(formatBibliography([], 'apa7'), []));

const smith = (given, year, extra = []) => createSource({
  type: 'book', title: `T${year}`, date: { year }, authors: [p('Smith', given), ...extra],
});
test('APA: one-author works first, then co-authored, then longer initials', () => {
  const order = formatBibliography([
    smith('John Andrew', 2020), smith('John', 2019, [p('Lee', 'Mary')]), smith('John', 2023), smith('John', 2018),
  ], 'apa7').map(toPlain).map((s) => s.slice(0, 32));
  assert.deepEqual(order.map((s) => s.match(/\((\d{4})\)/)[1]), ['2018', '2023', '2019', '2020']);
});
test('MLA: same author sorted by title', () => {
  const a = createSource({ type: 'book', title: 'Beta', authors: [p('Smith', 'John')], date: { year: 2001 } });
  const b = createSource({ type: 'book', title: 'Alpha', authors: [p('Smith', 'John')], date: { year: 2020 } });
  assert.deepEqual(formatBibliography([a, b], 'mla9').map(toPlain).map((s) => s.split('. ')[1]), ['Alpha', 'Beta']);
});
test('accented names sort with their base letter', () => {
  const e = createSource({ type: 'book', title: 'x', authors: [p('Émile', 'A')], date: { year: 2000 } });
  const f = createSource({ type: 'book', title: 'y', authors: [p('Fox', 'B')], date: { year: 2000 } });
  for (const id of ['apa7', 'mla9']) assert.ok(toPlain(formatBibliography([f, e], id)[0]).startsWith('Émile'), id);
});
