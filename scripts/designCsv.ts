/**
 * Reads the design CSVs in `csv/` — the authoritative, full-length rule text.
 *
 * Shared by every export script (`export-components.ts`, `export-rulebook.ts`)
 * so the print files and the rulebook parse the design package the same way and
 * can never quote it differently.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

/** A newline, spelled out so no editor or formatter can quietly change it. */
export const NL = String.fromCharCode(10);

/** Parse one design CSV into rows keyed by its header. Handles quoted fields and embedded newlines. */
export function readDesignCsv(file: string): Record<string, string>[] {
  const text = readFileSync(join(ROOT, 'csv', file), 'utf8').replaceAll('\r\n', '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === NL) { row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }

  const headers = rows.shift()!;
  return rows
    .filter((r) => r.some((c) => c.trim() !== ''))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ''])));
}

/** Index a design CSV by its Tribe column. */
export function designCsvByTribe(file: string): Record<string, Record<string, string>> {
  return Object.fromEntries(readDesignCsv(file).map((r) => [r.Tribe!, r]));
}
