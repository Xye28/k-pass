// Popup: cite the current page, look up a DOI/ISBN, check the form, save to a project.
import { createStore, activeProject } from '../storage.js';
import { createSource, detectIdentifier } from '../core/models.js';
import { extractPageMeta, parsePageMeta } from '../lookup/pagemeta.js';
import { lookupDoi } from '../lookup/crossref.js';
import { lookupIsbn } from '../lookup/openlibrary.js';
import { renderSourceForm, blankSource } from '../ui/form.js';
import { applyI18n, setPressed, debounce } from '../ui/common.js';
import { realAuthors } from '../core/styles/shared.js';
import { t } from '../i18n.js';
import { h } from '../ui/common.js';

const DRAFT_KEY = 'kpass-draft';
const draftArea = chrome.storage.session || chrome.storage.local;
const $ = (sel) => document.querySelector(sel);
const store = createStore();
const params = new URLSearchParams(location.search);

let data = await store.load();
let status = null; // { key, kind, vars }

const saveDraft = debounce((source) => draftArea.set({ [DRAFT_KEY]: source }), 250);
const draft = (await draftArea.get(DRAFT_KEY))[DRAFT_KEY];
const form = renderSourceForm($('[data-form]'), draft || blankSource('webpage'), {
  ...formOptions(),
  previewIn: $('[data-preview-slot]'),
  onChange: saveDraft,
});

function formOptions() {
  return { lang: data.lang, teach: data.teach, styleId: activeProject(data).style };
}

function setStatus(key, kind = 'info', vars = {}) {
  status = key ? { key, kind, vars } : null;
  const el = $('[data-status]');
  el.textContent = status ? t(key, data.lang, vars) : '';
  el.dataset.kind = status ? kind : '';
}

function renderChrome() {
  applyI18n(document, data.lang);
  const select = $('[data-field="project"]');
  select.replaceChildren(...data.projects.map((p) => h('option', { value: p.id }, p.name)));
  select.value = data.activeProjectId;
  setPressed(document.querySelectorAll('[data-style]'), (b) => b.dataset.style === activeProject(data).style);
  setPressed(document.querySelectorAll('[data-lang]'), (b) => b.dataset.lang === data.lang);
  $('[data-field="teach"]').checked = data.teach;
  if (status) setStatus(status.key, status.kind, status.vars);
}

function refresh() {
  renderChrome();
  form.setOptions(formOptions());
  appliedOptions = JSON.stringify(formOptions());
}

function busy(on) {
  for (const sel of ['[data-action="cite-page"]', '[data-action="lookup"]']) $(sel).disabled = on;
  document.body.toggleAttribute('aria-busy', on);
}

// Page data and Crossref data are combined: Crossref wins, page fills the gaps.
function merge(primary, fallback) {
  const out = { ...primary };
  for (const [k, v] of Object.entries(fallback)) {
    const cur = out[k];
    const empty = cur === undefined || cur === '' || (Array.isArray(cur) && !cur.length) || (k === 'date' && !cur?.year);
    if (empty) out[k] = v;
  }
  return out;
}

async function targetTabId() {
  if (params.get('tab')) return Number(params.get('tab'));
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tab?.id ?? null;
}

async function citePage() {
  busy(true);
  setStatus('status.loading');
  try {
    const tabId = await targetTabId();
    if (tabId === null) return setStatus('status.noTab', 'warn');
    let raw;
    try {
      const [res] = await chrome.scripting.executeScript({ target: { tabId }, func: extractPageMeta });
      raw = res?.result;
    } catch {
      raw = null;
    }
    if (!raw) return setStatus('status.cannotReadPage', 'warn');
    const fromPage = parsePageMeta(raw);
    let source = createSource(fromPage);
    if (fromPage.doi) {
      const r = await lookupDoi(fromPage.doi);
      if (r.ok) source = createSource(merge({ ...r.source, id: source.id, url: fromPage.url }, fromPage));
    }
    form.setSource(source);
    setStatus('status.filled', 'ok');
  } finally {
    busy(false);
  }
}

async function lookup() {
  const { kind, value } = detectIdentifier($('[data-field="lookup"]').value);
  if (kind === 'url') return setStatus('status.urlTip', 'info');
  if (!kind) return setStatus('status.invalidId', 'warn');
  busy(true);
  setStatus('status.loading');
  try {
    const r = kind === 'doi' ? await lookupDoi(value) : await lookupIsbn(value);
    if (!r.ok) return setStatus(`status.${r.error}`, 'warn');
    form.setSource(r.source);
    setStatus('status.filled', 'ok');
  } finally {
    busy(false);
  }
}

async function save() {
  const source = form.getSource();
  if (!source.title.trim() && !realAuthors(source.authors).length) return setStatus('issue.noTitle', 'warn');
  const project = activeProject(data);
  data = await store.addSource(project.id, source);
  form.setSource(blankSource(source.type));
  await draftArea.remove(DRAFT_KEY);
  setStatus('ui.saved', 'ok', { name: project.name });
}

$('[data-action="cite-page"]').addEventListener('click', citePage);
$('[data-action="lookup"]').addEventListener('click', lookup);
$('[data-field="lookup"]').addEventListener('keydown', (e) => { if (e.key === 'Enter') lookup(); });
$('[data-action="save"]').addEventListener('click', save);
$('[data-action="clear"]').addEventListener('click', async () => {
  form.setSource(blankSource(form.getSource().type));
  await draftArea.remove(DRAFT_KEY);
  setStatus(null);
});
$('[data-action="open-manager"]').addEventListener('click', async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL('src/manager/manager.html') });
  window.close();
});
$('[data-field="project"]').addEventListener('change', async (e) => { data = await store.setActive(e.target.value); refresh(); });
document.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', async () => {
  data = await store.setStyle(activeProject(data).id, b.dataset.style);
  refresh();
}));
document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', async () => {
  data = await store.setPrefs({ lang: b.dataset.lang });
  refresh();
}));
$('[data-field="teach"]').addEventListener('change', async (e) => {
  data = await store.setPrefs({ teach: e.target.checked });
  refresh();
});
// Changes made elsewhere (e.g. the manager) show up here; the form keeps what was typed.
let appliedOptions = JSON.stringify(formOptions());
chrome.storage.onChanged.addListener(async (changes, area) => {
  if (area === 'local' && changes.citehelper) {
    data = await store.load();
    renderChrome();
    const next = JSON.stringify(formOptions());
    if (next !== appliedOptions) {
      appliedOptions = next;
      form.setOptions(formOptions());
    }
  }
});

renderChrome();
document.body.dataset.ready = 'true';
