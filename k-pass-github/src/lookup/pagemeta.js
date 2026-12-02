// Read citation information from the page the user is looking at.
import { parseNameString, hasCJK } from '../core/names.js';
import { parseDate } from '../core/dates.js';
import { normalizeDoi } from '../core/models.js';
import { stripTags } from './http.js';

// Runs INSIDE the web page via chrome.scripting.executeScript({func}).
// It must not use anything from this module: no imports, no outer variables.
export function extractPageMeta() {
  const metas = [];
  document.querySelectorAll('meta').forEach((m) => {
    const key = m.getAttribute('name') || m.getAttribute('property') || m.getAttribute('itemprop');
    const content = m.getAttribute('content');
    if (key && content) metas.push([key, content]);
  });
  document.querySelectorAll('[itemprop="author"] [itemprop="name"]').forEach((el) => {
    const c = el.getAttribute('content') || el.textContent;
    if (c && c.trim()) metas.push(['itemprop:author', c.trim()]);
  });
  const jsonld = Array.from(document.querySelectorAll('script[type="application/ld+json"]'))
    .slice(0, 20).map((s) => s.textContent || '');
  const canonical = document.querySelector('link[rel="canonical"]')?.href || '';
  return {
    url: location.href,
    title: document.title || '',
    canonical,
    metas: metas.slice(0, 500),
    jsonld,
    lang: document.documentElement.lang || '',
  };
}

const ARTICLE_TYPES = ['Article', 'NewsArticle', 'ScholarlyArticle', 'BlogPosting', 'Report', 'WebPage',
  'VideoObject', 'Book', 'TechArticle', 'AnalysisNewsArticle', 'ReportageNewsArticle', 'OpinionNewsArticle'];
const VIDEO_HOSTS = { 'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'vimeo.com': 'Vimeo', 'bilibili.com': 'Bilibili' };

function typesOf(node) {
  const t = node?.['@type'];
  return Array.isArray(t) ? t.map(String) : t ? [String(t)] : [];
}

function jsonLdNode(jsonld) {
  const nodes = [];
  for (const text of jsonld || []) {
    let data;
    try { data = JSON.parse(text); } catch { continue; }
    const stack = Array.isArray(data) ? [...data] : [data];
    while (stack.length) {
      const n = stack.shift();
      if (!n || typeof n !== 'object') continue;
      if (Array.isArray(n['@graph'])) stack.push(...n['@graph']);
      nodes.push(n);
    }
  }
  return nodes.find((n) => typesOf(n).some((t) => ARTICLE_TYPES.includes(t) && t !== 'WebPage'))
    || nodes.find((n) => typesOf(n).includes('WebPage')) || null;
}

function jsonLdAuthors(author) {
  const list = Array.isArray(author) ? author : author ? [author] : [];
  return list.map((a) => {
    if (typeof a === 'string') return parseNameString(a);
    const name = stripTags(a?.name);
    if (!name) return null;
    return typesOf(a).includes('Organization') ? { kind: 'org', family: name, given: '', original: '' } : parseNameString(name);
  }).filter((a) => a && a.family);
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function videoPlatform(host) {
  const key = Object.keys(VIDEO_HOSTS).find((h) => host === h || host.endsWith(`.${h}`));
  return key ? VIDEO_HOSTS[key] : '';
}

function stripSiteSuffix(title, site) {
  if (!site) return title;
  const m = title.match(/^(.*\S)\s+[|\-–—·_]\s+(.+)$/);
  return m && m[2].trim().toLowerCase() === site.toLowerCase() ? m[1].trim() : title;
}

// "By A and B", "宋晨、温竞华", "记者：李华，王小明". A plain "Smith, John" stays one name,
// so ASCII commas only split when the text is Chinese.
export function splitAuthorList(text) {
  let t = String(text || '').trim().replace(/^by\s+/i, '').replace(/^(记者|作者|文|编辑|撰稿|来源)\s*[：:/]?\s*/, '');
  const chinese = hasCJK(t);
  const sep = chinese ? /\s*(?:[、，,；;]|\s+and\s+)\s*/ : /\s*(?:；|;|\s+and\s+|&)\s*/i;
  return t.split(sep).map((x) => x.trim()).filter(Boolean);
}

export function parsePageMeta(raw = {}) {
  const all = {};
  for (const [k, v] of raw.metas || []) {
    const key = String(k).toLowerCase();
    (all[key] ||= []).push(stripTags(v));
  }
  const one = (...keys) => {
    for (const k of keys) if (all[k]?.[0]) return all[k][0];
    return '';
  };
  const ld = jsonLdNode(raw.jsonld);
  const ldTypes = typesOf(ld);
  const url = raw.canonical || one('og:url') || raw.url || '';
  const host = hostOf(url || raw.url);
  const platform = videoPlatform(host);

  const site = one('og:site_name') || stripTags(ld?.publisher?.name) || one('application-name') || host;
  let title = one('citation_title') || stripTags(ld?.headline || ld?.name) || one('og:title', 'dc.title', 'twitter:title')
    || stripTags(raw.title);
  title = stripSiteSuffix(title, site);

  let type = 'webpage';
  if (one('citation_journal_title')) type = 'journal';
  else if (platform || ldTypes.includes('VideoObject') || one('og:type').startsWith('video')) type = 'video';
  else if (ldTypes.some((t) => t.endsWith('NewsArticle')) || (one('og:type') === 'article' && one('article:published_time'))) type = 'news';

  let authors = (all.citation_author || []).map(parseNameString).filter((a) => a.family);
  if (!authors.length && ld) authors = jsonLdAuthors(ld.author);
  if (!authors.length && type === 'video') {
    const channel = one('itemprop:author');
    if (channel) authors = [{ kind: 'org', family: channel, given: '', original: '' }];
  }
  if (!authors.length) {
    const name = one('citation_author', 'author', 'dc.creator', 'byl', 'parsely-author')
      || (all['article:author'] || []).find((a) => !/^https?:/i.test(a)) || '';
    authors = splitAuthorList(name).map(parseNameString).filter((a) => a.family);
  }

  const dateText = one('citation_publication_date', 'citation_date', 'citation_online_date')
    || ld?.datePublished || ld?.uploadDate || one('article:published_time', 'datepublished', 'uploaddate', 'dc.date', 'date');
  const first = one('citation_firstpage');
  const last = one('citation_lastpage');
  const container = type === 'journal' ? one('citation_journal_title') : type === 'video' ? (platform || site) : site;

  return {
    type,
    title,
    isChinese: /^zh/i.test(raw.lang || '') || hasCJK(title),
    authors,
    containerTitle: container,
    volume: one('citation_volume'),
    issue: one('citation_issue'),
    pages: first && last ? `${first}-${last}` : first,
    publisher: one('citation_publisher'),
    date: parseDate(String(dateText || '')),
    url,
    doi: normalizeDoi(one('citation_doi', 'dc.identifier', 'prism.doi')) || normalizeDoi(raw.url) || normalizeDoi(url) || '',
  };
}
