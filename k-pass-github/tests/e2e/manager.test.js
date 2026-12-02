import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launchExtension, readStore } from './harness.js';

let ext;
let page;

const book = (id, family, given, title) => ({
  id, type: 'book', title, publisher: 'Test Press', date: { year: 2020 },
  authors: family ? [{ kind: 'person', family, given, original: '' }] : [],
});
const SEED = {
  version: 1, lang: 'zh', teach: true, activeProjectId: 'p1',
  projects: [{ id: 'p1', name: 'Essay', style: 'apa7', sources: [
    book('s1', 'Zhang', 'Wei', 'Z book'), book('s2', 'Adams', 'Ann', 'A book'), book('s3', '', '', 'The zebra'),
  ] }],
};

const entryTexts = () => page.$$eval('[data-entry] .kp-ref', (els) => els.map((e) => e.textContent.trim()));

before(async () => {
  ext = await launchExtension();
  page = await ext.ctx.newPage();
  await page.goto(ext.url('src/manager/manager.html'));
  await page.evaluate((seed) => chrome.storage.local.set({ citehelper: seed }), SEED);
  await page.reload();
  await page.waitForSelector('body[data-ready="true"]');
});
after(async () => ext?.close());

test('lists sources sorted under the APA heading', async () => {
  assert.equal((await page.textContent('[data-heading]')).trim(), 'References');
  const texts = await entryTexts();
  assert.equal(texts.length, 3);
  assert.ok(texts[0].startsWith('Adams, A.'), texts[0]);
  assert.ok(texts[1].startsWith('The zebra'), texts[1]);
  assert.ok(texts[2].startsWith('Zhang, W.'), texts[2]);
  assert.equal((await page.textContent('[data-count]')).trim(), '3 条文献');
});

test('switching to MLA re-renders', async () => {
  await page.click('[data-style="mla9"]');
  await page.waitForFunction(() => document.querySelector('[data-heading]').textContent.includes('Works Cited'));
  assert.ok((await entryTexts())[0].startsWith('Adams, Ann. A Book.'));
  assert.equal((await readStore(page)).projects[0].style, 'mla9');
});

test('edit a source in the drawer', async () => {
  await page.click('[data-entry="s2"] [data-action="edit"]');
  await page.waitForSelector('[data-drawer]:not([hidden])');
  await page.fill('[data-drawer] [data-field="title"]', 'a new title');
  await page.click('[data-action="drawer-save"]');
  await page.waitForSelector('[data-drawer][hidden]', { state: 'attached' });
  await page.waitForFunction(() => document.querySelector('[data-entry="s2"] .kp-ref').textContent.includes('A New Title'));
  assert.equal((await readStore(page)).projects[0].sources.find((s) => s.id === 's2').title, 'a new title');
});

test('add a source by hand', async () => {
  await page.click('[data-action="new-source"]');
  await page.selectOption('[data-drawer] [data-field="type"]', 'book');
  await page.fill('[data-drawer] [data-field="title"]', 'manual book');
  await page.click('[data-action="drawer-save"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-entry]').length === 4);
});

test('delete needs two clicks', async () => {
  await page.click('[data-entry="s1"] [data-action="delete"]');
  assert.equal(await page.locator('[data-entry]').count(), 4);
  await page.click('[data-entry="s1"] [data-action="delete"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-entry]').length === 3);
});

test('export Word downloads a .docx with the entries', async () => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('[data-action="export"]')]);
  assert.equal(download.suggestedFilename(), 'Essay-MLA.docx');
  const file = join(mkdtempSync(join(tmpdir(), 'kp-dl-')), 'x.docx');
  await download.saveAs(file);
  const xml = execFileSync('unzip', ['-p', file, 'word/document.xml']).toString();
  assert.ok(xml.includes('Works Cited'));
  assert.ok(xml.includes('Adams, Ann.'));
});

test('copy all reports success', async () => {
  // The extension has clipboardWrite; reading the clipboard back is not allowed for extension pages in tests.
  await page.evaluate(() => { document.querySelector('[data-status]').textContent = ''; });
  await page.click('[data-action="copy-all"]');
  await page.waitForFunction(() => document.querySelector('[data-status]').textContent.length > 0);
  assert.equal((await page.textContent('[data-status]')).trim(), '已复制，可以粘贴到 Word 或 Google 文档');
});

test('create, rename and delete a project', async () => {
  await page.click('[data-action="new-project"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-project]').length === 2);
  assert.ok((await page.textContent('[data-empty]')).includes('还没有文献'));
  await page.fill('[data-field="project-name"]', 'EE');
  await page.press('[data-field="project-name"]', 'Enter');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-project] .kp-project__name')].some((b) => b.textContent.trim() === 'EE'));
  await page.click('[data-action="delete-project"]');
  await page.click('[data-action="delete-project"]');
  await page.waitForFunction(() => document.querySelectorAll('[data-project]').length === 1);
  assert.equal((await page.textContent('[data-project][aria-current="true"] .kp-project__name')).trim(), 'Essay');
  // after a confirmed delete the button is back to its normal, unarmed state
  assert.equal(await page.getAttribute('[data-action="delete-project"]', 'data-armed'), null);
  assert.equal((await page.textContent('[data-action="delete-project"]')).trim(), '删除');
});

test('language switch updates the page', async () => {
  await page.click('[data-lang="en"]');
  assert.equal((await page.textContent('[data-action="export"]')).trim(), 'Export Word');
  await page.click('[data-lang="zh"]');
});

test('the edit drawer keeps keyboard focus inside and returns it on close', async () => {
  await page.click('[data-action="new-source"]');
  await page.waitForSelector('[data-drawer]:not([hidden])');
  assert.equal(await page.getAttribute('[data-drawer]', 'role'), 'dialog');
  assert.equal(await page.getAttribute('[data-drawer]', 'aria-modal'), 'true');
  const inside = () => page.evaluate(() => document.querySelector('[data-drawer]').contains(document.activeElement));
  await page.focus('[data-action="drawer-save"]');
  await page.keyboard.press('Tab');
  assert.ok(await inside(), 'Tab from the last button stays in the drawer');
  await page.focus('[data-action="drawer-close"]');
  await page.keyboard.press('Shift+Tab');
  assert.ok(await inside(), 'Shift+Tab from the first button stays in the drawer');
  await page.keyboard.press('Escape');
  await page.waitForSelector('[data-drawer][hidden]', { state: 'attached' });
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.action), 'new-source');
});
