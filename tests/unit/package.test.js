import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeZip } from '../../tools/package.mjs';

test('package zip holds only the extension files and unzips cleanly', async () => {
  const out = join(mkdtempSync(join(tmpdir(), 'kp-zip-')), 'k-pass.zip');
  await makeZip(out);
  assert.ok(existsSync(out));
  const list = execFileSync('unzip', ['-Z1', out]).toString().trim().split('\n');
  assert.ok(list.includes('manifest.json'));
  assert.ok(list.includes('src/popup/popup.html'));
  assert.ok(list.includes('vendor/docx.js'));
  assert.ok(list.includes('icons/icon128.png'));
  assert.ok(!list.some((f) => /^(tests|docs|tools|node_modules)\//.test(f)), list.join(','));
  execFileSync('unzip', ['-tq', out]); // throws if any CRC is wrong
  const manifest = JSON.parse(execFileSync('unzip', ['-p', out, 'manifest.json']).toString());
  assert.equal(manifest.name, 'K-pass');
});
