import { Db } from '../../db/sqlite.js';
import { EnvCfg } from '../../config/env.js';
import { v4 as uuidv4 } from 'uuid';
import path from 'node:path';
import fs from 'node:fs';
import PQueue from 'p-queue';
import { AssetPreferences, EnrichResultRow, ManufacturerSiteProfile, MatchKeyConfig, RunRequest, SiteProbeResult } from '@catalog-enricher/shared';
import { siteProbe } from '../probe/siteProbe.js';
import { getStrategies } from '../strategies/strategyRegistry.js';
import { appendJobLog } from '../../utils/logging.js';
import { makeExecutionDirs, makeItemDirs } from '../storage/storageManager.js';
import { parseExcel, getKeyValue, writeEnrichedExcel } from '../export/excelExporter.js';
import { downloadAssetsForItem } from '../storage/downloader.js';

export async function createEnrichJob(db: Db, env: EnvCfg, req: RunRequest): Promise<{ jobId: string }> {
  const jobId = uuidv4();
  const now = new Date().toISOString();
  const counters = { total: 0, processed: 0, ok: 0, not_found: 0, ambiguous: 0, error: 0 };

  db.prepare('INSERT INTO jobs (id,type,status,progress,paramsJson,countersJson,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?)')
    .run(jobId, 'enrich', 'queued', 0, JSON.stringify(req), JSON.stringify(counters), now, now);

  setImmediate(() => runEnrichJob(db, env, jobId).catch(err => {
    failJob(db, env, jobId, err);
  }));

  return { jobId };
}

async function runEnrichJob(db: Db, env: EnvCfg, jobId: string) {
  updateJobStatus(db, jobId, 'running', 0);

  const job = db.prepare('SELECT * FROM jobs WHERE id=?').get(jobId) as any;
  const params = JSON.parse(job.paramsJson) as RunRequest;

  const upload = db.prepare('SELECT * FROM uploads WHERE id=?').get(params.uploadId) as any;
  if (!upload) throw new Error('upload_not_found');

  const parsed = await parseExcel(upload.storedPath);
  const rows = parsed.rows.map(r => ({
    rowId: r.rowId,
    keyValue: getKeyValue(r.fields, params.match.keyColumn, params.match.normalize ?? true),
    fields: r.fields
  }));

  const probe: SiteProbeResult = await siteProbe(params.site.baseUrl);
  const fetchMode = (probe.access !== 'ok' || probe.rendering === 'js') ? 'playwright' : 'cheerio';

  const strategies = getStrategies();
  const strat = strategies.find(s => s.id === params.chosenStrategyId);
  if (!strat) throw new Error('strategy_not_found');

  countersInit(db, jobId, rows.length);

  const q = new PQueue({ concurrency: env.CONCURRENCY });
  const resultsByRowId = new Map<string, EnrichResultRow>();

  const manufacturerKey = new URL(params.site.baseUrl).host;
  const execId = uuidv4();
  const dirs = makeExecutionDirs(env.STORAGE_ROOT, manufacturerKey, execId);

  // copy input
  fs.copyFileSync(upload.storedPath, path.join(dirs.input, path.basename(upload.storedPath)));

  appendJobLog(env.STORAGE_ROOT, jobId, `probe access=${probe.access} rendering=${probe.rendering} fetchMode=${fetchMode}`);

  const ctx = { site: params.site, probe, match: params.match, assetPrefs: params.assetPrefs, fetchMode } as any;

  let processed = 0;

  await strat.runFull(rows, ctx, async (resRow) => {
    await q.add(async () => {
      // optional download
      if (params.assetPrefs.downloadAssets && resRow.status === 'ok') {
        const itemDirs = makeItemDirs(dirs.items, resRow.keyValue);
        await downloadAssetsForItem(itemDirs, resRow.assets);
        const meta = {
          keyValue: resRow.keyValue,
          productUrl: resRow.productUrl,
          assetsUrls: resRow.assets.map(a=>a.url),
          lastUpdatedAt: new Date().toISOString(),
          source: { strategyId: strat.id, baseUrl: params.site.baseUrl }
        };
        fs.writeFileSync(path.join(itemDirs.root, 'meta.json'), JSON.stringify(meta, null, 2), 'utf-8');
      }

      persistItem(db, jobId, resRow);
      resultsByRowId.set(resRow.rowId, resRow);

      processed++;
      updateCounters(db, jobId, resRow);
      updateJobProgress(db, jobId, processed / rows.length);
      if (processed % 25 === 0) appendJobLog(env.STORAGE_ROOT, jobId, `progress ${processed}/${rows.length}`);
    });
  });

  await q.onIdle();

  // export excel
  const outExcel = path.join(dirs.output, 'enriched.xlsx');
  await writeEnrichedExcel(upload.storedPath, outExcel, resultsByRowId, params.match.keyColumn);

  // save execution meta
  const meta = {
    manufacturerKey,
    execId,
    createdAt: new Date().toISOString(),
    items: Object.fromEntries(Array.from(resultsByRowId.values()).map(r => [r.keyValue.toUpperCase(), { assetsUrls: r.assets.map(a=>a.url), status: r.status }]))
  };

  db.prepare('INSERT INTO executions (execId, manufacturerKey, createdAt, storagePath, inputHash, jobId, metaJson) VALUES (?,?,?,?,?,?,?)')
    .run(execId, manufacturerKey, meta.createdAt, dirs.root, `${upload.id}:${upload.filename}`, jobId, JSON.stringify(meta));

  // result summary
  db.prepare('UPDATE jobs SET resultSummaryJson=?, updatedAt=? WHERE id=?')
    .run(JSON.stringify({ execId, outputExcel: outExcel, storageRoot: dirs.root }), new Date().toISOString(), jobId);

  updateJobStatus(db, jobId, 'completed', 1);
  appendJobLog(env.STORAGE_ROOT, jobId, 'completed');
}

function persistItem(db: Db, jobId: string, r: EnrichResultRow) {
  const now = new Date().toISOString();
  db.prepare(`INSERT OR REPLACE INTO job_items (jobId,rowId,keyValue,status,confidence,productUrl,assetsJson,notes,updatedAt)
              VALUES (?,?,?,?,?,?,?,?,?)`)
    .run(jobId, r.rowId, r.keyValue, r.status, r.confidence, r.productUrl ?? null, JSON.stringify(r.assets), r.notes ?? null, now);
}

function countersInit(db: Db, jobId: string, total: number) {
  const row = db.prepare('SELECT countersJson FROM jobs WHERE id=?').get(jobId) as any;
  const c = JSON.parse(row.countersJson);
  c.total = total;
  db.prepare('UPDATE jobs SET countersJson=?, updatedAt=? WHERE id=?')
    .run(JSON.stringify(c), new Date().toISOString(), jobId);
}

function updateCounters(db: Db, jobId: string, r: EnrichResultRow) {
  const row = db.prepare('SELECT countersJson FROM jobs WHERE id=?').get(jobId) as any;
  const c = JSON.parse(row.countersJson);
  c.processed++;
  if (r.status === 'ok') c.ok++;
  else if (r.status === 'not_found') c.not_found++;
  else if (r.status === 'ambiguous') c.ambiguous++;
  else c.error++;
  db.prepare('UPDATE jobs SET countersJson=?, updatedAt=? WHERE id=?')
    .run(JSON.stringify(c), new Date().toISOString(), jobId);
}

function updateJobStatus(db: Db, jobId: string, status: string, progress: number) {
  db.prepare('UPDATE jobs SET status=?, progress=?, updatedAt=? WHERE id=?')
    .run(status, progress, new Date().toISOString(), jobId);
}

function updateJobProgress(db: Db, jobId: string, progress: number) {
  db.prepare('UPDATE jobs SET progress=?, updatedAt=? WHERE id=?')
    .run(progress, new Date().toISOString(), jobId);
}

function failJob(db: Db, env: EnvCfg, jobId: string, err: any) {
  db.prepare('UPDATE jobs SET status=?, errorText=?, updatedAt=? WHERE id=?')
    .run('failed', String(err?.message ?? err), new Date().toISOString(), jobId);
  appendJobLog(env.STORAGE_ROOT, jobId, `failed: ${String(err?.message ?? err)}`);
}
