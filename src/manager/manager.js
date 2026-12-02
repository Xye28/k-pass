// Project manager: projects, the sorted reference list, editing, copy and Word export.
import { createStore, activeProject } from '../storage.js';
import { getStyle, sortSources } from '../core/styles/index.js';
import { toHtml } from '../core/richtext.js';
import { renderSourceForm, blankSource } from '../ui/form.js';
import { applyI18n, setPressed, h } from '../ui/common.js';
import { buildDocx, downloadBlob, safeFilename } from '../export-docx.js';
import { copyRich } from '../clipboard.js';
import { t } from '../i18n.js';

const $ = (sel) => document.querySelector(sel);
const store = createStore();
let data = await store.load();
let status = null;
let editing = null; // { form, isNew, returnFocus }
const armed = new Map(); // two-click delete: key -> timer

const tr = (key, vars) => t(key, data.lang, vars);
const project = () => activeProject(data);

function setStatus(key, kind = 'ok') {
  status = key ? { key, kind } : null;
  const el = $('[data-status]');
  el.textContent = key ? tr(key) : '';
  el.dataset.kind = key ? kind : '';
}

// First click arms the button, second click within 4 s confirms.
function confirmTwice(key, button, labelKey, action) {
  if (armed.has(key)) {
    clearTimeout(armed.get(key));
    armed.delete(key);
    button.textContent = tr(labelKey);
    delete button.dataset.armed;
    return action();
  }
  button.textContent = tr('ui.confirmDelete');
  button.dataset.armed = 'true';
  armed.set(key, setTimeout(() => {
    armed.delete(key);
    button.textContent = tr(labelKey);
    delete button.dataset.armed;
  }, 4000));
  return undefined;
}

function renderProjects() {
  $('[data-projects]').replaceChildren(...data.projects.map((p) => h('button', {
    type: 'button', class: 'kp-project', 'data-project': p.id,
    'aria-current': String(p.id === data.activeProjectId),
    onclick: async () => { data = await store.setActive(p.id); render(); },
  }, h('span', { class: 'kp-project__name' }, p.name), h('span', { class: 'kp-project__n' }, String(p.sources.length)))));
}

function renderEntries() {
  const p = project();
  const style = getStyle(p.style);
  $('[data-heading]').textContent = style.heading;
  $('[data-heading]').dataset.style = style.id;
  const sorted = sortSources(p.sources, p.style);
  $('[data-entries]').replaceChildren(...sorted.map((s) => {
    const entry = style.entry(s);
    const del = h('button', { type: 'button', class: 'kp-ghost kp-danger', 'data-action': 'delete' }, tr('ui.delete'));
    del.addEventListener('click', () => confirmTwice(`src:${s.id}`, del, 'ui.delete', async () => {
      data = await store.deleteSource(p.id, s.id);
      render();
    }));
    const ref = h('div', { class: 'kp-ref' });
    ref.innerHTML = toHtml(entry); // toHtml escapes every piece of text
    const cite = h('span', { class: 'kp-intext' });
    cite.innerHTML = toHtml(style.inText(s));
    return h('div', { class: 'kp-entry', 'data-entry': s.id },
      ref,
      h('div', { class: 'kp-entry__meta' },
        h('span', { class: 'kp-entry__label' }, tr('ui.inText')), cite,
        h('span', { class: 'kp-entry__actions' },
          h('button', { type: 'button', class: 'kp-ghost', 'data-action': 'edit', onclick: () => openDrawer(s) }, tr('ui.edit')),
          h('button', {
            type: 'button', class: 'kp-ghost', 'data-action': 'copy',
            onclick: async () => setStatus((await copyRich([entry])) ? 'ui.copied' : 'ui.copyFailed', 'ok'),
          }, tr('ui.copy')),
          del)));
  }));
  const empty = $('[data-empty]');
  empty.hidden = sorted.length > 0;
  empty.textContent = tr('ui.empty');
}

function render() {
  applyI18n(document, data.lang);
  const p = project();
  renderProjects();
  const nameInput = $('[data-field="project-name"]');
  if (document.activeElement !== nameInput) nameInput.value = p.name;
  $('[data-count]').textContent = tr('ui.entries', { n: p.sources.length });
  setPressed(document.querySelectorAll('[data-style]'), (b) => b.dataset.style === p.style);
  setPressed(document.querySelectorAll('[data-lang]'), (b) => b.dataset.lang === data.lang);
  $('[data-field="teach"]').checked = data.teach;
  const hasSources = p.sources.length > 0;
  $('[data-action="export"]').disabled = !hasSources;
  $('[data-action="copy-all"]').disabled = !hasSources;
  renderEntries();
  if (status) setStatus(status.key, status.kind);
  if (editing) {
    editing.form.setOptions({ lang: data.lang, teach: data.teach, styleId: p.style });
    $('[data-drawer-title]').textContent = tr(editing.isNew ? 'ui.newSource' : 'ui.editing');
  }
}

// ---------- drawer ----------
function openDrawer(source) {
  const isNew = !source;
  const p = project();
  editing = {
    isNew,
    returnFocus: document.activeElement,
    form: renderSourceForm($('[data-drawer-form]'), source || blankSource('webpage'),
      { lang: data.lang, teach: data.teach, styleId: p.style }),
  };
  $('[data-drawer-title]').textContent = tr(isNew ? 'ui.newSource' : 'ui.editing');
  $('[data-drawer]').hidden = false;
  document.body.classList.add('kp-drawer-open');
  $('[data-drawer] [data-field="title"]')?.focus();
}

function closeDrawer() {
  const back = editing?.returnFocus;
  editing?.form.destroy();
  editing = null;
  $('[data-drawer]').hidden = true;
  document.body.classList.remove('kp-drawer-open');
  if (back?.isConnected) back.focus();
}

// Keep Tab / Shift+Tab inside the open drawer.
$('[data-drawer]').addEventListener('keydown', (e) => {
  if (e.key !== 'Tab') return;
  const focusable = [...$('[data-drawer]').querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

async function saveDrawer() {
  if (!editing) return;
  const source = editing.form.getSource();
  const p = project();
  data = editing.isNew ? await store.addSource(p.id, source) : await store.updateSource(p.id, source);
  closeDrawer();
  render();
}

// ---------- actions ----------
async function exportWord() {
  const p = project();
  const style = getStyle(p.style);
  const entries = sortSources(p.sources, p.style).map((s) => style.entry(s));
  const blob = await buildDocx(entries, style.heading, { bold: style.id === 'apa7' });
  downloadBlob(blob, `${safeFilename(p.name)}-${style.id === 'apa7' ? 'APA' : 'MLA'}.docx`);
  setStatus('ui.exported');
}

async function copyAll() {
  const p = project();
  const style = getStyle(p.style);
  const ok = await copyRich(sortSources(p.sources, p.style).map((s) => style.entry(s)));
  setStatus(ok ? 'ui.copied' : 'ui.copyFailed', ok ? 'ok' : 'warn');
}

async function renameFromInput() {
  const input = $('[data-field="project-name"]');
  const name = input.value.trim();
  if (!name) {
    input.value = project().name;
    return;
  }
  if (name !== project().name) {
    data = await store.renameProject(project().id, name);
    render();
  }
}

$('[data-action="new-project"]').addEventListener('click', async () => {
  await store.createProject(tr('ui.newProjectName'));
  data = await store.load();
  setStatus(null);
  render();
  $('[data-field="project-name"]').select();
});
$('[data-action="delete-project"]').addEventListener('click', (e) => confirmTwice('project', e.currentTarget, 'ui.delete', async () => {
  data = await store.deleteProject(project().id);
  setStatus(null);
  render();
}));
$('[data-field="project-name"]').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') e.target.blur();
  if (e.key === 'Escape') { e.target.value = project().name; e.target.blur(); }
});
$('[data-field="project-name"]').addEventListener('blur', renameFromInput);
document.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', async () => {
  data = await store.setStyle(project().id, b.dataset.style);
  render();
}));
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', async () => {
  data = await store.setPrefs({ lang: b.dataset.lang });
  render();
}));
$('[data-field="teach"]').addEventListener('change', async (e) => {
  data = await store.setPrefs({ teach: e.target.checked });
  render();
});
$('[data-action="new-source"]').addEventListener('click', () => openDrawer(null));
$('[data-action="export"]').addEventListener('click', exportWord);
$('[data-action="copy-all"]').addEventListener('click', copyAll);
$('[data-action="drawer-save"]').addEventListener('click', saveDrawer);
$('[data-action="drawer-cancel"]').addEventListener('click', closeDrawer);
$('[data-action="drawer-close"]').addEventListener('click', closeDrawer);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && editing) closeDrawer(); });

// Sources saved from the popup show up here without a reload.
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local' && changes.citehelper) {
    data = await store.load();
    render();
  }
});

render();
document.body.dataset.ready = 'true';
