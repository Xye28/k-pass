import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchExtension, serveFixtures, readStore } from './harness.js';

let ext;
let server;
before(async () => {
  server = await serveFixtures();
  ext = await launchExtension({ hostPermissions: ['http://127.0.0.1/*'] });
});
after(async () => {
  await ext?.close();
  await server?.close();
});

async function openPopup(query = "", { clear = true } = {}) {
  const page = await ext.ctx.newPage();
  await page.goto(ext.url(`src/popup/popup.html${query}`));
  await page.waitForSelector('body[data-ready="true"]');
  if (clear) await page.click('[data-action="clear"]');
  return page;
}

test('popup defaults to Chinese and switches to English', async () => {
  const page = await openPopup();
  assert.equal((await page.textContent('[data-action="cite-page"]')).trim(), '引用当前网页');
  await page.click('[data-lang="en"]');
  assert.equal((await page.textContent('[data-action="cite-page"]')).trim(), 'Cite this page');
  await page.click('[data-lang="zh"]');
  await page.close();
});

test('cite current page fills the form and shows page text safely', async () => {
  const article = await ext.ctx.newPage();
  await article.goto(`${server.origin}/article.html`);
  const probe = await openPopup();
  const tabId = await probe.evaluate(async (origin) => (await chrome.tabs.query({ url: `${origin}/*` }))[0].id, server.origin);
  await probe.close();
  const page = await openPopup(`?tab=${tabId}`);
  await page.click('[data-action="cite-page"]');
  await page.waitForFunction(() => document.querySelector('[data-field="title"]').value.includes('Learning'));
  // HTML inside page metadata is stripped by the parser, never rendered.
  assert.equal(await page.inputValue('[data-field="title"]'), 'Learning to cite');
  assert.equal(await page.inputValue('[data-field="containerTitle"]'), 'Journal of Writing');
  assert.equal(await page.inputValue('[data-author="1"] [data-part="given"]'), 'Mary-Ann');
  const preview = await page.textContent('[data-preview="entry"]');
  assert.equal(preview.trim(), `Smith, J., & Lee, M.-A. (2019). Learning to cite. Journal of Writing, 12(3), 45–67. ${server.origin}/article.html`);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  assert.equal(await page.locator('[data-preview="entry"] img').count(), 0);
  await page.close();
  await article.close();
});

test('manual book entry previews APA and saves to the project', async () => {
  const page = await openPopup();
  await page.selectOption('[data-field="type"]', 'book');
  await page.click('[data-action="add-author"]');
  await page.fill('[data-author="0"] [data-part="family"]', 'Smith');
  await page.fill('[data-author="0"] [data-part="given"]', 'John Andrew');
  await page.fill('[data-field="title"]', 'The art of citation');
  await page.fill('[data-field="edition"]', '2');
  await page.fill('[data-field="publisher"]', 'Oxford University Press');
  await page.fill('[data-field="date"] [data-part="year"]', '2020');
  assert.equal((await page.textContent('[data-preview="entry"]')).trim(),
    'Smith, J. A. (2020). The art of citation (2nd ed.). Oxford University Press.');
  assert.equal((await page.textContent('[data-preview="intext"]')).trim(), '(Smith, 2020)');
  await page.click('[data-action="save"]');
  await page.waitForFunction(async () => {
    const s = (await chrome.storage.local.get('citehelper')).citehelper;
    return s && s.projects[0].sources.length === 1;
  });
  const store = await readStore(page);
  assert.equal(store.projects[0].sources[0].title, 'The art of citation');
  await page.close();
});

test('HTML typed into a field is shown as text, not run', async () => {
  const page = await openPopup();
  await page.fill('[data-field="title"]', '<img src=x onerror="window.__xss=2">');
  assert.ok((await page.textContent('[data-preview="entry"]')).includes('<img src=x'));
  assert.equal(await page.locator('[data-preview="entry"] img').count(), 0);
  assert.equal(await page.evaluate(() => window.__xss), undefined);
  await page.close();
});

test('DOI lookup while offline shows a message and keeps the form usable', async () => {
  await ext.ctx.route('**/api.crossref.org/**', (route) => route.abort('internetdisconnected'));
  const page = await openPopup();
  await page.fill('[data-field="lookup"]', '10.1038/nphys1170');
  await page.click('[data-action="lookup"]');
  await page.waitForFunction(() => document.querySelector('[data-status]').textContent.includes('网络'));
  assert.equal((await page.textContent('[data-status]')).trim(), '连不上网络。你可以先手动填写。');
  assert.equal(await page.isEnabled('[data-action="lookup"]'), true);
  assert.equal(await page.isEnabled('[data-field="title"]'), true);
  await ext.ctx.unroute('**/api.crossref.org/**');
  await page.close();
});

test('MLA toggle changes the preview', async () => {
  const page = await openPopup();
  await page.click('[data-style="mla9"]');
  await page.selectOption('[data-field="type"]', 'book');
  await page.fill('[data-field="title"]', 'the art of citation');
  assert.ok((await page.textContent('[data-preview="entry"]')).includes('The Art of Citation'));
  await page.click('[data-style="apa7"]');
  await page.close();
});

test('at the real popup height, status and preview do not overlap', async () => {
  const page = await ext.ctx.newPage();
  await page.setViewportSize({ width: 420, height: 600 });
  await page.goto(ext.url('src/popup/popup.html'));
  await page.waitForSelector('body[data-ready="true"]');
  await page.fill('[data-field="lookup"]', 'not an id');
  await page.click('[data-action="lookup"]');
  const status = await page.locator('[data-status]').boundingBox();
  const pass = await page.locator('.kp-pass').boundingBox();
  assert.ok(status.height > 10, `status height ${status.height}`);
  assert.ok(status.y + status.height <= pass.y + 1, `status bottom ${status.y + status.height} > preview top ${pass.y}`);
  await page.close();
});

test('an open popup follows a style change made in the manager', async () => {
  const page = await openPopup();
  await page.fill('[data-field="title"]', 'keep me');
  assert.equal((await page.textContent('[data-preview="style"]')).trim(), 'APA 7');
  const other = await ext.ctx.newPage();
  await other.goto(ext.url('src/manager/manager.html'));
  await other.waitForSelector('body[data-ready="true"]');
  await other.click('[data-style="mla9"]');
  await page.waitForFunction(() => document.querySelector('[data-preview="style"]').textContent.trim() === 'MLA 9');
  assert.equal(await page.inputValue('[data-field="title"]'), 'keep me');
  assert.equal(await page.getAttribute('[data-style="mla9"]', 'aria-pressed'), 'true');
  await other.click('[data-style="apa7"]');
  await other.close();
  await page.close();
});
