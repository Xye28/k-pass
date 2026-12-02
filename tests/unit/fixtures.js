// Canonical sources shared by the formatter tests.
import { createSource } from '../../src/core/models.js';

const p = (family, given = '', original = '') => ({ kind: 'person', family, given, original });
const o = (name) => ({ kind: 'org', family: name, given: '', original: '' });
const d = (year, month = null, day = null) => ({ year, month, day });

export const book = createSource({
  type: 'book', authors: [p('Smith', 'John Andrew')], title: 'The art of citation',
  edition: '2', publisher: 'Oxford University Press', date: d(2020),
});
export const journal = createSource({
  type: 'journal', authors: [p('Smith', 'John'), p('Lee', 'Mary-Ann')], title: 'Learning to cite',
  containerTitle: 'Journal of Writing', volume: '12', issue: '3', pages: '45-67', date: d(2019),
  doi: '10.1234/jw.2019.003', url: 'https://example.com/should-not-show',
});
export const chapter = createSource({
  type: 'chapter', authors: [p('Smith', 'John')], title: 'Citing in context',
  editors: [p('Lee', 'Mary'), p('Park', 'Kim')], containerTitle: 'Handbook of writing',
  pages: '10-25', publisher: 'Academic Press', date: d(2018),
});
export const webpage = createSource({
  type: 'webpage', authors: [p('Smith', 'John')], title: 'How to cite a website',
  containerTitle: 'Cite Guide', date: d(2023, 3, 5), url: 'https://example.com/cite',
});
export const webpageNoAuthor = createSource({ ...webpage, id: undefined, authors: [] });
export const news = createSource({
  type: 'news', authors: [p('Smith', 'John')], title: 'Schools adopt new rules',
  containerTitle: 'The Boston Globe', date: d(2024, 1, 2), url: 'https://example.com/news',
});
export const video = createSource({
  type: 'video', authors: [o('Crash Course')], title: 'The scientific revolution',
  containerTitle: 'YouTube', date: d(2019, 7, 12), url: 'https://www.youtube.com/watch?v=abc',
});
export const chineseBook = createSource({
  type: 'book', isChinese: true, authors: [p('Wang', 'Xiaoming', '王小明')], title: '数学之美',
  titleRomanized: 'Shuxue zhi mei', titleTranslation: 'The beauty of mathematics',
  publisher: 'Posts & Telecom Press', date: d(2012),
});
export const questionBook = createSource({
  type: 'book', authors: [p('Lee', 'Mary')], title: 'Why cite?', publisher: 'Academic Press', date: d(2021),
});
export const questionJournal = createSource({
  type: 'journal', authors: [p('Lee', 'Mary')], title: 'Why cite?', containerTitle: 'Journal of Writing', date: d(2021),
});
export const threeAuthors = createSource({
  type: 'journal', authors: [p('Smith', 'John'), p('Lee', 'Mary'), p('Park', 'Kim')],
  title: 'Three of us', containerTitle: 'Journal of Writing', date: d(2021),
});
export const sparseWebpage = createSource({ type: 'webpage', title: 'Untitled page' });
export const manyAuthors = createSource({
  type: 'journal', title: 'Big team', containerTitle: 'Science', date: d(2022),
  authors: Array.from({ length: 21 }, (_, i) => p(`Author${i + 1}`, 'A')),
});
