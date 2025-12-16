export interface EnvCfg {
  PORT: number;
  CORS_ORIGIN: string;
  STORAGE_ROOT: string;
  SQLITE_PATH: string;
  VAULT_MASTER_KEY: string;
  JWT_SECRET: string;
  PLAYWRIGHT_HEADLESS: boolean;
  CONCURRENCY: number;
  RETRIES: number;
}

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

export function loadEnv(): EnvCfg {
  const PORT = Number(process.env.PORT ?? '4010');
  const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  const STORAGE_ROOT = process.env.STORAGE_ROOT ?? './data';
  const SQLITE_PATH = process.env.SQLITE_PATH ?? './data/app.db';
  const VAULT_MASTER_KEY = required('VAULT_MASTER_KEY', process.env.VAULT_MASTER_KEY);
  const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-secret-change-me';
  const PLAYWRIGHT_HEADLESS = (process.env.PLAYWRIGHT_HEADLESS ?? 'true') === 'true';
  const CONCURRENCY = Number(process.env.CONCURRENCY ?? '4');
  const RETRIES = Number(process.env.RETRIES ?? '3');

  return { PORT, CORS_ORIGIN, STORAGE_ROOT, SQLITE_PATH, VAULT_MASTER_KEY, JWT_SECRET, PLAYWRIGHT_HEADLESS, CONCURRENCY, RETRIES };
}
