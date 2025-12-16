import { Db } from '../db/sqlite.js';
import { v4 as uuidv4 } from 'uuid';
import { encryptAesGcm } from './crypto.js';
import { VaultProfilePublic } from '@catalog-enricher/shared';

export function upsertOdooProfile(db: Db, masterKey: string, input: {orgId:string; name:string; odooUrl:string; dbName:string; username:string; apiKey:string; profileId?:string;}): VaultProfilePublic {
  const id = input.profileId ?? uuidv4();
  const now = new Date().toISOString();
  const apiKeyEnc = encryptAesGcm(input.apiKey, masterKey);

  const existing = db.prepare('SELECT id FROM vault_profiles WHERE id=?').get(id) as any;
  if (existing) {
    db.prepare('UPDATE vault_profiles SET orgId=?, name=?, odooUrl=?, db=?, username=?, apiKeyEnc=?, updatedAt=? WHERE id=?')
      .run(input.orgId, input.name, input.odooUrl, input.dbName, input.username, apiKeyEnc, now, id);
  } else {
    db.prepare('INSERT INTO vault_profiles (id, orgId, name, odooUrl, db, username, apiKeyEnc, createdAt, updatedAt) VALUES (?,?,?,?,?,?,?,?,?)')
      .run(id, input.orgId, input.name, input.odooUrl, input.dbName, input.username, apiKeyEnc, now, now);
  }

  return getPublicProfile(db, id)!;
}

export function listPublicProfiles(db: Db, orgId: string): VaultProfilePublic[] {
  const rows = db.prepare('SELECT id, orgId, name, odooUrl, db, username, createdAt, updatedAt FROM vault_profiles WHERE orgId=? ORDER BY updatedAt DESC').all(orgId) as any[];
  return rows.map(r => ({
    id: r.id, orgId: r.orgId, name: r.name, odooUrl: r.odooUrl, db: r.db, username: r.username,
    createdAt: r.createdAt, updatedAt: r.updatedAt
  }));
}

export function getPublicProfile(db: Db, id: string): VaultProfilePublic | null {
  const r = db.prepare('SELECT id, orgId, name, odooUrl, db, username, createdAt, updatedAt FROM vault_profiles WHERE id=?').get(id) as any;
  if (!r) return null;
  return { id: r.id, orgId: r.orgId, name: r.name, odooUrl: r.odooUrl, db: r.db, username: r.username, createdAt: r.createdAt, updatedAt: r.updatedAt };
}
