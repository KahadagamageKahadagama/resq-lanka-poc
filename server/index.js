import express from 'express';
import cors from 'cors';
import { SOURCES, fetchOne } from './lib.js';

const app = express();
app.use(cors());

app.get('/api/config', (_req, res) =>
  res.json(Object.entries(SOURCES).map(([id, s]) => ({ id, name: s.name, baseUrl: s.baseUrl, hasKey: !!s.key, paths: s.paths })))
);

app.get('/api/data', async (_req, res) => {
  const jobs = [];
  for (const [id, s] of Object.entries(SOURCES))
    for (const [cat, path] of Object.entries(s.paths)) jobs.push(fetchOne(id, cat, path));
  res.json({ generatedAt: new Date().toISOString(), results: await Promise.all(jobs) });
});

app.get('/api/raw/:source/:category', async (req, res) => {
  const { source, category } = req.params;
  const path = SOURCES[source]?.paths?.[category];
  if (path === undefined) return res.status(404).json({ error: 'Unknown source or category' });
  res.json(await fetchOne(source, category, path));
});

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`ResQ Lanka PoC server: http://localhost:${port}/api/data`));
