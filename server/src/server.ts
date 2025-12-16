import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import dotenv from 'dotenv';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

import { loadEnv } from './config/env.js';
import { initDb } from './db/sqlite.js';

import { enrichRoutes } from './routes/enrichRoutes.js';
import { uploadRoutes } from './routes/uploadRoutes.js';
import { jobsRoutes } from './routes/jobsRoutes.js';
import { exportRoutes } from './routes/exportRoutes.js';
import { updateRoutes } from './routes/updateRoutes.js';
import { vaultRoutes } from './routes/vaultRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export async function createServer() {
  dotenv.config();
  const env = loadEnv();

  fs.mkdirSync(env.STORAGE_ROOT, { recursive: true });
  fs.mkdirSync(path.join(env.STORAGE_ROOT, 'uploads'), { recursive: true });
  fs.mkdirSync(path.join(env.STORAGE_ROOT, 'logs'), { recursive: true });

  const db = initDb(env.SQLITE_PATH);

  const app = express();
  app.set('port', env.PORT);
  app.set('envCfg', env);
  app.set('db', db);

  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  app.use('/api/upload', uploadRoutes());
  app.use('/api/enrich', enrichRoutes());
  app.use('/api/jobs', jobsRoutes());
  app.use('/api/export', exportRoutes());
  app.use('/api/update', updateRoutes());
  app.use('/api/vault', vaultRoutes());

  return app;
}
