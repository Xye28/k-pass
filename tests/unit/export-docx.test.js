import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildDocx } from '../../src/export-docx.js';
import { richHtml, plainText } from '../../src/clipboard.js';
import { apa7 } from '../../src/core/styles/apa7.js';
import * as F from './fixtures.js';

async function documentXml(entries, heading, opts) {
  const out = await buildDocx(entries, heading, opts);
  const buf = Buffer.isBuffer(out) ? out : Buffer.from(await out.arrayBuffer());
  const file = join(mkdtempSync(join(tmpdir(), 'cite-')), 'out.docx');
  writeFileSync(file, buf);
  return execFileSync('unzip', ['-p', file, 'word/document.xml']).toString();
}

test('docx has heading, hanging indent, double spacing and italics', async () => {
  const xml = await documentXml([apa7.entry(F.journal)], 'References', { bold: true });
  assert.ok(xml.includes('References'));
  assert.ok(xml.includes('w:hanging="720"'), 'hanging indent');
  assert.ok(xml.includes('w:line="480"'), 'double spacing');
  assert.ok(xml.includes('<w:i/>'), 'italic run');
  assert.ok(xml.includes('Journal of Writing'));
  assert.ok(xml.includes('<w:b/>'), 'bold heading for APA');
  assert.ok(xml.includes('w:jc w:val="center"'), 'centered heading');
});

test('MLA heading is not bold', async () => {
  const xml = await documentXml([apa7.entry(F.book)], 'Works Cited', { bold: false });
  assert.ok(!xml.includes('<w:b/>'));
});

test('special characters survive', async () => {
  const xml = await documentXml([[{ text: 'A & B <C> “D”', italic: false }]], 'References', {});
  assert.ok(xml.includes('A &amp; B &lt;C&gt; “D”'));
});

test('clipboard html uses hanging indent and escapes text', () => {
  const html = richHtml([[{ text: '<b>x</b>', italic: false }, { text: 'Y', italic: true }]]);
  assert.ok(html.includes('text-indent:-0.5in'));
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt;<i>Y</i>'));
  assert.equal(plainText([[{ text: 'a', italic: false }], [{ text: 'b', italic: true }]]), 'a\nb');
});
