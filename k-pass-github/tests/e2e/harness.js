// Launch Chromium with the extension loaded (Playwright), and serve test pages.
import { chromium } from 'playwright';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURES = join(ROOT, 'tests', 'e2e', 'fixtures');

// Chrome derives an unpacked extension's id from the SHA-256 of its path (hex digits 0-f → letters a-p).
function extensionIdFor(path) {
  return createHash('sha256').update(path).digest('hex').slice(0, 32)
    .replace(/[0-9a-f]/g, (c) => String.fromCharCode(97 + parseInt(c, 16)));
}

export async function launchExtension({ hostPermissions = [] } = {}) {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'kpass-ext-')));
  for (const item of ['manifest.json', 'src', 'vendor', 'icons']) cpSync(join(ROOT, item), join(dir, item), { recursive: true });
  const manifest = JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8'));
  manifest.host_permissions = [...manifest.host_permissions, ...hostPermissions];
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
  const ctx = await chromium.launchPersistentContext('', {
    headless: true,
    channel: 'chromium',
    acceptDownloads: true,
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`],
  });
  const extId = extensionIdFor(dir);
  return {
    ctx,
    extId,
    url: (p) => `chrome-extension://${extId}/${p}`,
    close: () => ctx.close(),
  };
}

const TYPES = { '.html': 'text/html; charset=utf-8', '.json': 'application/json' };

export function serveFixtures() {
  const server = createServer((req, res) => {
    try {
      const file = join(FIXTURES, decodeURIComponent(new URL(req.url, 'http://x').pathname));
      if (!file.startsWith(FIXTURES)) throw new Error('outside');
      const body = readFileSync(file);
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'text/plain' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('not found');
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((r) => server.close(r)),
  })));
}

export async function readStore(page) {
  return page.evaluate(async () => (await chrome.storage.local.get('citehelper')).citehelper);
}
