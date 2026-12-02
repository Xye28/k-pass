import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RunBuilder, toPlain, toHtml, escapeHtml } from '../../src/core/richtext.js';

test('merges adjacent runs of same style', () =>
  assert.deepEqual(new RunBuilder().add('a').add('b').add('c', true).runs(),
    [{ text: 'ab', italic: false }, { text: 'c', italic: true }]));

test('endWith skips a period when text already ends in . ? !', () => {
  assert.equal(toPlain(new RunBuilder().add('Why?', true).endWith('.').runs()), 'Why?');
  assert.equal(toPlain(new RunBuilder().add('Wow!').endWith('.').runs()), 'Wow!');
  assert.equal(toPlain(new RunBuilder().add('J. A.').endWith('.').runs()), 'J. A.');
  assert.equal(toPlain(new RunBuilder().add('Done').endWith('.').runs()), 'Done.');
});

test('endWith skips a comma after ? or !, keeps it after a period', () => {
  assert.equal(toPlain(new RunBuilder().add('Why?').endWith(',').runs()), 'Why?');
  assert.equal(toPlain(new RunBuilder().add('Inc.').endWith(',').runs()), 'Inc.,');
});

test('endWith adds non-italic punctuation after italic text', () =>
  assert.deepEqual(new RunBuilder().add('Title', true).endWith('.').runs(),
    [{ text: 'Title', italic: true }, { text: '.', italic: false }]));

test('toHtml escapes and wraps italics', () =>
  assert.equal(toHtml([{ text: '<img onerror=x>', italic: false }, { text: 'A&B', italic: true }]),
    '&lt;img onerror=x&gt;<i>A&amp;B</i>'));

test('escapeHtml escapes quotes', () => assert.equal(escapeHtml(`"a'`), '&quot;a&#39;'));

test('add ignores empty strings', () => assert.ok(new RunBuilder().add('').add(null).isEmpty()));

test('addRuns appends existing runs', () =>
  assert.equal(toHtml(new RunBuilder().add('x ').addRuns([{ text: 'y', italic: true }]).runs()), 'x <i>y</i>'));
