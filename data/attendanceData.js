// attendanceData.js
// Mock data for the TEACHER (faculty) portal and its attendance system.
// Every export here maps to a table in README.md → "Attendance backend",
// so whoever wires up Laravel only has to replace these with API calls.

import { addDays, todayISO, weekdayOf, hashString } from '../utils/dates';

// ─── Rules (admin-configurable later) ──────────────────────────────────────
export const ATTENDANCE_RULES = {
  eligiblePct: 60, // below this a student can't sit the term final
  warnPct: 65, // below this the student gets a warning notice
  lateCountsAsPresent: true,
  editWindowDays: 7, // a class day can be created/edited up to 7 days back; older ones are locked
};

// KUET class periods. Labs normally take 3 periods (7-9) but count as 1 class.
export const PERIODS = [
  { no: 1, start: '8:00', end: '8:50' },
  { no: 2, start: '8:50', end: '9:40' },
  { no: 3, start: '9:40', end: '10:30' },
  { no: 4, start: '10:50', end: '11:40' },
  { no: 5, start: '11:40', end: '12:30' },
  { no: 6, start: '12:30', end: '1:20' },
  { no: 7, start: '2:30', end: '3:20' },
  { no: 8, start: '3:20', end: '4:10' },
  { no: 9, start: '4:10', end: '5:00' },
];

// Bangladesh week: classes Sunday–Thursday, Friday + Saturday off.
export const WEEKEND = [5, 6];
export const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// ─── Batches ───────────────────────────────────────────────────────────────
// Roll = 2-digit admission year + dept code 07 (CSE) + 3-digit serial.
// Section A = serials 1-60, Section B = 61 onwards (KUET convention).
// year / term = the level-term the batch is in now (curriculum "Year-3 Term-2").
export const CURRENT_SESSION = '2025-2026';
export const SESSIONS = ['2025-2026', '2024-2025', '2023-2024'];
export const BATCHES = [
  { id: '2K21', yearLabel: '4th year', rollPrefix: '2107', size: 121, year: 4, term: 1 },
  { id: '2K22', yearLabel: '3rd year', rollPrefix: '2207', size: 120, year: 3, term: 2 },
  { id: '2K23', yearLabel: '2nd year', rollPrefix: '2307', size: 121, year: 2, term: 2 },
  { id: '2K24', yearLabel: '1st year', rollPrefix: '2407', size: 118, year: 1, term: 2 },
];

// Online, the batches come from the server with their real size.
export function setBatches(list) {
  if (Array.isArray(list) && list.length) BATCHES.splice(0, BATCHES.length, ...list);
}

export function batchById(id) {
  return BATCHES.find((b) => b.id === id);
}

// Attendance is taken per section (theory) or per lab group (lab) and then
// merged into one course record for the whole batch.
//   Section A = serials 1-60, Section B = 61 to the end of the batch
//   Lab groups: A1 = 1-30, A2 = 31-60, B1 = 61-90, B2 = 91 to the end
export const SECTION_SPLIT = 60;
export const LAB_GROUP_SIZE = 30;
export const THEORY_GROUPS = ['A', 'B'];
export const LAB_GROUPS = ['A1', 'A2', 'B1', 'B2'];

export function sectionOfSerial(serial) {
  return serial <= SECTION_SPLIT ? 'A' : 'B';
}

export function labGroupOfSerial(serial) {
  const sec = sectionOfSerial(serial);
  const within = sec === 'A' ? serial : serial - SECTION_SPLIT;
  return `${sec}${within <= LAB_GROUP_SIZE ? 1 : 2}`;
}

// Students from an older batch re-taking a course appear on that course's
// roster only (that's why a 120-student batch can show 121 in a course).
// They sit with the section/lab group their own serial falls in
// (2107088 → serial 88 → Section B, lab group B1).
export const RETAKE_STUDENTS = {
  2007033: 'Mahmudul Hasan',
  2007102: 'Sadia Afrin',
  2107088: 'Imran Hossain',
};

// Names already used elsewhere in the app (data/mockData.js STUDENTS).
const KNOWN_NAMES = {
  2207001: 'Rafiul Islam',
  2207002: 'Nusrat Jahan',
  2207003: 'Tanvir Ahmed',
  2207004: 'Farzana Akter',
  2207021: 'Zaina Sultana',
};

const FIRST = [
  'Arif', 'Nabila', 'Sakib', 'Tasnim', 'Rakib', 'Maliha', 'Fahim', 'Sumaiya',
  'Mehedi', 'Anika', 'Shuvo', 'Raisa', 'Tahmid', 'Lamia', 'Nayeem', 'Jannatul',
  'Sabbir', 'Mim', 'Asif', 'Ishrat', 'Rifat', 'Tanjila', 'Zubair', 'Afsana',
  'Hasib', 'Proma', 'Shahriar', 'Nowshin', 'Ashik', 'Sanjida', 'Fardin', 'Tamanna',
];
const LAST = [
  'Rahman', 'Hossain', 'Islam', 'Ahmed', 'Chowdhury', 'Karim', 'Sarker', 'Haque',
  'Uddin', 'Akter', 'Mia', 'Talukder', 'Biswas', 'Das', 'Saha', 'Roy', 'Mondal',
  'Sultana', 'Khan', 'Bhuiyan',
];

function generatedName(roll) {
  const h = Math.abs(hashString(String(roll)));
  return `${FIRST[h % FIRST.length]} ${LAST[Math.floor(h / 7) % LAST.length]}`;
}

// Online: the real students the server sent (roll → name, batch → rolls).
// Then no name is ever made up; a roll the server didn't send has none.
let SERVER_NAMES = null;
let SERVER_ROLLS = null;
export function setServerStudents(list) {
  if (!Array.isArray(list)) {
    SERVER_NAMES = null;
    SERVER_ROLLS = null;
    return;
  }
  SERVER_NAMES = {};
  SERVER_ROLLS = {};
  list.forEach((st) => {
    SERVER_NAMES[st.roll] = st.name;
    (SERVER_ROLLS[st.batchId] = SERVER_ROLLS[st.batchId] || []).push(st.roll);
  });
  Object.values(SERVER_ROLLS).forEach((rolls) => rolls.sort());
}

// Online: a batch's real rolls (sorted); null offline.
export function serverRolls(batchId) {
  return SERVER_ROLLS ? SERVER_ROLLS[batchId] || [] : null;
}

export function hasServerStudents() {
  return SERVER_NAMES !== null;
}

export function studentName(roll) {
  if (SERVER_NAMES) return SERVER_NAMES[roll] || '';
  return KNOWN_NAMES[roll] || RETAKE_STUDENTS[roll] || generatedName(roll);
}

// ─── Faculty ───────────────────────────────────────────────────────────────
// The head of the department is a teacher too (isHead). Teachers are added
// and removed by the head; the live list is kept by DepartmentContext, which
// writes it back here with setFaculty() so plain helpers like facultyById()
// always see the current people.
export const SEED_FACULTY = [
  { id: 't0', name: 'Prof. Dr. Anwar Hossain', designation: 'Professor & Head', email: 'head@cse.kuet.ac.bd', phone: '+8801700000100', username: 'anwar', isHead: true },
  { id: 't1', name: 'Dr. Kamrul Hasan', designation: 'Professor', email: 'kamrul@cse.kuet.ac.bd', phone: '+8801700000101', username: 'kamrul' },
  { id: 't2', name: 'Dr. Shirin Akter', designation: 'Associate Professor', email: 'shirin@cse.kuet.ac.bd', phone: '+8801700000102', username: 'shirin' },
  { id: 't3', name: 'Md. Jashim Uddin', designation: 'Lecturer', email: 'jashim@cse.kuet.ac.bd', phone: '+8801700000103', username: 'jashim' },
];
export const SEED_COORDINATOR_ID = 't2';

export const FACULTY = SEED_FACULTY.map((f) => ({ ...f }));

export function setFaculty(list) {
  FACULTY.splice(0, FACULTY.length, ...list);
}

// Demo passwords. Head and coordinator sign in with fixed ("static")
// credentials; teachers with their own username, as in KUET automation.
export const FACULTY_PASSWORD = 'teacher123';
export const ADMIN_LOGIN = { username: 'admin', password: 'admin123' };
export const COORDINATOR_LOGIN = { username: 'coordinator', password: 'coord123' };

export function facultyById(id) {
  return FACULTY.find((f) => f.id === id);
}

export function facultyByUsername(username) {
  const u = String(username || '').trim().toLowerCase();
  if (u === 'teacher') return FACULTY.find((f) => f.id === 't1') || null; // old demo hint
  return FACULTY.find((f) => f.username === u) || null;
}

export function headOfDepartment() {
  return FACULTY.find((f) => f.isHead) || null;
}

// ─── Course offerings ──────────────────────────────────────────────────────
// One offering = one course of the curriculum for one whole batch in one
// term, taught by one or more teachers (course_offerings: term + course +
// teacher). Codes and titles come from data/curriculum.js, so the CO–PO
// mapping of the approved curriculum applies to every offering.
//   courseId   curriculum entry (theory + its sessional share one workbook)
//   status     'approved' (visible to teachers and students) | 'proposed'
//              (waiting for the head) | 'changes' (head asked for edits)
//   archived   an earlier term: results stay, no attendance is taken
// Class days are created per section (theory: A, B) or lab group (A1..B2).
// routine: weekly slots → { group, day: 0-6 (Sun=0), period, length }
export const SEED_OFFERINGS = [
  {
    id: 'o1', code: 'CSE 3209', title: 'Artificial Intelligence', type: 'theory', courseId: 'CSE3209',
    batchId: '2K22', session: '2025-2026', year: 3, term: 2, extraRolls: ['2107088'], teacherIds: ['t1'], status: 'approved',
    routine: [
      { group: 'A', day: 0, period: 2, length: 1 }, { group: 'A', day: 2, period: 2, length: 1 }, { group: 'A', day: 3, period: 1, length: 1 },
      { group: 'B', day: 0, period: 4, length: 1 }, { group: 'B', day: 2, period: 4, length: 1 }, { group: 'B', day: 3, period: 3, length: 1 },
    ],
  },
  {
    id: 'o2', code: 'CSE 3210', title: 'Artificial Intelligence Laboratory', type: 'lab', courseId: 'CSE3209',
    batchId: '2K22', session: '2025-2026', year: 3, term: 2, extraRolls: ['2107088'], teacherIds: ['t1', 't3'], status: 'approved',
    routine: [
      { group: 'A1', day: 0, period: 7, length: 3 }, { group: 'A2', day: 1, period: 7, length: 3 },
      { group: 'B1', day: 2, period: 7, length: 3 }, { group: 'B2', day: 3, period: 7, length: 3 },
    ],
  },
  {
    id: 'o3', code: 'CSE 4105', title: 'Computer Networks', type: 'theory', courseId: 'CSE4105',
    batchId: '2K21', session: '2025-2026', year: 4, term: 1, extraRolls: ['2007033', '2007102'], teacherIds: ['t1'], status: 'approved',
    routine: [
      { group: 'A', day: 1, period: 3, length: 1 }, { group: 'A', day: 3, period: 4, length: 1 },
      { group: 'B', day: 1, period: 5, length: 1 }, { group: 'B', day: 3, period: 5, length: 1 },
    ],
  },
  {
    id: 'o4', code: 'CSE 3211', title: 'Compiler Design', type: 'theory', courseId: 'CSE3211',
    batchId: '2K22', session: '2025-2026', year: 3, term: 2, extraRolls: [], teacherIds: ['t2'], status: 'approved',
    routine: [
      { group: 'A', day: 0, period: 1, length: 1 }, { group: 'A', day: 1, period: 1, length: 1 }, { group: 'A', day: 4, period: 2, length: 1 },
      { group: 'B', day: 0, period: 3, length: 1 }, { group: 'B', day: 1, period: 2, length: 1 }, { group: 'B', day: 4, period: 3, length: 1 },
    ],
  },
  {
    id: 'o5', code: 'CSE 2201', title: 'Algorithm Analysis and Design', type: 'theory', courseId: 'CSE2201',
    batchId: '2K23', session: '2025-2026', year: 2, term: 2, extraRolls: [], teacherIds: ['t3'], status: 'approved',
    routine: [
      { group: 'A', day: 0, period: 5, length: 1 }, { group: 'A', day: 2, period: 4, length: 1 }, { group: 'A', day: 4, period: 4, length: 1 },
      { group: 'B', day: 0, period: 6, length: 1 }, { group: 'B', day: 2, period: 5, length: 1 }, { group: 'B', day: 4, period: 5, length: 1 },
    ],
  },
  {
    id: 'o6', code: 'CSE 3217', title: 'Mobile Computing', type: 'theory', courseId: 'CSE3217',
    batchId: '2K22', session: '2025-2026', year: 3, term: 2, extraRolls: [], teacherIds: ['t0'], status: 'approved',
    routine: [
      { group: 'A', day: 1, period: 4, length: 1 }, { group: 'A', day: 4, period: 1, length: 1 },
      { group: 'B', day: 1, period: 5, length: 1 }, { group: 'B', day: 4, period: 5, length: 1 },
    ],
  },
  // Waiting for the head's approval (made by the coordinator).
  {
    id: 'o7', code: 'CSE 3212', title: 'Compiler Design Laboratory', type: 'lab', courseId: 'CSE3211',
    batchId: '2K22', session: '2025-2026', year: 3, term: 2, extraRolls: [], teacherIds: ['t2', 't3'], status: 'proposed',
    routine: [
      { group: 'A1', day: 2, period: 7, length: 3 }, { group: 'A2', day: 3, period: 7, length: 3 },
      { group: 'B1', day: 0, period: 7, length: 3 }, { group: 'B2', day: 1, period: 7, length: 3 },
    ],
  },
  // Earlier terms: finished courses, kept for CO/PO/PEO reports.
  {
    id: 'p1', code: 'CSE 3109', title: 'Database Systems', type: 'theory', courseId: 'CSE3109',
    batchId: '2K22', session: '2025-2026', year: 3, term: 1, extraRolls: [], teacherIds: ['t1'], status: 'approved', archived: true, routine: [],
  },
  {
    id: 'p2', code: 'CSE 3110', title: 'Database Systems Laboratory', type: 'lab', courseId: 'CSE3109',
    batchId: '2K22', session: '2025-2026', year: 3, term: 1, extraRolls: [], teacherIds: ['t1', 't3'], status: 'approved', archived: true, routine: [],
  },
  {
    id: 'p3', code: 'CSE 3101', title: 'Operating System', type: 'theory', courseId: 'CSE3101',
    batchId: '2K22', session: '2025-2026', year: 3, term: 1, extraRolls: [], teacherIds: ['t2'], status: 'approved', archived: true, routine: [],
  },
  {
    id: 'p4', code: 'CSE 3209', title: 'Artificial Intelligence', type: 'theory', courseId: 'CSE3209',
    batchId: '2K21', session: '2024-2025', year: 3, term: 2, extraRolls: [], teacherIds: ['t1'], status: 'approved', archived: true, routine: [],
  },
];

export const OFFERINGS = SEED_OFFERINGS.map((o) => ({ ...o }));

export function setOfferings(list) {
  OFFERINGS.splice(0, OFFERINGS.length, ...list);
}

export function offeringById(id) {
  return OFFERINGS.find((o) => o.id === id) || null;
}

// Offerings teachers and students work with this term.
export const isLive = (o) => o.status === 'approved' && !o.archived;

export function groupsFor(offering) {
  return offering.type === 'lab' ? LAB_GROUPS : THEORY_GROUPS;
}

// ─── Seeded class days ─────────────────────────────────────────────────────
// Six weeks of past classes so percentages, warnings and the at-risk list
// have something to show. Generated relative to today so the demo never
// goes stale. A handful of students attend poorly on purpose.

const TERM_WEEKS = 6;

function attendanceRate(roll, offeringId) {
  const h = Math.abs(hashString(`${roll}|${offeringId}|rate`)) % 1000;
  if (h < 40) return 0.45 + (h / 40) * 0.2; // ~4% of students: 45–65%
  return 0.88 + ((h % 200) / 200) * 0.115; // everyone else: 88–99%
}

function seedRecords(roster, offeringId, date) {
  const rec = {};
  roster.forEach(({ roll }) => {
    const r = (Math.abs(hashString(`${roll}|${offeringId}|${date}`)) % 1000) / 1000;
    const rate = attendanceRate(roll, offeringId);
    if (r < rate) rec[roll] = r > rate - 0.03 ? 'L' : 'P';
    else rec[roll] = 'A';
  });
  return rec;
}

// getGroupRoster(offering, group) → students of one section / lab group.
export function buildSeedSessions(getGroupRoster) {
  const today = todayISO();
  const start = addDays(today, -TERM_WEEKS * 7);
  const sessions = [];

  SEED_OFFERINGS.filter(isLive).forEach((off) => {
    const lead = off.teacherIds[0];
    const counter = {};
    for (let d = start; d < today; d = addDays(d, 1)) {
      const wd = weekdayOf(d);
      off.routine
        .filter((slot) => slot.day === wd)
        .forEach((slot) => {
          counter[slot.group] = (counter[slot.group] || 0) + 1;
          const n = counter[slot.group];
          // Section B missed one class early in the term, so one merged day
          // shows only Section A — the history isn't perfect.
          if (n === 3 && (slot.group === 'B' || slot.group === 'B1')) return;
          const taker = off.teacherIds[(n + slot.period) % off.teacherIds.length] || lead;
          const roster = getGroupRoster(off, slot.group);
          sessions.push({
            id: `seed-${off.id}-${slot.group}-${d}-${slot.period}`,
            offeringId: off.id,
            group: slot.group,
            date: d,
            period: slot.period,
            length: slot.length,
            weight: off.type === 'lab' ? 1 : slot.length,
            topic: off.type === 'lab' ? `Lab ${n}` : `Lecture ${n}`,
            records: seedRecords(roster, off.id, d),
            createdBy: taker,
            takenBy: taker,
            takenAt: `${d}T${String(7 + slot.period).padStart(2, '0')}:55:00`,
          });
        });
    }
  });

  // Leave the most recent past Computer Networks Section B class un-taken so
  // "Pending attendance" has an example (class day created, never submitted).
  const ai = sessions
    .filter((s) => s.offeringId === 'o3' && s.group === 'B')
    .sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  if (ai) {
    ai.records = null;
    ai.takenBy = null;
    ai.takenAt = null;
    ai.topic = 'Congestion control';
  }

  // A scheduled make-up class for Artificial Intelligence Section A.
  for (let i = 1; i <= 7; i += 1) {
    const d = addDays(today, i);
    if (!WEEKEND.includes(weekdayOf(d))) {
      sessions.push({
        id: `seed-o1-makeup-${d}`,
        offeringId: 'o1',
        group: 'A',
        date: d,
        period: 6,
        length: 1,
        weight: 1,
        topic: 'Make-up class: A* and heuristics',
        records: null,
        createdBy: 't1',
        takenBy: null,
        takenAt: null,
      });
      break;
    }
  }

  return sessions;
}
