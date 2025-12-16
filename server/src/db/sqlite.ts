import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const MIGRATION_SQL = `
PRAGMA journal_mode=WAL;

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  storedPath TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS jobs (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  status TEXT NOT NULL,
  progress REAL NOT NULL,
  paramsJson TEXT NOT NULL,
  countersJson TEXT NOT NULL,
  resultSummaryJson TEXT,
  errorText TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS job_items (
  jobId TEXT NOT NULL,
  rowId TEXT NOT NULL,
  keyValue TEXT NOT NULL,
  status TEXT NOT NULL,
  confidence REAL NOT NULL,
  productUrl TEXT,
  assetsJson TEXT NOT NULL,
  notes TEXT,
  updatedAt TEXT NOT NULL,
  PRIMARY KEY (jobId, rowId)
);

CREATE TABLE IF NOT EXISTS executions (
  execId TEXT PRIMARY KEY,
  manufacturerKey TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  storagePath TEXT NOT NULL,
  inputHash TEXT NOT NULL,
  jobId TEXT NOT NULL,
  metaJson TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vault_profiles (
  id TEXT PRIMARY KEY,
  orgId TEXT NOT NULL,
  name TEXT NOT NULL,
  odooUrl TEXT NOT NULL,
  db TEXT NOT NULL,
  username TEXT NOT NULL,
  apiKeyEnc TEXT NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS vault_handoff (
  token TEXT PRIMARY KEY,
  orgId TEXT NOT NULL,
  profileId TEXT NOT NULL,
  expiresAt TEXT NOT NULL,
  used INTEGER NOT NULL
);
`;

export type Db = Database.Database;

export function initDb(sqlitePath: string): Db {
  const dir = path.dirname(sqlitePath);
  fs.mkdirSync(dir, { recursive: true });
  const db = new Database(sqlitePath);
  db.exec(MIGRATION_SQL);
  return db;
}
