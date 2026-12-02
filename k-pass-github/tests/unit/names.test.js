import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseNameString, fixCase, initials, apaAuthorName, apaEditorName,
  mlaFirstAuthorName, mlaOtherAuthorName,
} from '../../src/core/names.js';

const person = (family, given = '', original = '') => ({ kind: 'person', family, given, original });

test('parseNameString handles "Given Family"', () =>
  assert.deepEqual(parseNameString('John A. Smith'), person('Smith', 'John A.')));
test('parseNameString handles "Family, Given"', () =>
  assert.deepEqual(parseNameString('Smith, John'), person('Smith', 'John')));
test('parseNameString handles a single word', () =>
  assert.deepEqual(parseNameString('Plato'), person('Plato')));
test('parseNameString handles Chinese characters', () =>
  assert.deepEqual(parseNameString('王小明'), person('王', '小明', '王小明')));
test('parseNameString handles two-character Chinese surnames', () =>
  assert.deepEqual(parseNameString('欧阳修'), person('欧阳', '修', '欧阳修')));
test('parseNameString keeps particles with the family name', () =>
  assert.deepEqual(parseNameString('Ludwig van Beethoven'), person('van Beethoven', 'Ludwig')));
test('parseNameString trims whitespace and empty input', () => {
  assert.deepEqual(parseNameString('  Jane   Doe '), person('Doe', 'Jane'));
  assert.deepEqual(parseNameString(''), person(''));
});

test('fixCase fixes ALL CAPS only', () => {
  assert.equal(fixCase('SMITH'), 'Smith');
  assert.equal(fixCase("O'NEIL"), "O'Neil");
  assert.equal(fixCase('MARY-ANN'), 'Mary-Ann');
  assert.equal(fixCase('McDonald'), 'McDonald');
  assert.equal(fixCase(''), '');
});

test('initials', () => {
  assert.equal(initials('John Andrew'), 'J. A.');
  assert.equal(initials('Mary-Ann'), 'M.-A.');
  assert.equal(initials('J.K.'), 'J. K.');
  assert.equal(initials('J. K.'), 'J. K.');
  assert.equal(initials('Xiaoming'), 'X.');
  assert.equal(initials(''), '');
});

test('APA author names', () => {
  assert.equal(apaAuthorName(person('Smith', 'John Andrew')), 'Smith, J. A.');
  assert.equal(apaAuthorName(person('Wang', 'Xiaoming', '王小明')), 'Wang, X.');
  assert.equal(apaAuthorName(person('Plato')), 'Plato');
  assert.equal(apaAuthorName({ kind: 'org', family: 'World Health Organization', given: '', original: '' }), 'World Health Organization');
  assert.equal(apaEditorName(person('Lee', 'Mary')), 'M. Lee');
  assert.equal(apaEditorName(person('Plato')), 'Plato');
});

test('MLA author names', () => {
  assert.equal(mlaFirstAuthorName(person('Smith', 'John')), 'Smith, John');
  assert.equal(mlaFirstAuthorName(person('Wang', 'Xiaoming'), true), 'Wang Xiaoming');
  assert.equal(mlaFirstAuthorName(person('Plato')), 'Plato');
  assert.equal(mlaOtherAuthorName(person('Lee', 'Mary')), 'Mary Lee');
  assert.equal(mlaOtherAuthorName(person('Li', 'Hua'), true), 'Li Hua');
  assert.equal(mlaFirstAuthorName({ kind: 'org', family: 'NASA', given: '', original: '' }), 'NASA');
});
