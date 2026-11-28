# ResQ Lanka – API feasibility proof of concept

Tests two real sources. Nothing is simulated; failures are shown as they happen.

- **RISE Sri Lanka**: docs https://risesrilanka.org/docs/api, spec https://risesrilanka.org/openapi.json
  (the earlier `api.rise.lk` host does not exist in DNS).
- **Dept. of Meteorology Weather Advisory System**: docs https://was.meteo.gov.lk/api-docs
  (`weather.meteo.gov.lk` did not accept connections from the tester's network).

## Requirements
Node.js 18+.

## Run it
```
cd server
npm install
cp .env.example .env          # Windows: copy .env.example .env
npm start                     # http://localhost:5000/api/data shows the raw results
```
New terminal:
```
cd client
npm install
npm run dev                   # open http://localhost:5173 and press Refresh
```
Endpoint paths are already filled in `.env.example` from the two docs. `npm run discover` is optional now.

## API key (Met Dept warnings)
`/api/warnings` needs an `X-API-Key` header. The site says the key is available on request to the Director General,
Department of Meteorology. Put it in `server/.env` as `METEO_API_KEY=...` (never commit `.env`).
Without it that card shows "API key needed (not tested)". The CAP RSS feed (`/cap/rss.xml`) is documented as keyless.

## Comparison (from the documentation; "Documented" = not yet confirmed by a live response)
| Feature | RISE Sri Lanka | Dept. of Meteorology (was.meteo.gov.lk) |
|---|---|---|
| Weather warnings | No official warnings endpoint documented. `/api/alerts` is a "regional disaster alerts" feed | Documented: `/api/warnings` (key) and CAP 1.2 / RSS feeds (no key) |
| Rainfall data | Documented: `/api/rainfall` (NBRO primary, Irrigation Dept fallback) | Not documented |
| River water levels | Documented: `/api/gauges` | Not documented |
| Weather forecasts | Documented: `/api/meteo` (English text), `/api/weather` (Open-Meteo modelled, not station data) | Not documented in the API docs |
| District information | `/api/weather` district records; flood analysis | Warnings include `districts` and `divisions` |
| Authentication | None declared in the OpenAPI spec | `X-API-Key` for warnings; none for CAP/RSS |
| Update frequency | "May be cached briefly"; freshness fields in responses; no schedule documented | Docs recommend polling `/api/warnings/changes` about every 60 s |
| Rate limits | Not documented | 120 requests / 60 s |
| Data reliability | Not yet tested | Not yet tested |

Update this table with live results after running the dashboard.

## Notes for ResQ Lanka
- A warning is a forecast-based official notice, not proof of an event. Show it as context for dispatchers.
- Flow: warning for a district (e.g. Gampaha) -> dashboard banner -> residents submit reports -> dispatchers review both.
- Never auto-create incidents from warnings. RISE says an empty flood-risk list must not be read as "no risk".
- Observations (rain, river level) raise attention; confirmed flooding, blocked roads and rescue needs still need citizen reports,
  field teams and authority updates.
- Check each provider's terms and cache responses. RISE is community run; ask them about reuse before depending on it.
