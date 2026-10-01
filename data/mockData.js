// mockData.js
// All data here is hardcoded for now. Replace with API calls once the
// Laravel + MySQL backend is wired up.

export const SESSIONS = ['2022-2023', '2023-2024', '2024-2025', '2025-2026'];

export const TERMS = [
  'Term-1', 'Term-2', 'Term-3', 'Term-4',
  'Term-5', 'Term-6', 'Term-7', 'Term-8',
];

export const COURSES = [
  { id: 'c1', code: 'CSE 3110', title: 'Database Systems' },
  { id: 'c2', code: 'CSE 3120', title: 'Information Systems Design' },
  { id: 'c3', code: 'CSE 3220', title: 'Computer Networks' },
  { id: 'c4', code: 'CSE 3230', title: 'Operating Systems' },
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

export const INITIAL_TEACHERS = [
  { id: 't1', name: 'Dr. Kamrul Hasan', email: 'kamrul@cse.kuet.ac.bd', assignedCourses: ['CSE 3110'] },
  { id: 't2', name: 'Dr. Shirin Akter', email: 'shirin@cse.kuet.ac.bd', assignedCourses: ['CSE 3120'] },
  { id: 't3', name: 'Md. Jashim Uddin', email: 'jashim@cse.kuet.ac.bd', assignedCourses: [] },
];

// Deterministic pseudo-random % generator so the same selection always
// produces the same chart instead of jumping around on every render.
function seededPercent(seedString, min = 40, max = 95) {
  let hash = 0;
  for (let i = 0; i < seedString.length; i++) {
    hash = (hash << 5) - hash + seedString.charCodeAt(i);
    hash |= 0;
  }
  const normalized = Math.abs(hash % 1000) / 1000; // 0..1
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
