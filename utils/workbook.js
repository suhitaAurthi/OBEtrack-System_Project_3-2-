// workbook.js — a course book ⇄ the department's "CO-PO_Attainment.xlsx".
//
// Export fills the teacher's inputs into the department's own workbook (the
// template keeps every formula, format and chart), so the downloaded file is
// the same sheet the department already uses, ready for BAETE files.
// Import reads the same input cells back, from a workbook exported here or
// from one a teacher filled in by hand.
//
// Input cells are written: allocations, weights, rolls and marks. All results
// (COCalc, COAttainment, POCalc, Charts …) are the workbook's own formulas,
// recalculated by Excel when the file is opened for editing. The Charts sheet
// and its eight charts also get the results as cached values (from the same
// calculation the app shows, utils/obe.js), because the template stores the
// charts with all-zero data: in Protected View, Excel on a phone, Google
// Drive or a file preview, nothing is recalculated and the charts showed
// their axes with no bars.

import { CO_COUNT, MAX_STUDENTS, PO_COUNT, emptyLabBook, emptyTheoryBook, grid } from './obe';
import { base64ToBytes, readZip, writeZip } from './zip';
import { colsFrom, fixFormulaCells, patchSheet, readWorkbook, setChartCache, setFormulaValues } from './xlsxLite';
import { computeBook } from './obeBook';

const FIRST_ROW = 32; // CT, Attn_Assign, LabActivity: first student row
const SEC_FIRST_ROW = 17; // SectionA / SectionB
const SEC_COLS = ['B', 'C', 'D', 'E', 'G', 'H', 'I', 'J', 'L', 'M', 'N', 'O', 'Q', 'R', 'S', 'T'];
const CT_COLS = colsFrom('B', 9);
const ASG_COLS = colsFrom('C', 9);
const LAB_COLS = colsFrom('E', 15);
const PO_COLS = colsFrom('B', PO_COUNT);
const CT_WT = ['B16', 'E16', 'H16'];
const ASG_WT = ['C16', 'F16', 'I16'];
const LAB_WT = ['E16', 'H16', 'K16', 'N16', 'Q16'];

const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const positive = (v) => (typeof v === 'number' && v > 0 ? v : null);
const rollCell = (roll) => (/^\d+$/.test(String(roll)) ? Number(roll) : String(roll));

function levelOf(levels, domain) {
  return (levels || []).filter((l) => l[0] === domain).join(', ') || null;
}

// The cells to write for one book. roster: [{ roll }] in sheet order.
export function bookToCells(book, roster, heading) {
  const T = book.theory || emptyTheoryBook();
  const L = book.lab || { ...emptyLabBook(), manualWt: [0, 0, 0, 0, 0] };
  const sheets = { CourseProfile: {}, CT: {}, Attn_Assign: {}, SectionA: {}, SectionB: {}, LabActivity: {}, COPOMap: {}, COAttainment: {} };

  // CourseProfile
  const cp = sheets.CourseProfile;
  cp.A1 = heading;
  for (let i = 0; i < CO_COUNT; i += 1) {
    const co = (book.cos || [])[i];
    const r = 7 + i;
    cp[`B${r}`] = co ? co.text : null;
    cp[`H${r}`] = co ? levelOf(co.levels, 'C') : null;
    cp[`I${r}`] = co ? levelOf(co.levels, 'A') : null;
    cp[`J${r}`] = co ? levelOf(co.levels, 'P') : null;
    cp[`L${r}`] = co ? book.copo[i].map((v, po) => (v ? `PO(${'abcdefghijkl'[po]})` : null)).filter(Boolean).join(', ') || null : null;
  }

  // COPOMap + threshold
  for (let co = 0; co < CO_COUNT; co += 1) {
    PO_COLS.forEach((col, po) => { sheets.COPOMap[`${col}${3 + co}`] = book.copo[co][po] ? 1 : null; });
  }
  sheets.COAttainment.K3 = book.threshold;

  // CT
  const ct = sheets.CT;
  for (let co = 0; co < CO_COUNT; co += 1) CT_COLS.forEach((col, c) => { ct[`${col}${6 + co}`] = positive(T.ct.alloc[co][c]); });
  ct.Q6 = T.ct.total;
  ct.Q7 = T.ct.eqWt ? 1 : 0;
  CT_WT.forEach((cell, g) => { ct[cell] = numOrNull(T.ct.manualWt[g]) ?? 0; });

  // Attn_Assign
  const aa = sheets.Attn_Assign;
  for (let co = 0; co < CO_COUNT; co += 1) ASG_COLS.forEach((col, c) => { aa[`${col}${6 + co}`] = positive(T.assign.alloc[co][c]); });
  aa.R6 = T.assign.total;
  aa.R7 = T.assign.eqWt ? 1 : 0;
  ASG_WT.forEach((cell, g) => { aa[cell] = numOrNull(T.assign.manualWt[g]) ?? 0; });

  // SectionA / SectionB
  [['SectionA', T.secA], ['SectionB', T.secB]].forEach(([name, sec]) => {
    for (let co = 0; co < CO_COUNT; co += 1) SEC_COLS.forEach((col, c) => { sheets[name][`${col}${4 + co}`] = positive(sec.alloc[co][c]); });
  });

  // LabActivity
  const la = sheets.LabActivity;
  la.B5 = L.attnMax;
  la.C5 = L.quizMax;
  la.D5 = L.vivaMax;
  la.AB7 = L.otherMax;
  la.AB8 = L.coMapped;
  la.AB9 = L.eqWt ? 1 : 0;
  LAB_WT.forEach((cell, g) => { la[cell] = numOrNull(L.manualWt[g]) ?? 0; });
  for (let co = 0; co < CO_COUNT; co += 1) LAB_COLS.forEach((col, c) => { la[`${col}${6 + co}`] = positive(L.alloc[co][c]); });

  // Student rows (all 125 are written so nothing from the template is left behind).
  for (let i = 0; i < MAX_STUDENTS; i += 1) {
    const st = roster[i];
    const roll = st ? String(st.roll) : null;
    const r = FIRST_ROW + i;
    const rs = SEC_FIRST_ROW + i;
    ct[`A${r}`] = st ? rollCell(roll) : null;
    const cm = (roll && T.ct.marks[roll]) || [];
    CT_COLS.forEach((col, c) => { ct[`${col}${r}`] = numOrNull(cm[c]); });
    const am = (roll && T.assign.marks[roll]) || [];
    ASG_COLS.forEach((col, c) => { aa[`${col}${r}`] = numOrNull(am[c]); });
    aa[`B${r}`] = roll ? numOrNull(T.assign.attn[roll]) : null;
    [['SectionA', T.secA], ['SectionB', T.secB]].forEach(([name, sec]) => {
      const sm = (roll && sec.marks[roll]) || [];
      SEC_COLS.forEach((col, c) => { sheets[name][`${col}${rs}`] = numOrNull(sm[c]); });
    });
    const e = (roll && L.marks[roll]) || {};
    la[`B${r}`] = numOrNull(e.attn);
    la[`C${r}`] = numOrNull(e.quiz);
    la[`D${r}`] = numOrNull(e.viva);
    LAB_COLS.forEach((col, c) => { la[`${col}${r}`] = numOrNull((e.act || [])[c]); });
    la[`T${r}`] = numOrNull(e.other);
  }
  return sheets;
}

// exportWorkbook({ book, roster, heading }) → Uint8Array of the .xlsx
// Charts!D2 is "CO Attainment of "&LEFT(D1,FIND(":",D1)-1), D1 the heading.
function courseCode(heading) {
  const h = String(heading || '');
  const i = h.indexOf(':');
  return (i > 0 ? h.slice(0, i) : h).trim();
}

// The Charts sheet's result cells, as the workbook's formulas work them out:
//   D5:I5 / D6:I6 / D7:I7   CO achieved, unnormalised, equal weight (% of students)
//   N5:Y5 / N6:Y6 / N7:Y7   PO achieved, unnormalised, equal weight
// A CO or PO the course doesn't measure is 0, as the sheet's IF(ISNUMBER(..),..,0).
export function chartCells(book, roster, heading) {
  const { charts } = computeBook(book, roster);
  const cells = { D1: heading || '', D2: `CO Attainment of ${courseCode(heading)}`, M2: `PO Attainment of ${courseCode(heading)}` };
  const put = (cols, row, list) => cols.forEach((col, i) => {
    const v = list[i];
    cells[`${col}${row}`] = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  });
  const CO_CHART_COLS = colsFrom('D', CO_COUNT);
  const PO_CHART_COLS = colsFrom('N', PO_COUNT);
  ['achieved', 'unnorm', 'eqwt'].forEach((k, i) => {
    put(CO_CHART_COLS, 5 + i, charts.co[k]);
    put(PO_CHART_COLS, 5 + i, charts.po[k]);
  });
  return cells;
}

export function exportWorkbook({ book, roster, heading }) {
  if (roster.length > MAX_STUDENTS) {
    throw new Error(`The department workbook holds ${MAX_STUDENTS} students; this course has ${roster.length}.`);
  }
  // Loaded here, not at the top of the file, so the 2 MB template is only
  // read when a teacher actually exports.
  const { TEMPLATE_BASE64, TEMPLATE_SHEETS } = require('../data/workbookTemplate');
  const zip = readZip(base64ToBytes(TEMPLATE_BASE64));
  const cells = bookToCells(book, roster, heading);
  const changes = {};
  Object.keys(cells).forEach((name) => {
    const path = TEMPLATE_SHEETS[name];
    changes[path] = patchSheet(zip.text(path), cells[name]);
  });
  // The Charts sheet's results and the charts' own copies of them.
  const shown = chartCells(book, roster, heading);
  changes[TEMPLATE_SHEETS.Charts] = setFormulaValues(changes[TEMPLATE_SHEETS.Charts] ?? zip.text(TEMPLATE_SHEETS.Charts), shown);
  const code = courseCode(heading);
  zip.names.filter((name) => /^xl\/charts\/chart\d+\.xml$/.test(name)).forEach((name) => {
    changes[name] = setChartCache(
      zip.text(name),
      (sheet, addr) => (sheet === 'Charts' ? shown[addr] : undefined),
      (text) => {
        // the template's titles still name the course it was made from
        if (!/Attainment of/.test(text)) return null;
        return `${/^\s*PO\b/.test(text) ? 'PO' : 'CO'} Attainment of ${code}`;
      }
    );
  });
  // Every sheet, so Microsoft Excel opens the file without "repairing" it.
  Object.values(TEMPLATE_SHEETS).forEach((path) => {
    const xml = changes[path] != null ? changes[path] : zip.text(path);
    const fixed = fixFormulaCells(xml);
    if (fixed !== xml) changes[path] = fixed;
  });
  return writeZip(zip, changes);
}

// ─── Import ────────────────────────────────────────────────────────────────

const REQUIRED = ['CT', 'Attn_Assign', 'SectionA', 'SectionB', 'LabActivity', 'COPOMap'];

// importWorkbook(bytes) → { heading, threshold, copo, theory, lab, rolls, counts, issues, duplicates }
// theory / lab are null when the workbook has nothing on those sheets.
// issues: cells that can't be read as intended (they come through as empty):
//   { sheet, cell, roll, index, value, kind }  kind: 'text' (a mark that isn't a
//   number), 'negative' (a mark below 0), 'copo' (a COPOMap cell other than 1 or empty)
// duplicates: rolls that appear on more than one row (the last row's marks are the ones read).
export function importWorkbook(bytes) {
  const wb = readWorkbook(bytes);
  const missing = REQUIRED.filter((n) => !wb.sheetNames.includes(n));
  if (missing.length) {
    throw new Error(`This doesn't look like the CO-PO attainment workbook (missing sheet${missing.length > 1 ? 's' : ''}: ${missing.join(', ')}).`);
  }
  const last = FIRST_ROW + MAX_STUDENTS - 1;
  const ct = wb.cells('CT', last);
  const aa = wb.cells('Attn_Assign', last);
  const sa = wb.cells('SectionA', last);
  const sb = wb.cells('SectionB', last);
  const la = wb.cells('LabActivity', last);
  const cm = wb.cells('COPOMap', 10);
  const coa = wb.cells('COAttainment', 5) || {};
  const cp = wb.cells('CourseProfile', 12) || {};
  const n = (v) => (typeof v === 'number' ? v : null);
  const flag = (v) => v === 1 || v === true || v === '1';

  const issues = [];
  const copo = grid(CO_COUNT, PO_COUNT);
  for (let co = 0; co < CO_COUNT; co += 1) {
    PO_COLS.forEach((col, po) => {
      const v = cm[`${col}${3 + co}`];
      copo[co][po] = n(v) ? 1 : 0;
      if (v != null && v !== '' && v !== 1 && v !== 0) issues.push({ sheet: 'COPOMap', cell: `${col}${3 + co}`, roll: null, value: v, kind: 'copo' });
    });
  }

  const rolls = [];
  for (let i = 0; i < MAX_STUDENTS; i += 1) {
    const v = ct[`A${FIRST_ROW + i}`];
    rolls.push(v == null || v === '' ? null : String(v));
  }

  const theory = emptyTheoryBook();
  const lab = emptyLabBook();
  const readAlloc = (cells, cols, firstRow, target) => {
    let any = false;
    for (let co = 0; co < CO_COUNT; co += 1) {
      cols.forEach((col, c) => {
        const v = n(cells[`${col}${firstRow + co}`]) || 0;
        target[co][c] = v;
        if (v) any = true;
      });
    }
    return any;
  };
  const hasCt = readAlloc(ct, CT_COLS, 6, theory.ct.alloc);
  theory.ct.total = n(ct.Q6) ?? 60;
  theory.ct.eqWt = flag(ct.Q7);
  theory.ct.manualWt = CT_WT.map((c) => n(ct[c]) || 0);
  const hasAsg = readAlloc(aa, ASG_COLS, 6, theory.assign.alloc);
  theory.assign.total = n(aa.R6) || 0;
  theory.assign.eqWt = flag(aa.R7);
  theory.assign.manualWt = ASG_WT.map((c) => n(aa[c]) || 0);
  const hasA = readAlloc(sa, SEC_COLS, 4, theory.secA.alloc);
  const hasB = readAlloc(sb, SEC_COLS, 4, theory.secB.alloc);

  lab.attnMax = n(la.B5) ?? 10;
  lab.quizMax = n(la.C5) ?? 20;
  lab.vivaMax = n(la.D5) ?? 20;
  lab.otherMax = n(la.AB7) ?? 50;
  lab.coMapped = n(la.AB8) ?? 50;
  lab.eqWt = flag(la.AB9);
  lab.manualWt = LAB_WT.map((c) => n(la[c]) || 0);
  const hasLabAlloc = readAlloc(la, LAB_COLS, 6, lab.alloc);

  const counts = { students: 0, ct: 0, assign: 0, attn: 0, secA: 0, secB: 0, lab: 0 };
  const rowOf = (cells, cols, r) => {
    const row = cols.map((col) => n(cells[`${col}${r}`]));
    return row.some((v) => v != null) ? row : null;
  };
  // Marks that aren't numbers (or are negative) are reported, not guessed at.
  // index: position in `cols` (which mark of the row it is).
  const check = (sheetName, cells, cols, r, roll) => {
    cols.forEach((col, index) => {
      const v = cells[`${col}${r}`];
      if (v == null || v === '') return;
      if (typeof v !== 'number') issues.push({ sheet: sheetName, cell: `${col}${r}`, roll, index, value: v, kind: 'text' });
      else if (v < 0) issues.push({ sheet: sheetName, cell: `${col}${r}`, roll, index, value: v, kind: 'negative' });
    });
  };
  const seen = {};
  const duplicates = [];
  rolls.forEach((roll, i) => {
    if (!roll) return;
    if (seen[roll] && !duplicates.includes(roll)) duplicates.push(roll);
    seen[roll] = true;
    counts.students += 1;
    const r = FIRST_ROW + i;
    const rs = SEC_FIRST_ROW + i;
    check('CT', ct, CT_COLS, r, roll);
    check('Attn_Assign', aa, ['B', ...ASG_COLS], r, roll);
    check('SectionA', sa, SEC_COLS, rs, roll);
    check('SectionB', sb, SEC_COLS, rs, roll);
    check('LabActivity', la, ['B', 'C', 'D', ...LAB_COLS, 'T'], r, roll);
    const c = rowOf(ct, CT_COLS, r);
    if (c) { theory.ct.marks[roll] = c; counts.ct += 1; }
    const a = rowOf(aa, ASG_COLS, r);
    if (a) { theory.assign.marks[roll] = a; counts.assign += 1; }
    const at = n(aa[`B${r}`]);
    if (at != null) { theory.assign.attn[roll] = at; counts.attn += 1; }
    const A = rowOf(sa, SEC_COLS, rs);
    if (A) { theory.secA.marks[roll] = A; counts.secA += 1; }
    const B = rowOf(sb, SEC_COLS, rs);
    if (B) { theory.secB.marks[roll] = B; counts.secB += 1; }
    const act = rowOf(la, LAB_COLS, r);
    const e = { attn: n(la[`B${r}`]), quiz: n(la[`C${r}`]), viva: n(la[`D${r}`]), other: n(la[`T${r}`]), act: act || [] };
    if (act || e.attn != null || e.quiz != null || e.viva != null || e.other != null) { lab.marks[roll] = e; counts.lab += 1; }
  });

  const hasTheory = hasCt || hasAsg || hasA || hasB || counts.ct + counts.assign + counts.attn + counts.secA + counts.secB > 0;
  const hasLab = hasLabAlloc || counts.lab > 0;
  return {
    heading: typeof cp.A1 === 'string' ? cp.A1 : '',
    threshold: n(coa.K3) ?? 55,
    copo,
    theory: hasTheory ? theory : null,
    lab: hasLab ? lab : null,
    rolls: rolls.filter(Boolean),
    counts,
    issues,
    duplicates,
  };
}
