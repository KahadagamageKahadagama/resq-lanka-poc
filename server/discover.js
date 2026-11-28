// Reads the real documentation from your machine. Prints what exists; invents nothing.
import fs from 'node:fs';
import { SOURCES } from './lib.js';

const CANDIDATES = ['/', '/docs', '/openapi.json', '/swagger.json', '/api-docs', '/api', '/v1', '/rss', '/rss.xml', '/feed', '/cap', '/cap.xml'];
const report = [];

async function get(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { Accept: '*/*' } });
    const text = await r.text();
    return { status: r.status, type: r.headers.get('content-type') || '', text };
  } catch (err) {
    return { error: err.message + (err.cause?.code ? ` (${err.cause.code})` : '') };
  } finally { clearTimeout(t); }
}

for (const [id, s] of Object.entries(SOURCES)) {
  console.log(`\n=== ${s.name} (${s.baseUrl}) ===`);
  const found = new Set();
  for (const p of CANDIDATES) {
    const url = new URL(p, s.baseUrl).toString();
    const r = await get(url);
    const entry = { source: id, url, ...(r.error ? { error: r.error } : { status: r.status, type: r.type }) };
    console.log(r.error ? `ERR  ${url}  ${r.error}` : `${r.status}  ${url}  [${r.type}]`);
    if (!r.error) {
      entry.preview = r.text.slice(0, 200).replace(/\s+/g, ' ');
      try { // OpenAPI / Swagger JSON
        const j = JSON.parse(r.text);
        if (j.paths) {
          entry.openApiPaths = Object.entries(j.paths).flatMap(([path, m]) => Object.keys(m).map((k) => `${k.toUpperCase()} ${path}`));
          console.log('  OpenAPI endpoints:\n   ' + entry.openApiPaths.join('\n   '));
          if (j.components?.securitySchemes || j.securityDefinitions) console.log('  Auth schemes:', JSON.stringify(j.components?.securitySchemes || j.securityDefinitions));
        }
      } catch { /* not JSON */ }
      if (/html/i.test(r.type)) { // follow spec links and list feed/api links
        for (const m of r.text.matchAll(/["']([^"']*(?:openapi|swagger)[^"']*\.json)["']/gi)) found.add(new URL(m[1], url).toString());
        const links = [...new Set([...r.text.matchAll(/href=["']([^"']+)["']/gi)].map((m) => m[1]).filter((h) => /(rss|cap|feed|api|json|xml)/i.test(h)))].slice(0, 30);
        if (links.length) { entry.links = links; console.log('  Links mentioning rss/cap/feed/api/json/xml:\n   ' + links.join('\n   ')); }
      }
    }
    report.push(entry);
  }
  for (const spec of found) {
    const r = await get(spec);
    console.log(`\nSpec found in page: ${spec} -> ${r.status ?? r.error}`);
    try { const j = JSON.parse(r.text); const eps = Object.entries(j.paths || {}).flatMap(([p, m]) => Object.keys(m).map((k) => `${k.toUpperCase()} ${p}`)); console.log('   ' + eps.join('\n   ')); report.push({ source: id, url: spec, openApiPaths: eps }); } catch { /* ignore */ }
  }
}
fs.writeFileSync('discovery-report.json', JSON.stringify({ at: new Date().toISOString(), report }, null, 2));
console.log('\nSaved discovery-report.json. Now copy real paths into .env.');
