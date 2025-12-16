import * as cheerio from 'cheerio';
import { AssetKind, EnrichResultRow } from '@catalog-enricher/shared';
import { Strategy, StrategyContext } from './strategyRegistry.js';
import { fetchText } from '../utils/http.js';
import { classifyLink, normalizeImageUrl, toAssetLink } from '../classifier/linkClassifier.js';
import { loadPlaywrightHtml } from '../extractors/playwrightExtractor.js';

export function productPageCrawl(): Strategy {
  return {
    id: 'product_page_crawl',
    name: 'Crawl de páginas de produto',
    description: 'Procura listagens e páginas de produto, faz match por código/nome e extrai imagens e documentos (PDF/DWG/3D/ZIP).',
    supports: ['image_main','image_gallery','techsheet_pdf','instructions_pdf','cad_2d','cad_3d','dwg','zip','catalog_pdf','other'] as AssetKind[],
    async runSample(rows, ctx) {
      const index = await buildIndex(ctx);
      const out: EnrichResultRow[] = [];
      for (const r of rows) out.push(await extractForRow(r, index, ctx));
      return out;
    },
    async runFull(rows, ctx, onRow) {
      const index = await buildIndex(ctx);
      for (const r of rows) {
        await onRow(await extractForRow(r, index, ctx));
      }
    }
  };
}

type IndexEntry = { url: string; tokens: Set<string> };

async function buildIndex(ctx: StrategyContext): Promise<IndexEntry[]> {
  const base = ctx.site.baseUrl.replace(/\/$/,'');
  const candidates = ctx.probe.candidatePages
    .filter(p => p.type === 'products' || p.type === 'collections')
    .map(p => p.url);

  const fallback = [
    base + '/products', base + '/productos', base + '/prodotti', base + '/product', base + '/collections', base + '/colecciones', base + '/collezioni'
  ];

  const pages = Array.from(new Set([...candidates, ...fallback])).slice(0, 6);

  const productUrls = new Set<string>();
  for (const pageUrl of pages) {
    try {
      const html = await fetchHtml(pageUrl, ctx);
      const $ = cheerio.load(html);
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href') || '';
        if (!href) return;
        const abs = toAbs(base, href);
        if (!abs) return;
        if (!sameHost(base, abs)) return;
        // heuristics for product detail URLs
        if (/product|producto|prodotti|collection|coleccion|collezione|\/p\//i.test(abs) || /\?code=|\bart\b|\bcodice\b/i.test(abs)) {
          productUrls.add(abs);
        }
      });
    } catch {
      // ignore
    }
  }

  // Limit to avoid exploding
  const urls = Array.from(productUrls).slice(0, 800);

  // Build index tokens from URL only (cheap); extraction will open page later for assets
  const index: IndexEntry[] = urls.map(u => ({ url: u, tokens: tokenize(u) }));
  return index;
}

async function extractForRow(row: {rowId:string; keyValue:string}, index: IndexEntry[], ctx: StrategyContext): Promise<EnrichResultRow> {
  const key = normalizeKey(row.keyValue);
  const matches = index.filter(e => e.tokens.has(key) || e.url.toUpperCase().includes(key));
  const best = matches[0];
  if (!best) {
    return { rowId: row.rowId, keyValue: row.keyValue, assets: [], status:'not_found', confidence:0.0, notes:'no_product_page_match' };
  }

  try {
    const html = await fetchHtml(best.url, ctx);
    const $ = cheerio.load(html);

    const assets: any[] = [];

    // Links
    $('a[href]').each((_, el) => {
      const href = ($(el).attr('href')||'').trim();
      if (!href) return;
      const abs = toAbs(ctx.site.baseUrl, href);
      if (!abs) return;
      const text = ($(el).text()||'').trim();
      const c = classifyLink(abs, text);
      if (c.confidence < (ctx.assetPrefs.minConfidence ?? 0)) return;
      const asset = toAssetLink({ url: abs, kind: c.kind, confidence: c.confidence, evidence: c.evidence, title: text, sourcePage: best.url });
      assets.push(asset);
    });

    // Images
    $('img[src], img[data-src], img[srcset]').each((_, el) => {
      const src = ($(el).attr('src') || $(el).attr('data-src') || '').trim();
      const srcset = ($(el).attr('srcset') || '').trim();
      const cand = src || (srcset ? srcset.split(',')[0].trim().split(' ')[0] : '');
      if (!cand) return;
      const abs = toAbs(ctx.site.baseUrl, cand);
      if (!abs) return;
      const norm = normalizeImageUrl(abs, !!ctx.assetPrefs.ignoreThumbnails);
      const c = classifyLink(norm, '', 'img');
      // keep as images
      const kind = c.kind === 'image_gallery' ? 'image_gallery' : 'image_gallery';
      assets.push(toAssetLink({ url: norm, kind, confidence: 0.7, evidence: ['img_tag'], sourcePage: best.url }));
    });

    // Dedup by URL
    const seen = new Set<string>();
    const dedup = assets.filter(a => {
      const u = a.url;
      if (seen.has(u)) return false;
      seen.add(u);
      return true;
    });

    const confidence = 0.6 + Math.min(0.35, dedup.length / 20);
    return { rowId: row.rowId, keyValue: row.keyValue, productUrl: best.url, assets: dedup, status:'ok', confidence };
  } catch (e: any) {
    return { rowId: row.rowId, keyValue: row.keyValue, assets: [], status:'error', confidence:0.0, notes: `error_fetch:${e?.message ?? 'unknown'}` };
  }
}

async function fetchHtml(url: string, ctx: StrategyContext): Promise<string> {
  if (ctx.fetchMode === 'playwright') {
    const headless = true; // job runner can toggle later
    return loadPlaywrightHtml(url, { headless });
  }
  return fetchText(url);
}

function tokenize(s: string): Set<string> {
  const u = s.toUpperCase();
  const toks = new Set<string>();
  // extract sequences with letters/numbers length >= 3
  const matches = u.match(/[A-Z0-9]{3,}/g) || [];
  for (const m of matches) toks.add(m);
  return toks;
}

function normalizeKey(s: string): string {
  return String(s??'').trim().toUpperCase();
}

function toAbs(base: string, href: string): string | null {
  try {
    if (/^https?:\/\//i.test(href)) return href;
    const b = new URL(base);
    return new URL(href, b).toString();
  } catch {
    return null;
  }
}

function sameHost(a: string, b: string): boolean {
  try {
    return new URL(a).host === new URL(b).host;
  } catch { return false; }
}
