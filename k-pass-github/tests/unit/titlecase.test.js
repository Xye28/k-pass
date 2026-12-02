import { test } from 'node:test';
import assert from 'node:assert/strict';
import { titleCase, sentenceCase } from '../../src/core/titlecase.js';

test('titleCase capitalises principal words, lowercases minor words', () =>
  assert.equal(titleCase('the art of citation: a guide to the sources'), 'The Art of Citation: A Guide to the Sources'));
test('titleCase keeps acronyms and mixed-case words', () =>
  assert.equal(titleCase('iPhone and NASA in space'), 'iPhone and NASA in Space'));
test('titleCase capitalises the last word and hyphen parts', () =>
  assert.equal(titleCase('what students are thinking of: well-known self-help'), 'What Students Are Thinking Of: Well-Known Self-Help'));
test('titleCase leaves Chinese untouched', () => assert.equal(titleCase('数学之美'), '数学之美'));
test('titleCase handles empty input', () => assert.equal(titleCase(''), ''));
test('sentenceCase lowercases capitalised words but keeps first word, subtitle and acronyms', () =>
  assert.equal(sentenceCase('The Art Of Citation: A Guide For NASA And I'), 'The art of citation: A guide for NASA and I'));
