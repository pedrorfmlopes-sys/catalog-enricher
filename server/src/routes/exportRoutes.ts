import { Router } from 'express';
import type { Db } from '../db/sqlite.js';
import fs from 'node:fs';
import path from 'node:path';
import archiver from 'archiver';

export function exportRoutes() {
  const r = Router();

  r.get('/:jobId/excel', (req, res) => {
    const db: Db = (req.app as any).get('db');
    const job = db.prepare('SELECT resultSummaryJson FROM jobs WHERE id=?').get(req.params.jobId) as any;
    if (!job?.resultSummaryJson) return res.status(404).json({ error: 'no_result' });
    const summary = JSON.parse(job.resultSummaryJson);
    const excelPath = path.join(summary.storageRoot, 'output', 'enriched.xlsx');
    if (!fs.existsSync(excelPath)) return res.status(404).json({ error: 'file_missing' });
    res.download(excelPath, 'enriched.xlsx');
  });

  r.get('/:jobId/assets.zip', async (req, res) => {
    const db: Db = (req.app as any).get('db');
    const job = db.prepare('SELECT resultSummaryJson FROM jobs WHERE id=?').get(req.params.jobId) as any;
    if (!job?.resultSummaryJson) return res.status(404).json({ error: 'no_result' });
    const summary = JSON.parse(job.resultSummaryJson);
    const itemsDir = path.join(summary.storageRoot, 'items');
    if (!fs.existsSync(itemsDir)) return res.status(404).json({ error: 'no_items' });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename=assets.zip');

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', (err) => { throw err; });
    archive.pipe(res);
    archive.directory(itemsDir, 'items');
    await archive.finalize();
  });

  r.get('/:jobId/reports.zip', async (req, res) => {
    const db: Db = (req.app as any).get('db');
    const job = db.prepare('SELECT resultSummaryJson FROM jobs WHERE id=?').get(req.params.jobId) as any;
    if (!job?.resultSummaryJson) return res.status(404).json({ error: 'no_result' });
    const summary = JSON.parse(job.resultSummaryJson);
    const reportsDir = path.join(summary.storageRoot, 'reports');
    const outputDir = path.join(summary.storageRoot, 'output');
    if (!fs.existsSync(summary.storageRoot)) return res.status(404).json({ error: 'missing' });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename=reports.zip');

    const archive = archiver('zip', { zlib: { level: 9 } });
    archive.on('error', (err) => { throw err; });
    archive.pipe(res);

    if (fs.existsSync(reportsDir)) archive.directory(reportsDir, 'reports');
    if (fs.existsSync(outputDir)) archive.directory(outputDir, 'output');
    const logPath = path.join((req.app as any).get('envCfg').STORAGE_ROOT, 'logs', `${req.params.jobId}.log`);
    if (fs.existsSync(logPath)) archive.file(logPath, { name: 'job.log' });

    await archive.finalize();
  });

  return r;
}
