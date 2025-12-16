import { AssetKind, EnrichResultRow } from '@catalog-enricher/shared';
import { Strategy, StrategyContext } from './strategyRegistry.js';
import { loadCheerio } from '../extractors/cheerioExtractor.js';
import { classifyLink, toAssetLink } from '../classifier/linkClassifier.js';

export function downloadsIndexedByCode(): Strategy {
  return {
    id: 'downloads_indexed_by_code',
    name: 'Downloads indexados por código',
    description: 'Encontra uma página de downloads e cria um mapa código → links (PDF/DWG/3D/ZIP). Excelente para sites com “schede tecniche / downloads”.',
    supports: ['techsheet_pdf','instructions_pdf','cad_2d','cad_3d','dwg','zip','catalog_pdf','other'] as AssetKind[],
    async runSample(rows, ctx) {
      const map = await buildDownloadsMap(ctx);
      return rows.map(r => matchFromMap(r, map));
    },
    async runFull(rows, ctx, onRow) {
      const map = await buildDownloadsMap(ctx);
      for (const r of rows) {
        await onRow(matchFromMap(r, map));
      }
    }
  };
}

type MapEntry = { productUrl?: string; assets: ReturnType<typeof toAssetLink>[]; bestConfidence: number };

async function buildDownloadsMap(ctx: StrategyContext): Promise<Map<string, MapEntry>> {
  const downloadsCandidates = ctx.probe.candidatePages.filter(p => p.type === 'downloads').map(p => p.url);
  const base = ctx.site.baseUrl.replace(/\/$/,'');
  const candidates = downloadsCandidates.length ? downloadsCandidates : [
    base + '/downloads', base + '/en/downloads', base + '/descargas', base + '/schede-tecniche', base + '/fichas-tecnicas-descargas'
  ];

  const map = new Map<string, MapEntry>();

  for (const url of candidates) {
    try {
      const { $ } = await loadCheerio(url);
      const links = $('a[href]').toArray();
      for (const a of links) {
        const href = $(a).attr('href') || '';
        const text = ($(a).text() || '').trim();
        if (!href) continue;
        if (!/^https?:\/\//i.test(href)) continue;

        const code = extractCode(href, text);
        if (!code) continue;

        const c = classifyLink(href, text);
        const asset = toAssetLink({ url: href, kind: c.kind, confidence: c.confidence, evidence: c.evidence, title: text, sourcePage: url });
        if (!map.has(code)) map.set(code, { assets: [], bestConfidence: 0 });
        const entry = map.get(code)!;
        entry.assets.push(asset);
        entry.bestConfidence = Math.max(entry.bestConfidence, asset.confidence);
      }
      if (map.size > 0) break;
    } catch {
      // try next candidate
    }
  }

  return map;
}

function matchFromMap(row: {rowId:string; keyValue:string}, map: Map<string, MapEntry>): EnrichResultRow {
  const entry = map.get(normalizeKey(row.keyValue));
  if (!entry) {
    return { rowId: row.rowId, keyValue: row.keyValue, assets: [], status: 'not_found', confidence: 0.0, notes: 'code_not_in_downloads_index' };
  }
  const assets = entry.assets;
  const confidence = Math.min(1, Math.max(0.75, entry.bestConfidence));
  return { rowId: row.rowId, keyValue: row.keyValue, assets, status: 'ok', confidence };
}

function extractCode(url: string, text: string): string | null {
  // common patterns: /5523.pdf or ?code=74N001 or _74N001
  const combined = `${url} ${text}`;
  const m1 = combined.match(/(?:\b|_)([A-Z0-9]{2,}[\/-]?[A-Z0-9]{1,})\b/);
  if (!m1) return null;
  // avoid catching "http" etc.
  const cand = m1[1];
  if (cand.toLowerCase().startsWith('http')) return null;
  return normalizeKey(cand);
}

function normalizeKey(s: string): string {
  return String(s ?? '').trim().toUpperCase();
}
