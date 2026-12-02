// Rich text: a citation is a list of "runs", each plain or italic.

export class RunBuilder {
  constructor() { this._runs = []; }

  add(text, italic = false) {
    if (text === null || text === undefined || text === '') return this;
    const s = String(text);
    const last = this._runs[this._runs.length - 1];
    if (last && last.italic === italic) last.text += s;
    else this._runs.push({ text: s, italic });
    return this;
  }

  addRuns(runs) {
    for (const r of runs || []) this.add(r.text, r.italic);
    return this;
  }

  lastChar() {
    const last = this._runs[this._runs.length - 1];
    return last ? last.text.trimEnd().slice(-1) : '';
  }

  // Add closing punctuation unless the text already ends with something equivalent.
  endWith(ch) {
    const c = this.lastChar();
    if (ch === '.' && ['.', '?', '!'].includes(c)) return this;
    if (ch === ',' && ['?', '!'].includes(c)) return this;
    return this.add(ch, false);
  }

  isEmpty() { return this._runs.length === 0; }

  runs() { return this._runs.map((r) => ({ ...r })); }
}

export function toPlain(runs) {
  return (runs || []).map((r) => r.text).join('');
}

export function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toHtml(runs) {
  return (runs || [])
    .map((r) => (r.italic ? `<i>${escapeHtml(r.text)}</i>` : escapeHtml(r.text)))
    .join('');
}
