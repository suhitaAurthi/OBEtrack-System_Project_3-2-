// importPlan.js — what importing a CO-PO workbook would do to a course book,
// worked out before anything is changed, so the teacher sees it first.
//
// planImport({ book, data, roster, part, keepWhereEmpty, useFileCopo })
//   book     the course book now
//   data     importWorkbook(bytes) (utils/workbook.js)
//   roster   the course's students (useBook().roster)
//   part     'theory' | 'lab' — the sheets this teacher fills in; the other
//            part of the file is left alone (the server would refuse it)
//   keepWhereEmpty  false: the file's sheets replace the book's, as the phone
//                   import does (a mark the file leaves empty is cleared);
//                   true: an empty cell in the file keeps the current mark
//   useFileCopo     also take the file's CO-PO map and KPI threshold
//
// The file's sheet setup (marks and CO of each question, weights) is taken
// as it is, like the phone import. A mark is NOT taken, and the current one
// is kept, when it is: not a number, negative, above what its question
// carries in the file, on a question that carries nothing, or on a roll that
// appears twice in the file. Rolls not on the course list are ignored.
// Nothing is calculated here: CO/PO results come from utils/obe.js as usual.
import { SHEETS, colInfo, groupLabel } from '../obeBook';
import { CO_COUNT, PO_COUNT } from '../obe';

const THEORY_SHEETS = ['ct', 'assign', 'secA', 'secB'];
export const SHEET_TITLES = {
  ct: 'Class tests',
  assign: 'Assignments',
  attn: 'Attendance & performance',
  secA: 'Term final · Section A',
  secB: 'Term final · Section B',
  lab: 'Lab activities',
  labFixed: 'Lab attendance, quiz, viva',
};
const LAB_FIXED = [
  ['attn', 'Lab attendance', 'attnMax'],
  ['quiz', 'Lab quiz', 'quizMax'],
  ['viva', 'Central viva', 'vivaMax'],
  ['other', 'Other activity', 'otherMax'],
];
// Workbook sheet of an issue → where its index points.
//   Attn_Assign: [attendance, assignment Q1..Q9]
//   LabActivity: [attn, quiz, viva, activity Q1..Q15, other]
function issueTarget(issue) {
  switch (issue.sheet) {
    case 'CT': return { sheet: 'ct', c: issue.index };
    case 'SectionA': return { sheet: 'secA', c: issue.index };
    case 'SectionB': return { sheet: 'secB', c: issue.index };
    case 'Attn_Assign': return issue.index === 0 ? { sheet: 'attn', c: 0 } : { sheet: 'assign', c: issue.index - 1 };
    case 'LabActivity':
      if (issue.index <= 2) return { sheet: 'labFixed', field: ['attn', 'quiz', 'viva'][issue.index] };
      if (issue.index === 18) return { sheet: 'labFixed', field: 'other' };
      return { sheet: 'lab', c: issue.index - 3 };
    default: return null;
  }
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const setupOf = (cfg) => {
  if (!cfg) return null;
  const { marks, attn, kind, threshold, cos, copo, ...rest } = cfg;
  return rest;
};

export function planImport({ book, data, roster, part, keepWhereEmpty = false, useFileCopo = false }) {
  const known = new Set(roster.map((st) => st.roll));
  const labelOf = {};
  roster.forEach((st) => { labelOf[st.roll] = st.retake ? st.roll : `${st.label} (${st.roll})`; });
  const inFile = new Set(data.rolls);
  const duplicateRolls = (data.duplicates || []).filter((r) => known.has(r));
  const dup = new Set(duplicateRolls);
  const unknownRolls = [...new Set(data.rolls.filter((r) => !known.has(r)))];
  const missingRolls = roster.filter((st) => !inFile.has(st.roll)).map((st) => st.roll);

  // unreadable cells, by sheet → roll → column / field
  const bad = {};
  const invalid = [];
  (data.issues || []).forEach((iss) => {
    if (iss.kind === 'copo' || !iss.roll || !known.has(iss.roll)) return;
    const t = issueTarget(iss);
    if (!t) return;
    const key = t.field != null ? t.field : t.c;
    ((bad[t.sheet] = bad[t.sheet] || {})[iss.roll] = bad[t.sheet][iss.roll] || {})[key] = true;
    invalid.push({ sheet: t.sheet, roll: iss.roll, cell: `${iss.sheet}!${iss.cell}`, value: iss.value, reason: iss.kind === 'negative' ? 'negative' : 'not a number' });
  });
  const isBad = (sheet, roll, key) => Boolean(bad[sheet] && bad[sheet][roll] && bad[sheet][roll][key]);

  const changes = [];
  const counts = { added: 0, changed: 0, cleared: 0, kept: 0 };
  const note = (sheet, roll, column, from, to) => {
    if (from === to) return;
    if (from == null) counts.added += 1;
    else if (to == null) counts.cleared += 1;
    else counts.changed += 1;
    if (changes.length < 500) changes.push({ sheet, roll, who: labelOf[roll] || roll, column, from, to });
  };

  // One value: the file's, or the current one when the file's can't be used.
  const pick = (sheet, roll, key, cur, fv, max, column) => {
    if (dup.has(roll)) return cur;
    if (!inFile.has(roll)) return keepWhereEmpty ? cur : null;
    if (isBad(sheet, roll, key)) { counts.kept += cur != null ? 1 : 0; return cur; }
    if (fv != null && (fv > max || !(max > 0))) {
      invalid.push({ sheet, roll, cell: column, value: fv, reason: max > 0 ? `above ${max}` : 'that question carries no marks in the file' });
      return cur;
    }
    if (fv == null && keepWhereEmpty) return cur;
    return fv;
  };

  const setupChanges = [];
  let nextPart = null;
  const hasPart = Boolean(data[part]) && Boolean(book[part]);

  if (hasPart && part === 'theory') {
    const T = book.theory;
    const F = data.theory;
    const out = {};
    THEORY_SHEETS.forEach((sheet) => {
      const cur = T[sheet];
      const file = F[sheet];
      if (!same(setupOf(cur), setupOf(file))) setupChanges.push(SHEET_TITLES[sheet]);
      const width = SHEETS[sheet].groups * SHEETS[sheet].per;
      const marks = {};
      roster.forEach(({ roll }) => {
        const curRow = cur.marks[roll] || [];
        const fileRow = file.marks[roll] || [];
        const row = Array.from({ length: width }, (_, c) => {
          const g = Math.floor(c / SHEETS[sheet].per);
          const column = sheet === 'secA' || sheet === 'secB' ? `${SHEETS[sheet].group(g)} ${SHEETS[sheet].col(c)}` : `${groupLabel(book, sheet, g)} ${SHEETS[sheet].col(c)}`;
          const v = pick(sheet, roll, c, curRow[c] ?? null, fileRow[c] ?? null, colInfo(file.alloc, c).max, column);
          note(sheet, roll, column, curRow[c] ?? null, v);
          return v;
        });
        if (row.some((v) => v != null)) marks[roll] = row;
      });
      out[sheet] = { ...setupOf(file), marks };
    });
    // Attendance & performance: out of 30 − the file's assignment total.
    const attnMax = 30 - (Number(F.assign.total) || 0);
    const attn = {};
    roster.forEach(({ roll }) => {
      const cur = T.assign.attn[roll] ?? null;
      const v = pick('attn', roll, 0, cur, F.assign.attn[roll] ?? null, attnMax, 'Attendance & performance');
      note('attn', roll, 'Attendance & performance', cur, v);
      if (v != null) attn[roll] = v;
    });
    out.assign = { ...out.assign, attn };
    nextPart = out;
  }

  if (hasPart && part === 'lab') {
    const L = book.lab;
    const { kind, threshold, cos, copo, ...F } = data.lab;
    if (!same(setupOf(L), setupOf(F))) setupChanges.push(SHEET_TITLES.lab);
    const marks = {};
    roster.forEach(({ roll }) => {
      const cur = L.marks[roll] || {};
      const file = F.marks[roll] || {};
      const e = { act: [] };
      LAB_FIXED.forEach(([field, label, maxKey]) => {
        const v = pick('labFixed', roll, field, cur[field] ?? null, file[field] ?? null, Number(F[maxKey]) || 0, label);
        note('labFixed', roll, label, cur[field] ?? null, v);
        e[field] = v;
      });
      e.act = Array.from({ length: 15 }, (_, c) => {
        const column = `${groupLabel(book, 'lab', Math.floor(c / 3))} ${SHEETS.lab.col(c)}`;
        const cv = (cur.act || [])[c] ?? null;
        const v = pick('lab', roll, c, cv, (file.act || [])[c] ?? null, colInfo(F.alloc, c).max, column);
        note('lab', roll, column, cv, v);
        return v;
      });
      if (e.act.some((v) => v != null) || LAB_FIXED.some(([f]) => e[f] != null)) marks[roll] = e;
    });
    nextPart = { ...F, marks };
  }

  // CO-PO map and KPI threshold (any teacher of the course may change them).
  const copoIssues = (data.issues || []).filter((i) => i.kind === 'copo');
  const copoChanges = [];
  for (let co = 0; co < CO_COUNT; co += 1) {
    for (let po = 0; po < PO_COUNT; po += 1) {
      const from = book.copo[co][po] ? 1 : 0;
      const to = data.copo[co][po] ? 1 : 0;
      if (from !== to) copoChanges.push({ co, po, from, to });
    }
  }
  const thresholdChange = data.threshold !== book.threshold ? { from: book.threshold, to: data.threshold } : null;
  const copoUsable = copoIssues.length === 0;
  const takeCopo = useFileCopo && copoUsable && (copoChanges.length > 0 || thresholdChange != null);

  const otherPart = part === 'theory' ? 'lab' : 'theory';
  const plan = {
    part,
    hasPart,
    otherPartInFile: Boolean(data[otherPart]),
    rowsInFile: data.rolls.length,
    matched: roster.length - missingRolls.length,
    unknownRolls,
    duplicateRolls,
    missingRolls,
    invalid,
    setupChanges,
    changes,
    counts,
    copoIssues,
    copoChanges,
    thresholdChange,
    copoUsable,
    takeCopo,
  };
  plan.nothingToDo = counts.added + counts.changed + counts.cleared === 0 && setupChanges.length === 0 && !takeCopo;
  // apply(book) → the book with the import (the part as planned; the rest kept)
  plan.apply = (b) => {
    const next = { ...b };
    if (hasPart) next[part] = nextPart;
    if (takeCopo) {
      next.copo = data.copo.map((row) => row.map((v) => (v ? 1 : 0)));
      next.threshold = data.threshold;
    }
    return next;
  };
  return plan;
}
