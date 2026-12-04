// changes.js
// The coordinator edits a working copy (the draft). The head approves.
// Each difference between the draft and the approved (live) data is one
// "change": a course's teachers, one duty, or one routine slot.
//
//   live  = { assign: { [courseId]: { A: [], B: [] } }, routines, duties }
//   draft = same shape
import { DUTY_TYPES } from './mockData';
import { DAY_NAMES, periodByKey } from './routineUtils';

const EMPTY = { A: [], B: [] };
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const sameAssign = (a = EMPTY, b = EMPTY) =>
  ['A', 'B'].every((s) => (a[s] || []).length === (b[s] || []).length && (a[s] || []).every((x) => (b[s] || []).includes(x)));
const slotFields = (s) => (s ? { day: s.day, period: s.period, courseId: s.courseId, room: s.room, len: s.len || 1, by: s.by || null } : null);

export function computeChanges(live, draft) {
  const out = [];

  const courseIds = new Set([...Object.keys(live.assign), ...Object.keys(draft.assign)]);
  courseIds.forEach((id) => {
    const before = live.assign[id] || EMPTY;
    const after = draft.assign[id] || EMPTY;
    if (!sameAssign(before, after)) out.push({ key: `course:${id}`, type: 'course', courseId: id, before, after });
  });

  const lDuties = Object.fromEntries(live.duties.map((d) => [d.id, d]));
  const dDuties = Object.fromEntries(draft.duties.map((d) => [d.id, d]));
  new Set([...Object.keys(lDuties), ...Object.keys(dDuties)]).forEach((id) => {
    const before = lDuties[id] || null;
    const after = dDuties[id] || null;
    if (!same(before, after)) out.push({ key: `duty:${id}`, type: 'duty', dutyId: id, before, after });
  });

  new Set([...Object.keys(live.routines), ...Object.keys(draft.routines)]).forEach((year) => {
    ['A', 'B'].forEach((section) => {
      const l = Object.fromEntries((live.routines[year]?.[section] || []).map((s) => [s.id, s]));
      const d = Object.fromEntries((draft.routines[year]?.[section] || []).map((s) => [s.id, s]));
      new Set([...Object.keys(l), ...Object.keys(d)]).forEach((id) => {
        const before = l[id] || null;
        const after = d[id] || null;
        if (!same(slotFields(before), slotFields(after))) {
          out.push({ key: `slot:${year}:${section}:${id}`, type: 'slot', year: Number(year), section, slotId: id, before, after });
        }
      });
    });
  });

  return out;
}

// Copies one change's value into a data set (live when approving,
// draft when sending back with the "before" value).
export function applyChange(data, change, value) {
  if (change.type === 'course') {
    return { ...data, assign: { ...data.assign, [change.courseId]: value || EMPTY } };
  }
  if (change.type === 'duty') {
    const rest = data.duties.filter((d) => d.id !== change.dutyId);
    if (!value) return { ...data, duties: rest };
    const exists = data.duties.some((d) => d.id === change.dutyId);
    return { ...data, duties: exists ? data.duties.map((d) => (d.id === change.dutyId ? value : d)) : [...data.duties, value] };
  }
  const yr = data.routines[change.year] || { A: [], B: [] };
  const list = (yr[change.section] || []).filter((s) => s.id !== change.slotId);
  const nextList = value
    ? (yr[change.section] || []).some((s) => s.id === change.slotId)
      ? yr[change.section].map((s) => (s.id === change.slotId ? value : s))
      : [...list, value]
    : list;
  return { ...data, routines: { ...data.routines, [change.year]: { ...yr, [change.section]: nextList } } };
}

// Human-readable text for a change.
export function describeChange(change, { coursesById, teachersById, years }) {
  const names = (ids) => (ids && ids.length ? ids.map((id) => teachersById[id]?.name || 'Removed teacher').join(', ') : 'nobody');
  const yearLabel = (y) => years.find((x) => x.year === y)?.label || `Year ${y}`;

  if (change.type === 'course') {
    const co = coursesById[change.courseId];
    const fmt = (a) =>
      sameAssign({ A: a.A, B: a.A }, { A: a.B, B: a.B }) ? `A and B: ${names(a.A)}` : `A: ${names(a.A)}; B: ${names(a.B)}`;
    return {
      group: 'Course teachers',
      title: `${co?.code} ${co?.title || ''}`,
      before: fmt(change.before),
      after: fmt(change.after),
      target: { type: 'course', courseId: change.courseId },
    };
  }

  if (change.type === 'duty') {
    const d = change.after || change.before;
    const label = DUTY_TYPES.find((x) => x.key === d.type)?.label;
    const who = (x) => (x ? (x.teacherId ? teachersById[x.teacherId]?.name || 'Removed teacher' : 'Vacant') : null);
    return {
      group: 'Duties',
      title: `${label}, ${d.scope}`,
      before: change.before ? who(change.before) : 'New duty',
      after: change.after ? who(change.after) : 'Duty removed',
      target: { type: 'duty', dutyId: change.dutyId },
    };
  }

  const slotText = (s) => {
    if (!s) return 'No class';
    const co = coursesById[s.courseId];
    return `${DAY_NAMES[s.day]} ${periodByKey[s.period].label} period (${periodByKey[s.period].time}), ${co?.code}, ${s.room}`;
  };
  const where = change.after || change.before;
  return {
    group: `Routine, ${yearLabel(change.year)} Section ${change.section}`,
    title: coursesById[where.courseId]?.code + ' ' + (coursesById[where.courseId]?.title || ''),
    before: change.before ? slotText(change.before) : 'New class',
    after: change.after ? slotText(change.after) : 'Class removed',
    target: { type: 'slot', year: change.year, section: change.section, day: where.day, period: where.period },
  };
}

// What a change is about, in the same shape as a suggestion's target.
export function targetOf(change) {
  if (change.type === 'course') return { type: 'course', courseId: change.courseId };
  if (change.type === 'duty') return { type: 'duty', dutyId: change.dutyId };
  const s = change.after || change.before;
  return { type: 'slot', year: change.year, section: change.section, day: s.day, period: s.period };
}

// Does a change touch this routine cell (either where it was or where it goes)?
export function changeTouchesCell(change, year, section, day, period) {
  if (change.type !== 'slot' || change.year !== year || change.section !== section) return false;
  return [change.before, change.after].some((s) => s && s.day === day && s.period === period);
}

export function sameTarget(a, b) {
  if (!a || !b || a.type !== b.type) return false;
  if (a.type === 'course') return a.courseId === b.courseId;
  if (a.type === 'duty') return a.dutyId === b.dutyId;
  if (a.type === 'teacher') return a.teacherId === b.teacherId;
  if (a.type === 'slot') return a.year === b.year && a.section === b.section && a.day === b.day && a.period === b.period;
  return a.type === 'general';
}

export function targetLabel(target, { coursesById, teachersById, duties, years }) {
  if (!target) return 'General';
  if (target.type === 'course') {
    const co = coursesById[target.courseId];
    return co ? `${co.code} ${co.title}` : 'A course';
  }
  if (target.type === 'duty') {
    const d = duties.find((x) => x.id === target.dutyId);
    return d ? `${DUTY_TYPES.find((x) => x.key === d.type)?.label}, ${d.scope}` : 'A duty';
  }
  if (target.type === 'teacher') return teachersById[target.teacherId]?.name || 'A teacher';
  if (target.type === 'slot') {
    const y = years.find((x) => x.year === target.year)?.label;
    return `Routine, ${y} Section ${target.section}, ${DAY_NAMES[target.day]} ${periodByKey[target.period].label} period`;
  }
  return 'General';
}
