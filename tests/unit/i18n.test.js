import { test } from 'node:test';
import assert from 'node:assert/strict';
import { t, STRINGS } from '../../src/i18n.js';
import { FIELDS_BY_TYPE, SOURCE_TYPES } from '../../src/core/models.js';
import { checkSource } from '../../src/core/validate.js';

test('app name in both languages', () => {
  assert.equal(t('app.name', 'zh'), 'K-pass');
  assert.equal(t('app.name', 'en'), 'K-pass');
});
test('unknown key returns the key; unknown language falls back to zh', () => {
  assert.equal(t('no.such.key', 'en'), 'no.such.key');
  assert.equal(t('app.name', 'fr'), 'K-pass');
});
test('interpolation', () => assert.equal(t('ui.entries', 'en', { n: 3 }), '3 sources'));
test('zh and en have the same keys', () => {
  const zh = Object.keys(STRINGS.zh).sort();
  const en = Object.keys(STRINGS.en).sort();
  assert.deepEqual(zh.filter((k) => !en.includes(k)), []);
  assert.deepEqual(en.filter((k) => !zh.includes(k)), []);
});
test('every field, type and issue has text', () => {
  const needed = new Set(['help.titleRomanized', 'help.titleTranslation', 'field.titleRomanized', 'field.titleTranslation']);
  for (const type of SOURCE_TYPES) {
    needed.add(`type.${type}`);
    for (const f of FIELDS_BY_TYPE[type]) {
      needed.add(`help.${f}`);
      needed.add(f === 'containerTitle' ? `field.containerTitle.${type}` : `field.${f}`);
    }
  }
  for (const k of ['issue.noTitle', 'issue.noAuthor', 'issue.noDateApa', 'issue.noVolume', 'issue.noUrl',
    'issue.apaSentenceCase', 'issue.needPinyin', 'issue.needAuthorPinyin']) needed.add(k);
  for (const k of needed) assert.ok(k in STRINGS.zh, `missing ${k}`);
});
test('checkSource only returns keys that exist', () => {
  const issues = checkSource({ type: 'journal', authors: [], title: '', containerTitle: '', volume: '', isChinese: false,
    titleRomanized: '', url: '', date: {} }, 'apa7');
  for (const i of issues) assert.ok(i.key in STRINGS.zh, i.key);
});
