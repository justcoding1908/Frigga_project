/**
 * Quotes a value for CSV. Names are typed by other people, so one that a spreadsheet would run as
 * a formula (=, +, -, @) gets a leading apostrophe to keep it as text.
 */
function cell(value: string | number): string {
  const text = String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export const toCsv = (rows: (string | number)[][]) => rows.map((row) => row.map(cell).join(',')).join('\r\n');

/** "Book Club: June!" -> "book-club-june", for a file name. */
export const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')
    .replace(/^-|-$/g, '') || 'event';

export function downloadCsv(filename: string, csv: string) {
  // The byte-order mark makes Excel read the file as UTF-8, so non-English names survive.
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
