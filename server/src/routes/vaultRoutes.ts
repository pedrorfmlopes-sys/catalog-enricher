import { Router } from 'express';
import type { Db } from '../db/sqlite.js';
import jwt from 'jsonwebtoken';
import { upsertOdooProfile, listPublicProfiles, getPublicProfile } from '../vault/vaultStore.js';
import { createHandoffToken, consumeHandoffToken } from '../vault/handoff.js';

export function vaultRoutes() {
  const r = Router();

  r.post('/odoo/profiles', (req, res) => {
    const app = req.app as any;
    const db: Db = app.get('db');
    const env = app.get('envCfg');

    const body = req.body as any;
    const { orgId, name, odooUrl, db: dbName, username, apiKey, profileId } = body;
    if (!orgId || !name || !odooUrl || !dbName || !username || !apiKey) {
      return res.status(400).json({ error: 'missing_fields' });
    }

    const p = upsertOdooProfile(db, env.VAULT_MASTER_KEY, { orgId, name, odooUrl, dbName, username, apiKey, profileId });
    res.json(p);
  });

  r.get('/odoo/profiles', (req, res) => {
    const db: Db = (req.app as any).get('db');
    const orgId = String(req.query.orgId ?? '');
    if (!orgId) return res.status(400).json({ error: 'missing_orgId' });
    res.json(listPublicProfiles(db, orgId));
  });

  r.post('/handoff', (req, res) => {
    const db: Db = (req.app as any).get('db');
    const body = req.body as any;
    const { orgId, profileId } = body;
    if (!orgId || !profileId) return res.status(400).json({ error: 'missing_fields' });
    const token = createHandoffToken(db, { orgId, profileId, ttlSeconds: 120 });
    res.json({ handoffToken: token });
  });

  r.post('/handoff/exchange', (req, res) => {
    const app = req.app as any;
    const db: Db = app.get('db');
    const env = app.get('envCfg');

    const { handoffToken } = req.body as any;
    if (!handoffToken) return res.status(400).json({ error: 'missing_handoffToken' });

    const { profileId } = consumeHandoffToken(db, handoffToken);
    const profile = getPublicProfile(db, profileId);
    if (!profile) return res.status(404).json({ error: 'profile_not_found' });

    const sessionToken = jwt.sign({ profileId: profile.id, orgId: profile.orgId }, env.JWT_SECRET, { expiresIn: '15m' });
    res.json({ sessionToken, profile });
  });

  return r;
}
