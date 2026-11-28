// describe.js — what one marks-entry screen edits, shared by the phone
// marks screen (screens/teacher/MarksEntryScreen.js) and the desktop grid
// (components/desktop/marks/MarksGrid.js). Moved here unchanged from
// MarksEntryScreen.js.
//
// describe(book, { sheet, g, field }) → {
//   title, isSec,
//   blocks: [{ title, cols: [{ id, label, max, co }] }],   columns to edit
//   read(book, roll) → [value by column id]                 null = not entered
//   write(book, changes) → new book    changes: { roll: { colId: value } }
// }
import { SHEETS, colInfo, groupCols, groupLabel, sheetOf } from '../obeBook';

// What is being marked → blocks of columns + how to read / write a value.
export function describe(book, params) {
  const { sheet, g, field } = params;
  if (sheet === 'attn') {
    const a = book.theory.assign;
    const max = 30 - (Number(a.total) || 0);
    return {
      title: 'Attendance & performance',
      blocks: [{ title: null, cols: [{ id: 0, label: 'Marks', max }] }],
      read: (b, roll) => [b.theory.assign.attn[roll] ?? null],
      write: (b, changes) => {
        const attn = { ...b.theory.assign.attn };
        Object.keys(changes).forEach((roll) => {
          if (changes[roll][0] == null) delete attn[roll];
          else attn[roll] = changes[roll][0];
        });
        return { ...b, theory: { ...b.theory, assign: { ...b.theory.assign, attn } } };
      },
    };
  }
  if (sheet === 'labFixed') {
    const names = { attn: 'Lab attendance', quiz: 'Lab quiz', viva: 'Central viva', other: 'Other activity' };
    const max = book.lab[`${field}Max`];
    return {
      title: names[field],
      blocks: [{ title: null, cols: [{ id: 0, label: 'Marks', max }] }],
      read: (b, roll) => [b.lab.marks[roll] ? b.lab.marks[roll][field] ?? null : null],
      write: (b, changes) => {
        const marks = { ...b.lab.marks };
        Object.keys(changes).forEach((roll) => { marks[roll] = { act: [], ...(marks[roll] || {}), [field]: changes[roll][0] }; });
        return { ...b, lab: { ...b.lab, marks } };
      },
    };
  }
  const def = SHEETS[sheet];
  const cfg = sheetOf(book, sheet);
  const isSec = sheet === 'secA' || sheet === 'secB';
  const groupList = isSec ? [0, 1, 2, 3] : [g];
  const blocks = groupList
    .map((gg) => ({
      title: isSec ? def.group(gg) : null,
      cols: groupCols(sheet, gg).map((c) => ({ id: c, label: def.col(c), ...colInfo(cfg.alloc, c) })).filter((c) => c.max > 0),
    }))
    .filter((b) => b.cols.length);
  const width = def.groups * def.per;
  return {
    title: isSec ? def.title : groupLabel(book, sheet, g),
    isSec,
    blocks,
    read: (b, roll) => {
      const m = sheetOf(b, sheet).marks[roll];
      return (sheet === 'lab' ? (m ? m.act : null) : m) || [];
    },
    write: (b, changes) => {
      const cur = sheetOf(b, sheet);
      const marks = { ...cur.marks };
      Object.keys(changes).forEach((roll) => {
        const old = sheet === 'lab' ? (marks[roll] ? marks[roll].act : null) : marks[roll];
        const row = Array.from({ length: width }, (_, c) => (old && old[c] != null ? old[c] : null));
        Object.keys(changes[roll]).forEach((c) => { row[Number(c)] = changes[roll][c]; });
        marks[roll] = sheet === 'lab' ? { ...(marks[roll] || {}), act: row } : row;
      });
      const next = { ...cur, marks };
      return sheet === 'lab' ? { ...b, lab: next } : { ...b, theory: { ...b.theory, [sheet]: next } };
    },
  };
}
