import { Db } from '../../db/sqlite.js';
import { EnvCfg } from '../../config/env.js';
import { v4 as uuidv4 } from 'uuid';
import { parseExcel, getKeyValue } from '../export/excelExporter.js';
import { siteProbe } from '../probe/siteProbe.js';
import { getStrategies } from '../strategies/strategyRegistry.js';
import { appendJobLog } from '../../utils/logging.js';
import { makeExecutionDirs } from '../storage/storageManager.js';
import path from 'node:path';
import fs from 'node:fs';
import { diffExecutions } from '../update/diffEngine.js';
import { writeDiffReports } from '../export/reportsBuilder.js';
import { EnrichResultRow } from '@catalog-enricher/shared';

export interface UpdateRunRequest {
  previousExecId: string;
  newUploadId: string;
  siteBaseUrl: string;
  keyColumn: string;
  chosenStrategyId: string;
  downloadAssets?: boolean;
}

export async function createUpdateJob(db: Db, env: EnvCfg, req: UpdateRunRequest): Promise<{ jobId: string }> {
  const jobId = uuidv4();
  const now = new Date().toISOString();
  const counters = { total: 0, processed: 0, ok: 0, not_found: 0, ambiguous: 0, error: 0 };

  db.prepare('INSERT INTO jobs (id,type,status,progress,paramsJson,countersJson,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?)')
    .run(jobId, 'update', 'queued', 0, JSON.stringify(req), JSON.stringify(counters), now, now);

  setImmediate(() => runUpdateJob(db, env, jobId).catch(err => {
    db.prepare('UPDATE jobs SET status=?, errorText=?, updatedAt=? WHERE id=?')
      .run('failed', String(err?.message ?? err), new Date().toISOString(), jobId);
    appendJobLog(env.STORAGE_ROOT, jobId, `failed: ${String(err?.message ?? err)}`);
  }));

  return { jobId };
}

async function runUpdateJob(db: Db, env: EnvCfg, jobId: string) {
  db.prepare('UPDATE jobs SET status=?, progress=?, updatedAt=? WHERE id=?')
    .run('running', 0, new Date().toISOString(), jobId);

  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(jobId) as any;
  const params = JSON.parse(job.paramsJson) as UpdateRunRequest;

  const prev = db.prepare('SELECT * FROM executions WHERE execId=?').get(params.previousExecId) as any;
  if (!prev) throw new Error('previous_exec_not_found');
  const prevMeta = JSON.parse(prev.metaJson);

  const upload = db.prepare('SELECT * FROM uploads WHERE id=?').get(params.newUploadId) as any;
  if (!upload) throw new Error('upload_not_found');

  const parsed = await parseExcel(upload.storedPath);
  const rows = parsed.rows.map(r => ({
    rowId: r.rowId,
    keyValue: getKeyValue(r.fields, params.keyColumn, true),
    fields: r.fields
  }));

  const probe = await siteProbe(params.siteBaseUrl);
  const fetchMode = (probe.access !== 'ok' || probe.rendering === 'js') ? 'playwright' : 'cheerio';
  const strat = getStrategies().find(s=>s.id===params.chosenStrategyId) ?? getStrategies()[0];
  const ctx = { site: { baseUrl: params.siteBaseUrl }, probe, match: { keyColumn: params.keyColumn }, assetPrefs: { kinds: ['techsheet_pdf','image_gallery'], downloadAssets: false }, fetchMode } as any;

  // run extraction (sample-ish but across all rows; for MVP OK)
  const results: EnrichResultRow[] = [];
  await strat.runFull(rows, ctx, async (r)=>{ results.push(r); });

  const diffs = diffExecutions(prevMeta, results);

  const manufacturerKey = prev.manufacturerKey;
  const execId = uuidv4();
  const dirs = makeExecutionDirs(env.STORAGE_ROOT, manufacturerKey, execId);
  fs.copyFileSync(upload.storedPath, path.join(dirs.input, path.basename(upload.storedPath)));

  await writeDiffReports(dirs.reports, diffs);

  db.prepare('UPDATE jobs SET resultSummaryJson=?, status=?, progress=?, updatedAt=? WHERE id=?')
    .run(JSON.stringify({ execId, storageRoot: dirs.root, diffsCount: diffs.length }), 'completed', 1, new Date().toISOString(), jobId);

  appendJobLog(env.STORAGE_ROOT, jobId, `completed diffs=${diffs.length}`);
}
