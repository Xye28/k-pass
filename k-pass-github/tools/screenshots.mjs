// Regenerates docs/screenshots/*.png (needs the dev dependency "playwright").
import { mkdirSync } from 'node:fs';
import { launchExtension, serveFixtures } from '../tests/e2e/harness.js';
import * as F from '../tests/unit/fixtures.js';

const OUT = new URL('../docs/screenshots/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const server = await serveFixtures();
const ext = await launchExtension({ hostPermissions: ['http://127.0.0.1/*'] });
const seed = {
  version: 1, lang: 'zh', teach: true, activeProjectId: 'p1',
  projects: [
    { id: 'p1', name: 'Math EE', style: 'apa7', sources: [F.journal, F.book, F.webpage, F.video, F.chineseBook, F.news, F.chapter] },
    { id: 'p2', name: 'Physics IA', style: 'mla9', sources: [F.book] },
  ],
};

const manager = await ext.ctx.newPage();
await manager.setViewportSize({ width: 1280, height: 860 });
await manager.goto(ext.url('src/manager/manager.html'));
await manager.evaluate((s) => chrome.storage.local.set({ citehelper: s }), JSON.parse(JSON.stringify(seed)));
await manager.reload();
await manager.waitForSelector('body[data-ready="true"]');
await manager.waitForTimeout(300);
await manager.screenshot({ path: `${OUT}manager.png` });

const article = await ext.ctx.newPage();
await article.goto(`${server.origin}/article.html`);
const tabId = await manager.evaluate(async (o) => (await chrome.tabs.query({ url: `${o}/*` }))[0].id, server.origin);
for (const lang of ['zh', 'en']) {
  const popup = await ext.ctx.newPage();
  await popup.setViewportSize({ width: 420, height: 600 });
  await popup.goto(ext.url(`src/popup/popup.html?tab=${tabId}`));
  await popup.waitForSelector('body[data-ready="true"]');
  await popup.click(`[data-lang="${lang}"]`);
  await popup.click('[data-action="clear"]');
  await popup.click('[data-action="cite-page"]');
  await popup.waitForFunction(() => document.querySelector('[data-field="title"]').value.length > 0);
  await popup.waitForTimeout(300);
  await popup.screenshot({ path: `${OUT}popup-${lang}.png` });
  await popup.close();
}
await ext.close();
await server.close();
console.log('docs/screenshots/: manager.png popup-zh.png popup-en.png');
