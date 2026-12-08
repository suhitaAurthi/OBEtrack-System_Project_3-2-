// projects.js — project / thesis courses: teams, topics, supervisors, the
// rubric marks each member gets (individually) from the supervisor, and the
// team's documents (proposal, final report) and GitHub link.
//
// Teams are formed by serial (teamSize students each). Marks live in the
// department store as marks[courseId][roll][criterionKey]; a criterion a
// supervisor hasn't marked yet is simply missing.

import { BATCHES, facultyById, studentName } from '../data/attendanceData';
import { PERFORMANCE_BANDS, PROJECT_COURSES } from '../data/studentData';
import { unit } from './obeBook';

const round1 = (n) => Math.round(n * 10) / 10;
const bandOf = (pct) => (PERFORMANCE_BANDS.find((b) => pct >= b.min) || PERFORMANCE_BANDS[PERFORMANCE_BANDS.length - 1]).label;

export function projectCourseById(id) {
  return PROJECT_COURSES.find((p) => p.id === id) || null;
}

export function projectCourseFor(student) {
  if (!student.hasBatch) return null;
  return PROJECT_COURSES.find((p) => p.batchId === student.batchId) || null;
}

// Online: the project teams as entered on the server (members, supervisor,
// topic). Offline: the demo's teams formed by serial.
let SERVER_TEAMS = null;
export function setServerTeams(list) {
  SERVER_TEAMS = Array.isArray(list) ? list : null;
}

// Every team of a project course.
export function teamsOf(course) {
  if (SERVER_TEAMS) {
    return SERVER_TEAMS.filter((t) => t.courseId === course.id).map((t) => ({
      teamNo: t.teamNo,
      label: t.label || `Team-${String(t.teamNo).padStart(2, '0')}`,
      members: t.members.map((roll) => ({ roll, name: studentName(roll) })),
      topic: { title: t.topic?.title || '', problem: t.topic?.problem || '' },
      supervisorId: t.supervisorId,
    }));
  }
  const batch = BATCHES.find((b) => b.id === course.batchId);
  const teams = [];
  for (let first = 1, idx = 0; first <= batch.size; first += course.teamSize, idx += 1) {
    const members = [];
    for (let s = first; s < first + course.teamSize && s <= batch.size; s += 1) {
      const roll = `${batch.rollPrefix}${String(s).padStart(3, '0')}`;
      members.push({ roll, name: studentName(roll) });
    }
    teams.push({
      teamNo: idx + 1,
      label: `Team-${String(idx + 1).padStart(2, '0')}`,
      members,
      topic: course.topics[idx % course.topics.length],
      supervisorId: course.supervisorIds[idx % course.supervisorIds.length],
    });
  }
  return teams;
}

export const teamKeyOf = (course, team) => `${course.id}|${team.teamNo}`;

// The documents and GitHub link of a team (info: department projectInfo).
// Latest upload of each kind first.
export function teamFiles(course, team, info) {
  const mine = (info || {})[teamKeyOf(course, team)] || {};
  const docs = mine.documents || [];
  const latest = (kind) => docs.find((d) => d.kind === kind) || null;
  return {
    github: mine.github !== undefined && mine.github !== null ? mine.github : team.topic.github || null,
    proposal: latest('proposal'),
    report: latest('report'),
    history: docs,
  };
}

export function teamsSupervisedBy(teacherId) {
  return PROJECT_COURSES.map((course) => ({ course, teams: teamsOf(course).filter((t) => t.supervisorId === teacherId) })).filter((x) => x.teams.length);
}

// One member's rubric lines from the stored marks.
export function memberCriteria(course, roll, marks) {
  const mine = ((marks || {})[course.id] || {})[roll] || {};
  return course.rubric.map((r) => {
    const obtained = mine[r.key];
    if (obtained == null) return { ...r, graded: false, obtained: null, pct: null, band: null };
    const pct = round1((obtained / r.max) * 100);
    return { ...r, graded: true, obtained, pct, band: bandOf(pct) };
  });
}

export function memberTotal(criteria) {
  const graded = criteria.filter((c) => c.graded);
  const got = graded.reduce((s, c) => s + c.obtained, 0);
  const max = graded.reduce((s, c) => s + c.max, 0);
  const pct = max ? round1((got / max) * 100) : null;
  return { obtained: round1(got), gradedMax: max, pct, band: pct == null ? null : bandOf(pct) };
}

// The signed-in student's project: topic, team, supervisor, documents and
// their OWN rubric marks (team-mates' marks are never included).
export function myProject(student, marks, info) {
  const course = projectCourseFor(student);
  if (!course) return null;
  const team = teamsOf(course).find((t) => t.members.some((m) => m.roll === student.roll));
  if (!team) return null;
  const criteria = memberCriteria(course, student.roll, marks);
  const total = memberTotal(criteria);
  const files = teamFiles(course, team, info);
  return {
    course,
    teamNo: team.teamNo,
    label: team.label,
    topic: team.topic,
    supervisor: facultyById(team.supervisorId),
    members: team.members.map((m) => ({ ...m, me: m.roll === student.roll })),
    criteria,
    ...total,
    total: course.rubric.reduce((s, c) => s + c.max, 0),
    teamKey: teamKeyOf(course, team),
    documents: [
      { key: 'proposal', label: 'Proposal report', doc: files.proposal },
      { key: 'report', label: 'Final project report', doc: files.report },
    ],
    history: files.history,
    github: files.github,
  };
}

// Demo marks for the criteria already reviewed this term (course.graded).
export function seedProjectMarks() {
  const out = {};
  PROJECT_COURSES.forEach((course) => {
    out[course.id] = {};
    teamsOf(course).forEach((team) => {
      const teamLevel = 0.5 + unit(`${course.id}|team${team.teamNo}|level`) * 0.45; // shared team quality
      team.members.forEach(({ roll }) => {
        const mine = {};
        course.rubric.forEach((r) => {
          const graded = course.graded.includes(r.key) || (r.optional && course.graded.length >= 2);
          if (!graded) return;
          const indiv = (unit(`${roll}|${course.id}|${r.key}`) - 0.5) * 0.2;
          mine[r.key] = Math.round(Math.max(0.3, Math.min(1, teamLevel + indiv)) * r.max * 2) / 2;
        });
        out[course.id][roll] = mine;
      });
    });
  });
  return out;
}
