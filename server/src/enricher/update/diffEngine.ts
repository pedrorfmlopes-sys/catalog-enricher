import { EnrichResultRow } from '@catalog-enricher/shared';
import { DiffRow } from '../export/reportsBuilder.js';

export function diffExecutions(prevMeta: Record<string, any>, newResults: EnrichResultRow[]): DiffRow[] {
  // prevMeta: { items: { [keyValue]: { assetsUrls: string[] } } }
  const prevItems: Record<string, any> = prevMeta?.items ?? {};
  const newByKey: Record<string, EnrichResultRow> = {};
  for (const r of newResults) newByKey[r.keyValue.toUpperCase()] = r;

  const diffs: DiffRow[] = [];
  // Discontinued: in prev but not in new results OK/not_found
  for (const k of Object.keys(prevItems)) {
    if (!newByKey[k] || newByKey[k].status === 'not_found') {
      diffs.push({ keyValue: k, type: 'discontinued', details: 'not found in current run' });
    }
  }
  // New and changed
  for (const r of newResults) {
    const k = r.keyValue.toUpperCase();
    const prev = prevItems[k];
    if (!prev && r.status === 'ok') {
      diffs.push({ keyValue: k, type: 'new', details: 'new reference or newly found assets' });
      continue;
    }
    if (prev && r.status === 'ok') {
      const prevUrls = new Set<string>(prev.assetsUrls ?? []);
      const newUrls = new Set<string>((r.assets ?? []).map(a=>a.url));
      const changed = !setEq(prevUrls, newUrls);
      if (changed) diffs.push({ keyValue: k, type: 'changed', details: 'assets changed (urls differ)' });
    }
  }
  return diffs;
}

function setEq(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) return false;
  for (const x of a) if (!b.has(x)) return false;
  return true;
}
