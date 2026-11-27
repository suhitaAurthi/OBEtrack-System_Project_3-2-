// Writes backend/database/seeders/demo.json from the app's own demo data, so
// the Laravel server starts with exactly what the offline app shows.
// Run from the project root:
//   npx esbuild scripts/make-backend-seed.mjs --bundle --platform=node --format=esm --outfile=.seed.mjs && node .seed.mjs
import fs from 'fs';
import { BATCHES, RETAKE_STUDENTS, SEED_COORDINATOR_ID, SEED_FACULTY, SEED_OFFERINGS, buildSeedSessions, studentName } from '../data/attendanceData';
import { getGroupRoster, getRoster } from '../utils/attendance';
import { seedDemoBooks } from '../utils/obeBook';
import { seedFeedback } from '../utils/feedback';
import { seedProjectMarks, teamsOf } from '../utils/projects';
import { PROJECT_COURSES } from '../data/studentData';
import { todayISO } from '../utils/dates';

const students = [];
BATCHES.forEach((b) => {
  for (let s = 1; s <= b.size; s += 1) {
    const roll = `${b.rollPrefix}${String(s).padStart(3, '0')}`;
    students.push({ roll, name: studentName(roll), batchId: b.id });
  }
});
Object.keys(RETAKE_STUDENTS).forEach((roll) => {
  if (!students.some((x) => x.roll === roll)) students.push({ roll, name: RETAKE_STUDENTS[roll], batchId: `2K${roll.slice(0, 2)}` });
});

const fb = seedFeedback(SEED_OFFERINGS, getRoster);
const out = {
  baseDate: todayISO(),
  batches: BATCHES,
  students,
  faculty: SEED_FACULTY,
  coordinatorId: SEED_COORDINATOR_ID,
  offerings: SEED_OFFERINGS,
  books: seedDemoBooks(SEED_OFFERINGS, getRoster),
  sessions: buildSeedSessions(getGroupRoster),
  feedback: fb.list.map(({ id, ...rest }) => rest),
  feedbackGiven: Object.keys(fb.given),
  projectCourses: PROJECT_COURSES.map((p) => ({ id: p.id, code: p.code, title: p.title, batchId: p.batchId, teamSize: p.teamSize, rubric: p.rubric })),
  projectTeams: PROJECT_COURSES.flatMap((p) => teamsOf(p).map((t) => ({ courseId: p.id, teamNo: t.teamNo, label: t.label, members: t.members.map((m) => m.roll), supervisorId: t.supervisorId, topic: t.topic.title, problem: t.topic.problem, github: t.topic.github || null }))),
  projectMarks: seedProjectMarks(),
};
const file = process.argv[2] || 'backend/database/seeders/demo.json';
fs.writeFileSync(file, JSON.stringify(out));
console.log(`wrote ${file}: ${students.length} students, ${out.offerings.length} offerings, ${Object.keys(out.books).length} books, ${out.sessions.length} class days, ${out.feedback.length} feedback, ${out.projectTeams.length} teams`);
