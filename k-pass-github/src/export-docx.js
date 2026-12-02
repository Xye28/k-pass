// Build a Word (.docx) reference list: Times New Roman 12 pt, double spaced,
// 0.5-inch hanging indent, italics preserved.
import { Document, Packer, Paragraph, TextRun, AlignmentType, LineRuleType } from '../vendor/docx.js';

const SPACING = { line: 480, lineRule: LineRuleType.AUTO, before: 0, after: 0 };

export async function buildDocx(entries, heading, { bold = true } = {}) {
  const doc = new Document({
    creator: 'K-pass',
    title: heading,
    styles: { default: { document: { run: { font: 'Times New Roman', size: 24 } } } },
    sections: [{
      properties: { page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } } },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: SPACING,
          children: [new TextRun(bold ? { text: heading, bold: true } : { text: heading })],
        }),
        ...entries.map((runs) => new Paragraph({
          spacing: SPACING,
          indent: { left: 720, hanging: 720 },
          children: runs.map((r) => new TextRun(r.italic ? { text: r.text, italics: true } : { text: r.text })),
        })),
      ],
    }],
  });
  if (typeof document !== 'undefined' && typeof Blob !== 'undefined') return Packer.toBlob(doc);
  return Packer.toBuffer(doc);
}

export function safeFilename(name) {
  return String(name || 'references').replace(/[\\/:*?"<>|]+/g, '_').trim() || 'references';
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
