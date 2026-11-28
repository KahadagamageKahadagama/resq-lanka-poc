import 'dotenv/config';
const e = process.env;

const src = (p, name, extra) => ({
  name,
  baseUrl: e[`${p}_BASE_URL`],
  key: e[`${p}_API_KEY`] || '',
  headerName: e[`${p}_AUTH_HEADER`] || 'Authorization',
  scheme: e[`${p}_AUTH_SCHEME`] ?? 'Bearer',
  queryParam: e[`${p}_QUERY_PARAM`] || '',
  paths: Object.fromEntries(extra.map((c) => [c, e[`${p}_PATH_${c.toUpperCase()}`] || ''])),
});

export const SOURCES = {
  rise: src('RISE', 'RISE Sri Lanka', ['rivers', 'rainfall', 'forecast', 'modelled', 'alerts', 'floodrisk']),
  meteo: src('METEO', 'Dept. of Meteorology', ['warnings', 'feed']),
};

// Endpoints the Met Dept docs say need an X-API-Key (the CAP/RSS feed does not).
const NEEDS_KEY = { meteo: ['warnings'] };

export const KINDS = {
  warnings: 'Official warning (CAP-based)',
  feed: 'Official warning feed (CAP RSS)',
  rivers: 'Observation',
  rainfall: 'Observation',
  forecast: 'Forecast (text bulletin)',
  modelled: 'Modelled forecast (not an observation)',
  alerts: 'Disaster alerts feed (see source field)',
  floodrisk: 'Flood-risk analysis (check data_status)',
};

export async function fetchOne(id, category, path) {
  const s = SOURCES[id];
  const base = { sourceId: id, source: s.name, category, kind: KINDS[category], retrievedAt: new Date().toISOString() };
  if (!path) return { ...base, status: 'not_configured', error: 'No path set in .env, so this was not tested.' };
  if (NEEDS_KEY[id]?.includes(category) && !s.key)
    return { ...base, status: 'needs_key', error: 'Documented as requiring an API key (X-API-Key). Request one from the Director General, Dept. of Meteorology. Not tested.' };

  const url = new URL(path, s.baseUrl);
  const shownUrl = url.toString(); // key is added after, so it never appears in output
  const headers = { Accept: 'application/json, application/xml;q=0.9, */*;q=0.5' };
  if (s.key) {
    if (s.queryParam) url.searchParams.set(s.queryParam, s.key);
    else headers[s.headerName] = s.scheme ? `${s.scheme} ${s.key}` : s.key;
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  const t0 = Date.now();
  try {
    const r = await fetch(url, { headers, signal: ctrl.signal });
    const text = await r.text();
    const contentType = r.headers.get('content-type') || '';
    let data = text.slice(0, 30000);
    let format = /xml|rss|atom/i.test(contentType) || /^\s*<\?xml|<rss|<feed|<alert/.test(text) ? 'xml' : 'text';
    if (/json/i.test(contentType) || /^\s*[\[{]/.test(text)) {
      try { data = JSON.parse(text); format = 'json'; } catch { /* keep text */ }
    }
    const limits = {};
    r.headers.forEach((v, k) => { if (/ratelimit|retry-after/i.test(k)) limits[k] = v; });
    return {
      ...base, url: shownUrl, status: r.ok ? 'ok' : 'http_error', httpStatus: r.status,
      contentType, format, ms: Date.now() - t0, lastModified: r.headers.get('last-modified'),
      rateLimitHeaders: limits, data,
    };
  } catch (err) {
    const code = err.cause?.code ? ` (${err.cause.code})` : '';
    return { ...base, url: shownUrl, status: 'unreachable', error: err.name === 'AbortError' ? 'Timeout after 15s' : err.message + code };
  } finally {
    clearTimeout(timer);
  }
}
