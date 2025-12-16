import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { v4 as uuidv4 } from 'uuid';
import type { Db } from '../db/sqlite.js';

const upload = multer({ dest: 'tmp_uploads/' });

export function uploadRoutes() {
  const r = Router();

  r.post('/', upload.single('file'), (req, res) => {
    const app = req.app as any;
    const env = app.get('envCfg');
    const db: Db = app.get('db');

    if (!req.file) return res.status(400).json({ error: 'Missing file' });

    const id = uuidv4();
    const storedDir = path.join(env.STORAGE_ROOT, 'uploads', id);
    fs.mkdirSync(storedDir, { recursive: true });

    const storedPath = path.join(storedDir, req.file.originalname);
    fs.renameSync(req.file.path, storedPath);

    const createdAt = new Date().toISOString();
    db.prepare('INSERT INTO uploads (id, filename, storedPath, createdAt) VALUES (?,?,?,?)')
      .run(id, req.file.originalname, storedPath, createdAt);

    res.json({ uploadId: id, filename: req.file.originalname });
  });

  return r;
}
