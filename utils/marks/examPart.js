// examPart.js — KUET: a theory course has two teachers for both sections.
// They decide who takes Part 1 and Part 2; the Part 1 teacher enters
// term-final Section A and the Part 2 teacher Section B (the server checks
// this too). → a message for the other teacher, or null when they may edit.
import { facultyById } from '../../data/attendanceData';

export function examPartOwner(offering, sheet) {
  if (!offering || offering.type !== 'theory' || (sheet !== 'secA' && sheet !== 'secB')) return null;
  if ((offering.teacherIds || []).length < 2 || !offering.parts) return null;
  return sheet === 'secA' ? offering.parts.p1 : offering.parts.p2;
}

export function examPartLock(offering, sheet, teacherId) {
  const owner = examPartOwner(offering, sheet);
  if (!owner || !teacherId || owner === teacherId) return null;
  const part = sheet === 'secA' ? 1 : 2;
  const name = facultyById(owner)?.name || 'the other teacher';
  return `Term-final Section ${sheet === 'secA' ? 'A' : 'B'} is entered by ${name}, who takes Part ${part}. You can see the marks here; change who takes which part on the course page.`;
}
