// results.js — everything a student sees about their own marks: course
// results, CO/PO attainment, Best/Average/Worst, projects and notices.
// Pure functions only (same as utils/attendance.js), so the logic can be
// ported to the Laravel side unchanged.
//
// Marks come from the course book the teacher fills in (utils/obeBook.js),
// and only from the parts the teacher has PUBLISHED. CO and PO attainment
// use the same calculation as the department workbook (utils/obe.js).
//
// Privacy rule: every function takes the SIGNED-IN student's roll and only
// returns that student's own marks. Class average / highest are aggregates
// with no other student's roll or name attached.

import {
  ATTENDANCE_RULES,
  BATCHES,
  OFFERINGS,
  RETAKE_STUDENTS,
  facultyById,
  hasServerStudents,
  isLive,
  labGroupOfSerial,
  sectionOfSerial,
  serverRolls,
  studentName,
} from '../data/attendanceData';
import { ATTENDANCE_MARK_SCALE, GRADE_SCALE, KIND_LABEL, PERFORMANCE_BANDS, PROJECT_COURSES } from '../data/studentData';
import { PO_KEYS } from '../data/curriculum';
import { computeStudentStats, getRoster } from './attendance';
import { daysBetween, todayISO } from './dates';
import { SHEETS, computeBook, groupCols, groupCos, groupLabel, groupTotal, isPublished, publishedBook } from './obeBook';
import { myProject, projectCourseFor } from './projects';

export { myProject, projectCourseFor };

const round1 = (n) => Math.round(n * 10) / 10;

// ─── Who is signed in ──────────────────────────────────────────────────────

// Look a student up by 7-digit roll. Returns null if the roll doesn't exist.
export function findStudent(rawRoll) {
  const roll = String(rawRoll || '').trim();
  if (!/^\d{7}$/.test(roll)) return null;
  const serial = Number(roll.slice(4));
  const batch = BATCHES.find((b) => b.rollPrefix === roll.slice(0, 4));
  // online: a student the server knows (its list is the real one)
  const regular = hasServerStudents()
    ? Boolean(batch && (serverRolls(batch.id) || []).includes(roll))
    : batch && serial >= 1 && serial <= batch.size;
  if (!regular && !(hasServerStudents() ? studentName(roll) : RETAKE_STUDENTS[roll])) return null;
  return {
    roll,
    serial,
    name: studentName(roll),
    batchId: batch ? batch.id : `2K${roll.slice(0, 2)}`,
    yearLabel: batch ? batch.yearLabel : 'Earlier batch',
    section: sectionOfSerial(serial),
    labGroup: labGroupOfSerial(serial),
    hasBatch: Boolean(regular),
  };
}

// Course offerings this student is enrolled in: their own batch's courses
// plus any course they're re-taking with a junior batch.
export function enrolledOfferings(student) {
  return OFFERINGS.filter(isLive).filter(
    (o) => (student.hasBatch && o.batchId === student.batchId) || (o.extraRolls || []).includes(student.roll)
  );
}

export function isRetakeIn(offering, roll) {
  return (offering.extraRolls || []).includes(roll);
}

// ─── Small helpers ─────────────────────────────────────────────────────────

export function gradeFor(pct) {
  return GRADE_SCALE.find((g) => pct >= g.min) || GRADE_SCALE[GRADE_SCALE.length - 1];
}

export function bandFor(pct) {
  return (PERFORMANCE_BANDS.find((b) => pct >= b.min) || PERFORMANCE_BANDS[PERFORMANCE_BANDS.length - 1]).label;
}

export function attendanceShare(pct) {
  return (ATTENDANCE_MARK_SCALE.find((s) => pct >= s.min) || { share: 0 }).share;
}

export function itemLabel(item) {
  if (item.kind === 'final') return 'Term final';
  if (item.label) return item.label;
  return `${KIND_LABEL[item.kind]} ${item.no}`;
}

export function fmtMark(n) {
  if (n == null) return '—';
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

// ─── Marks of one course (GET /api/student/courses/{id}/results) ──────────

const PUBLISHED = new WeakMap();
function published(book) {
  if (!PUBLISHED.has(book)) PUBLISHED.set(book, publishedBook(book));
  return PUBLISHED.get(book);
}

function classStats(values) {
  if (!values.length) return { avg: null, highest: null };
  return {
    avg: round1(values.reduce((a, b) => a + b, 0) / values.length),
    highest: Math.max(...values),
  };
}

const sumCols = (row, cols) => cols.reduce((s, c) => s + (Number((row || [])[c]) || 0), 0);
const hasAny = (row, cols) => cols.some((c) => (row || [])[c] != null);

// One group of a sheet (a CT, an assignment, a lab activity) as the student
// sees it: own mark + class average / highest (aggregates only).
function groupItem({ book, offering, sheet, g, kind, cfg, pick, roll, roster }) {
  const cols = groupCols(sheet, g);
  const max = groupTotal(cfg.alloc, sheet, g);
  if (!max) return null;
  const key = `${sheet}:${g}`;
  const shown = isPublished(book, key);
  const info = (book.info && book.info[key]) || {};
  const date = info.date || null;
  const item = {
    id: `${offering.id}-${sheet}${g + 1}`,
    offeringId: offering.id,
    kind,
    no: g + 1,
    label: book.labels && book.labels[sheet] && book.labels[sheet][g] ? book.labels[sheet][g] : null,
    co: groupCos(cfg.alloc, sheet, g).map((c) => `CO${c + 1}`).join(', ') || null,
    max,
    date,
    topic: info.topic || '',
    published: shown,
    upcoming: !shown && Boolean(date) && date > todayISO(),
    obtained: null,
    avg: null,
    highest: null,
  };
  if (!shown) return item;
  const mine = pick(cfg.marks[roll]);
  item.missed = !hasAny(mine, cols);
  item.absent = item.missed;
  item.obtained = sumCols(mine, cols);
  // Online, a student's book holds only their own marks; the server sends
  // the class average / highest as aggregates.
  if (book.stats) return { ...item, ...(book.stats[key] || { avg: null, highest: null }) };
  const others = roster.map((st) => pick(cfg.marks[st.roll])).filter((row) => hasAny(row, cols)).map((row) => sumCols(row, cols));
  return { ...item, ...classStats(others) };
}

function singleItem({ book, offering, key, kind, label, max, value, values }) {
  if (book.stats && book.stats[key]) values = null;
  if (!max) return null;
  const shown = isPublished(book, key);
  return {
    id: `${offering.id}-${kind}`,
    offeringId: offering.id,
    kind,
    no: 1,
    label,
    co: null,
    max,
    date: null,
    topic: '',
    published: shown,
    upcoming: false,
    obtained: shown ? Number(value) || 0 : null,
    missed: shown && value == null,
    ...(shown ? (values ? classStats(values.filter((v) => v != null)) : book.stats[key]) : { avg: null, highest: null }),
  };
}

// All assessment items of one course for one student, with their own mark.
export function assessmentItems(offering, roll, book) {
  const roster = getRoster(offering);
  if (!book || !roster.some((st) => st.roll === roll)) return [];
  const items = [];
  if (offering.type === 'theory' && book.theory) {
    const t = book.theory;
    for (let g = 0; g < SHEETS.ct.groups; g += 1) items.push(groupItem({ book, offering, sheet: 'ct', g, kind: 'ct', cfg: t.ct, pick: (m) => m, roll, roster }));
    for (let g = 0; g < SHEETS.assign.groups; g += 1) items.push(groupItem({ book, offering, sheet: 'assign', g, kind: 'assign', cfg: t.assign, pick: (m) => m, roll, roster }));
    const shown = isPublished(book, 'final');
    const cols = Array.from({ length: 16 }, (_, c) => c);
    const total = (r) => sumCols(t.secA.marks[r], cols) + sumCols(t.secB.marks[r], cols);
    const sat = (r) => hasAny(t.secA.marks[r], cols) || hasAny(t.secB.marks[r], cols);
    items.push({
      id: `${offering.id}-final`,
      offeringId: offering.id,
      kind: 'final',
      no: 1,
      co: null,
      max: 210,
      date: null,
      topic: 'Section A + Section B',
      published: shown,
      upcoming: false,
      obtained: shown ? total(roll) : null,
      missed: shown && !sat(roll),
      ...(shown ? (book.stats ? book.stats.final || { avg: null, highest: null } : classStats(roster.filter((st) => sat(st.roll)).map((st) => total(st.roll)))) : { avg: null, highest: null }),
    });
  }
  if (offering.type !== 'theory' && book.lab) {
    const l = book.lab;
    for (let g = 0; g < SHEETS.lab.groups; g += 1) {
      const it = groupItem({ book, offering, sheet: 'lab', g, kind: 'labTask', cfg: l, pick: (m) => (m ? m.act : null), roll, roster });
      if (it) items.push({ ...it, label: groupLabel(book, 'lab', g) });
    }
    const all = (k) => roster.map((st) => (l.marks[st.roll] ? l.marks[st.roll][k] : null));
    const mine = l.marks[roll] || {};
    items.push(singleItem({ book, offering, key: 'lab:quiz', kind: 'quiz', label: 'Lab quiz', max: l.quizMax, value: mine.quiz, values: all('quiz') }));
    items.push(singleItem({ book, offering, key: 'lab:viva', kind: 'viva', label: 'Central viva', max: l.vivaMax, value: mine.viva, values: all('viva') }));
  }
  return items.filter(Boolean);
}

// ─── One course result ─────────────────────────────────────────────────────

// The whole result of one course for the signed-in student. Marks are out
// of the course total (theory 300, sessional 100) shown as % of the course.
export function courseResult(offering, roll, sessions, book) {
  const roster = getRoster(offering);
  const me = roster.find((st) => st.roll === roll);
  const att = computeStudentStats([me], sessions)[roll];
  const items = assessmentItems(offering, roll, book);
  const isTheory = offering.type === 'theory';
  const variant = isTheory ? 'theory' : 'lab';
  const part = book ? (isTheory ? book.theory : book.lab) : null;
  const components = [];
  let cos = [];
  let pos = [];

  const attendanceComponent = (weight, publishedMark, max) => {
    if (publishedMark != null) {
      return { key: 'attendance', label: isTheory ? 'Attendance & performance' : 'Attendance', weight, pct: (publishedMark / max) * 100, pending: false, detail: `${fmtMark(publishedMark)} / ${max} marks` };
    }
    if (!att.total) return { key: 'attendance', label: 'Attendance', weight, pending: true, detail: 'No classes yet' };
    return { key: 'attendance', label: 'Attendance', weight, pct: attendanceShare(att.pct) * 100, pending: false, provisional: true, detail: `${att.pct}% attended · estimate until the teacher publishes it` };
  };
  const groupComponent = (key, label, weight, kind, scaled, scaledTotal) => {
    const all = items.filter((i) => i.kind === kind);
    const done = all.filter((i) => i.published);
    if (!done.length) return { key, label, weight, pending: true, detail: all.length ? 'Not published yet' : 'Not set yet', total: all.length };
    return { key, label, weight, pct: scaledTotal ? (scaled / scaledTotal) * 100 : 0, pending: false, provisional: done.length < all.length, detail: `${done.length} of ${all.length} published` };
  };

  if (part) {
    const pub = published(book);
    const res = computeBook(pub, roster);
    const i = res.students.findIndex((st) => st.roll === roll);
    const mine = res.students[i];
    const add = (a) => a.reduce((x, y) => x + y, 0);
    if (isTheory) {
      const t = pub.theory;
      const attnMax = 30 - (Number(book.theory.assign.total) || 0);
      components.push(attendanceComponent(round1(attnMax / 3), isPublished(book, 'attn') ? t.assign.attn[roll] ?? null : null, attnMax));
      components.push(groupComponent('ct', 'Class tests', round1(book.theory.ct.total / 3), 'ct', add(mine.ct.coScaled), res.sheets.ct.scaledTotal));
      if (book.theory.assign.total > 0) components.push(groupComponent('assign', 'Assignments', round1(book.theory.assign.total / 3), 'assign', add(mine.assign.coScaled), res.sheets.assign.scaledTotal));
      const fin = items.find((x) => x.kind === 'final');
      components.push(fin && fin.published
        ? { key: 'final', label: 'Term final', weight: 70, pct: (fin.obtained / 210) * 100, pending: false, detail: `${fmtMark(fin.obtained)} / 210 marks` }
        : { key: 'final', label: 'Term final', weight: 70, pending: true, detail: 'Published after the term-final exam' });
    } else {
      const l = pub.lab;
      const e = l.marks[roll] || {};
      components.push(attendanceComponent(l.attnMax, isPublished(book, 'lab:attn') ? e.attn ?? null : null, l.attnMax));
      components.push(groupComponent('labTask', 'Lab activities', l.coMapped, 'labTask', add(mine.lab.coScaled), res.sheets.lab.scaledTotal));
      [['quiz', 'Lab quiz', l.quizMax], ['viva', 'Central viva', l.vivaMax]].forEach(([k, label, max]) => {
        const it = items.find((x) => x.kind === k);
        if (!it) return;
        components.push(it.published
          ? { key: k, label, weight: max, pct: (it.obtained / max) * 100, pending: false, detail: `${fmtMark(it.obtained)} / ${max} marks` }
          : { key: k, label, weight: max, pending: true, detail: 'Not published yet' });
      });
    }
    // CO and PO attainment of this student, workbook rules.
    const measured = res.co[variant].per;
    cos = res.co[variant].pct[i]
      .map((pct, c) => ({ co: `CO${c + 1}`, text: (book.cos[c] || {}).text || '', pct: round1(pct), achieved: pct >= res.threshold, measured: measured[c].measured,
        obtained: isTheory ? mine.theory.obt[c] : mine.lab.coScaled[c], max: isTheory ? mine.theory.dist[c] : res.sheets.lab.coTotal[c] }))
      .filter((c) => c.measured);
    pos = res.po[variant].value[i]
      .map((v, p) => ({ po: `PO(${PO_KEYS[p]})`, pct: round1(v * 100), achieved: v * 100 >= res.threshold, measured: res.po[variant].per[p].measured }))
      .filter((p) => p.measured);
  } else {
    components.push(attendanceComponent(10, null, 10));
  }

  components.forEach((c) => {
    c.secured = c.pending ? null : round1((c.weight * c.pct) / 100);
  });
  const assessed = components.filter((c) => !c.pending);
  const assessedWeight = round1(assessed.reduce((s, c) => s + c.weight, 0));
  const secured = round1(assessed.reduce((s, c) => s + c.secured, 0));
  const soFarPct = assessedWeight ? round1((secured / assessedWeight) * 100) : null;
  const ctItems = items.filter((i) => i.kind === 'ct' || i.kind === 'labTask');

  return {
    offering,
    me,
    att,
    items,
    components,
    secured,
    assessedWeight,
    soFarPct,
    complete: components.every((c) => !c.pending && !c.provisional),
    grade: soFarPct == null ? null : gradeFor(soFarPct),
    cos,
    pos,
    threshold: book ? book.threshold : 55,
    testSpread: spread(ctItems),
  };
}

// Best / average / worst of a set of marked items (as % of each item's max).
export function spread(items) {
  const done = items.filter((i) => i.published && i.obtained != null);
  if (!done.length) return null;
  const withPct = done.map((i) => ({ item: i, pct: round1((i.obtained / i.max) * 100) }));
  const sorted = [...withPct].sort((a, b) => b.pct - a.pct);
  return {
    best: sorted[0],
    worst: sorted[sorted.length - 1],
    avg: round1(withPct.reduce((s, x) => s + x.pct, 0) / withPct.length),
    count: done.length,
  };
}

// ─── Dashboard roll-ups ────────────────────────────────────────────────────

// Best / Average / Worst across all courses (theory, lab and project),
// ranked by % secured of the marks published so far.
export function overallStanding(results, project) {
  const rows = results
    .filter((r) => r.soFarPct != null)
    .map((r) => ({ id: r.offering.id, code: r.offering.code, title: r.offering.title, pct: r.soFarPct }));
  if (project && project.pct != null) {
    rows.push({ id: project.course.id, code: project.course.code, title: project.course.title, pct: project.pct, project: true });
  }
  if (!rows.length) return null;
  const sorted = [...rows].sort((a, b) => b.pct - a.pct);
  return {
    rows: sorted,
    best: sorted[0],
    worst: sorted[sorted.length - 1],
    avg: round1(rows.reduce((s, r) => s + r.pct, 0) / rows.length),
  };
}

// Notices for the home screen: attendance warnings the teachers sent,
// attendance below the limits, marks published in the last 7 days and
// upcoming tests.
export function buildNotices(student, results, warnings) {
  const notices = [];
  results.forEach((r) => {
    const o = r.offering;
    const sent = warnings.filter((w) => w.offeringId === o.id && w.rolls.includes(student.roll));
    if (sent.length) {
      const last = sent[sent.length - 1];
      const by = facultyById(last.sentBy);
      notices.push({
        kind: last.level === 'warn' ? 'warn' : 'error',
        offeringId: o.id,
        text: last.auto
          ? `${o.code}: automatic attendance alert — you're at ${r.att.pct}%, ${last.level === 'risk' ? `below ${ATTENDANCE_RULES.eligiblePct}%: not eligible for the term final yet` : `below ${ATTENDANCE_RULES.warnPct}%`}.`
          : `${o.code}: attendance warning from ${by ? by.name : 'your teacher'}. You're at ${r.att.pct}%.`,
      });
    } else if (r.att.status === 'risk') {
      notices.push({
        kind: 'error',
        offeringId: o.id,
        text: `${o.code}: attendance ${r.att.pct}% — below ${ATTENDANCE_RULES.eligiblePct}%, not eligible for the term final yet.`,
      });
    } else if (r.att.status === 'warn') {
      notices.push({
        kind: 'warn',
        offeringId: o.id,
        text: `${o.code}: attendance ${r.att.pct}% — below ${ATTENDANCE_RULES.warnPct}%.`,
      });
    }
  });
  return notices;
}

export function recentMarks(results, days = 14) {
  const today = todayISO();
  return results
    .flatMap((r) =>
      r.items
        .filter((i) => i.published && i.kind !== 'labTask' && i.date && daysBetween(i.date, today) <= days)
        .map((i) => ({ ...i, offering: r.offering }))
    )
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export function upcomingTests(results) {
  return results
    .flatMap((r) => r.items.filter((i) => i.upcoming).map((i) => ({ ...i, offering: r.offering })))
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

// Teachers of every course (and the project) the student is enrolled in.
export function myTeachers(offerings, project) {
  const map = {};
  const add = (id, what) => {
    const f = facultyById(id);
    if (!f) return;
    if (!map[id]) map[id] = { ...f, teaches: [] };
    map[id].teaches.push(what);
  };
  offerings.forEach((o) => o.teacherIds.forEach((id) => add(id, { code: o.code, title: o.title, type: o.type })));
  if (project && project.supervisor) {
    add(project.supervisor.id, { code: project.course.code, title: `${project.course.title} (supervisor)`, type: 'project' });
  }
  return Object.values(map);
}

// Every course a teacher has this term (for the teacher profile screen).
export function coursesTaughtBy(teacherId) {
  const list = OFFERINGS.filter(isLive).filter((o) => o.teacherIds.includes(teacherId)).map((o) => ({
    code: o.code,
    title: o.title,
    batchId: o.batchId,
    type: o.type,
  }));
  PROJECT_COURSES.filter((p) => p.supervisorIds.includes(teacherId)).forEach((p) =>
    list.push({ code: p.code, title: `${p.title} (supervisor)`, batchId: p.batchId, type: 'project' })
  );
  return list;
}
