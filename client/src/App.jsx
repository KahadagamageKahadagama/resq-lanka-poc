import { useEffect, useState } from 'react';

const findRows = (d, depth = 0) => {
  if (Array.isArray(d)) return d.length && d[0] && typeof d[0] === 'object' ? d : null;
  if (d && typeof d === 'object' && depth < 3) for (const v of Object.values(d)) { const r = findRows(v, depth + 1); if (r) return r; }
  return null;
};
const cell = (v) => (v == null ? '' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v));
const fmt = (iso) => (iso && !isNaN(new Date(iso)) ? new Date(iso).toLocaleString() : iso || '-');

// RSS items -> rows (generic: every child tag of <item> becomes a column)
const rssRows = (xml) => {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return [...doc.querySelectorAll('item')].map((it) => Object.fromEntries([...it.children].map((c) => [c.tagName, c.textContent.trim()])));
};

// Fields documented in the Met Dept /api/warnings example response
const WARN_COLS = ['name', 'warning_label', 'districts', 'valid_from', 'valid_to', 'issued_at', 'likelihood', 'impact', 'summary'];

// Status/timestamp fields documented in the RISE OpenAPI schemas
const META_KEYS = ['data_status', 'dataStatus', 'status_message', 'last_updated_utc', 'lastUpdated', 'generatedAt', 'generated_at', 'fetched_at_utc', 'fetched_at', 'latest_observation_at', 'source', 'sourceUrl', 'source_url', 'issued', 'disclaimer'];

function Table({ rows, pick }) {
  const all = [...new Set(rows.slice(0, 20).flatMap((r) => Object.keys(r)))];
  const cols = (pick ? pick.filter((c) => all.includes(c)) : []).concat(pick ? [] : all).slice(0, 10);
  const use = cols.length ? cols : all.slice(0, 10);
  return (
    <div className="scroll">
      <table>
        <thead><tr>{use.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{rows.slice(0, 100).map((r, i) => <tr key={i}>{use.map((c) => <td key={c}>{cell(r[c])}</td>)}</tr>)}</tbody>
      </table>
      {rows.length > 100 && <p className="mute">Showing 100 of {rows.length} rows.</p>}
    </div>
  );
}

function ResultCard({ r }) {
  const [raw, setRaw] = useState(false);
  const isJson = r.format === 'json';
  const rows = isJson ? findRows(r.data) : r.format === 'xml' && r.category === 'feed' ? rssRows(r.data) : null;
  const meta = isJson && r.data && !Array.isArray(r.data) ? META_KEYS.filter((k) => r.data[k] != null && typeof r.data[k] !== 'object') : [];
  const badge = r.status === 'ok' ? ['ok', `HTTP ${r.httpStatus}`]
    : r.status === 'not_configured' ? ['na', 'Not configured (not tested)']
    : r.status === 'needs_key' ? ['na', 'API key needed (not tested)']
    : r.status === 'http_error' ? ['bad', `HTTP ${r.httpStatus}`] : ['bad', 'Unreachable'];
  const empty = rows && rows.length === 0;
  return (
    <div className="card">
      <div className="head">
        <strong>{r.category}</strong>
        <span className="badge">{r.kind}</span>
        <span className={`badge ${badge[0]}`}>{badge[1]}</span>
        <span className="mute">Source: {r.source}</span>
      </div>
      <div className="mute">Retrieved {fmt(r.retrievedAt)}{r.ms != null && ` in ${r.ms} ms`}{r.lastModified && ` | Last-Modified header: ${r.lastModified}`}</div>
      {r.url && <div className="mute" style={{ wordBreak: 'break-all' }}>{r.url}</div>}
      {r.rateLimitHeaders && Object.keys(r.rateLimitHeaders).length > 0 && <div className="mute">Rate-limit headers: {JSON.stringify(r.rateLimitHeaders)}</div>}
      {meta.length > 0 && <div className="meta">{meta.map((k) => <div key={k}><b>{k}:</b> {k.match(/At|utc|Updated|issued|generated|fetched/i) ? fmt(r.data[k]) : String(r.data[k])}</div>)}</div>}
      {r.category === 'floodrisk' && r.status === 'ok' && <p className="notice">An empty list does not mean "no flood risk". Check data_status and status_message first (RISE's own safety rule).</p>}
      {r.error && <p className="err">{r.error}</p>}
      {r.data !== undefined && (
        <>
          {isJson && typeof r.data?.body === 'string' && <p style={{ whiteSpace: 'pre-wrap' }}><b>{r.data.title}</b>{'\n'}{r.data.body}</p>}
          {rows && !empty && <Table rows={rows} pick={r.category === 'warnings' ? WARN_COLS : null} />}
          {empty && <p className="mute">The response was valid but contained no items. This is not confirmation that nothing is happening.</p>}
          {!rows && !r.data?.body && <p className="mute">No table-shaped data found ({r.format}). See raw response.</p>}
          <p><button className="ghost" onClick={() => setRaw(!raw)}>{raw ? 'Hide raw' : 'Show raw'}</button></p>
          {raw && <pre>{typeof r.data === 'string' ? r.data : JSON.stringify(r.data, null, 2)}</pre>}
        </>
      )}
    </div>
  );
}

export default function App() {
  const [state, setState] = useState({ loading: true });
  const load = async () => {
    setState({ loading: true });
    try {
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error(`Backend returned HTTP ${res.status}`);
      setState({ loading: false, ...(await res.json()) });
    } catch (e) {
      setState({ loading: false, error: `Could not reach the backend: ${e.message}. Is "npm start" running in /server?` });
    }
  };
  useEffect(() => { load(); }, []);

  const groups = {};
  (state.results || []).forEach((r) => { (groups[r.source] ||= []).push(r); });

  return (
    <main>
      <h1>ResQ Lanka: data source test</h1>
      <div className="mute">Last updated: {fmt(state.generatedAt)}</div>
      <div className="notice">A weather warning is an official notice, not confirmation of a disaster. Observations, forecasts and warnings are labelled separately. Nothing here creates incidents automatically.</div>
      <button onClick={load} disabled={state.loading}>{state.loading ? 'Loading...' : 'Refresh'}</button>
      {state.error && <p className="err">{state.error}</p>}
      {Object.entries(groups).map(([name, items]) => (
        <section key={name}><h2>{name}</h2>{items.map((r) => <ResultCard key={r.category} r={r} />)}</section>
      ))}
    </main>
  );
}
