// fetch() that never throws: always resolves to {ok:true,data} or {ok:false,error}.
export async function fetchJson(url, { fetchFn = globalThis.fetch, timeoutMs = 8000 } = {}) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      controller?.abort();
      resolve({ ok: false, error: 'timeout' });
    }, timeoutMs);
  });
  const work = (async () => {
    try {
      const res = await fetchFn(url, { signal: controller?.signal, headers: { Accept: 'application/json' } });
      if (res.status === 404) return { ok: false, error: 'notFound' };
      if (!res.ok) return { ok: false, error: 'bad' };
      try {
        return { ok: true, data: await res.json() };
      } catch {
        return { ok: false, error: 'bad' };
      }
    } catch (e) {
      return { ok: false, error: e?.name === 'AbortError' ? 'timeout' : 'offline' };
    }
  })();
  const result = await Promise.race([work, timeout]);
  clearTimeout(timer);
  return result;
}

export function decodeEntities(s) {
  return String(s || '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&');
}

export function stripTags(s) {
  return decodeEntities(String(s || '').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
}
