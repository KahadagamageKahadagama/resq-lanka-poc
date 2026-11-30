import { useEffect, useMemo, useState } from 'react';
import {
  CategoryIcon,
  ClockIcon,
  CodeIcon,
  CopyIcon,
  MoonIcon,
  RadarIcon,
  RefreshIcon,
  SearchIcon,
  ShieldAlertIcon,
  SunIcon,
} from './icons.jsx';
import {
  CATEGORY_LABELS,
  CATEGORY_TONE,
  COL_PICKS,
  META_KEYS,
  cellText,
  findRows,
  fmt,
  getStatusBadge,
  rssRows,
  statusTone,
} from './utils.js';

const STATUS_COL_RE = /(status|level|severity|risk|freshness|alert)/i;
const DATE_KEY_RE = /(At|utc|Updated|issued|generated|fetched|Date|pubDate|valid_from|valid_to|observed)/i;
const ROW_PAGE_SIZE = 50;

function DataTable({ rows, category }) {
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(ROW_PAGE_SIZE);

  const pick = COL_PICKS[category] || null;
  const allKeys = useMemo(
    () => [...new Set(rows.slice(0, 25).flatMap((r) => Object.keys(r)))].filter((k) => k !== 'popup_html' && k !== 'icon'),
    [rows]
  );

  const cols = useMemo(() => {
    if (!pick) return allKeys.slice(0, 10);
    const picked = pick.filter((c) => allKeys.includes(c));
    return (picked.length ? picked : allKeys).slice(0, 10);
  }, [allKeys, pick]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => cols.some((c) => cellText(r[c]).toLowerCase().includes(q)));
  }, [rows, cols, query]);

  const visible = filtered.slice(0, limit);

  return (
    <div className="table-section">
      <div className="table-toolbar">
        <span className="table-count">
          Showing <strong>{visible.length}</strong> of <strong>{filtered.length}</strong>
          {filtered.length !== rows.length ? ` (filtered from ${rows.length})` : ' records'}
        </span>
        {rows.length > 5 && (
          <div className="search-wrap" style={{ minWidth: 200, flex: '0 1 260px' }}>
            <span className="search-icon"><SearchIcon size={13} /></span>
            <input
              type="search"
              className="input input-sm"
              placeholder="Filter rows..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(ROW_PAGE_SIZE);
              }}
            />
          </div>
        )}
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c}>{c.replace(/_/g, ' ')}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={cols.length} style={{ textAlign: 'center', color: 'var(--mute)', padding: 18 }}>
                  No matching rows found.
                </td>
              </tr>
            ) : (
              visible.map((r, i) => (
                <tr key={i}>
                  {cols.map((c) => {
                    const rawVal = r[c];
                    const txt = DATE_KEY_RE.test(c) && typeof rawVal === 'string' && rawVal.includes('T')
                      ? fmt(rawVal)
                      : cellText(rawVal);
                    const isNum = typeof rawVal === 'number';
                    const tone = STATUS_COL_RE.test(c) ? statusTone(txt) : null;
                    return (
                      <td key={c} className={isNum ? 'cell-num' : 'cell-wrap'}>
                        {tone ? (
                          <span className={`status-chip ${tone}`}>{txt || '-'}</span>
                        ) : /^https?:\/\//i.test(txt) ? (
                          <a className="endpoint-link" href={txt} target="_blank" rel="noreferrer">
                            {txt.length > 48 ? `${txt.slice(0, 45)}...` : txt}
                          </a>
                        ) : (
                          txt || <span style={{ color: 'var(--faint)' }}>—</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {filtered.length > limit && (
        <div style={{ marginTop: 8 }}>
          <button className="btn btn-ghost" onClick={() => setLimit((n) => n + ROW_PAGE_SIZE)}>
            Show {Math.min(ROW_PAGE_SIZE, filtered.length - limit)} more ({filtered.length - limit} remaining)
          </button>
        </div>
      )}
    </div>
  );
}

function ResultCard({ r }) {
  const [raw, setRaw] = useState(false);
  const [copied, setCopied] = useState(false);

  const isJson = r.format === 'json';
  const rows = useMemo(() => {
    if (isJson) return findRows(r.data);
    if (r.format === 'xml' && r.category === 'feed') return rssRows(r.data);
    return null;
  }, [isJson, r.data, r.format, r.category]);

  const meta = useMemo(() => {
    if (!isJson || !r.data || Array.isArray(r.data)) return [];
    return META_KEYS.filter((k) => r.data[k] != null && typeof r.data[k] !== 'object');
  }, [isJson, r.data]);

  const badge = getStatusBadge(r);
  const accentCls = r.status === 'ok' ? 'card-accent-ok' : badge.cls === 'na' ? 'card-accent-warn' : 'card-accent-bad';
  const empty = rows && rows.length === 0;
  const title = CATEGORY_LABELS[r.category] || r.category;
  const iconTone = CATEGORY_TONE[r.category] || 'default';

  const handleCopy = async () => {
    try {
      const payload = typeof r.data === 'string' ? r.data : JSON.stringify(r.data, null, 2);
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article className={`card ${accentCls}`}>
      <div className="card-top">
        <div className="card-title-block">
          <div className={`cat-icon ${iconTone}`}>
            <CategoryIcon category={r.category} />
          </div>
          <div>
            <div className="card-heading">
              <h3>{title}</h3>
              <span className="cat-slug mono">/{r.category}</span>
            </div>
            <div className="card-kind">{r.kind}</div>
          </div>
        </div>

        <div className="card-badges">
          {rows && !empty && <span className="badge neutral">{rows.length.toLocaleString()} items</span>}
          {r.ms != null && <span className="badge neutral mono">{r.ms} ms</span>}
          <span className={`badge ${badge.cls}`}>{badge.label}</span>
        </div>
      </div>

      <div className="telemetry-bar">
        <span className="telemetry-item">
          <ClockIcon />
          Retrieved {fmt(r.retrievedAt)}
        </span>
        {r.url && (
          <a className="endpoint-link mono" href={r.url} target="_blank" rel="noreferrer">
            {r.url}
          </a>
        )}
        {r.lastModified && <span className="telemetry-item">Last-Modified: {r.lastModified}</span>}
        {r.rateLimitHeaders && Object.keys(r.rateLimitHeaders).length > 0 && (
          <span className="telemetry-item mono">Rate-limit: {JSON.stringify(r.rateLimitHeaders)}</span>
        )}
      </div>

      {meta.length > 0 && (
        <div className="meta-grid">
          {meta.map((k) => {
            const val = String(r.data[k]);
            const formatted = DATE_KEY_RE.test(k) ? fmt(r.data[k]) : val;
            const isWide = val.length > 60 || k === 'status_message' || k === 'disclaimer';
            const tone = /status/i.test(k) ? statusTone(val) : null;
            return (
              <div key={k} className={`meta-cell${isWide ? ' wide' : ''}`}>
                <div className="meta-key">{k.replace(/_/g, ' ')}</div>
                <div className="meta-val">
                  {tone ? <span className={`status-chip ${tone}`}>{formatted}</span> : formatted}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {r.category === 'floodrisk' && r.status === 'ok' && (
        <div className="inline-notice">
          <ShieldAlertIcon size={16} />
          <span>
            An empty list does not mean &quot;no flood risk&quot;. Check <strong>data_status</strong> and{' '}
            <strong>status_message</strong> first (RISE&apos;s own safety rule).
          </span>
        </div>
      )}

      {r.error && <div className="card-error">{r.error}</div>}

      {r.data !== undefined && (
        <>
          {isJson && typeof r.data?.body === 'string' && (
            <div className="bulletin-box">
              {r.data.title && <h4 className="bulletin-title">{r.data.title}</h4>}
              <p className="bulletin-body">{r.data.body}</p>
            </div>
          )}

          {rows && !empty && <DataTable rows={rows} category={r.category} />}

          {empty && (
            <div className="empty-state">
              The response was valid ({r.format}) but contained no items. This is not confirmation that nothing is happening.
            </div>
          )}

          {!rows && !r.data?.body && (
            <div className="empty-state">
              No table-shaped data found ({r.format}). Inspect the raw payload below.
            </div>
          )}

          <div className="card-footer">
            <span className="cat-slug mono">format: {r.format}{r.contentType ? ` · ${r.contentType}` : ''}</span>
            <div className="card-footer-actions">
              <button className="btn btn-ghost" onClick={handleCopy}>
                <CopyIcon />
                {copied ? 'Copied' : 'Copy payload'}
              </button>
              <button className="btn btn-ghost" onClick={() => setRaw((v) => !v)}>
                <CodeIcon />
                {raw ? 'Hide raw' : 'Show raw'}
              </button>
            </div>
          </div>

          {raw && (
            <pre className="raw-pre">
              {typeof r.data === 'string' ? r.data : JSON.stringify(r.data, null, 2)}
            </pre>
          )}
        </>
      )}
    </article>
  );
}

export default function App() {
  const [state, setState] = useState({ loading: true });
  const [sourceFilter, setSourceFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState(() => localStorage.getItem('resq-theme') || 'dark');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('resq-theme', theme);
  }, [theme]);

  const load = async () => {
    setState((prev) => ({ ...prev, loading: true, error: undefined }));
    try {
      const res = await fetch('/api/data');
      if (!res.ok) throw new Error(`Backend returned HTTP ${res.status}`);
      setState({ loading: false, ...(await res.json()) });
    } catch (e) {
      setState({
        loading: false,
        error: `Could not reach the backend: ${e.message}. Is "npm start" running in /server?`,
      });
    }
  };

  useEffect(() => {
    load();
  }, []);

  const results = state.results || [];

  const stats = useMemo(() => {
    const okCount = results.filter((r) => r.status === 'ok').length;
    const pendingCount = results.filter((r) => r.status === 'needs_key' || r.status === 'not_configured').length;
    const failCount = results.filter((r) => r.status === 'http_error' || r.status === 'unreachable').length;
    const latencies = results.map((r) => r.ms).filter((m) => typeof m === 'number');
    const avgMs = latencies.length ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length) : null;
    const totalRecords = results.reduce((sum, r) => {
      if (r.format === 'json') return sum + (findRows(r.data)?.length || 0);
      if (r.format === 'xml' && r.category === 'feed') return sum + rssRows(r.data).length;
      return sum;
    }, 0);
    return { okCount, pendingCount, failCount, avgMs, totalRecords, total: results.length };
  }, [results]);

  const sources = useMemo(() => [...new Set(results.map((r) => r.source))], [results]);

  const groups = useMemo(() => {
    const q = search.trim().toLowerCase();
    const map = {};
    for (const r of results) {
      if (sourceFilter !== 'all' && r.source !== sourceFilter) continue;
      if (q) {
        const hay = `${r.category} ${CATEGORY_LABELS[r.category] || ''} ${r.kind} ${r.source} ${r.status}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      (map[r.source] ||= []).push(r);
    }
    return map;
  }, [results, sourceFilter, search]);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <RadarIcon />
          </div>
          <div>
            <div className="brand-title-row">
              <h1>ResQ Lanka</h1>
              <span className={`live-pill ${state.loading ? 'syncing' : ''}`}>
                <span className="live-dot" />
                {state.loading ? 'Syncing feeds' : 'Live telemetry'}
              </span>
            </div>
            <p className="brand-sub">Meteorological &amp; Hydrological API Feasibility Monitor</p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className="timestamp-chip">
            <ClockIcon />
            Updated: {fmt(state.generatedAt)}
          </span>
          <button
            className="btn btn-icon"
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button className="btn btn-primary" onClick={load} disabled={state.loading}>
            <RefreshIcon className={state.loading ? 'spin' : ''} />
            {state.loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </div>
      </header>

      <div className="safety-banner">
        <ShieldAlertIcon />
        <div>
          <strong>Operational Notice:</strong> A weather warning is an official notice, not confirmation of a disaster.
          Observations, forecasts and warnings are labelled separately. Nothing here creates incidents automatically.
        </div>
      </div>

      {state.error && <div className="error-banner">{state.error}</div>}

      {results.length > 0 && (
        <>
          <section className="kpi-grid" aria-label="Telemetry summary">
            <div className="kpi-card">
              <span className="kpi-label">Endpoints Live</span>
              <span className="kpi-value" style={{ color: 'var(--ok)' }}>
                {stats.okCount} / {stats.total}
              </span>
              <span className="kpi-sub">Active HTTP 200 feeds</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Records Parsed</span>
              <span className="kpi-value">{stats.totalRecords.toLocaleString()}</span>
              <span className="kpi-sub">Live rows across all sources</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Avg Latency</span>
              <span className="kpi-value">{stats.avgMs != null ? `${stats.avgMs} ms` : '—'}</span>
              <span className="kpi-sub">Upstream response time</span>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Untested / Errors</span>
              <span
                className="kpi-value"
                style={{ color: stats.failCount > 0 ? 'var(--bad)' : stats.pendingCount > 0 ? 'var(--warn)' : 'var(--ink-strong)' }}
              >
                {stats.failCount + stats.pendingCount}
              </span>
              <span className="kpi-sub">
                {stats.pendingCount} key/config · {stats.failCount} failed
              </span>
            </div>
          </section>

          <div className="toolbar">
            <div className="tabs" role="tablist" aria-label="Filter by source">
              <button
                className={`tab-btn ${sourceFilter === 'all' ? 'active' : ''}`}
                onClick={() => setSourceFilter('all')}
              >
                All Sources
                <span className="tab-count">{results.length}</span>
              </button>
              {sources.map((srcName) => (
                <button
                  key={srcName}
                  className={`tab-btn ${sourceFilter === srcName ? 'active' : ''}`}
                  onClick={() => setSourceFilter(srcName)}
                >
                  {srcName}
                  <span className="tab-count">{results.filter((r) => r.source === srcName).length}</span>
                </button>
              ))}
            </div>

            <div className="search-wrap">
              <span className="search-icon"><SearchIcon /></span>
              <input
                type="search"
                className="input"
                placeholder="Search endpoints (e.g. rainfall, floodrisk)..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {state.loading && results.length === 0 ? (
        <div className="cards-stack" style={{ marginTop: 22 }}>
          <div className="skeleton-card" />
          <div className="skeleton-card" />
          <div className="skeleton-card" />
        </div>
      ) : (
        Object.entries(groups).map(([name, items]) => {
          const liveInGroup = items.filter((i) => i.status === 'ok').length;
          return (
            <section key={name} className="source-section">
              <div className="section-header">
                <div className="section-title-group">
                  <h2 className="section-title">{name}</h2>
                  <span className="section-pill">
                    {liveInGroup} / {items.length} active
                  </span>
                </div>
              </div>
              <div className="cards-stack">
                {items.map((r) => (
                  <ResultCard key={`${r.sourceId}-${r.category}`} r={r} />
                ))}
              </div>
            </section>
          );
        })
      )}

      {!state.loading && results.length > 0 && Object.keys(groups).length === 0 && (
        <div className="empty-state" style={{ marginTop: 24, textAlign: 'center' }}>
          No endpoints match your filter.
        </div>
      )}
    </div>
  );
}
