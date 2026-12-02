// Dates are stored as {year, month, day}; any part may be null.

export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
  'August', 'September', 'October', 'November', 'December'];
export const MLA_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.',
  'Sept.', 'Oct.', 'Nov.', 'Dec.'];

export function emptyDate() {
  return { year: null, month: null, day: null };
}

function build(year, month, day) {
  const y = Number(year);
  if (!Number.isInteger(y) || y < 1 || y > 9999) return emptyDate();
  const m = Number(month);
  if (!Number.isInteger(m) || m < 1 || m > 12) return { year: y, month: null, day: null };
  const dd = Number(day);
  if (!Number.isInteger(dd) || dd < 1 || dd > 31) return { year: y, month: m, day: null };
  return { year: y, month: m, day: dd };
}

function monthFromWord(word) {
  const w = word.toLowerCase().replace(/\./g, '');
  if (w.length < 3) return null;
  const i = MONTHS_EN.findIndex((name) => name.toLowerCase().startsWith(w.slice(0, 3)));
  return i >= 0 ? i + 1 : null;
}

export function parseDate(input) {
  const s = String(input ?? '').trim();
  if (!s) return emptyDate();
  let m = s.match(/^(\d{4})(?:[-/.](\d{1,2})(?:[-/.](\d{1,2}))?)?(?:[T\s].*)?$/);
  if (m) return build(m[1], m[2], m[3]);
  m = s.match(/^(\d{4})年(?:(\d{1,2})月(?:(\d{1,2})日)?)?/);
  if (m) return build(m[1], m[2], m[3]);
  m = s.match(/^([A-Za-z.]+)\s+(?:(\d{1,2}),?\s+)?(\d{4})$/); // March 5, 2023 / Sept 2019
  if (m && monthFromWord(m[1])) return build(m[3], monthFromWord(m[1]), m[2]);
  m = s.match(/^(\d{1,2})\s+([A-Za-z.]+)\s+(\d{4})$/); // 5 Mar. 2023
  if (m && monthFromWord(m[2])) return build(m[3], monthFromWord(m[2]), m[1]);
  return emptyDate();
}

export function isEmptyDate(d) {
  return !d || !d.year;
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

// Keep only the parts of a date that exist on the calendar:
// month 13 or a day without a month is dropped; Feb 30 keeps year and month.
export function normalizeDate(d) {
  const year = intIn(d?.year, 1, 9999) ? d.year : null;
  if (!year) return emptyDate();
  const month = intIn(d?.month, 1, 12) ? d.month : null;
  if (!month) return { year, month: null, day: null };
  const day = intIn(d?.day, 1, daysInMonth(year, month)) ? d.day : null;
  return { year, month, day };
}

// True when every part that was filled in is real (empty dates are valid).
export function isValidDate(d) {
  const filled = ['year', 'month', 'day'].filter((k) => d?.[k] !== null && d?.[k] !== undefined);
  const n = normalizeDate(d);
  return filled.every((k) => n[k] === d[k]);
}
