// adminSync.js
// The head and coordinator portals (context/AdminContext.js) on the shared
// Laravel data. Converts between the two shapes:
//
//   Laravel                              head / coordinator portals
//   batches (2K21 … 2K24, year, term)    years [{ year, label, batch, students: {A,B}, runningTerm }]
//   curriculum + offerings               courses [{ id, code, title, year, term, type, credit, lab }]
//   offering.teacherIds                  assign[courseId] = { A: ids, B: ids } — KUET: the
//                                        same teachers take both sections
//   offering.parts                       course.parts = { p1, p2 } (theory: who takes
//                                        Part 1 / Part 2, chosen by the two teachers)
//   offering.routine                     routines[year][section] = [{ id, day, period, len, courseId, room, by, group, alt }]
//     { group, day 0-6, period 1-9, length, by?, room?, alt? }   day 'Sun'…, period 'P1'…'P9'
//
// Only APPROVED offerings count as approved (live) data; the coordinator's
// working copy is kept on the server separately (admin_workspaces).
// The current offerings are the ones not archived; each batch keeps its own
// session (2K22's 3rd Year 2nd Term runs in 2024-2025).
import { coursesOfTerm } from './curriculum';
import { BATCHES, CURRENT_SESSION, WEEKDAY_NAMES } from './attendanceData';
import { DUTY_TYPES, LABS } from './mockData';
import { theoryRoom } from './routineUtils';

const EMPTY = { A: [], B: [] };
const SECTION_SIZE = 60; // Section A = first 60 rolls, Section B = the rest
const compact = (code) => String(code).replace(/\s+/g, '');
const ORDINAL = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th' };
const TYPE = { theory: 'Theory', lab: 'Lab', project: 'Project' };

export function yearsFromBatches(batches = BATCHES) {
  return [...batches]
    .sort((a, b) => a.year - b.year)
    .map((b) => ({
      year: b.year,
      label: `${ORDINAL[b.year] || `${b.year}th`} Year`,
      batch: b.id,
      students: { A: Math.min(SECTION_SIZE, b.size), B: Math.max(0, b.size - SECTION_SIZE) },
      runningTerm: b.term,
    }));
}

const isCurrent = (o) => !o.archived;

// The session a batch's current courses run in (the most common one).
export function sessionOfBatch(batchId, offerings) {
  const count = {};
  offerings.filter((o) => isCurrent(o) && o.batchId === batchId).forEach((o) => { count[o.session] = (count[o.session] || 0) + 1; });
  const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0];
  return best ? best[0] : CURRENT_SESSION;
}

// The courses each batch takes this term (curriculum), plus any offering of
// this session the curriculum doesn't list. Optional courses only when offered.
export function coursesFromServer(offerings, { batches = BATCHES } = {}) {
  const out = [];
  const seen = new Set();
  batches.forEach((b) => {
    const offered = offerings.filter((o) => isCurrent(o) && o.batchId === b.id && o.year === b.year && o.term === b.term);
    const partsOf = (code) => offered.find((o) => compact(o.code) === code && o.status === 'approved' && o.type === 'theory')?.parts || null;
    coursesOfTerm(b.year, b.term).forEach((entry) => {
      entry.parts.forEach((part) => {
        const id = compact(part.code);
        if (entry.optional && !offered.some((o) => compact(o.code) === id)) return;
        if (seen.has(id)) return;
        seen.add(id);
        out.push({
          id,
          code: part.code,
          title: part.title,
          year: b.year,
          term: b.term,
          type: TYPE[part.kind] || 'Theory',
          credit: part.credit,
          lab: part.kind === 'theory' ? undefined : 'Lab',
          batchId: b.id,
          curriculumId: entry.id,
          parts: partsOf(id),
        });
      });
    });
    offered.forEach((o) => {
      const id = compact(o.code);
      if (seen.has(id)) return;
      seen.add(id);
      out.push({
        id, code: o.code, title: o.title, year: b.year, term: b.term,
        type: TYPE[o.type] || 'Theory', credit: o.type === 'lab' ? 1.5 : 3,
        lab: o.type === 'lab' ? 'Lab' : undefined, batchId: b.id, curriculumId: o.courseId,
        parts: o.status === 'approved' && o.type === 'theory' ? o.parts || null : null,
      });
    });
  });
  return out;
}

export function offeringFor(course, offerings) {
  return offerings.find((o) => isCurrent(o) && o.batchId === course.batchId && compact(o.code) === course.id) || null;
}

const slotId = (courseId, e) => `${courseId}~${e.group}~${e.day}~${e.period}`;

function toSlot(course, e) {
  const section = String(e.group || 'A')[0] === 'B' ? 'B' : 'A';
  const slot = {
    id: slotId(course.id, e),
    day: WEEKDAY_NAMES[e.day] || 'Sun',
    period: `P${Math.min(9, Math.max(1, e.period))}`,
    courseId: course.id,
    room: e.room || (course.type === 'Theory' ? theoryRoom(course.year, section) : course.lab || 'Lab'),
    autoRoom: !e.room, // shown, but not saved unless someone picks a room
    group: e.group,
    section,
  };
  if (e.length > 1) slot.len = e.length;
  if (e.by) slot.by = e.by;
  if (e.alt) slot.alt = e.alt;
  return slot;
}

// Approved course teachers + routine, from the approved offerings.
export function liveFromServer({ courses, offerings, years, liveDuties, coordinatorId }) {
  const assign = {};
  const routines = {};
  years.forEach((y) => { routines[y.year] = { A: [], B: [] }; });
  courses.forEach((c) => {
    const o = offeringFor(c, offerings);
    if (!o || o.status !== 'approved') {
      assign[c.id] = EMPTY;
      return;
    }
    assign[c.id] = { A: [...(o.teacherIds || [])], B: [...(o.teacherIds || [])] };
    (o.routine || []).forEach((e) => {
      const s = toSlot(c, e);
      if (!routines[c.year]) routines[c.year] = { A: [], B: [] };
      const { section, ...slot } = s;
      routines[c.year][section].push(slot);
    });
  });
  return { assign, routines, duties: withCoordinator(liveDuties || defaultDuties(years, labsFromOfferings(offerings)), coordinatorId) };
}

// The labs (rooms) the department's lab classes are held in, from the routines.
export function labsFromOfferings(offerings) {
  const set = new Set();
  offerings.forEach((o) => {
    if (o.archived || o.type !== 'lab') return;
    (o.routine || []).forEach((e) => e.room && set.add(e.room));
  });
  return [...set].sort();
}

// Duties until the head has saved any: the usual posts, nobody in them yet.
export function defaultDuties(years, labs = LABS) {
  const out = [];
  years.forEach((y) => out.push({ id: `advisor-${y.year}`, type: 'advisor', scope: y.label, teacherId: null }));
  years.forEach((y) => out.push({ id: `exam-${y.year}`, type: 'exam', scope: y.label, teacherId: null }));
  out.push({ id: 'obe', type: 'obe', scope: 'Department', teacherId: null });
  out.push({ id: 'd_coordinator', type: 'routine', scope: 'Department', teacherId: null });
  labs.forEach((lab, i) => out.push({ id: `lab-${i + 1}`, type: 'labIncharge', scope: lab, teacherId: null }));
  return out.filter((d) => DUTY_TYPES.some((t) => t.key === d.type));
}

// The coordinator post always follows the server's setting.
export function withCoordinator(duties, coordinatorId) {
  const has = duties.some((d) => d.type === 'routine');
  const list = has ? duties : [...duties, { id: 'd_coordinator', type: 'routine', scope: 'Department', teacherId: null }];
  return list.map((d) => (d.type === 'routine' ? { ...d, teacherId: coordinatorId || null } : d));
}

// Drop what no longer exists (teachers removed, courses no longer running)
// from a stored working copy, so it can be compared with the approved data.
export function cleanDraft(draft, live, teacherIds) {
  if (!draft || !draft.assign || !draft.routines || !draft.duties) return live;
  const ok = (id) => teacherIds.has(id);
  const assign = {};
  Object.keys(live.assign).forEach((cid) => {
    const a = draft.assign[cid] || live.assign[cid] || EMPTY;
    assign[cid] = { A: (a.A || []).filter(ok), B: (a.B || []).filter(ok) };
  });
  const routines = {};
  Object.keys(live.routines).forEach((y) => {
    routines[y] = {};
    ['A', 'B'].forEach((s) => {
      routines[y][s] = (draft.routines[y]?.[s] || []).filter((slot) => assign[slot.courseId]);
    });
  });
  const duties = draft.duties.map((d) => (d.teacherId && !ok(d.teacherId) ? { ...d, teacherId: null } : d));
  return { assign, routines, duties };
}

// From the approved data → one item per course for POST /api/admin/apply.
export function offeringPayloads(live, courseIds, coursesById, offerings = []) {
  return [...courseIds].map((cid) => coursesById[cid]).filter(Boolean).map((c) => {
    const slots = (live.routines[c.year]?.A || []).map((s) => ({ ...s, section: 'A' }))
      .concat((live.routines[c.year]?.B || []).map((s) => ({ ...s, section: 'B' })))
      .filter((s) => s.courseId === c.id);
    const routine = slots.map((s) => {
      const lab = s.period === 'LAB';
      const group = s.group && s.group[0] === s.section ? s.group : s.section;
      const e = {
        group,
        day: Math.max(0, WEEKDAY_NAMES.indexOf(s.day)),
        period: lab ? 7 : Number(String(s.period).replace('P', '')) || 1,
        length: Math.min(3, s.len || (lab ? 3 : 1)),
      };
      if (s.by && c.type === 'Theory') e.by = s.by;
      if (s.room && !s.autoRoom) e.room = String(s.room).slice(0, 32);
      if (s.alt) e.alt = s.alt;
      return e;
    });
    const a = live.assign[c.id] || EMPTY;
    // KUET: the same teachers take both sections
    const teachers = [...new Set([...a.A, ...a.B])];
    return {
      code: c.code,
      title: c.title,
      type: c.type === 'Theory' ? 'theory' : 'lab',
      courseId: c.curriculumId || c.id,
      batchId: c.batchId,
      session: sessionOfBatch(c.batchId, offerings),
      year: c.year,
      term: c.term,
      teachers,
      parts: c.type === 'Theory' && teachers.length ? { p1: teachers[0], p2: teachers[1] || teachers[0] } : null,
      routine,
    };
  });
}

// The courses an approved change touches (a moved class touches two).
export function coursesOfChanges(list) {
  const ids = new Set();
  list.forEach((c) => {
    if (c.type === 'course') ids.add(c.courseId);
    if (c.type === 'slot') {
      if (c.before?.courseId) ids.add(c.before.courseId);
      if (c.after?.courseId) ids.add(c.after.courseId);
    }
  });
  return ids;
}
