// Writes backend/database/seeders/sample_2K22.json: sample marks and
// attendance for 2K22 (3rd Year 2nd Term) on its real routine and student
// list, so every course's CO / PO / PEO results and the teachers' marks and
// attendance screens have data. Loaded with: php artisan obe:sample-2k22
// Run from the project root:
//   npx esbuild scripts/make-sample-2k22.mjs --bundle --platform=node --format=esm --outfile=.sample.mjs && node .sample.mjs
import fs from 'fs';
import { setBatches, setServerStudents } from '../data/attendanceData';
import { getRoster, getGroupRoster } from '../utils/attendance';
import { buildDemoBook, attendanceMark, newBook, unit } from '../utils/obeBook';
import { addDays, weekdayOf } from '../utils/dates';

const SEEDERS = 'backend/database/seeders';
const routine = JSON.parse(fs.readFileSync(`${SEEDERS}/routine_2K22_3y2t.json`, 'utf8'));
const csv = fs.readFileSync(`${SEEDERS}/students_2K22.csv`, 'utf8').trim().split(/\r?\n/).slice(1);
const students = csv.map((l) => { const i = l.indexOf(','); return { roll: l.slice(0, i), name: l.slice(i + 1), batchId: '2K22' }; });
setBatches([{ id: '2K22', yearLabel: '3rd year', rollPrefix: '2207', size: students.length, year: 3, term: 2 }]);
setServerStudents(students);

const TERM_START = '2026-09-06'; // classes start (routine sheet)
const UNTIL = process.argv[2] || '2026-12-03'; // last day with classes taken
const DAYS = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// The 2K22 offerings as KuetRoutineSeeder enters them.
const offerings = routine.courses.map((c) => {
  const slots = [];
  ['A', 'B'].forEach((sec) => routine.routine[sec].forEach(([day, period, length, code, x]) => {
    if (code !== c.code) return;
    slots.push({ group: x.group || sec, day: DAYS[day], period, length, by: x.by, alt: x.alt });
  }));
  return {
    id: `o${c.code.replace(' ', '').toLowerCase()}2k22`, code: c.code, type: c.type, courseId: c.courseId, batchId: '2K22',
    session: routine.session, year: 3, term: 2, teacherIds: c.teachers,
    parts: c.type === 'theory' ? { p1: c.teachers[0], p2: c.teachers[1] } : null, routine: slots, extraRolls: [], status: 'approved',
  };
});

// ── attendance: every class of the routine from the start of term ──
const rate = (roll, oid) => {
  const u = unit(`${roll}|${oid}|rate`);
  return u < 0.07 ? 0.45 + u * 2 : u < 0.15 ? 0.62 + (u - 0.07) : 0.75 + (u - 0.15) * 0.27; // a few at risk, most fine
};
const sessions = [];
offerings.forEach((o) => {
  const week = {};
  for (let d = TERM_START; d <= UNTIL; d = addDays(d, 1)) {
    const wd = weekdayOf(d);
    const w = Math.floor((new Date(d) - new Date(TERM_START)) / (7 * 864e5));
    o.routine.filter((s) => s.day === wd).forEach((s) => {
      const group = s.alt && w % 2 === 1 ? s.alt : s.group; // alternate-week lab groups
      const key = `${group}`;
      week[key] = (week[key] || 0) + 1;
      const n = week[key];
      const teacher = o.type === 'theory'
        ? (s.by === 'p2' ? o.parts.p2 : s.by === 'p1' ? o.parts.p1 : (w % 2 ? o.parts.p2 : o.parts.p1))
        : o.teacherIds[w % o.teacherIds.length];
      const records = {};
      getGroupRoster(o, group).forEach(({ roll }) => {
        const r = unit(`${roll}|${o.id}|${d}|${s.period}`);
        const p = rate(roll, o.id);
        records[roll] = r < p ? (r > p - 0.03 ? 'L' : 'P') : 'A';
      });
      sessions.push({
        id: `s22-${o.id}-${group}-${d}-${s.period}`, offeringId: o.id, group, date: d, period: s.period, length: s.length,
        weight: o.type === 'lab' ? 1 : s.length, topic: o.type === 'lab' ? `Lab ${n}` : `Lecture ${n}`,
        records, createdBy: teacher, takenBy: teacher, takenAt: `${d}T${String(7 + s.period).padStart(2, '0')}:55:00`,
      });
    });
  }
});
const pctOf = (roll, oids) => {
  let held = 0; let got = 0;
  sessions.filter((s) => oids.includes(s.offeringId) && s.records[roll]).forEach((s) => {
    held += s.weight; if (s.records[roll] !== 'A') got += s.weight;
  });
  return held ? (got / held) * 100 : 0;
};

// ── marks: the whole workbook of every course (term final marked, not published) ──
const DAY = (iso) => Math.round((new Date(iso) - new Date(UNTIL)) / 864e5); // days before UNTIL
const books = {};
[...new Set(offerings.map((o) => o.courseId))].forEach((courseId) => {
  const mine = offerings.filter((o) => o.courseId === courseId);
  const theory = mine.find((o) => o.type === 'theory');
  const lab = mine.find((o) => o.type === 'lab');
  const plan = {
    ct: [
      { qs: [[10, 1], [10, 2]], held: DAY('2026-10-05'), pub: true, topic: '' },
      { qs: [[10, 2], [10, 3]], held: DAY('2026-10-29'), pub: true, topic: '' },
      { qs: [[20, 3]], held: DAY('2026-11-23'), pub: true, topic: '' },
    ],
    assign: { total: 10, items: [{ qs: [[10, 2]], held: DAY('2026-11-10'), pub: true, topic: '' }] },
    final: 'marked',
    lab: lab ? undefined : false,
  };
  const base = { courseId, batchId: '2K22', session: routine.session, year: 3, term: 2 };
  if (!theory) {
    // a sessional on its own: the lab activities cover every CO
    const n = newBook(base).cos.length;
    const cos = Array.from({ length: n }, (_, i) => i + 1);
    const half = Math.ceil(n / 2);
    plan.lab = {
      coMapped: 50,
      manualWt: [20, 10, 20, 0, 0],
      acts: [
        { label: 'Lab tasks', qs: cos.slice(0, half).map((c) => [10, c]), done: true, pub: true },
        { label: 'Lab reports', qs: cos.slice(half).map((c) => [10, c]), done: true, pub: true },
        { label: 'Lab test', qs: [[20, n]], done: true, pub: true },
      ],
      fixed: true,
    };
  }
  // shift dates: buildDemoBook counts "held" from today; store absolute dates
  const roster = getRoster(theory || lab);
  const book = buildDemoBook(base, plan, roster);
  Object.values(book.info || {}).forEach((i) => { if (i.date) i.date = addDays(UNTIL, Math.round((new Date(i.date) - new Date(new Date().toISOString().slice(0, 10))) / 864e5)); });
  // attendance marks from the attendance above (department scale)
  if (book.theory && theory) {
    const max = 30 - book.theory.assign.total;
    roster.forEach(({ roll }) => { book.theory.assign.attn[roll] = attendanceMark(pctOf(roll, [theory.id]), max); });
  }
  if (book.lab && lab) {
    roster.forEach(({ roll }) => { if (book.lab.marks[roll]) book.lab.marks[roll].attn = attendanceMark(pctOf(roll, [lab.id]), book.lab.attnMax); });
  }
  books[book.id] = book;
});

const out = { batchId: '2K22', until: UNTIL, offerings: offerings.map((o) => ({ id: o.id, code: o.code })), books, sessions };
fs.writeFileSync(`${SEEDERS}/sample_2K22.json`, JSON.stringify(out));
console.log(`wrote ${SEEDERS}/sample_2K22.json: ${Object.keys(books).length} marks books (${Object.keys(books).join(', ')}), ${sessions.length} class days for ${students.length} students`);
