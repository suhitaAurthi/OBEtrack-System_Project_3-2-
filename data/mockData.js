// mockData.js
// All data here is hardcoded for now. Replace with API calls once the
// Laravel + MySQL backend is wired up. Shapes are kept close to what the
// tables will look like (teachers, courses, course_teacher, duties,
// routine_slots, notices) so swapping in real data is mostly a fetch.

export const DEPARTMENT = {
  name: 'Department of Computer Science and Engineering',
  short: 'CSE',
  university: 'KUET',
  session: '2025-2026',
  // The head of department is also a teacher in the list below.
  headId: 't5',
};

export const SESSIONS = ['2022-2023', '2023-2024', '2024-2025', '2025-2026'];

export const TERMS = [
  'Term-1', 'Term-2', 'Term-3', 'Term-4',
  'Term-5', 'Term-6', 'Term-7', 'Term-8',
];

// The four years the department head looks after. `runningTerm` is the
// term currently being taught for that batch.
export const YEARS = [
  { year: 1, label: '1st Year', batch: '2K25', students: { A: 60, B: 60 }, runningTerm: 1 },
  { year: 2, label: '2nd Year', batch: '2K24', students: { A: 60, B: 58 }, runningTerm: 1 },
  { year: 3, label: '3rd Year', batch: '2K23', students: { A: 59, B: 60 }, runningTerm: 1 },
  { year: 4, label: '4th Year', batch: '2K22', students: { A: 57, B: 58 }, runningTerm: 1 },
];

export const SECTIONS = ['A', 'B'];

export const DESIGNATIONS = [
  'Professor',
  'Associate Professor',
  'Assistant Professor',
  'Lecturer',
];

// Phone numbers are placeholders; replace them with real ones.
export const INITIAL_TEACHERS = [
  { id: 't1', name: 'Dr. Kamrul Hasan', designation: 'Professor', email: 'kamrul@cse.kuet.ac.bd', phone: '01711-000101', status: 'active' },
  { id: 't2', name: 'Dr. Shirin Akter', designation: 'Professor', email: 'shirin@cse.kuet.ac.bd', phone: '01711-000102', status: 'active' },
  { id: 't3', name: 'Md. Jashim Uddin', designation: 'Associate Professor', email: 'jashim@cse.kuet.ac.bd', phone: '01711-000103', status: 'active' },
  { id: 't4', name: 'Dr. Farhana Rahman', designation: 'Associate Professor', email: 'farhana@cse.kuet.ac.bd', phone: '01711-000104', status: 'active' },
  { id: 't5', name: 'Prof. Dr. Anwar Hossain', designation: 'Professor', email: 'head@cse.kuet.ac.bd', phone: '01711-000105', status: 'active' },
  { id: 't6', name: 'Nasima Begum', designation: 'Assistant Professor', email: 'nasima@cse.kuet.ac.bd', phone: '01711-000106', status: 'active' },
  { id: 't7', name: 'Sadia Islam', designation: 'Assistant Professor', email: 'sadia@cse.kuet.ac.bd', phone: '01711-000107', status: 'active' },
  { id: 't8', name: 'Md. Arifur Rahman', designation: 'Assistant Professor', email: 'arif@cse.kuet.ac.bd', phone: '01711-000108', status: 'active' },
  { id: 't9', name: 'Tanzila Haque', designation: 'Lecturer', email: 'tanzila@cse.kuet.ac.bd', phone: '01711-000109', status: 'active' },
  { id: 't10', name: 'Rakibul Hasan', designation: 'Lecturer', email: 'rakib@cse.kuet.ac.bd', phone: '01711-000110', status: 'active' },
  { id: 't11', name: 'Sumaiya Chowdhury', designation: 'Lecturer', email: 'sumaiya@cse.kuet.ac.bd', phone: '01711-000111', status: 'leave' },
  { id: 't12', name: 'Md. Imran Hossain', designation: 'Lecturer', email: 'imran@cse.kuet.ac.bd', phone: '01711-000112', status: 'active' },
];

// type: Theory | Lab | Project (decided at course-offering setup).
// assign: teacher ids per section. Labs are often co-taught, so each
// section can hold more than one teacher.
// lab: the room a lab/project course runs in.
const c = (id, code, title, year, term, courseType, credit, assign = { A: [], B: [] }, lab) => ({
  id, code, title, year, term, type: courseType, credit, assign, lab,
});

export const INITIAL_COURSES = [
  // 1st year
  c('c101', 'CSE 1101', 'Structured Programming', 1, 1, 'Theory', 3, { A: ['t6'], B: ['t6'] }),
  c('c102', 'CSE 1102', 'Structured Programming Lab', 1, 1, 'Lab', 1.5, { A: ['t6', 't9'], B: ['t9', 't12'] }, 'Software Lab 1'),
  c('c103', 'CSE 1103', 'Discrete Mathematics', 1, 1, 'Theory', 3, { A: ['t3'], B: [] }),
  c('c104', 'CSE 1104', 'Computer Fundamentals Lab', 1, 1, 'Lab', 0.75, { A: ['t10'], B: ['t10'] }, 'Hardware Lab'),
  c('c121', 'CSE 1201', 'Object Oriented Programming', 1, 2, 'Theory', 3),
  c('c122', 'CSE 1202', 'Object Oriented Programming Lab', 1, 2, 'Lab', 1.5, { A: [], B: [] }, 'Software Lab 1'),
  c('c123', 'CSE 1203', 'Digital Logic Design', 1, 2, 'Theory', 3),
  c('c124', 'CSE 1204', 'Digital Logic Design Lab', 1, 2, 'Lab', 0.75, { A: [], B: [] }, 'Hardware Lab'),

  // 2nd year
  c('c201', 'CSE 2101', 'Data Structures', 2, 1, 'Theory', 3, { A: ['t8'], B: ['t8'] }),
  c('c202', 'CSE 2102', 'Data Structures Lab', 2, 1, 'Lab', 1.5, { A: ['t8', 't10'], B: ['t12'] }, 'Software Lab 2'),
  c('c203', 'CSE 2103', 'Computer Architecture', 2, 1, 'Theory', 3, { A: ['t4'], B: ['t4'] }),
  c('c205', 'CSE 2105', 'Numerical Methods', 2, 1, 'Theory', 3, { A: ['t11'], B: ['t11'] }),
  c('c221', 'CSE 2201', 'Algorithm Design and Analysis', 2, 2, 'Theory', 3, { A: ['t2'], B: [] }),
  c('c222', 'CSE 2202', 'Algorithms Lab', 2, 2, 'Lab', 1.5, { A: [], B: [] }, 'Software Lab 2'),
  c('c223', 'CSE 2203', 'Theory of Computation', 2, 2, 'Theory', 3),

  // 3rd year
  c('c301', 'CSE 3109', 'Database Systems', 3, 1, 'Theory', 3, { A: ['t1'], B: ['t1'] }),
  c('c302', 'CSE 3110', 'Database Systems Lab', 3, 1, 'Lab', 1.5, { A: ['t1', 't9'], B: ['t7'] }, 'Software Lab 1'),
  c('c303', 'CSE 3111', 'Software Engineering', 3, 1, 'Theory', 3),
  c('c304', 'CSE 3120', 'Information Systems Design Project', 3, 1, 'Project', 1.5, { A: ['t2'], B: ['t2'] }, 'Project Lab'),
  c('c321', 'CSE 3201', 'Operating Systems', 3, 2, 'Theory', 3, { A: ['t3'], B: ['t3'] }),
  c('c322', 'CSE 3202', 'Operating Systems Lab', 3, 2, 'Lab', 1.5, { A: [], B: [] }, 'Software Lab 2'),
  c('c323', 'CSE 3203', 'Computer Networks', 3, 2, 'Theory', 3),
  c('c324', 'CSE 3204', 'Computer Networks Lab', 3, 2, 'Lab', 1.5, { A: [], B: [] }, 'Network Lab'),

  // 4th year
  c('c401', 'CSE 4101', 'Artificial Intelligence', 4, 1, 'Theory', 3, { A: ['t5'], B: ['t5'] }),
  c('c402', 'CSE 4102', 'Artificial Intelligence Lab', 4, 1, 'Lab', 1.5, { A: ['t5', 't7'], B: ['t7'] }, 'AI Lab'),
  c('c403', 'CSE 4103', 'Compiler Design', 4, 1, 'Theory', 3, { A: ['t4'], B: ['t3'] }),
  c('c404', 'CSE 4100', 'Project and Thesis I', 4, 1, 'Project', 2, { A: ['t1', 't5'], B: ['t2', 't4'] }, 'Project Lab'),
  c('c421', 'CSE 4201', 'Machine Learning', 4, 2, 'Theory', 3),
  c('c422', 'CSE 4202', 'Machine Learning Lab', 4, 2, 'Lab', 1.5, { A: [], B: [] }, 'AI Lab'),
  c('c423', 'CSE 4203', 'Computer Security', 4, 2, 'Theory', 3),
  c('c424', 'CSE 4200', 'Project and Thesis II', 4, 2, 'Project', 4, { A: [], B: [] }, 'Project Lab'),
];

export const ROOMS = [
  'Room 101', 'Room 102', 'Room 201', 'Room 202',
  'Room 301', 'Room 302', 'Room 401', 'Room 402',
  'Software Lab 1', 'Software Lab 2', 'Hardware Lab',
  'Network Lab', 'AI Lab', 'Project Lab',
];

// Non-teaching responsibilities the department head hands out.
// scope says which batch/lab/area the duty covers.
export const DUTY_TYPES = [
  { key: 'advisor', label: 'Batch advisor', scopes: 'years' },
  { key: 'exam', label: 'Exam committee chair', scopes: 'years' },
  { key: 'examMember', label: 'Exam committee member', scopes: 'years' },
  { key: 'obe', label: 'OBE coordinator', scopes: 'department' },
  { key: 'routine', label: 'Course and routine coordinator', scopes: 'department' },
  { key: 'labIncharge', label: 'Lab in-charge', scopes: 'labs' },
  { key: 'moderator', label: 'Question moderator', scopes: 'years' },
  { key: 'welfare', label: 'Student welfare advisor', scopes: 'department' },
];

export const LABS = ['Software Lab 1', 'Software Lab 2', 'Hardware Lab', 'Network Lab', 'AI Lab', 'Project Lab'];

export const INITIAL_DUTIES = [
  { id: 'd1', type: 'advisor', scope: '1st Year', teacherId: 't9' },
  { id: 'd2', type: 'advisor', scope: '2nd Year', teacherId: 't8' },
  { id: 'd3', type: 'advisor', scope: '3rd Year', teacherId: 't7' },
  { id: 'd4', type: 'advisor', scope: '4th Year', teacherId: 't4' },
  { id: 'd5', type: 'exam', scope: '1st Year', teacherId: 't3' },
  { id: 'd6', type: 'exam', scope: '2nd Year', teacherId: 't2' },
  { id: 'd7', type: 'exam', scope: '3rd Year', teacherId: 't5' },
  { id: 'd8', type: 'exam', scope: '4th Year', teacherId: null },
  { id: 'd9', type: 'obe', scope: 'Department', teacherId: 't1' },
  { id: 'd10', type: 'routine', scope: 'Department', teacherId: 't6' },
  { id: 'd11', type: 'labIncharge', scope: 'Software Lab 1', teacherId: 't9' },
  { id: 'd12', type: 'labIncharge', scope: 'Software Lab 2', teacherId: 't10' },
  { id: 'd13', type: 'labIncharge', scope: 'Network Lab', teacherId: null },
  { id: 'd14', type: 'labIncharge', scope: 'AI Lab', teacherId: 't7' },
];

// OBE paperwork each course must finish in a term. Teachers complete
// most of these from their portal; the department head approves the
// CO-PO mapping.
export const OBE_CHECKLIST = [
  { key: 'outline', label: 'Course outline and COs published' },
  { key: 'mapping', label: 'CO-PO mapping approved', adminAction: true },
  { key: 'plan', label: 'Assessment plan set' },
  { key: 'marks', label: 'Marks entered with CO tags' },
  { key: 'scripts', label: 'Answer scripts uploaded' },
  { key: 'feedback', label: 'Student feedback collected' },
  { key: 'report', label: 'Course-end report submitted' },
];

export function readinessOf(checklist, courseId) {
  const items = checklist[courseId] || {};
  const done = OBE_CHECKLIST.filter((i) => items[i.key]).length;
  return { done, total: OBE_CHECKLIST.length, pct: Math.round((done / OBE_CHECKLIST.length) * 100) };
}

export const DEFAULT_SETTINGS = {
  coPassMark: 55, // % a student needs in a CO's questions to achieve it
  attainmentTarget: 60, // % of students who should achieve each CO
  attendanceEligibility: 60, // % needed to sit the term final
  attendanceWarning: 65, // students below this are notified
  maxTeacherLoad: 12, // contact hours per week
};

export const INITIAL_NOTICES = [
  {
    id: 'n1',
    title: 'CO-PO mappings due',
    body: 'Course teachers of the running term, please submit CO-PO mappings from the teacher portal by 5 November.',
    audience: 'All teachers',
    date: '2026-10-25',
    pinned: true,
  },
  {
    id: 'n2',
    title: 'Class test week',
    body: 'Class test 2 for all years runs from 9 to 13 November. Check your routine for slots.',
    audience: 'All students',
    date: '2026-10-22',
    pinned: false,
  },
];

export const STUDENTS = [
  { id: 's1', roll: '2207001', name: 'Rafiul Islam' },
  { id: 's2', roll: '2207002', name: 'Nusrat Jahan' },
  { id: 's3', roll: '2207003', name: 'Tanvir Ahmed' },
  { id: 's4', roll: '2207004', name: 'Farzana Akter' },
  { id: 's5', roll: '2207021', name: 'Zaina Sultana' },
];

export const CO_LABELS = ['CO1', 'CO2', 'CO3', 'CO4'];
export const PO_LABELS = ['PO(a)', 'PO(b)', 'PO(c)', 'PO(d)', 'PO(e)'];
export const PEO_LABELS = ['PEO1', 'PEO2', 'PEO3'];

// Deterministic pseudo-random number so the same input always gives the
// same placeholder value instead of jumping around on every render.
export function seededPercent(seedString, min = 40, max = 95) {
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash << 5) - hash + seedString.charCodeAt(i);
    hash |= 0;
  }
  // Mix the bits so seeds that differ only in the last character
  // (CO1, CO2, ...) still give clearly different values.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b);
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35);
  hash ^= hash >>> 16;
  const normalized = ((hash >>> 0) % 1000) / 1000; // 0..1
  return Math.round(min + normalized * (max - min));
}

// Returns { labels, values } for whichever attainment type is asked for.
export function getAttainmentData({ type, session, term, studentId, courseId }) {
  const labelSets = { CO: CO_LABELS, PO: PO_LABELS, PEO: PEO_LABELS };
  const labels = labelSets[type];
  const seedBase = `${session}-${term}-${studentId || 'all'}-${courseId || 'all'}-${type}`;
  const values = labels.map((label) => seededPercent(seedBase + label));
  return { labels, values };
}

// Placeholder OBE progress for each running course, so the readiness
// tracker has something to show before the teacher portal feeds it.
export function initialChecklist(courses) {
  const out = {};
  courses.forEach((course) => {
    const done = Math.round(seededPercent(course.code + 'obe', 0, 5));
    out[course.id] = {};
    OBE_CHECKLIST.forEach((item, i) => {
      out[course.id][item.key] = i < done;
    });
  });
  return out;
}
