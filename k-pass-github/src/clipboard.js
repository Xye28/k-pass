// Copy citations with italics kept (HTML) plus a plain-text fallback.
import { toHtml, toPlain } from './core/richtext.js';

const PARA = 'margin:0 0 0 0.5in;text-indent:-0.5in;line-height:2;font-family:\'Times New Roman\',serif;font-size:12pt';

export function richHtml(entries) {
  return entries.map((runs) => `<p style="${PARA}">${toHtml(runs)}</p>`).join('');
}

export function plainText(entries) {
  return entries.map(toPlain).join('\n');
}

export async function copyRich(entries) {
  const html = richHtml(entries);
  const text = plainText(entries);
  try {
    if (globalThis.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([text], { type: 'text/plain' }),
      })]);
      return true;
    }
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
}
