export type LanguageHint = 'pt'|'es'|'it'|'en'|'fr'|'de'|'other';

export interface ManufacturerSiteProfile {
  baseUrl: string;
  allowedDomains?: string[];
  languageHint?: LanguageHint;
}

export interface MatchKeyConfig {
  keyColumn: string;
  fallbackColumns?: string[];
  normalize?: boolean;
}

export type AssetKind =
  | 'image_main'
  | 'image_gallery'
  | 'techsheet_pdf'
  | 'instructions_pdf'
  | 'cad_2d'
  | 'cad_3d'
  | 'dwg'
  | 'zip'
  | 'catalog_pdf'
  | 'other';

export interface AssetLink {
  kind: AssetKind;
  url: string;
  filename?: string;
  title?: string;
  sourcePage?: string;
  confidence: number; // 0..1
  evidence: string[];
}

export interface EnrichResultRow {
  rowId: string;
  keyValue: string;
  productUrl?: string;
  assets: AssetLink[];
  status: 'ok'|'not_found'|'ambiguous'|'error';
  confidence: number;
  notes?: string;
}

export interface SiteProbeResult {
  access: 'ok'|'blocked'|'unstable';
  rendering: 'static'|'js';
  hints: string[];
  candidatePages: Array<{type:'downloads'|'products'|'collections'|'unknown'; url: string;}>;
}

export interface AssetPreferences {
  kinds: AssetKind[];
  minConfidence?: number;
  ignoreThumbnails?: boolean;
  preferSameDomainPdfs?: boolean;
  downloadAssets?: boolean;
}

export interface OutputPreferences {
  createZip?: boolean;
}

export interface AnalyzeRequest {
  uploadId: string;
  site: ManufacturerSiteProfile;
  match: MatchKeyConfig;
  assetPrefs: AssetPreferences;
  sampleSize?: number;
}

export interface AnalyzeResponse {
  probe: SiteProbeResult;
  strategies: Array<{id:string; name:string; description:string; supports: AssetKind[];}>;
  previews: Record<string, EnrichResultRow[]>; // by strategyId
}

export interface RunRequest {
  uploadId: string;
  site: ManufacturerSiteProfile;
  match: MatchKeyConfig;
  assetPrefs: AssetPreferences;
  outputPrefs?: OutputPreferences;
  chosenStrategyId: string;
  rulesOverrides?: Record<string, any>;
}

export interface JobStatusResponse {
  id: string;
  type: 'analyze'|'enrich'|'update';
  status: 'queued'|'running'|'completed'|'failed'|'canceled';
  progress: number; // 0..1
  counters: {total:number; processed:number; ok:number; not_found:number; ambiguous:number; error:number;};
  createdAt: string;
  updatedAt: string;
  errorText?: string;
}

export interface VaultProfilePublic {
  id: string;
  orgId: string;
  name: string;
  odooUrl: string;
  db: string;
  username: string;
  createdAt: string;
  updatedAt: string;
}
