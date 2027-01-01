function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCell(value: unknown, delimiter: string): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(delimiter) || /["\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportRowsToCsv(
  filename: string,
  rows: Array<Record<string, unknown>>,
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map((h) => escapeCell(h, ',')).join(','),
    ...rows.map((row) =>
      headers.map((h) => escapeCell(row[h], ',')).join(','),
    ),
  ];
  downloadBlob(`${lines.join('\r\n')}\r\n`, `${filename}.csv`, 'text/csv;charset=utf-8');
}

export function exportRowsToExcelTsv(
  filename: string,
  rows: Array<Record<string, unknown>>,
) {
  if (rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map((h) => escapeCell(h, '\t')).join('\t'),
    ...rows.map((row) =>
      headers.map((h) => escapeCell(row[h], '\t')).join('\t'),
    ),
  ];
  downloadBlob(
    `\uFEFF${lines.join('\r\n')}\r\n`,
    `${filename}.xls`,
    'application/vnd.ms-excel;charset=utf-8',
  );
}

export function exportDataToJson(filename: string, data: unknown) {
  downloadBlob(
    JSON.stringify(data, null, 2),
    `${filename}.json`,
    'application/json;charset=utf-8',
  );
}

export function printDashboardPdf() {
  window.print();
}
