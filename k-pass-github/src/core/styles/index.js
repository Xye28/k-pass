// Style registry. To add a style: create the file, add one line here.
import { apa7 } from './apa7.js';
import { mla9 } from './mla9.js';

export const STYLES = { apa7, mla9 };

export function getStyle(id) {
  return STYLES[id] || apa7;
}

export function sortSources(sources, styleId) {
  const style = getStyle(styleId);
  const keyed = (sources || []).map((s) => [style.sortKey(s), s]);
  keyed.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return keyed.map(([, s]) => s);
}

export function formatBibliography(sources, styleId) {
  const style = getStyle(styleId);
  return sortSources(sources, styleId).map((s) => style.entry(s));
}
