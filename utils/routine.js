// routine.js — weekly class routine checks for the coordinator.
// (Rooms are left out of the routine, as in the notes.)
import { WEEKEND, WEEKDAY_NAMES, facultyById } from '../data/attendanceData';
import { groupsOverlap, periodLabel, periodsOverlap } from './attendance';

const live = (o) => o.status !== 'deleted' && !o.archived;

// Problems with one offering's routine against every other live offering of
// the same session. errors block sending to the head; warnings don't.
export function routineProblems(offering, all) {
  const errors = [];
  const warnings = [];
  const slots = offering.routine || [];
  slots.forEach((a, i) => {
    if (WEEKEND.includes(a.day)) warnings.push(`${WEEKDAY_NAMES[a.day]} is a weekend day.`);
    if (a.period + (a.length || 1) - 1 > 9) errors.push(`${WEEKDAY_NAMES[a.day]} ${periodLabel(a.period, a.length)} runs past the last period.`);
    slots.forEach((b, j) => {
      if (j <= i || a.day !== b.day || !periodsOverlap(a, b)) return;
      if (groupsOverlap(a.group, b.group)) errors.push(`${a.group} and ${b.group} of this course overlap on ${WEEKDAY_NAMES[a.day]}.`);
      else if ((offering.teacherIds || []).length === 1) warnings.push(`${a.group} and ${b.group} meet at the same time on ${WEEKDAY_NAMES[a.day]} but the course has one teacher.`);
    });
  });
  all.filter((o) => o.id !== offering.id && live(o) && o.session === offering.session).forEach((o) => {
    (o.routine || []).forEach((b) => {
      slots.forEach((a) => {
        if (a.day !== b.day || !periodsOverlap(a, b)) return;
        const when = `${WEEKDAY_NAMES[a.day]} ${periodLabel(a.period, a.length)}`;
        if (o.batchId === offering.batchId && groupsOverlap(a.group, b.group)) {
          errors.push(`${when}: ${offering.batchId} ${a.group} already has ${o.code} (${b.group}).`);
        }
        const shared = offering.teacherIds.filter((t) => o.teacherIds.includes(t));
        shared.forEach((t) => {
          const f = facultyById(t);
          warnings.push(`${when}: ${f ? f.name : 'a teacher'} also teaches ${o.code} ${b.group}.`);
        });
      });
    });
  });
  return { errors: [...new Set(errors)], warnings: [...new Set(warnings)] };
}

// Slots of a batch for the week: [{ day, items: [{ offering, slot }] }]
export function batchWeek(offerings, batchId, session) {
  return [0, 1, 2, 3, 4].map((day) => ({
    day,
    items: offerings
      .filter((o) => o.batchId === batchId && o.session === session && live(o))
      .flatMap((o) => (o.routine || []).filter((r) => r.day === day).map((slot) => ({ offering: o, slot })))
      .sort((a, b) => a.slot.period - b.slot.period || (a.slot.group < b.slot.group ? -1 : 1)),
  }));
}
