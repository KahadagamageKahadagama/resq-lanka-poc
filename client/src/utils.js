export const CATEGORY_LABELS = {
  rivers: 'River Water Levels',
  rainfall: 'Rainfall Stations',
  forecast: 'Weather Forecast Bulletin',
  modelled: 'Modelled Weather',
  alerts: 'Disaster Alerts Feed',
  floodrisk: 'Flood-Risk Analysis',
  warnings: 'Official Weather Warnings',
  feed: 'CAP RSS Warning Feed',
};

export const CATEGORY_TONE = {
  rivers: 'default',
  rainfall: 'default',
  forecast: 'info',
  modelled: 'info',
  alerts: 'warn',
  floodrisk: 'warn',
  warnings: 'warn',
  feed: 'warn',
};

// Priority columns for known payloads; falls back to all keys when absent.
export const COL_PICKS = {
  warnings: ['name', 'warning_label', 'districts', 'valid_from', 'valid_to', 'issued_at', 'likelihood', 'impact', 'summary'],
  rivers: ['basin', 'gauge', 'water_level', 'rain_fall', 'alertpull', 'minorpull', 'majorpull', 'CreationDate'],
  rainfall: ['name', 'district', 'rain_24h_mm', 'current_mm', 'diff_mm', 'freshness_status', 'data_age_minutes', 'observed_at_utc', 'quality_flags'],
  modelled: ['name', 'now', 'recent', 'next24h', 'updatedAt'],
  alerts: ['alertLevel', 'eventType', 'title', 'country', 'severity', 'pubDate', 'relevance'],
  floodrisk: ['station_id', 'river_nearest_city', 'river_nearest_city_district', 'final_risk_level', 'final_risk_score', 'water_level', 'alert_level', 'nearest_rain_24h_mm', 'freshness_status', 'reason'],
  feed: ['title', 'pubDate', 'description', 'link', 'guid'],
};

// Status/timestamp fields documented in the RISE OpenAPI schemas
export const META_KEYS = [
  'data_status',
  'dataStatus',
  'public_use_status',
  'status_message',
  'last_updated_utc',
  'lastUpdated',
  'generatedAt',
  'generated_at',
  'fetched_at_utc',
  'fetched_at',
  'latest_observation_at',
  'source',
  'sourceUrl',
  'source_url',
  'issued',
  'disclaimer',
];

export function findRows(d, depth = 0) {
  if (Array.isArray(d)) return d.length && d[0] && typeof d[0] === 'object' ? d : null;
  if (d && typeof d === 'object' && depth < 3) {
    for (const v of Object.values(d)) {
      const r = findRows(v, depth + 1);
      if (r) return r;
    }
  }
  return null;
}

export function rssRows(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return [...doc.querySelectorAll('item')].map((it) =>
    Object.fromEntries([...it.children].map((c) => [c.tagName, c.textContent.trim()]))
  );
}

export function fmt(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return !isNaN(d.getTime()) ? d.toLocaleString() : String(iso);
}

export function summarizeObject(obj) {
  return Object.entries(obj)
    .filter(([, v]) => v != null && v !== '')
    .slice(0, 4)
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`)
    .join(' · ');
}

export function cellText(v) {
  if (v == null) return '';
  if (Array.isArray(v)) {
    return v.map((x) => (x && typeof x === 'object' ? summarizeObject(x) : String(x))).join(', ');
  }
  if (typeof v === 'object') return summarizeObject(v);
  return String(v);
}

export function statusTone(val) {
  const s = String(val).trim().toLowerCase();
  if (!s) return null;
  if (['ok', 'normal', 'fresh', 'low', 'green', 'active', 'publishable'].includes(s)) return 'ok';
  if (['minor', 'moderate', 'delayed', 'stale', 'yellow', 'amber', 'warning', 'orange', 'medium'].includes(s)) return 'warn';
  if (['major', 'high', 'critical', 'severe', 'red', 'blocked', 'error', 'failed', 'danger'].includes(s)) return 'bad';
  if (['info', 'advisory'].includes(s)) return 'info';
  return null;
}

export function getStatusBadge(r) {
  if (r.status === 'ok') return { cls: 'ok', label: `HTTP ${r.httpStatus}` };
  if (r.status === 'not_configured') return { cls: 'na', label: 'Not configured' };
  if (r.status === 'needs_key') return { cls: 'na', label: 'API key needed' };
  if (r.status === 'http_error') return { cls: 'bad', label: `HTTP ${r.httpStatus}` };
  return { cls: 'bad', label: 'Unreachable' };
}
