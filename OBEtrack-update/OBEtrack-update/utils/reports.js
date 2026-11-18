// reports.js — CO / PO / PEO across courses, for the head and coordinator.
//
// Four views (from the handwritten notes):
//   per student per course   one student's CO / PO / PEO in one course
//   per course               the whole class in one course
//   per student, all courses one student across every course of a term
//   batch / term             every course of a batch's level-term
// Every number comes from the course books (utils/obeBook.js), i.e. the
// department workbook's calculation, so a report always agrees with what
// the teacher sees and with the downloaded Excel files.

import { PO_KEYS, PEOS, peosOfPo } from '../data/curriculum';
import { attainmentSeries, bookIdFor, computeBook, defaultVariant, hasUnmarkedWork, markedBook, studentSeries } from './obeBook';
import { peoFromPo } from './obe';
import { buildSimpleXlsx } from './xlsxLite';

const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);
const mean = (vals) => {
  const v = vals.filter((x) => x != null);
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
};

// The courses (books) of a scope. A theory course and its sessional are one
// course here, as they are one workbook.
// filter: { session, batchId, year, term } (any may be missing = all)
export function coursesInScope(offerings, bookFor, rosterFor, filter) {
  const seen = {};
  const list = [];
  offerings.forEach((o) => {
    if (o.status !== 'approved') return;
    if (filter.session && o.session !== filter.session) return;
    if (filter.batchId && o.batchId !== filter.batchId) return;
    if (filter.year && o.year !== filter.year) return;
    if (filter.term && o.term !== filter.term) return;
    const id = bookIdFor(o);
    if (seen[id]) {
      seen[id].offerings.push(o);
      return;
    }
    const book = bookFor(o);
    const entry = { id, book, offerings: [o], primary: o, roster: rosterFor(o) };
    seen[id] = entry;
    list.push(entry);
  });
  list.forEach((c) => {
    c.primary = c.offerings.find((o) => o.type === 'theory') || c.offerings[0];
    c.code = c.offerings.map((o) => o.code).join(' + ');
    c.variant = defaultVariant(c.book);
    // Mid-term, tests that are set but not marked yet are left out (the
    // same "marked so far" view the teacher sees); a finished course is
    // exactly the workbook.
    c.partial = hasUnmarkedWork(c.book);
    c.view = c.partial ? markedBook(c.book) : c.book;
    c.result = computeBook(c.view, c.roster);
    c.series = attainmentSeries(c.view, c.result, c.variant);
    c.marked = c.result.students.some((s) => (s.theory && s.theory.entered) || (s.lab && s.lab.entered));
  });
  return list.sort((a, b) => (a.primary.code < b.primary.code ? -1 : 1));
}

// Batch / term: mean over the courses that measure each PO / PEO, and each
// course's mean CO attainment (% of students achieving its COs).
export function batchSummary(courses) {
  const marked = courses.filter((c) => c.marked);
  const po = PO_KEYS.map((_, i) => {
    const vals = marked.map((c) => (c.series.po[i].measured ? c.series.po[i].value : null));
    const v = mean(vals);
    return { label: `PO(${PO_KEYS[i]})`, value: v, measured: v != null, courses: vals.filter((x) => x != null).length };
  });
  const peo = peoFromPo(po.map((p) => p.value || 0), po.map((p) => p.measured), PO_KEYS.map((_, i) => peosOfPo(i))).map((v, i) => ({
    label: `PEO${i + 1}`,
    value: v,
    measured: v != null,
  }));
  const co = marked.map((c) => {
    const v = mean(c.series.co.map((x) => (x.measured ? x.value : null)));
    return { label: c.primary.code.replace(/^[A-Z]+\s/, ''), code: c.primary.code, value: v, measured: v != null };
  });
  return { co, po, peo, courses: marked.length };
}

// One student across every course of a scope they are in.
export function studentAcross(courses, roll) {
  const rows = courses
    .filter((c) => c.roster.some((st) => st.roll === roll) && c.marked)
    .map((c) => ({ course: c, series: studentSeries(c.view, c.result, roll, c.variant) }))
    .filter((r) => r.series);
  const po = PO_KEYS.map((_, i) => {
    const v = mean(rows.map((r) => (r.series.po[i].measured ? r.series.po[i].value : null)));
    return { label: `PO(${PO_KEYS[i]})`, value: v, measured: v != null };
  });
  const peo = peoFromPo(po.map((p) => p.value || 0), po.map((p) => p.measured), PO_KEYS.map((_, i) => peosOfPo(i))).map((v, i) => ({ label: `PEO${i + 1}`, value: v, measured: v != null }));
  const co = rows.map((r) => {
    const measured = r.series.co.filter((x) => x.measured);
    const got = measured.filter((x) => x.achieved).length;
    return {
      label: r.course.primary.code.replace(/^[A-Z]+\s/, ''),
      code: r.course.primary.code,
      value: measured.length ? (got / measured.length) * 100 : null,
      measured: measured.length > 0,
      detail: `${got} of ${measured.length} COs achieved`,
    };
  });
  return { rows, co, po, peo };
}

// Students of a scope (union of the course rosters).
export function studentsInScope(courses) {
  const map = {};
  courses.forEach((c) => c.roster.forEach((st) => { if (!map[st.roll]) map[st.roll] = st; }));
  return Object.values(map).sort((a, b) => (a.roll < b.roll ? -1 : 1));
}

// ─── Excel report (BAETE / IEB submission) ─────────────────────────────────

const pct = (v) => (v == null ? '' : round1(v));

export function buildReportXlsx({ title, courses, students }) {
  const sheets = [];
  sheets.push({
    name: 'Summary',
    rows: [
      ['Report', title],
      ['Generated by', 'OBEtrack (KUET CSE)'],
      ['Method', 'CO attainment as in the department CO-PO_Attainment workbook; PO→PEO as in the OBE curriculum, Section 13'],
      [],
      ['Course', 'Title', 'Batch', 'Year-Term', 'Session', 'Students', 'Calculated from', 'Status', ...PO_KEYS.map((k) => `PO(${k}) %`), ...PEOS.map((p) => `${p.id} %`)],
      ...courses.map((c) => [
        c.code,
        c.book.title,
        c.primary.batchId,
        `Year-${c.primary.year} Term-${c.primary.term}`,
        c.primary.session,
        c.result.n,
        c.variant,
        c.partial ? 'in progress (marked work only)' : 'complete',
        ...c.series.po.map((p) => (p.measured ? pct(p.value) : '')),
        ...c.series.peo.map((p) => (p.measured ? pct(p.value) : '')),
      ]),
    ],
  });
  sheets.push({
    name: 'CO attainment',
    rows: [
      ['Course', 'CO', 'Statement', 'Mapped POs', 'Students achieving', 'Achieved %', 'Level', 'Class average %'],
      ...courses.flatMap((c) =>
        c.series.co.map((x, i) => [
          c.code,
          x.label,
          (c.book.cos[i] || {}).text || '',
          PO_KEYS.filter((_, p) => c.book.copo[i] && c.book.copo[i][p]).map((k) => `PO(${k})`).join(', '),
          x.measured ? x.count : '',
          x.measured ? pct(x.value) : 'not measured',
          x.measured ? x.level : '',
          x.measured ? pct(x.avg) : '',
        ])
      ),
    ],
  });
  if (students && students.length) {
    sheets.push({
      name: 'Students PO',
      rows: [
        ['Roll', 'Name', ...PO_KEYS.map((k) => `PO(${k}) %`), ...PEOS.map((p) => `${p.id} %`)],
        ...students.map((st) => {
          const a = studentAcross(courses, st.roll);
          return [st.roll, st.name, ...a.po.map((p) => (p.measured ? pct(p.value) : '')), ...a.peo.map((p) => (p.measured ? pct(p.value) : ''))];
        }),
      ],
    });
    sheets.push({
      name: 'Students CO',
      rows: [
        ['Roll', 'Name', 'Course', ...[1, 2, 3, 4, 5, 6].map((n) => `CO${n} %`)],
        ...students.flatMap((st) =>
          courses
            .filter((c) => c.marked && c.roster.some((x) => x.roll === st.roll))
            .map((c) => {
              const ss = studentSeries(c.view, c.result, st.roll, c.variant);
              return [st.roll, st.name, c.code, ...[0, 1, 2, 3, 4, 5].map((i) => (ss && ss.co[i] && ss.co[i].measured ? pct(ss.co[i].value) : ''))];
            })
        ),
      ],
    });
  }
  return buildSimpleXlsx(sheets);
}
