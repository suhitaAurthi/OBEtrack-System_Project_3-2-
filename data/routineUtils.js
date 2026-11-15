// routineUtils.js
// Class routine helpers: periods, a simple clash-free draft generator,
// clash detection across all years, and teacher load.
//
// A routine is stored per year and section for that year's running term:
//   routines[year][section] = [{ id, day, period, courseId, room }]
// The teacher of a slot is NOT stored on the slot; it is read from the
// course's assignment for that section, so reassigning a course updates
// the routine automatically.

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu'];
export const DAY_NAMES = {
  Sun: 'Sunday', Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday',
};

export const PERIODS = [
  { key: 'P1', label: '1st', time: '8:00 – 8:50' },
  { key: 'P2', label: '2nd', time: '8:50 – 9:40' },
  { key: 'P3', label: '3rd', time: '9:40 – 10:30' },
  { key: 'P4', label: '4th', time: '10:50 – 11:40' },
  { key: 'P5', label: '5th', time: '11:40 – 12:30' },
  { key: 'P6', label: '6th', time: '12:30 – 1:20' },
  { key: 'LAB', label: 'Lab', time: '2:30 – 5:00' },
];

export const periodByKey = Object.fromEntries(PERIODS.map((p) => [p.key, p]));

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
      const k = `${s.day}|${s.period}`;
      roomBusy.add(`${s.room}|${k}`);
      s.teacherIds.forEach((t) => teacherBusy.add(`${t}|${k}`));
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
          : ['LAB'];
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
              routines[yr.year][section].push({ id: newSlotId(), day, period, courseId: course.id, room });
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
          teacherIds: course ? course.assign[section] || [] : [],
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
    const k = `${s.day}|${s.period}`;
    (groups[k] = groups[k] || []).push(s);
  });

  const clashes = [];
  Object.entries(groups).forEach(([k, slots]) => {
    if (slots.length < 2) return;
    const [day, period] = k.split('|');
    const byTeacher = {};
    const byRoom = {};
    slots.forEach((s) => {
      s.teacherIds.forEach((t) => (byTeacher[t] = byTeacher[t] || []).push(s));
      (byRoom[s.room] = byRoom[s.room] || []).push(s);
    });
    Object.entries(byTeacher).forEach(([teacherId, list]) => {
      if (list.length > 1) clashes.push({ id: `t|${teacherId}|${k}`, kind: 'teacher', teacherId, day, period, slots: list });
    });
    Object.entries(byRoom).forEach(([room, list]) => {
      if (list.length > 1) clashes.push({ id: `r|${room}|${k}`, kind: 'room', room, day, period, slots: list });
    });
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
  const teachers = course ? course.assign[candidate.section] || [] : [];
  return allSlots(routines, coursesById)
    .filter((s) => s.id !== ignoreSlotId && s.day === candidate.day && s.period === candidate.period)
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
export function teacherLoad(teacherId, running) {
  let hours = 0;
  const items = [];
  running.forEach((course) => {
    const sections = ['A', 'B'].filter((s) => (course.assign[s] || []).includes(teacherId));
    if (sections.length) {
      hours += contactHours(course) * sections.length;
      items.push({ course, sections });
    }
  });
  return { hours, items };
}

export function teacherWeek(teacherId, routines, coursesById) {
  return allSlots(routines, coursesById)
    .filter((s) => s.teacherIds.includes(teacherId))
    .sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) ||
      PERIODS.findIndex((p) => p.key === a.period) - PERIODS.findIndex((p) => p.key === b.period));
}

// Plain-text routine for sharing through WhatsApp, email and so on.
export function routineToText(yearCfg, section, slots, coursesById, teachersById) {
  const lines = [`CSE ${yearCfg.label} (${yearCfg.batch}), Section ${section}, Term ${yearCfg.runningTerm}`, ''];
  DAYS.forEach((day) => {
    const daySlots = slots
      .filter((s) => s.day === day)
      .sort((a, b) => PERIODS.findIndex((p) => p.key === a.period) - PERIODS.findIndex((p) => p.key === b.period));
    lines.push(DAY_NAMES[day]);
    if (!daySlots.length) lines.push('  No classes');
    daySlots.forEach((s) => {
      const course = coursesById[s.courseId];
      const p = periodByKey[s.period];
      const names = (course?.assign[section] || []).map((t) => teachersById[t]?.name).filter(Boolean).join(', ');
      lines.push(`  ${p.time}  ${course?.code || '?'} ${course?.title || ''}, ${s.room}${names ? ` (${names})` : ''}`);
    });
    lines.push('');
  });
  return lines.join('\n');
}
