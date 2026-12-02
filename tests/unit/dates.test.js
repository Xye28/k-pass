import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, MONTHS_EN, MLA_MONTHS, emptyDate } from '../../src/core/dates.js';

const d = (year, month = null, day = null) => ({ year, month, day });

test('parses ISO forms', () => {
  assert.deepEqual(parseDate('2023-03-05'), d(2023, 3, 5));
  assert.deepEqual(parseDate('2023-03'), d(2023, 3));
  assert.deepEqual(parseDate('2023'), d(2023));
  assert.deepEqual(parseDate('2023-03-05T23:30:00-08:00'), d(2023, 3, 5));
  assert.deepEqual(parseDate('2023/3/5'), d(2023, 3, 5));
});
test('parses English forms', () => {
  assert.deepEqual(parseDate('March 5, 2023'), d(2023, 3, 5));
  assert.deepEqual(parseDate('5 Mar. 2023'), d(2023, 3, 5));
  assert.deepEqual(parseDate('Sept 2019'), d(2019, 9));
});
test('parses Chinese form', () => assert.deepEqual(parseDate('2023年3月5日'), d(2023, 3, 5)));
test('garbage gives an empty date', () => {
  assert.deepEqual(parseDate('hello'), emptyDate());
  assert.deepEqual(parseDate(''), emptyDate());
  assert.deepEqual(parseDate(undefined), emptyDate());
  assert.deepEqual(parseDate('2023-13-40'), d(2023));
});
test('month names', () => {
  assert.equal(MONTHS_EN[2], 'March');
  assert.deepEqual(MLA_MONTHS, ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.']);
});
