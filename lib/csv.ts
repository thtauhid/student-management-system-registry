import "server-only";
import { NextResponse } from "next/server";

/**
 * Minimal CSV writer.
 * - Fields containing commas, quotes, or newlines are quoted (quotes doubled).
 * - Cells starting with =, +, -, or @ get a leading apostrophe so spreadsheet
 *   apps treat them as text, not formulas (CSV injection guard).
 */
export function csvEscape(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  // Guard formula-like cells, but leave plain numbers (e.g. -5000.00) alone.
  const isPlainNumber = /^-?\d{1,3}(,\d{3})*(\.\d+)?$/.test(text) || /^-?\d+(\.\d+)?$/.test(text);
  if (/^[=+\-@]/.test(text) && !isPlainNumber) text = `'${text}`;
  if (/[",\n\r]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(headers: string[], rows: (string | number | null | undefined)[][]): string {
  const lines = [headers.map(csvEscape).join(","), ...rows.map((row) => row.map(csvEscape).join(","))];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function csvResponse(filename: string, csv: string): NextResponse {
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
