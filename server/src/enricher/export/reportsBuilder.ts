import ExcelJS from 'exceljs';
import path from 'node:path';
import fs from 'node:fs';

export interface DiffRow {
  keyValue: string;
  type: 'new'|'changed'|'discontinued';
  details: string;
}

export async function writeDiffReports(reportsDir: string, rows: DiffRow[]) {
  const groups = {
    novidades: rows.filter(r=>r.type==='new'),
    alterados: rows.filter(r=>r.type==='changed'),
    descontinuados: rows.filter(r=>r.type==='discontinued'),
  };

  await writeSimpleXlsx(path.join(reportsDir,'novidades.xlsx'), groups.novidades);
  await writeSimpleXlsx(path.join(reportsDir,'alterados.xlsx'), groups.alterados);
  await writeSimpleXlsx(path.join(reportsDir,'descontinuados.xlsx'), groups.descontinuados);

  const md = [
    '# Resumo',
    `- Novidades: ${groups.novidades.length}`,
    `- Alterados: ${groups.alterados.length}`,
    `- Descontinuados: ${groups.descontinuados.length}`,
    '',
    'Gerado automaticamente.'
  ].join('\n');
  fs.writeFileSync(path.join(reportsDir,'resumo.md'), md, 'utf-8');
}

async function writeSimpleXlsx(filePath: string, rows: DiffRow[]) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('report');
  ws.addRow(['keyValue','details']);
  for (const r of rows) ws.addRow([r.keyValue, r.details]);
  await wb.xlsx.writeFile(filePath);
}
