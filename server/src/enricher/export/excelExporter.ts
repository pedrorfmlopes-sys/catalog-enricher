import ExcelJS from 'exceljs';
import { EnrichResultRow } from '@catalog-enricher/shared';

export interface ParsedInput {
  headers: string[];
  rows: Array<{ rowId: string; fields: Record<string, any> }>;
}

export async function parseExcel(filePath: string): Promise<ParsedInput> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(filePath);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('No worksheet');

  const headerRow = ws.getRow(1);
  const headers: string[] = [];
  headerRow.eachCell((cell, col) => headers.push(String(cell.value ?? `COL${col}`)));

  const rows: ParsedInput['rows'] = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const fields: Record<string, any> = {};
    headers.forEach((h, idx) => {
      const v = row.getCell(idx + 1).value;
      fields[h] = (v as any)?.text ?? v;
    });
    rows.push({ rowId: String(r), fields });
  }

  return { headers, rows };
}

export function getKeyValue(fields: Record<string, any>, keyColumn: string, normalize = true): string {
  const v = fields[keyColumn];
  const s = String(v ?? '').trim();
  return normalize ? s.toUpperCase() : s;
}

export async function writeEnrichedExcel(inputFilePath: string, outputFilePath: string, resultsByRowId: Map<string, EnrichResultRow>, keyColumn: string) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(inputFilePath);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error('No worksheet');

  // Add headers if missing
  const outCols = [
    'ProductURL','ImageURL_Main','ImageURL_Gallery','TechSheetPDF','Instructions',
    'CAD_2D','CAD_3D','DWG','ZIP','OtherLinks','EnrichStatus','EnrichConfidence'
  ];
  const headerRow = ws.getRow(1);
  const existing = new Set<string>();
  headerRow.eachCell((c)=>existing.add(String(c.value ?? '')));

  let colStart = headerRow.cellCount + 1;
  for (const h of outCols) {
    if (!existing.has(h)) {
      headerRow.getCell(colStart++).value = h;
    }
  }
  headerRow.commit();

  const headerIndex: Record<string, number> = {};
  ws.getRow(1).eachCell((cell, col) => {
    headerIndex[String(cell.value)] = col;
  });

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const rowId = String(r);
    const res = resultsByRowId.get(rowId);
    if (!res) continue;

    const byKind = groupByKind(res);
    row.getCell(headerIndex['ProductURL']).value = res.productUrl ?? '';
    row.getCell(headerIndex['ImageURL_Main']).value = byKind.image_main?.[0]?.url ?? (byKind.image_gallery?.[0]?.url ?? '');
    row.getCell(headerIndex['ImageURL_Gallery']).value = (byKind.image_gallery ?? []).map(a=>a.url).join('; ');
    row.getCell(headerIndex['TechSheetPDF']).value = byKind.techsheet_pdf?.[0]?.url ?? '';
    row.getCell(headerIndex['Instructions']).value = byKind.instructions_pdf?.[0]?.url ?? '';
    row.getCell(headerIndex['CAD_2D']).value = (byKind.cad_2d ?? []).map(a=>a.url).join('; ');
    row.getCell(headerIndex['CAD_3D']).value = (byKind.cad_3d ?? []).map(a=>a.url).join('; ');
    row.getCell(headerIndex['DWG']).value = (byKind.dwg ?? []).map(a=>a.url).join('; ');
    row.getCell(headerIndex['ZIP']).value = (byKind.zip ?? []).map(a=>a.url).join('; ');
    const others = ([] as any[]).concat(byKind.other ?? [], byKind.catalog_pdf ?? []);
    row.getCell(headerIndex['OtherLinks']).value = others.map(a=>a.url).join('; ');
    row.getCell(headerIndex['EnrichStatus']).value = res.status;
    row.getCell(headerIndex['EnrichConfidence']).value = res.confidence;
    row.commit();
  }

  await wb.xlsx.writeFile(outputFilePath);
}

function groupByKind(res: EnrichResultRow) {
  const m: Record<string, any[]> = {};
  for (const a of res.assets) {
    if (!m[a.kind]) m[a.kind] = [];
    m[a.kind].push(a);
  }
  return m;
}
