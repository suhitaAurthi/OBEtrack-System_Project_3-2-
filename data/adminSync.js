// adminSync.js
// The head and coordinator portals (context/AdminContext.js) on the shared
// Laravel data. Converts between the two shapes:
//
//   Laravel                              head / coordinator portals
//   batches (2K21 … 2K24, year, term)    years [{ year, label, batch, students: {A,B}, runningTerm }]
//   curriculum + offerings               courses [{ id, code, title, year, term, type, credit, lab }]
//   offering.sectionTeachers             assign[courseId] = { A: [ids], B: [ids] }
//   offering.routine                     routines[year][section] = [{ id, day, period, courseId, room, group }]
//     { group, day 0-6, period 1-9, length }   day 'Sun'…, period 'P1'…'P6' or 'LAB'
//
// Only APPROVED offerings count as approved (live) data; the coordinator's
// working copy is kept on the server separately (admin_workspaces).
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

const isCurrent = (o, session) => !o.archived && o.session === session;

// The courses each batch takes this term (curriculum), plus any offering of
// this session the curriculum doesn't list. Optional courses only when offered.
export function coursesFromServer(offerings, { batches = BATCHES, session = CURRENT_SESSION } = {}) {
  const out = [];
  const seen = new Set();
  batches.forEach((b) => {
    const offered = offerings.filter((o) => isCurrent(o, session) && o.batchId === b.id);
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
      });
    });
  });
  return out;
}

export function offeringFor(course, offerings, session = CURRENT_SESSION) {
  return offerings.find((o) => isCurrent(o, session) && o.batchId === course.batchId && compact(o.code) === course.id) || null;
}

const slotId = (courseId, e) => `${courseId}~${e.group}~${e.day}~${e.period}`;

function toSlot(course, e) {
  const section = String(e.group || 'A')[0] === 'B' ? 'B' : 'A';
  return {
    id: slotId(course.id, e),
    day: WEEKDAY_NAMES[e.day] || 'Sun',
    period: e.period >= 7 ? 'LAB' : `P${e.period}`,
    courseId: course.id,
    room: course.type === 'Theory' ? theoryRoom(course.year, section) : course.lab || 'Lab',
    group: e.group,
    section,
  };
}

// Approved course teachers + routine, from the approved offerings.
export function liveFromServer({ courses, offerings, years, liveDuties, coordinatorId, session = CURRENT_SESSION }) {
  const assign = {};
  const routines = {};
  years.forEach((y) => { routines[y.year] = { A: [], B: [] }; });
  courses.forEach((c) => {
    const o = offeringFor(c, offerings, session);
    if (!o || o.status !== 'approved') {
      assign[c.id] = EMPTY;
      return;
    }
    const st = o.sectionTeachers || { A: o.teacherIds || [], B: o.teacherIds || [] };
    assign[c.id] = { A: [...(st.A || [])], B: [...(st.B || [])] };
    (o.routine || []).forEach((e) => {
      const s = toSlot(c, e);
      if (!routines[c.year]) routines[c.year] = { A: [], B: [] };
      const { section, ...slot } = s;
      routines[c.year][section].push(slot);
    });
  });
  return { assign, routines, duties: withCoordinator(liveDuties || defaultDuties(years), coordinatorId) };
}

// Duties until the head has saved any: the usual posts, nobody in them yet.
export function defaultDuties(years) {
  const out = [];
  years.forEach((y) => out.push({ id: `advisor-${y.year}`, type: 'advisor', scope: y.label, teacherId: null }));
  years.forEach((y) => out.push({ id: `exam-${y.year}`, type: 'exam', scope: y.label, teacherId: null }));
  out.push({ id: 'obe', type: 'obe', scope: 'Department', teacherId: null });
  out.push({ id: 'd_coordinator', type: 'routine', scope: 'Department', teacherId: null });
  LABS.forEach((lab, i) => out.push({ id: `lab-${i + 1}`, type: 'labIncharge', scope: lab, teacherId: null }));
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
export function offeringPayloads(live, courseIds, coursesById, session = CURRENT_SESSION) {
  return [...courseIds].map((cid) => coursesById[cid]).filter(Boolean).map((c) => {
    const slots = (live.routines[c.year]?.A || []).map((s) => ({ ...s, section: 'A' }))
      .concat((live.routines[c.year]?.B || []).map((s) => ({ ...s, section: 'B' })))
      .filter((s) => s.courseId === c.id);
    const routine = slots.map((s) => {
      const lab = s.period === 'LAB';
      const group = s.group && s.group[0] === s.section ? s.group : s.section;
      return {
        group,
        day: Math.max(0, WEEKDAY_NAMES.indexOf(s.day)),
        period: lab ? 7 : Number(String(s.period).replace('P', '')) || 1,
        length: lab ? 3 : 1,
      };
    });
    const a = live.assign[c.id] || EMPTY;
    return {
      code: c.code,
      title: c.title,
      type: c.type === 'Theory' ? 'theory' : 'lab',
      courseId: c.curriculumId || c.id,
      batchId: c.batchId,
      session,
      year: c.year,
      term: c.term,
      sections: { A: [...a.A], B: [...a.B] },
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
