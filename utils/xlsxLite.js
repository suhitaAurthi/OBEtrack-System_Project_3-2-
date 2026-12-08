// xlsxLite.js — just enough spreadsheet XML to (1) write values into cells of
// an existing sheet without disturbing anything else, (2) read cell values
// back, and (3) build a plain values-only workbook for report downloads.

import { strToU8, zipSync } from 'fflate';
import { readZip } from './zip';

export function colToNum(col) {
  let n = 0;
  for (let i = 0; i < col.length; i += 1) n = n * 26 + (col.charCodeAt(i) - 64);
  return n;
}

export function numToCol(n) {
  let s = '';
  let x = n;
  while (x > 0) {
    const r = (x - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

// colsFrom('B', 3) → ['B', 'C', 'D']
export function colsFrom(start, count) {
  const first = colToNum(start);
  return Array.from({ length: count }, (_, i) => numToCol(first + i));
}

const escapeXml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const unescapeXml = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d))).replace(/&amp;/g, '&');

function cellXml(addr, style, value) {
  const s = style ? ` s="${style}"` : '';
  if (value == null || value === '') return `<c r="${addr}"${s}/>`;
  if (typeof value === 'number' && Number.isFinite(value)) return `<c r="${addr}"${s}><v>${value}</v></c>`;
  return `<c r="${addr}"${s} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

const ROW_RE = /<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g;
const CELL_RE = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;

// patchSheet(xml, { B6: 10, A1: 'text', C7: null }) → xml with those cells
// set (null clears the value). The cell's existing style is kept; formulas
// in a patched cell are replaced by the value.
export function patchSheet(xml, cells) {
  const byRow = {};
  Object.keys(cells).forEach((addr) => {
    const m = /^([A-Z]+)(\d+)$/.exec(addr);
    if (!m) return;
    (byRow[m[2]] = byRow[m[2]] || []).push({ addr, col: colToNum(m[1]), value: cells[addr] });
  });
  const pending = Object.keys(byRow).map(Number).sort((a, b) => a - b);
  if (!pending.length) return xml;

  const dataStart = xml.indexOf('<sheetData');
  const dataEnd = xml.indexOf('</sheetData>');
  if (dataStart < 0 || dataEnd < 0) return xml;
  const body = xml.slice(dataStart, dataEnd);

  const newRow = (r) =>
    `<row r="${r}">${byRow[r].sort((a, b) => a.col - b.col).map((t) => cellXml(t.addr, null, t.value)).join('')}</row>`;

  const out = [];
  let last = 0;
  let m;
  ROW_RE.lastIndex = 0;
  while ((m = ROW_RE.exec(body))) {
    const rm = /\br="(\d+)"/.exec(m[1]);
    const r = rm ? Number(rm[1]) : 0;
    out.push(body.slice(last, m.index));
    last = m.index + m[0].length;
    while (pending.length && pending[0] < r) out.push(newRow(pending.shift())); // rows the sheet doesn't have yet
    if (!pending.length || pending[0] !== r) {
      out.push(m[0]);
      continue;
    }
    pending.shift();
    const targets = {};
    byRow[r].forEach((t) => { targets[t.addr] = t; });
    const list = [];
    let c;
    const inner = m[2] || '';
    CELL_RE.lastIndex = 0;
    while ((c = CELL_RE.exec(inner))) {
      const am = /\br="([A-Z]+)\d+"/.exec(c[1]);
      const addr = am ? `${am[1]}${r}` : null;
      const t = addr && targets[addr];
      if (t) {
        const sm = /\bs="(\d+)"/.exec(c[1]);
        list.push({ col: t.col, xml: cellXml(addr, sm ? sm[1] : null, t.value) });
        delete targets[addr];
      } else {
        list.push({ col: am ? colToNum(am[1]) : 0, xml: c[0] });
      }
    }
    Object.values(targets).forEach((t) => list.push({ col: t.col, xml: cellXml(t.addr, null, t.value) }));
    list.sort((a, b) => a.col - b.col);
    out.push(`<row${m[1]}>${list.map((x) => x.xml).join('')}</row>`);
  }
  out.push(body.slice(last));
  while (pending.length) out.push(newRow(pending.shift()));
  return xml.slice(0, dataStart) + out.join('') + xml.slice(dataEnd);
}

// A formula cell typed as text, number, boolean or error but holding no
// cached value (<c t="str"><f>…</f></c>) is fine for LibreOffice but makes
// Microsoft Excel "repair" the workbook. Drop the type: Excel recalculates the
// formula on open (the template has fullCalcOnLoad) and sets it again.
// (formula text never holds "<": it is escaped as &lt;, so [^<]* stays in one cell)
const TYPED_FORMULA_NO_VALUE = /<c\b([^>]*?)\s+t="(?:str|s|n|b|e)"([^>]*)>(<f\b[^>]*?\/>|<f(?:\s[^>]*?[^/])?>[^<]*<\/f>)<\/c>/g;
// Also: a formula cell with no type (= number) whose cached value is text
// (<c><f>…</f><v xml:space="preserve">Attn. </v></c>). Excel repairs that too;
// the cached value is dropped and Excel recalculates it.
const FORMULA_CELL = /<c\b([^>]*)>(<f\b[^>]*?\/>|<f(?:\s[^>]*?[^/])?>[^<]*<\/f>)<v\b[^>]*>([^<]*)<\/v><\/c>/g;
export function fixFormulaCells(xml) {
  return xml
    .replace(TYPED_FORMULA_NO_VALUE, '<c$1$2>$3</c>')
    .replace(FORMULA_CELL, (whole, attrs, f, v) => (/\bt="/.test(attrs) || (v.trim() !== '' && Number.isFinite(Number(v))) ? whole : `<c${attrs}>${f}</c>`));
}

// ─── Reading ───────────────────────────────────────────────────────────────

function sharedStrings(xml) {
  if (!xml) return [];
  const list = [];
  const re = /<si\b[^>]*?(?:\/>|>([\s\S]*?)<\/si>)/g;
  let m;
  while ((m = re.exec(xml))) {
    let text = '';
    const tre = /<t\b[^>]*?(?:\/>|>([\s\S]*?)<\/t>)/g;
    let t;
    while ((t = tre.exec(m[1] || ''))) text += unescapeXml(t[1] || '');
    list.push(text);
  }
  return list;
}

// Cells of a sheet up to `maxRow` → { A1: value, ... } (numbers or strings).
export function readCells(xml, strings = [], maxRow = 200) {
  const cells = {};
  const cut = xml.indexOf(`<row r="${maxRow + 1}"`);
  const src = cut > 0 ? xml.slice(0, cut) : xml;
  CELL_RE.lastIndex = 0;
  let c;
  while ((c = CELL_RE.exec(src))) {
    const am = /\br="([A-Z]+\d+)"/.exec(c[1]);
    if (!am || c[2] == null) continue;
    const tm = /\bt="(\w+)"/.exec(c[1]);
    const type = tm ? tm[1] : 'n';
    if (type === 'inlineStr') {
      const t = /<t\b[^>]*>([\s\S]*?)<\/t>/.exec(c[2]);
      if (t) cells[am[1]] = unescapeXml(t[1]);
      continue;
    }
    const v = /<v>([\s\S]*?)<\/v>/.exec(c[2]);
    if (!v) continue;
    if (type === 's') cells[am[1]] = strings[Number(v[1])] ?? '';
    else if (type === 'str' || type === 'e') cells[am[1]] = unescapeXml(v[1]);
    else if (type === 'b') cells[am[1]] = v[1] === '1' ? 1 : 0;
    else {
      const n = Number(v[1]);
      cells[am[1]] = Number.isFinite(n) ? n : unescapeXml(v[1]);
    }
  }
  return cells;
}

// readWorkbook(bytes) → { sheetNames, cells(name, maxRow) }
export function readWorkbook(bytes) {
  const zip = readZip(bytes);
  const wb = zip.text('xl/workbook.xml');
  const rels = zip.text('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('This file is not an Excel workbook.');
  const target = {};
  const rre = /<Relationship\b([^>]*?)\/?>/g;
  let m;
  while ((m = rre.exec(rels))) {
    const id = /\bId="([^"]+)"/.exec(m[1]);
    const t = /\bTarget="([^"]+)"/.exec(m[1]);
    if (id && t) target[id[1]] = t[1].startsWith('/') ? t[1].slice(1) : `xl/${t[1]}`;
  }
  const paths = {};
  const sre = /<sheet\b([^>]*?)\/?>/g;
  while ((m = sre.exec(wb))) {
    const name = /\bname="([^"]+)"/.exec(m[1]);
    const id = /\br:id="([^"]+)"/.exec(m[1]);
    if (name && id && target[id[1]]) paths[unescapeXml(name[1])] = target[id[1]];
  }
  let strings = null;
  return {
    sheetNames: Object.keys(paths),
    cells(name, maxRow = 200) {
      if (!paths[name]) return null;
      if (!strings) strings = sharedStrings(zip.text('xl/sharedStrings.xml'));
      const xml = zip.text(paths[name]);
      return xml ? readCells(xml, strings, maxRow) : null;
    },
  };
}

// ─── A plain workbook (values only) for report downloads ───────────────────
// sheets: [{ name, rows: [[cell, ...], ...] }] — the first row is bold.
export function buildSimpleXlsx(sheets) {
  const sheetXml = (rows) => {
    const body = rows
      .map((row, r) =>
        `<row r="${r + 1}">${row
          .map((v, c) => {
            const addr = `${numToCol(c + 1)}${r + 1}`;
            const style = r === 0 ? '1' : null;
            return v == null || v === '' ? '' : cellXml(addr, style, v);
          })
          .join('')}</row>`
      )
      .join('');
    const widths = (rows[0] || []).map((_, c) => {
      const longest = rows.reduce((mx, row) => Math.max(mx, String(row[c] ?? '').length), 6);
      return `<col min="${c + 1}" max="${c + 1}" width="${Math.min(60, longest + 2)}" customWidth="1"/>`;
    });
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${widths.length ? `<cols>${widths.join('')}</cols>` : ''}<sheetData>${body}</sheetData></worksheet>`;
  };
  const safeName = (n, i) => escapeXml(String(n || `Sheet${i + 1}`).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31));
  const files = {
    '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${safeName(s.name, i)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>',
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheetXml(s.rows); });
  const packed = {};
  Object.keys(files).forEach((k) => { packed[k] = strToU8(files[k]); });
  return zipSync(packed, { level: 6 });
}
