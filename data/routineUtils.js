// routineUtils.js
// Class routine helpers: periods, a simple clash-free draft generator,
// clash detection across all years, and teacher load.
//
// A routine is stored per year and section for that year's running term:
//   routines[year][section] = [{ id, day, period, courseId, room, len?, by?, group?, alt? }]
//   period   the first period ('P1' … 'P9', KUET's nine periods)
//   len      how many periods it runs (labs 3); 1 when missing
//   by       theory only: 'p1' / 'p2' = the Part 1 / Part 2 teacher's class,
//            'both' = a combined class the two take in turns
//   group    lab group (A1 …) when not the whole section; alt = the group it
//            alternates with week by week
// Without `by`, the teachers of a slot are the course's teachers for that
// section, so reassigning a course updates the routine automatically.

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
export const DAY_NAMES = {
  Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday',
};

// KUET CSE's nine periods (routine sheet), break after the 3rd and 6th.
export const PERIODS = [
  { key: 'P1', label: '1st', time: '8:00 – 8:50' },
  { key: 'P2', label: '2nd', time: '8:50 – 9:40' },
  { key: 'P3', label: '3rd', time: '9:40 – 10:30' },
  { key: 'P4', label: '4th', time: '10:40 – 11:30' },
  { key: 'P5', label: '5th', time: '11:30 – 12:20' },
  { key: 'P6', label: '6th', time: '12:20 – 1:10' },
  { key: 'P7', label: '7th', time: '2:30 – 3:20' },
  { key: 'P8', label: '8th', time: '3:20 – 4:10' },
  { key: 'P9', label: '9th', time: '4:10 – 5:00' },
];

// 'LAB' = the afternoon block in data saved before the nine periods.
export const periodByKey = {
  ...Object.fromEntries(PERIODS.map((p) => [p.key, p])),
  LAB: { key: 'LAB', label: 'Lab', time: '2:30 – 5:00' },
};

const startIndex = (slot) => (slot.period === 'LAB' ? 6 : PERIODS.findIndex((p) => p.key === slot.period));
export const slotLen = (slot) => slot.len || (slot.period === 'LAB' ? 3 : 1);

// The periods a class takes: a lab from the 1st runs 1st–3rd.
export function slotPeriods(slot) {
  const i = startIndex(slot);
  if (i < 0) return [slot.period];
  return PERIODS.slice(i, i + slotLen(slot)).map((p) => p.key);
}
export const slotCovers = (slot, periodKey) => slotPeriods(slot).includes(periodKey);

export function slotTime(slot) {
  const keys = slotPeriods(slot);
  const first = periodByKey[keys[0]] || periodByKey[slot.period];
  const last = periodByKey[keys[keys.length - 1]] || first;
  if (!first) return '';
  return `${first.time.split(' – ')[0]} – ${last.time.split(' – ')[1]}`;
}

// Who takes this class: the Part 1 or Part 2 teacher, both (combined
// class, in turns), or — without `by` — the course's teachers.
export function slotTeacherIds(slot, course, section) {
  if (!course) return [];
  const parts = course.parts;
  if (slot.by && parts) {
    if (slot.by === 'p1') return parts.p1 ? [parts.p1] : [];
    if (slot.by === 'p2') return parts.p2 ? [parts.p2] : [];
    return [parts.p1, parts.p2].filter(Boolean);
  }
  return course.assign?.[section] || [];
}

export const BY_LABEL = { p1: 'Part 1', p2: 'Part 2', both: 'Combined (in turns)' };

// Two classes at the same time that alternate week by week (e.g. A1/A2,
// or a seminar for Section A one week and B the next) are not a clash.
const alternates = (a, b) => a.courseId === b.courseId && ((a.alt && a.alt === (b.group || b.section)) || (b.alt && b.alt === (a.group || a.section)));

export const theoryRoom = (year, section) => `Room ${year}0${section === 'A' ? 1 : 2}`;

export function contactHours(course) {
  return course.type === 'Theory' ? course.credit : course.credit * 2;
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function rotate(arr, n) {
  const k = n % arr.length;
  return [...arr.slice(k), ...arr.slice(0, k)];
}

let slotCounter = 0;
export const newSlotId = () => `slot_${Date.now().toString(36)}_${slotCounter++}`;

export function runningCourses(courses, years) {
  return courses.filter((course) => {
    const y = years.find((yr) => yr.year === course.year);
    return y && y.runningTerm === course.term;
  });
}

// Greedy draft: theory gets 3 periods on different days, labs and
// projects get one afternoon block. Avoids clashes for teachers, rooms
// and the section itself. Anything that cannot be placed is returned in
// `unplaced` so the admin can fit it by hand.
// Pass `onlyYear` to redraft one year while treating the other years'
// existing slots (`keep`) as fixed.
export function generateRoutines(courses, years, { onlyYear, keep } = {}) {
  const teacherBusy = new Set();
  const roomBusy = new Set();
  const routines = {};
  const unplaced = [];

  if (onlyYear && keep) {
    const byId = Object.fromEntries(courses.map((co) => [co.id, co]));
    const others = Object.fromEntries(Object.entries(keep).filter(([y]) => Number(y) !== onlyYear));
    allSlots(others, byId).forEach((s) => {
      slotPeriods(s).forEach((p) => {
        const k = `${s.day}|${p}`;
        roomBusy.add(`${s.room}|${k}`);
        s.teacherIds.forEach((t) => teacherBusy.add(`${t}|${k}`));
      });
    });
  }

  years.forEach((yr) => {
    if (onlyYear && yr.year !== onlyYear) return;
    routines[yr.year] = { A: [], B: [] };
    const list = courses.filter((co) => co.year === yr.year && co.term === yr.runningTerm);

    ['A', 'B'].forEach((section) => {
      const sectionBusy = new Set();
      list.forEach((course) => {
        const teachers = course.assign[section] || [];
        const room = course.type === 'Theory' ? theoryRoom(yr.year, section) : course.lab;
        const needed = course.type === 'Theory' ? Math.round(course.credit) : 1;
        const periods = course.type === 'Theory'
          ? rotate(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'], hash(course.code + section + 'p'))
          : ['P7'];
        const days = rotate(DAYS, hash(course.code + section));
        let placed = 0;

        for (const day of days) {
          if (placed >= needed) break;
          for (const period of periods) {
            const k = `${day}|${period}`;
            const free =
              !sectionBusy.has(k) &&
              !roomBusy.has(`${room}|${k}`) &&
              teachers.every((t) => !teacherBusy.has(`${t}|${k}`));
            if (free) {
              sectionBusy.add(k);
              roomBusy.add(`${room}|${k}`);
              teachers.forEach((t) => teacherBusy.add(`${t}|${k}`));
              const slot = { id: newSlotId(), day, period, courseId: course.id, room };
              if (course.type !== 'Theory') slot.len = 3; // the afternoon lab block, 7th–9th
              routines[yr.year][section].push(slot);
              placed += 1;
              break; // one slot per day for the same course
            }
          }
        }
        if (placed < needed) unplaced.push({ year: yr.year, section, courseId: course.id, missing: needed - placed });
      });
    });
  });

  return { routines, unplaced };
}

// Every slot across all years, flattened, with the teachers who take it.
export function allSlots(routines, coursesById) {
  const out = [];
  Object.entries(routines).forEach(([year, bySection]) => {
    Object.entries(bySection).forEach(([section, slots]) => {
      slots.forEach((slot) => {
        const course = coursesById[slot.courseId];
        out.push({
          ...slot,
          year: Number(year),
          section,
          course,
          teacherIds: slotTeacherIds(slot, course, section),
        });
      });
    });
  });
  return out;
}

// Finds teachers or rooms booked twice in the same day and period,
// across every year and section.
export function findClashes(routines, coursesById) {
  const groups = {};
  allSlots(routines, coursesById).forEach((s) => {
    slotPeriods(s).forEach((p) => {
      const k = `${s.day}|${p}`;
      (groups[k] = groups[k] || []).push(s);
    });
  });

  const clashes = [];
  const seen = new Set(); // a 3-period overlap is one clash, not three
  const real = (list) => list.filter((s, i) => !list.some((o, j) => j < i && alternates(s, o)));
  const add = (kind, who, day, period, list) => {
    const l = real(list);
    if (l.length < 2) return;
    const sig = `${kind}|${who}|${l.map((x) => `${x.year}${x.section}${x.id}`).sort().join(',')}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    clashes.push(kind === 'teacher'
      ? { id: `t|${who}|${day}|${period}`, kind, teacherId: who, day, period, slots: l }
      : { id: `r|${who}|${day}|${period}`, kind, room: who, day, period, slots: l });
  };
  Object.entries(groups).forEach(([k, slots]) => {
    if (slots.length < 2) return;
    const [day, period] = k.split('|');
    const byTeacher = {};
    const byRoom = {};
    slots.forEach((s) => {
      s.teacherIds.forEach((t) => (byTeacher[t] = byTeacher[t] || []).push(s));
      if (s.room) (byRoom[s.room] = byRoom[s.room] || []).push(s);
    });
    Object.entries(byTeacher).forEach(([teacherId, list]) => add('teacher', teacherId, day, period, list));
    Object.entries(byRoom).forEach(([room, list]) => add('room', room, day, period, list));
  });

  const dayIndex = (d) => DAYS.indexOf(d);
  const periodIndex = (p) => PERIODS.findIndex((x) => x.key === p);
  return clashes.sort((a, b) => dayIndex(a.day) - dayIndex(b.day) || periodIndex(a.period) - periodIndex(b.period));
}

// Would placing `candidate` (year, section, day, period, courseId, room)
// clash with anything already in the routine? Used by the slot editor
// to warn before saving.
export function clashesForCandidate(candidate, routines, coursesById, ignoreSlotId) {
  const course = coursesById[candidate.courseId];
  const teachers = slotTeacherIds(candidate, course, candidate.section);
  const mine = slotPeriods(candidate);
  return allSlots(routines, coursesById)
    .filter((s) => s.id !== ignoreSlotId && s.day === candidate.day && slotPeriods(s).some((p) => mine.includes(p)))
    .filter((s) => !alternates({ ...candidate, courseId: candidate.courseId }, s))
    .flatMap((s) => {
      const issues = [];
      if (s.year === candidate.year && s.section === candidate.section) {
        issues.push({ kind: 'section', slot: s });
      }
      s.teacherIds.filter((t) => teachers.includes(t)).forEach((t) => issues.push({ kind: 'teacher', teacherId: t, slot: s }));
      if (candidate.room && s.room === candidate.room) issues.push({ kind: 'room', room: s.room, slot: s });
      return issues;
    });
}

// Contact hours per week a teacher carries in the running term.
// Weekly contact hours of a teacher in the running term. With a routine,
// each class period they take counts one hour (a lab is its periods; a
// combined class the two teachers take in turns counts half to each).
// A course with no classes in the routine yet counts its credit hours.
export function teacherLoad(teacherId, running, routines, coursesById) {
  let hours = 0;
  const items = [];
  const slots = routines && coursesById ? allSlots(routines, coursesById) : [];
  running.forEach((course) => {
    const sections = ['A', 'B'].filter((s) => (course.assign[s] || []).includes(teacherId));
    if (!sections.length) return;
    items.push({ course, sections });
    const classes = slots.filter((x) => x.courseId === course.id);
    if (!classes.length) {
      hours += contactHours(course) * sections.length;
      return;
    }
    classes.forEach((x) => {
      if (x.teacherIds.includes(teacherId)) hours += slotLen(x) * (x.by === 'both' ? 0.5 : 1);
    });
  });
  return { hours: Math.round(hours * 10) / 10, items };
}

export function teacherWeek(teacherId, routines, coursesById) {
  return allSlots(routines, coursesById)
    .filter((s) => s.teacherIds.includes(teacherId))
    .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || startIndex(a) - startIndex(b));
}

// Plain-text routine for sharing through WhatsApp, email and so on.
export function routineToText(yearCfg, section, slots, coursesById, teachersById) {
  const lines = [`CSE ${yearCfg.label} (${yearCfg.batch}), Section ${section}, Term ${yearCfg.runningTerm}`, ''];
  DAYS.forEach((day) => {
    const daySlots = slots
      .filter((s) => s.day === day)
      .sort((a, b) => startIndex(a) - startIndex(b));
    lines.push(DAY_NAMES[day]);
    if (!daySlots.length) lines.push('  No classes');
    daySlots.forEach((s) => {
      const course = coursesById[s.courseId];
      const names = slotTeacherIds(s, course, section).map((t) => teachersById[t]?.name).filter(Boolean).join(', ');
      lines.push(`  ${slotTime(s)}  ${course?.code || '?'} ${course?.title || ''}${s.group && s.group !== section ? ` (${s.group}${s.alt ? `/${s.alt}` : ''})` : ''}, ${s.room}${names ? ` (${names})` : ''}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}
