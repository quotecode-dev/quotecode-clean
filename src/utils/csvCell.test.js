// Codex SEC-FE-04 (Owner 2026-10-30, L-23 / L-26; the expense export moved to Excel 2026-12-06): CSV cells - standard quoting, formula-safe text, numbers unchanged.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { csvCell, csvRow } from './csvCell';

describe('csvCell', () => {
  it('a text a spreadsheet would run as a formula gets a leading apostrophe', () => {
    for (const t of ['=HYPERLINK("http://x","y")', '+1+1', '-2+3', '@SUM(A1)', '\tx', '\rx']) expect(csvCell(t).startsWith(`"'`)).toBe(true);
  });
  it('numbers and plain numeric text stay numbers; quotes are doubled; line breaks stay inside the cell', () => {
    expect(csvCell(120.5)).toBe('120.5');
    expect(csvCell(-50)).toBe('-50');
    expect(csvCell('-50')).toBe('"-50"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell(null)).toBe('""');
    expect(csvCell('דלק לרכב')).toBe('"דלק לרכב"');
    expect(csvRow(['x', 1, '=1+1'])).toBe(`"x",1,"'=1+1"`);
  });
  // Owner console 2026-12-06 (typed: "מאשר שחרור ממצא 4 ... כולל שינוי ב-L-23 ו-L-26 ..."): the expenses go to Excel, not to a CSV - the
  // sheet keeps every text as a plain value, so a text a spreadsheet would run as a formula stays text there (SEC-FE-04 on the Excel path)
  it('the expense export goes to Excel; no CSV export is left in the dashboard', () => {
    const d = readFileSync('src/pages/Dashboard.jsx', 'utf8');
    const at = d.indexOf('const handleExportExpenses');
    expect(at).toBeGreaterThan(-1);
    expect(d.slice(at, d.indexOf('};', at))).toContain('downloadListXlsx({');
    expect(d).not.toContain('exportToCSV(');
    expect(d).not.toContain("type: 'text/csv");
  });
  it('a text that looks like a formula stays text in the Excel sheet', async () => {
    const { buildListWorkbook } = await import('./listExport');
    const wb = buildListWorkbook({ sheetName: 'הוצאות', title: 't', dateLine: 'd', headers: ['תיאור'], widths: [20], rows: [['=HYPERLINK("http://x","y")'], ['+1+1']], rtl: true });
    const sheet = wb.getWorksheet('הוצאות');
    for (const r of [5, 6]) {
      expect(typeof sheet.getCell(r, 1).value).toBe('string');
      expect(sheet.getCell(r, 1).formula).toBeUndefined();
      expect(sheet.getCell(r, 1).type).toBe(3); // ExcelJS ValueType.String
    }
  });
});
