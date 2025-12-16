import { Router } from 'express';
import type { Db } from '../db/sqlite.js';
import { createUpdateJob } from '../enricher/jobs/updateRunner.js';

export function updateRoutes() {
  const r = Router();

  r.post('/run', async (req, res) => {
    const app = req.app as any;
    const db: Db = app.get('db');
    const env = app.get('envCfg');

    const body = req.body as any;
    if (!body?.previousExecId || !body?.newUploadId || !body?.siteBaseUrl || !body?.keyColumn || !body?.chosenStrategyId) {
      return res.status(400).json({ error: 'missing_fields' });
    }

    const job = await createUpdateJob(db, env, body);
    res.json(job);
  });

  // actions endpoint is a stub for MVP: in a later phase, implement move/delete decisions for discontinued
  r.post('/actions', async (req, res) => {
    res.json({ ok: true, note: 'MVP stub: implement move/delete decisions in next iteration.' });
  });

  return r;
}
