import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePageMeta, extractPageMeta } from '../../src/lookup/pagemeta.js';

const raw = (over) => ({ url: 'https://example.com/a', title: '', canonical: '', metas: [], jsonld: [], lang: 'en', ...over });
const person = (family, given) => ({ kind: 'person', family, given, original: '' });

test('Highwire citation_* tags make a journal article', () => {
  const s = parsePageMeta(raw({
    title: 'Learning to cite | Journal of Writing',
    metas: [['citation_title', 'Learning to cite'], ['citation_author', 'Smith, John'], ['citation_author', 'Lee, Mary-Ann'],
      ['citation_journal_title', 'Journal of Writing'], ['citation_volume', '12'], ['citation_issue', '3'],
      ['citation_firstpage', '45'], ['citation_lastpage', '67'], ['citation_publication_date', '2019/05/01'],
      ['citation_doi', '10.1234/jw.2019.003'], ['og:site_name', 'Writing Press']],
  }));
  assert.equal(s.type, 'journal');
  assert.equal(s.title, 'Learning to cite');
  assert.deepEqual(s.authors, [person('Smith', 'John'), person('Lee', 'Mary-Ann')]);
  assert.equal(s.containerTitle, 'Journal of Writing');
  assert.equal(s.volume, '12');
  assert.equal(s.issue, '3');
  assert.equal(s.pages, '45-67');
  assert.deepEqual(s.date, { year: 2019, month: 5, day: 1 });
  assert.equal(s.doi, '10.1234/jw.2019.003');
});

test('JSON-LD NewsArticle makes a news article', () => {
  const s = parsePageMeta(raw({
    url: 'https://www.bostonglobe.com/x',
    jsonld: [JSON.stringify({ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: 'Schools adopt new rules',
      author: [{ '@type': 'Person', name: 'John Smith' }, { '@type': 'Person', name: 'Mary Lee' }],
      datePublished: '2024-01-02T08:00:00-05:00', publisher: { '@type': 'Organization', name: 'The Boston Globe' } })],
    metas: [['og:type', 'article'], ['article:author', 'https://www.bostonglobe.com/staff/smith']],
  }));
  assert.equal(s.type, 'news');
  assert.equal(s.title, 'Schools adopt new rules');
  assert.deepEqual(s.authors, [person('Smith', 'John'), person('Lee', 'Mary')]);
  assert.deepEqual(s.date, { year: 2024, month: 1, day: 2 });
  assert.equal(s.containerTitle, 'The Boston Globe');
  assert.equal(s.url, 'https://www.bostonglobe.com/x');
});

test('JSON-LD in @graph with array @type; bad JSON is ignored', () => {
  const s = parsePageMeta(raw({
    jsonld: ['{not json', JSON.stringify({ '@graph': [{ '@type': 'WebSite', name: 'Site' },
      { '@type': ['Article', 'BlogPosting'], headline: 'Graph post', author: { name: 'World Health Organization', '@type': 'Organization' } }] })],
  }));
  assert.equal(s.title, 'Graph post');
  assert.deepEqual(s.authors, [{ kind: 'org', family: 'World Health Organization', given: '', original: '' }]);
});

test('plain blog with only og:* and author meta', () => {
  const s = parsePageMeta(raw({
    url: 'https://travel.example.org/trip',
    metas: [['og:title', 'My trip'], ['og:site_name', 'Travel Blog'], ['og:type', 'website'], ['author', 'Jane Doe']],
  }));
  assert.equal(s.type, 'webpage');
  assert.equal(s.title, 'My trip');
  assert.deepEqual(s.authors, [person('Doe', 'Jane')]);
  assert.equal(s.containerTitle, 'Travel Blog');
});

test('YouTube page makes a video with the channel as author', () => {
  const s = parsePageMeta(raw({
    url: 'https://www.youtube.com/watch?v=abc',
    title: 'The Scientific Revolution - YouTube',
    metas: [['og:title', 'The Scientific Revolution'], ['og:site_name', 'YouTube'], ['og:type', 'video.other'],
      ['itemprop:author', 'Crash Course'], ['datePublished', '2019-07-12T00:00:00-07:00']],
  }));
  assert.equal(s.type, 'video');
  assert.equal(s.title, 'The Scientific Revolution');
  assert.deepEqual(s.authors, [{ kind: 'org', family: 'Crash Course', given: '', original: '' }]);
  assert.equal(s.containerTitle, 'YouTube');
  assert.deepEqual(s.date, { year: 2019, month: 7, day: 12 });
});

test('only document.title: site suffix stripped, hostname as site', () => {
  const a = parsePageMeta(raw({ title: 'Hello | My Site', metas: [['og:site_name', 'My Site']] }));
  assert.equal(a.title, 'Hello');
  assert.equal(a.containerTitle, 'My Site');
  const b = parsePageMeta(raw({ url: 'https://www.mysite.com/x', title: 'Hello - Other' }));
  assert.equal(b.title, 'Hello - Other');
  assert.equal(b.containerTitle, 'mysite.com');
  assert.deepEqual(b.authors, []);
});

test('canonical URL wins', () =>
  assert.equal(parsePageMeta(raw({ canonical: 'https://example.com/clean' })).url, 'https://example.com/clean'));

test('Chinese page', () => {
  const s = parsePageMeta(raw({ lang: 'zh-CN', title: '数学之美 - 知乎', metas: [['og:site_name', '知乎']] }));
  assert.equal(s.isChinese, true);
  assert.equal(s.title, '数学之美');
});

test('DOI found in the URL', () =>
  assert.equal(parsePageMeta(raw({ url: 'https://doi.org/10.1038/nphys1170' })).doi, '10.1038/nphys1170'));

test('extractPageMeta is self-contained (no outer references)', () => {
  const src = extractPageMeta.toString();
  assert.ok(!/\bimport\b|require\(/.test(src));
});

test('survives empty input', () => {
  const s = parsePageMeta({});
  assert.equal(s.type, 'webpage');
  assert.equal(s.title, '');
});
