// paste.js — a block of cells copied from Excel (or Google Sheets, LibreOffice)
// pasted into the desktop marks grid.
//
// parseTable(text) → [[cell text, …], …]
//   Excel puts a tab between cells and a line break between rows, and quotes a
//   cell that itself holds a tab, line break or quote. The line break after
//   the last row is not a row.
//
// planPaste({ table, startRow, startCol, rows, columns, valueOf })
//   → { cells, errors, overflow, replaced, looksLikeRolls }
//   cells:    [{ roll, id, value }]       what would be written (null = clear)
//   errors:   [{ who, column, text, reason }]   cells that can't be pasted
//   overflow: null, or { rows, cols, fitRows, fitCols } when the block is
//             bigger than the room from the selected cell (nothing is cut off:
//             the paste is refused instead)
//   replaced: how many existing marks would change
// A value follows MarkInput's rules (components/ui.js): a number from 0 to
// the column's maximum, a comma may be the decimal point, an empty cell
// clears the mark. Anything else is an error — nothing is guessed.
import { readMark } from './markRules';

export function parseTable(text) {
  const src = String(text || '').replace(/\r\n?/g, '\n');
  const rows = [];
  let row = [];
  let cell = '';
  let i = 0;
  let quoted = false;
  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 2; continue; }
      if (ch === '"') { quoted = false; i += 1; continue; }
      cell += ch;
      i += 1;
      continue;
    }
    if (ch === '"' && cell === '') { quoted = true; i += 1; continue; }
    if (ch === '\t') { row.push(cell); cell = ''; i += 1; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i += 1; continue; }
    cell += ch;
    i += 1;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const NUMBER = /^\d+(?:[.,]\d+)?$|^[.,]\d+$/;

// One pasted text → { ok, value, reason }
export function readPasted(text, max) {
  const t = String(text).trim();
  if (t === '') return { ok: true, value: null };
  if (/^-/.test(t)) return { ok: false, reason: 'negative' };
  if (!NUMBER.test(t)) return { ok: false, reason: 'not a number' };
  const m = readMark(t.replace(',', '.'), max);
  return m.ok ? { ok: true, value: m.value } : { ok: false, reason: `above ${max}` };
}

export function planPaste({ table, startRow, startCol, rows, columns, valueOf }) {
  const height = table.length;
  const width = table.reduce((w, r) => Math.max(w, r.length), 0);
  const fitRows = rows.length - startRow;
  const fitCols = columns.length - startCol;
  const out = { cells: [], errors: [], overflow: null, replaced: 0, looksLikeRolls: false };
  if (!height || !width) return out;
  // A copied roll or name column lands in a marks column: say so plainly.
  const firstCol = table.map((r) => String(r[0] || '').trim());
  out.looksLikeRolls = firstCol.some((t) => /^\d{7}$/.test(t)) || firstCol.some((t) => /[A-Za-z]{3,}/.test(t));
  if (height > fitRows || width > fitCols) {
    out.overflow = { rows: height, cols: width, fitRows, fitCols };
    return out;
  }
  table.forEach((line, i) => {
    const row = rows[startRow + i];
    for (let j = 0; j < width; j += 1) {
      const col = columns[startCol + j];
      const text = line[j] == null ? '' : line[j];
      const r = readPasted(text, col.max);
      if (!r.ok) {
        out.errors.push({ who: row.label, column: col.label, text: String(text).trim(), reason: r.reason });
        continue;
      }
      const cur = valueOf(row.roll, col.id);
      if (cur !== r.value && cur != null) out.replaced += 1;
      out.cells.push({ roll: row.roll, id: col.id, value: r.value });
    }
  });
  return out;
}
