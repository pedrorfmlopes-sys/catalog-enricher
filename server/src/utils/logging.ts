import fs from 'node:fs';
import path from 'node:path';

export function appendJobLog(storageRoot: string, jobId: string, line: string) {
  const logsDir = path.join(storageRoot, 'logs');
  fs.mkdirSync(logsDir, { recursive: true });
  const file = path.join(logsDir, `${jobId}.log`);
  fs.appendFileSync(file, `[${new Date().toISOString()}] ${line}\n`, 'utf-8');
}
