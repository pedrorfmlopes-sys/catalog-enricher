import { Router } from 'express';
import type { Db } from '../db/sqlite.js';

export function jobsRoutes() {
  const r = Router();

  r.get('/:jobId', (req, res) => {
    const db: Db = (req.app as any).get('db');
    const row = db.prepare('SELECT * FROM jobs WHERE id=?').get(req.params.jobId);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json({
      id: row.id,
      type: row.type,
      status: row.status,
      progress: row.progress,
      counters: JSON.parse(row.countersJson),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      errorText: row.errorText ?? undefined
    });
  });

  r.get('/:jobId/items', (req, res) => {
    const db: Db = (req.app as any).get('db');
    const jobId = req.params.jobId;
    const status = (req.query.status as string|undefined) ?? undefined;
    const page = Math.max(1, Number(req.query.page ?? '1'));
    const pageSize = Math.min(200, Math.max(10, Number(req.query.pageSize ?? '50')));

    const where = status ? 'WHERE jobId=? AND status=?' : 'WHERE jobId=?';
    const countRow = status
      ? db.prepare(`SELECT COUNT(*) as c FROM job_items WHERE jobId=? AND status=?`).get(jobId, status)
      : db.prepare(`SELECT COUNT(*) as c FROM job_items WHERE jobId=?`).get(jobId);

    const offset = (page-1)*pageSize;
    const items = status
      ? db.prepare(`SELECT * FROM job_items ${where} ORDER BY updatedAt DESC LIMIT ? OFFSET ?`).all(jobId, status, pageSize, offset)
      : db.prepare(`SELECT * FROM job_items ${where} ORDER BY updatedAt DESC LIMIT ? OFFSET ?`).all(jobId, pageSize, offset);

    res.json({
      page, pageSize,
      total: countRow.c,
      items: items.map((it:any)=>({
        rowId: it.rowId,
        keyValue: it.keyValue,
        status: it.status,
        confidence: it.confidence,
        productUrl: it.productUrl,
        assets: JSON.parse(it.assetsJson),
        notes: it.notes
      }))
    });
  });

  return r;
}
