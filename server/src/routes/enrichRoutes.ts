import { Router } from 'express';
import type { Db } from '../db/sqlite.js';
import { AnalyzeRequest, AnalyzeResponse, RunRequest } from '@catalog-enricher/shared';
import { siteProbe } from '../enricher/probe/siteProbe.js';
import { getStrategies } from '../enricher/strategies/strategyRegistry.js';
import { parseExcel, getKeyValue } from '../enricher/export/excelExporter.js';
import { createEnrichJob } from '../enricher/jobs/jobRunner.js';

export function enrichRoutes() {
  const r = Router();

  r.post('/analyze', async (req, res) => {
    const app = req.app as any;
    const db: Db = app.get('db');

    const body = req.body as AnalyzeRequest;
    if (!body?.uploadId || !body?.site?.baseUrl || !body?.match?.keyColumn) {
      return res.status(400).json({ error: 'missing_fields' });
    }

    const upload = db.prepare('SELECT * FROM uploads WHERE id=?').get(body.uploadId) as any;
    if (!upload) return res.status(404).json({ error: 'upload_not_found' });

    const parsed = await parseExcel(upload.storedPath);
    const sampleSize = Math.min(50, Math.max(5, body.sampleSize ?? 20));
    const sample = parsed.rows.slice(0, sampleSize).map(r => ({
      rowId: r.rowId,
      keyValue: getKeyValue(r.fields, body.match.keyColumn, body.match.normalize ?? true),
      fields: r.fields
    }));

    const probe = await siteProbe(body.site.baseUrl);
    const fetchMode = (probe.access !== 'ok' || probe.rendering === 'js') ? 'playwright' : 'cheerio';

    const strategies = getStrategies();
    const previews: AnalyzeResponse['previews'] = {};
    for (const s of strategies) {
      const ctx = { site: body.site, probe, match: body.match, assetPrefs: body.assetPrefs, fetchMode } as any;
      previews[s.id] = await s.runSample(sample, ctx);
    }

    const resp: AnalyzeResponse = {
      probe,
      strategies: strategies.map(s=>({ id:s.id, name:s.name, description:s.description, supports:s.supports })),
      previews
    };

    res.json(resp);
  });

  r.post('/run', async (req, res) => {
    const app = req.app as any;
    const db: Db = app.get('db');
    const env = app.get('envCfg');

    const body = req.body as RunRequest;
    if (!body?.uploadId || !body?.site?.baseUrl || !body?.match?.keyColumn || !body?.chosenStrategyId) {
      return res.status(400).json({ error: 'missing_fields' });
    }

    const job = await createEnrichJob(db, env, body);
    res.json(job);
  });

  return r;
}
