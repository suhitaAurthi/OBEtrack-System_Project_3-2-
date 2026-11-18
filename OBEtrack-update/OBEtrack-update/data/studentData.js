// studentData.js
// Rules and reference data for the STUDENT portal: grading, marks
// distribution, projects and teacher profile extras. Like attendanceData.js,
// every export maps to a table in README.md → "Student portal backend".
//
// Marks are entered by teachers (teacher portal → course book); students
// only ever READ the parts the teacher has published.

// Demo login for every student: username = 7-digit roll, password below.
export const STUDENT_PASSWORD = 'student123';

// ─── OBE rules ─────────────────────────────────────────────────────────────
// A student "achieves" a CO when they score at least this % of the marks
// tagged with that CO (e.g. 55% of all CO1 questions → CO1 achieved).
export const CO_PASS_PCT = 55;

// Bangladesh UGC uniform grading scale.
export const GRADE_SCALE = [
  { min: 80, grade: 'A+', gp: 4.0 },
  { min: 75, grade: 'A', gp: 3.75 },
  { min: 70, grade: 'A-', gp: 3.5 },
  { min: 65, grade: 'B+', gp: 3.25 },
  { min: 60, grade: 'B', gp: 3.0 },
  { min: 55, grade: 'B-', gp: 2.75 },
  { min: 50, grade: 'C+', gp: 2.5 },
  { min: 45, grade: 'C', gp: 2.25 },
  { min: 40, grade: 'D', gp: 2.0 },
  { min: 0, grade: 'F', gp: 0 },
];

// Qualitative bands used for project criteria (Bad / Average / Good from the
// handwritten notes; shown as Bad / Okay / Good). % ranges of each
// criterion's marks. `quick` is the mark a teacher's one-tap rating gives.
export const PERFORMANCE_BANDS = [
  { min: 75, label: 'Good', quick: 0.9 },
  { min: 50, label: 'Okay', quick: 0.65 },
  { min: 0, label: 'Bad', quick: 0.4 },
];

// Attendance % → share of the attendance component's marks.
// Admin-configurable; below 60% earns nothing (and blocks the term final).
export const ATTENDANCE_MARK_SCALE = [
  { min: 90, share: 1 },
  { min: 85, share: 0.9 },
  { min: 80, share: 0.8 },
  { min: 75, share: 0.7 },
  { min: 70, share: 0.6 },
  { min: 65, share: 0.5 },
  { min: 60, share: 0.4 },
  { min: 0, share: 0 },
];

// ─── Marks distribution per course type ───────────────────────────────────
// The department workbook's distribution (theory out of 300, sessional out
// of 100), shown here as % of the course. A course's own book can differ:
// assignment marks are taken out of the attendance & performance share.
export const ASSESSMENT_SCHEMES = {
  theory: [
    { key: 'attendance', label: 'Attendance & performance (incl. assignments)', weight: 10 },
    { key: 'ct', label: 'Class tests (equal weight unless the teacher sets weights)', weight: 20 },
    { key: 'final', label: 'Term final (Section A + B, 3 of 4 questions each)', weight: 70 },
  ],
  lab: [
    { key: 'attendance', label: 'Attendance', weight: 10 },
    { key: 'quiz', label: 'Lab quiz', weight: 20 },
    { key: 'viva', label: 'Central viva', weight: 20 },
    { key: 'labTask', label: 'Lab activities (tasks, reports, tests)', weight: 50 },
  ],
};

export const KIND_LABEL = {
  ct: 'CT',
  assign: 'Assignment',
  quiz: 'Lab quiz',
  viva: 'Central viva',
  final: 'Term final',
  labTask: 'Activity',
};

// ─── Projects ──────────────────────────────────────────────────────────────
// One project course per batch. Students are grouped into teams by serial
// (teamSize students each). Each member is marked individually per rubric
// criterion; `graded` lists the criteria marked so far this term.
// Teamwork is optional and individual (peer + supervisor rating).
export const PROJECT_COURSES = [
  {
    id: 'p1',
    code: 'CSE 3200',
    title: 'System Development Project',
    batchId: '2K22',
    teamSize: 3,
    supervisorIds: ['t2', 't3', 't1'],
    session: '2025-2026',
    graded: ['proposal', 'milestone'],
    proposalDaysAgo: 40,
    rubric: [
      { key: 'proposal', label: 'Proposal', max: 10, co: 'CO1' },
      { key: 'milestone', label: 'Milestone review', max: 20, co: 'CO2' },
      { key: 'demo', label: 'Demo', max: 20, co: 'CO3' },
      { key: 'report', label: 'Final report', max: 20, co: 'CO3' },
      { key: 'viva', label: 'Viva', max: 20, co: 'CO4' },
      { key: 'teamwork', label: 'Teamwork', max: 10, co: null, optional: true },
    ],
    // Topics are handed out round-robin by team number. Team 7 (rolls
    // 019–021) is this very app, so the demo login shows a real repo.
    topics: [
      {
        title: 'Smart Library Seat Booking',
        problem: 'Students waste time searching for free seats in the central library during exam season.',
      },
      {
        title: 'Campus Bus Live Tracker',
        problem: 'Students have no way to know where the university bus is or when it will reach their stop.',
      },
      {
        title: 'Hall Dining Token System',
        problem: 'Paper dining tokens are lost, forged and hard to account for at the end of the month.',
      },
      {
        title: 'Lab Equipment Inventory',
        problem: 'Department labs track equipment issue and return on paper, so missing items are found too late.',
      },
      {
        title: 'Alumni Mentorship Portal',
        problem: 'Current students cannot easily find alumni in their field of interest for career advice.',
      },
      {
        title: 'Bangla Handwritten Form Reader',
        problem: 'Offices retype handwritten Bangla application forms by hand, which is slow and error-prone.',
      },
      {
        title: 'OBEtrack — Outcome-Based Education Tracker',
        problem:
          'CO/PO attainment is tracked on paper and spreadsheets, so teachers and students cannot see live outcome mapping, attendance or marks.',
        github: 'https://github.com/suhitaAurthi/OBEtrack-System_Project_3-2-',
      },
      {
        title: 'Thesis Plagiarism Pre-checker',
        problem: 'Students only learn about overlap with earlier theses after submission, when it is too late to fix.',
      },
    ],
  },
  {
    id: 'p2',
    code: 'CSE 4000',
    title: 'Project / Thesis',
    batchId: '2K21',
    teamSize: 2,
    supervisorIds: ['t1', 't2', 't3'],
    session: '2025-2026',
    graded: ['proposal', 'milestone', 'demo'],
    proposalDaysAgo: 120,
    rubric: [
      { key: 'proposal', label: 'Proposal defence', max: 10, co: 'CO1' },
      { key: 'milestone', label: 'Progress seminar', max: 20, co: 'CO2' },
      { key: 'demo', label: 'Pre-defence', max: 20, co: 'CO3' },
      { key: 'report', label: 'Thesis book', max: 30, co: 'CO3' },
      { key: 'viva', label: 'Final defence', max: 20, co: 'CO4' },
      { key: 'teamwork', label: 'Teamwork', max: 10, co: null, optional: true },
    ],
    topics: [
      {
        title: 'Bengali Medical Speech Recognition',
        problem: 'General ASR models drop drug names and dosages in Bengali clinical conversations.',
      },
      {
        title: 'Federated Learning for Crop Disease Detection',
        problem: 'Farm images cannot leave local devices, yet one shared model is needed across districts.',
      },
      {
        title: 'Traffic Signal Optimization with RL',
        problem: 'Fixed-time signals in Khulna city cause long queues at peak hours.',
      },
      {
        title: 'Low-Resource Bangla Text Summarization',
        problem: 'Bangla news summarizers perform poorly because labelled data is scarce.',
      },
    ],
  },
];

export const RATING_COLOR = {
  Good: { color: '#16A34A', soft: '#DCFCE7' },
  Okay: { color: '#D97706', soft: '#FEF3C7' },
  Bad: { color: '#DC2626', soft: '#FEE2E2' },
};

// ─── Extra teacher profile details shown to students ──────────────────────
// (Phone numbers stay in the admin portal; students get email + office.)
export const FACULTY_PROFILE = {
  t1: {
    office: 'Room 305, CSE Building',
    consultation: 'Sun & Tue, 2:30–4:00 PM',
    interests: ['Computer networks', 'Artificial intelligence', 'IoT'],
  },
  t2: {
    office: 'Room 212, CSE Building',
    consultation: 'Mon & Wed, 11:00 AM–12:30 PM',
    interests: ['Operating systems', 'Distributed systems', 'Software engineering'],
  },
  t0: {
    office: 'Head\'s Office, CSE Building',
    consultation: 'Mon, 2:30–3:30 PM',
    interests: ['Mobile computing', 'Wireless networks', 'Engineering education'],
  },
  t3: {
    office: 'Room 118, CSE Building',
    consultation: 'Thu, 10:00 AM–12:00 PM',
    interests: ['Algorithms', 'Competitive programming', 'Networks lab'],
  },
};
