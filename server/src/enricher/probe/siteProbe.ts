import { SiteProbeResult } from '@catalog-enricher/shared';
import { fetchText } from '../utils/http.js';

const COMMON_PAGES = [
  { type: 'downloads', paths: ['/downloads','/download','/en/downloads','/descargas','/fichas-tecnicas-descargas','/schede-tecniche','/schede-tecniche/','/technical-data','/technical-sheets']},
  { type: 'products', paths: ['/products','/producto','/productos','/prodotti','/product','/catalog','/catalogo','/catalogue']},
  { type: 'collections', paths: ['/collections','/colecciones','/collezioni']}
] as const;

export async function siteProbe(baseUrl: string): Promise<SiteProbeResult> {
  const hints: string[] = [];
  let access: SiteProbeResult['access'] = 'ok';
  let rendering: SiteProbeResult['rendering'] = 'static';

  // Try base fetch
  try {
    const html = await fetchText(baseUrl);
    if (html.length < 4000) {
      hints.push('low_html_size');
    }
    if (/captcha|cloudflare|access denied|forbidden/i.test(html)) {
      access = 'blocked';
      hints.push('possible_antibot');
    }
    if (/<script[^>]+src=/.test(html) && !/<(h1|h2|main|article|section)/i.test(html)) {
      rendering = 'js';
      hints.push('content_sparse_maybe_js');
    }
    if (/wp-content\/uploads/i.test(html)) hints.push('wordpress_uploads');
  } catch (e: any) {
    access = 'unstable';
    hints.push('base_fetch_failed');
  }

  const candidatePages: SiteProbeResult['candidatePages'] = [];
  for (const group of COMMON_PAGES) {
    for (const p of group.paths) {
      const url = joinUrl(baseUrl, p);
      try {
        const html = await fetchText(url, 8000);
        if (html && html.length > 500) {
          candidatePages.push({ type: group.type as any, url });
          break;
        }
      } catch {}
    }
  }

  return { access, rendering, hints, candidatePages };
}

function joinUrl(base: string, path: string) {
  return base.replace(/\/$/,'') + (path.startsWith('/')?path:`/${path}`);
}
