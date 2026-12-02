import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, memoryArea, defaultStore, activeProject, STORAGE_KEY } from '../../src/storage.js';
import { createSource } from '../../src/core/models.js';

const fresh = () => createStore(memoryArea());

test('load on empty storage gives defaults', async () => {
  const s = await fresh().load();
  assert.equal(s.version, 1);
  assert.equal(s.lang, 'zh');
  assert.equal(s.teach, true);
  assert.equal(s.projects.length, 1);
  assert.equal(s.projects[0].name, '我的第一个项目');
  assert.equal(s.projects[0].style, 'apa7');
  assert.equal(s.activeProjectId, s.projects[0].id);
});

test('load on garbage gives defaults', async () => {
  const area = memoryArea();
  await area.set({ [STORAGE_KEY]: 42 });
  const s = await createStore(area).load();
  assert.equal(s.projects.length, 1);
});

test('load repairs a dangling activeProjectId and bad sources', async () => {
  const area = memoryArea();
  const base = defaultStore();
  base.activeProjectId = 'missing';
  base.lang = 'fr';
  base.projects[0].sources = [{ title: 'kept', bogus: true }, null];
  await area.set({ [STORAGE_KEY]: base });
  const s = await createStore(area).load();
  assert.equal(s.activeProjectId, s.projects[0].id);
  assert.equal(s.lang, 'zh');
  assert.equal(s.projects[0].sources.length, 1);
  assert.equal(s.projects[0].sources[0].title, 'kept');
  assert.equal('bogus' in s.projects[0].sources[0], false);
});

test('add, update and delete a source; data persists across store instances', async () => {
  const area = memoryArea();
  const st = createStore(area);
  const { activeProjectId: pid } = await st.load();
  const src = createSource({ type: 'book', title: 'A' });
  await st.addSource(pid, src);
  let s = await createStore(area).load();
  assert.equal(s.projects[0].sources[0].title, 'A');
  await st.updateSource(pid, { ...src, title: 'B' });
  s = await st.load();
  assert.equal(s.projects[0].sources.length, 1);
  assert.equal(s.projects[0].sources[0].title, 'B');
  s = await st.deleteSource(pid, src.id);
  assert.equal(s.projects[0].sources.length, 0);
});

test('create, rename, switch and delete projects', async () => {
  const st = fresh();
  const first = (await st.load()).projects[0];
  const p = await st.createProject('EE');
  let s = await st.load();
  assert.equal(s.projects.length, 2);
  assert.equal(s.activeProjectId, p.id);
  assert.equal(activeProject(s).name, 'EE');
  s = await st.renameProject(p.id, 'Extended Essay');
  assert.equal(activeProject(s).name, 'Extended Essay');
  s = await st.setStyle(p.id, 'mla9');
  assert.equal(activeProject(s).style, 'mla9');
  s = await st.setActive(first.id);
  assert.equal(s.activeProjectId, first.id);
  s = await st.setActive(p.id);
  s = await st.deleteProject(p.id);
  assert.equal(s.projects.length, 1);
  assert.equal(s.activeProjectId, first.id);
});

test('deleting the last project recreates a default one', async () => {
  const st = fresh();
  const only = (await st.load()).projects[0];
  const s = await st.deleteProject(only.id);
  assert.equal(s.projects.length, 1);
  assert.notEqual(s.projects[0].id, only.id);
  assert.equal(s.activeProjectId, s.projects[0].id);
});

test('prefs', async () => {
  const s = await fresh().setPrefs({ lang: 'en', teach: false });
  assert.equal(s.lang, 'en');
  assert.equal(s.teach, false);
});

test('blank project names fall back to a default name; bad style ignored', async () => {
  const st = fresh();
  const p = await st.createProject('   ');
  assert.equal(p.name, '新项目');
  const s = await st.setStyle(p.id, 'chicago');
  assert.equal(activeProject(s).style, 'apa7');
});

test('changes made at the same moment are all kept (no lost update)', async () => {
  const st = fresh();
  const first = (await st.load()).projects[0];
  const second = await st.createProject('Second');
  await Promise.all([st.renameProject(first.id, 'Renamed'), st.setActive(first.id), st.setPrefs({ lang: 'en' })]);
  const s = await st.load();
  assert.equal(s.projects.find((p) => p.id === first.id).name, 'Renamed');
  assert.equal(s.activeProjectId, first.id);
  assert.equal(s.lang, 'en');
  assert.ok(s.projects.some((p) => p.id === second.id));
});
