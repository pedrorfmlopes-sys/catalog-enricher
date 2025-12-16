import { AssetKind, AssetLink } from '@catalog-enricher/shared';

const EXT_KIND: Array<[RegExp, AssetKind]> = [
  [/\.dwg(\?|$)/i, 'dwg'],
  [/\.(dxf)(\?|$)/i, 'cad_2d'],
  [/\.(stp|step|igs|iges|obj|3ds|glb|gltf)(\?|$)/i, 'cad_3d'],
  [/\.zip(\?|$)/i, 'zip'],
  [/\.pdf(\?|$)/i, 'other'], // refined by keywords
  [/\.(png|jpg|jpeg|webp|gif)(\?|$)/i, 'image_gallery']
];

const PDF_KEYWORDS: Array<[RegExp, AssetKind]> = [
  [/scheda|datasheet|ficha\s*t[eé]cnica|ficha|tech\s*sheet|technical\s*data/i, 'techsheet_pdf'],
  [/montaje|assembly|instructions|instal(l)?ation|instrucciones|manual/i, 'instructions_pdf'],
  [/catalog|cat[áa]logo|catalogue|lookbook/i, 'catalog_pdf']
];

export function classifyLink(url: string, anchorText = '', contextText = ''): { kind: AssetKind; confidence: number; evidence: string[] } {
  const t = `${anchorText} ${contextText}`.trim();
  let kind: AssetKind = 'other';
  let confidence = 0.5;
  const evidence: string[] = [];

  for (const [rx, k] of EXT_KIND) {
    if (rx.test(url)) {
      kind = k;
      confidence = 0.7;
      evidence.push(`ext:${k}`);
      break;
    }
  }

  if (/\.pdf(\?|$)/i.test(url)) {
    for (const [rx, k] of PDF_KEYWORDS) {
      if (rx.test(url) || rx.test(t)) {
        kind = k;
        confidence = 0.85;
        evidence.push(`pdf_kw:${k}`);
        break;
      }
    }
  }

  if (kind === 'image_gallery' && /abaco|drawing|plan|scheda/i.test(url+t)) {
    // still images but likely technical
    confidence = Math.max(confidence, 0.75);
    evidence.push('image_tech_hint');
  }

  return { kind, confidence, evidence };
}

export function normalizeImageUrl(url: string, ignoreThumbnails: boolean): string {
  if (!ignoreThumbnails) return url;
  // remove common WP thumbnail suffix -300x300
  return url.replace(/-\d+x\d+(?=\.(png|jpg|jpeg|webp))/i, '');
}

export function toAssetLink(input: {url:string; kind: AssetKind; confidence:number; evidence:string[]; title?:string; sourcePage?:string;}): AssetLink {
  const filename = guessFilename(input.url);
  return { kind: input.kind, url: input.url, filename, confidence: input.confidence, evidence: input.evidence, title: input.title, sourcePage: input.sourcePage };
}

function guessFilename(url: string): string | undefined {
  try {
    const u = new URL(url);
    const p = u.pathname.split('/').filter(Boolean).pop();
    return p ?? undefined;
  } catch {
    const m = url.split('/').pop();
    return m;
  }
}
