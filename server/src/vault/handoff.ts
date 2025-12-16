import { Db } from '../db/sqlite.js';
import crypto from 'node:crypto';

export function createHandoffToken(db: Db, input: { orgId: string; profileId: string; ttlSeconds?: number }): string {
  const token = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(Date.now() + (input.ttlSeconds ?? 120)*1000).toISOString();

  // Validate profile belongs to orgId
  const prof = db.prepare('SELECT id FROM vault_profiles WHERE id=? AND orgId=?').get(input.profileId, input.orgId) as any;
  if (!prof) throw new Error('profile_not_found_for_org');

  db.prepare('INSERT INTO vault_handoff (token, orgId, profileId, expiresAt, used) VALUES (?,?,?,?,?)')
    .run(token, input.orgId, input.profileId, expiresAt, 0);

  return token;
}

export function consumeHandoffToken(db: Db, token: string): { orgId: string; profileId: string } {
  const row = db.prepare('SELECT * FROM vault_handoff WHERE token=?').get(token) as any;
  if (!row) throw new Error('handoff_not_found');
  if (row.used) throw new Error('handoff_used');
  if (new Date(row.expiresAt).getTime() < Date.now()) throw new Error('handoff_expired');

  db.prepare('UPDATE vault_handoff SET used=1 WHERE token=?').run(token);
  return { orgId: row.orgId, profileId: row.profileId };
}
