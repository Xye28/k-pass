import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../../manifest.json', import.meta.url), 'utf8'));
const root = new URL('../../', import.meta.url);

test('manifest v3 with the minimum permissions', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.name, 'K-pass');
  assert.deepEqual(manifest.permissions, ['activeTab', 'scripting', 'storage', 'clipboardWrite']);
  assert.deepEqual(manifest.host_permissions, ['https://api.crossref.org/*', 'https://openlibrary.org/*']);
});
test('every file the manifest names exists', () => {
  const files = [manifest.action.default_popup, ...Object.values(manifest.icons), ...Object.values(manifest.action.default_icon)];
  for (const f of files) assert.ok(existsSync(new URL(f, root)), f);
});
