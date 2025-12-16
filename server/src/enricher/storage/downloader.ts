import path from 'node:path';
import fs from 'node:fs';
import { AssetLink } from '@catalog-enricher/shared';
import { fetchBuffer } from '../utils/http.js';

export async function downloadAssetsForItem(dirs: {images:string; pdf:string; cad:string; zips:string; other:string}, assets: AssetLink[]) {
  for (const a of assets) {
    if (!a.filename) continue;
    const targetDir =
      a.kind.startsWith('image') ? dirs.images :
      a.kind.endsWith('_pdf') || a.kind === 'catalog_pdf' ? dirs.pdf :
      a.kind.startsWith('cad') || a.kind === 'dwg' ? dirs.cad :
      a.kind === 'zip' ? dirs.zips :
      dirs.other;

    const outPath = path.join(targetDir, sanitizeFilename(a.filename));
    if (fs.existsSync(outPath)) continue;
    try {
      const buf = await fetchBuffer(a.url);
      fs.writeFileSync(outPath, buf);
    } catch {
      // ignore download failures (report via meta)
    }
  }
}

function sanitizeFilename(s: string) {
  return s.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 160);
}
