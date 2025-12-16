import { AssetKind, AssetPreferences, EnrichResultRow, MatchKeyConfig, ManufacturerSiteProfile, SiteProbeResult } from '@catalog-enricher/shared';

export interface StrategyContext {
  site: ManufacturerSiteProfile;
  probe: SiteProbeResult;
  match: MatchKeyConfig;
  assetPrefs: AssetPreferences;
  fetchMode: 'cheerio'|'playwright';
}

export interface Strategy {
  id: string;
  name: string;
  description: string;
  supports: AssetKind[];
  runSample(rows: Array<{rowId:string; keyValue:string; fields:Record<string,any>}>, ctx: StrategyContext): Promise<EnrichResultRow[]>;
  runFull(rows: Array<{rowId:string; keyValue:string; fields:Record<string,any>}>, ctx: StrategyContext, onRow: (r: EnrichResultRow)=>Promise<void>): Promise<void>;
}

import { downloadsIndexedByCode } from './downloadsIndexed.js';
import { productPageCrawl } from './productPageCrawl.js';

export function getStrategies(): Strategy[] {
  return [downloadsIndexedByCode(), productPageCrawl()];
}
