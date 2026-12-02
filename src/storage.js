// Projects and preferences, saved in chrome.storage.local under one key.
import { createSource } from './core/models.js';
import { STYLES } from './core/styles/index.js';

export const STORAGE_KEY = 'citehelper';
const DEFAULT_PROJECT = '我的第一个项目';
const NEW_PROJECT = '新项目';

function newId() {
  return globalThis.crypto?.randomUUID?.() || `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeProject(name = DEFAULT_PROJECT, style = 'apa7') {
  return { id: newId(), name, style, sources: [] };
}

export function defaultStore() {
  const p = makeProject();
  return { version: 1, lang: 'zh', teach: true, activeProjectId: p.id, projects: [p] };
}

function sanitize(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.projects)) return defaultStore();
  const projects = raw.projects
    .filter((p) => p && typeof p === 'object')
    .map((p) => ({
      id: String(p.id || newId()),
      name: String(p.name || '').trim() || NEW_PROJECT,
      style: STYLES[p.style] ? p.style : 'apa7',
      sources: (Array.isArray(p.sources) ? p.sources : []).filter((s) => s && typeof s === 'object').map(createSource),
    }));
  if (!projects.length) return defaultStore();
  return {
    version: 1,
    lang: ['zh', 'en'].includes(raw.lang) ? raw.lang : 'zh',
    teach: raw.teach !== false,
    activeProjectId: projects.some((p) => p.id === raw.activeProjectId) ? raw.activeProjectId : projects[0].id,
    projects,
  };
}

export function activeProject(store) {
  return store.projects.find((p) => p.id === store.activeProjectId) || store.projects[0];
}

// In-memory stand-in for chrome.storage.local (tests).
export function memoryArea() {
  let data = {};
  return {
    async get(key) {
      return key in data ? { [key]: structuredClone(data[key]) } : {};
    },
    async set(obj) {
      data = { ...data, ...structuredClone(obj) };
    },
  };
}

export function createStore(area = globalThis.chrome?.storage?.local) {
  const save = async (store) => area.set({ [STORAGE_KEY]: store });
  // Repairs (or creates) the stored data and writes the repaired version back,
  // so ids generated for defaults stay stable between calls.
  const load = async () => {
    const raw = (await area.get(STORAGE_KEY))?.[STORAGE_KEY];
    const store = sanitize(raw);
    if (JSON.stringify(store) !== JSON.stringify(raw)) await save(store);
    return store;
  };
  // Changes run one after another, so two quick changes never overwrite each other.
  let queue = Promise.resolve();
  const mutate = (fn) => {
    const run = queue.then(async () => {
      const store = await load();
      fn(store);
      await save(store);
      return store;
    });
    queue = run.catch(() => {});
    return run;
  };
  const project = (store, id) => store.projects.find((p) => p.id === id);

  return {
    load,
    save,
    addSource: (pid, source) => mutate((s) => project(s, pid)?.sources.push(createSource(source))),
    updateSource: (pid, source) => mutate((s) => {
      const p = project(s, pid);
      if (!p) return;
      const i = p.sources.findIndex((x) => x.id === source.id);
      if (i >= 0) p.sources[i] = createSource(source);
      else p.sources.push(createSource(source));
    }),
    deleteSource: (pid, id) => mutate((s) => {
      const p = project(s, pid);
      if (p) p.sources = p.sources.filter((x) => x.id !== id);
    }),
    async createProject(name) {
      const p = makeProject(String(name || '').trim() || NEW_PROJECT);
      await mutate((s) => {
        s.projects.push(p);
        s.activeProjectId = p.id;
      });
      return p;
    },
    renameProject: (id, name) => mutate((s) => {
      const p = project(s, id);
      if (p && String(name || '').trim()) p.name = String(name).trim();
    }),
    deleteProject: (id) => mutate((s) => {
      s.projects = s.projects.filter((p) => p.id !== id);
      if (!s.projects.length) s.projects.push(makeProject());
      if (!project(s, s.activeProjectId)) s.activeProjectId = s.projects[0].id;
    }),
    setActive: (id) => mutate((s) => {
      if (project(s, id)) s.activeProjectId = id;
    }),
    setStyle: (id, styleId) => mutate((s) => {
      const p = project(s, id);
      if (p && STYLES[styleId]) p.style = styleId;
    }),
    setPrefs: (prefs) => mutate((s) => {
      if (['zh', 'en'].includes(prefs.lang)) s.lang = prefs.lang;
      if (typeof prefs.teach === 'boolean') s.teach = prefs.teach;
    }),
  };
}
