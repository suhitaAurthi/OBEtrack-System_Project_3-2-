# OBEtrack System Project

This is our system project for tracking parameters of outcome-based education (OBE).

# OBEtrack app (React Native / Expo)

<<<<<<< HEAD
Head (admin) and coordinator portals. All data in `data/mockData.js` is
hardcoded and every change lives in memory (`context/AdminContext.js`), so it
resets when the app reloads. Swap the initial state and each action for
Laravel API calls once the backend is ready.

## Who does what

The **course and routine coordinator** (a teacher holding that duty) sets up
course assignments, duties and class routines. The **head of department**
approves them. Nothing the coordinator changes reaches teachers or students
until the head approves it.

1. The coordinator edits a working copy. Each difference from the approved
   version is one change (a course's teachers, one duty, or one class slot).
2. The coordinator sends the changes to the head from their Home tab.
3. The head approves each change (or all at once), or sends it back with a
   note. Sending back undoes the change in the coordinator's copy and puts the
   note in their inbox.
4. The head can also leave a suggestion on any course, duty, routine cell or
   teacher, or a general one. It shows up in the coordinator's inbox and on
   the item itself until the coordinator marks it done.

The head chooses who the coordinator is (Teachers → Duties → Course and
routine coordinator). That applies right away, and the coordinator can see
it but not change it.

The head does not edit assignments, other duties or routines directly. The head
does add and remove teachers, mark them on leave, edit their details,
approve CO-PO mappings, post notices and set OBE targets.

Both the head and the coordinator also teach, so their Home tab shows their
own classes and an **Open teacher portal** button. That button opens a
placeholder screen (`screens/TeacherPortalScreen.js`, route `TeacherPortal`)
until the teacher portal is merged in; replace that screen in `App.js`.

## Head (admin) portal

- **Home**: changes waiting for approval, "Suggest to coordinator" and your
  notes, what needs attention (sections without a teacher, routine clashes,
  teachers on leave who still have courses, overloaded teachers, vacant
  duties, CO-PO mappings waiting for approval), a summary of each year, my
  teaching, quick actions and the latest changes (with who made them).
- **Approvals** (from Home): every change the coordinator sent, grouped by
  area, with Approve, Send back and Approve all; plus your notes and whether
  the coordinator has done them.
- **Courses**: approved teachers per course and section. Courses with a
  proposed change are marked; tap one to approve, send back or suggest.
- **Teachers**: list with weekly load and a call button on each row; add
  teachers. Each profile has Call, SMS and Edit (name, email, mobile number,
  designation), on-leave status, load, courses, duties, weekly classes,
  changes waiting for approval that involve the teacher, and Suggest a change.
  The **Duties** view shows approved duties; tap one to review or suggest.
- **Routine**: the approved routine of all four years ("One year, full week"
  or "All years, one day"). Cells with a proposed change have an amber dot;
  tap any cell to see the approved class, approve or send back the proposal,
  or suggest a change. Share a routine as text.
- **OBE**: course readiness checklist (the head approves CO-PO mappings,
  reminds teachers) and attainment charts.
- **Notices**, **OBE and workload targets**, **Activity log**.

## Coordinator portal

- **Home**: inbox of suggestions and send-backs from the head (open the item
  or mark done), changes not sent yet (discard or send), changes waiting for
  approval, problems to fix in the working copy, and my teaching.
- **Courses**: assign teachers per course and section, running or next term.
- **Routine**: add, move or clear classes, redraft a year automatically,
  with clash checks across all years.
- **Duties**: give, change, add or delete duties.

Phone numbers in `data/mockData.js` are placeholders; replace them with
real ones before tapping Call.

## Demo logins
- **Head**: role Head, `admin` / `admin123`
- **Coordinator**: role Coordinator, `coordinator` / `coord123`
- **Teacher**: role Teacher, `teacher` / `teacher123` (opens the teacher
  portal placeholder)

Data is shared while the app is open, so you can sign in as the coordinator,
send changes, log out and sign in as the head to approve them.
=======
Four portals in one app: **Admin** (head of the department), **Coordinator**
(course & routine coordinator), **Teacher** and **Student**. All four use one
look — the admin portal's — from `theme.js` + `components/ui.js`.

The teacher portal is built around the department's **CO-PO_Attainment.xlsx**
workbook: every course of every term has a "course book" with the same sheets
(CT, Attn_Assign, SectionA, SectionB, LabActivity, COPOMap), the same
calculation (`utils/obe.js`), and it downloads as that very workbook with the
teacher's data filled in. CO statements, Bloom's levels and the CO→PO map of
every course come from the OBE curriculum (`data/curriculum.js`, generated
from *OBE_Curriculum_UG.pdf*); PO→PEO follows the curriculum's Section 13.

Data is kept on the device (AsyncStorage) until the Laravel API exists.

## Demo logins
| Role | Username | Password |
|---|---|---|
| Admin (head) | `admin` | `admin123` |
| Coordinator | `coordinator` | `coord123` (static login; acts for the teacher the head picked) |
| Teacher | `kamrul`, `shirin`, `jashim`, `anwar` (head) | `teacher123` |
| Student | 7-digit roll, e.g. `2207021` | `student123` |

Student rolls to try: `2207021` (3rd year, project team 7), `2207029` (low
attendance), `2107088` (4th year re-taking CSE 3209), `2407118` (no courses).
>>>>>>> 0762fc6 (added backend portions)

## Prerequisites

- Node.js 18+ and npm installed
- An Android phone with the **Expo Go** app installed (from Play Store) —
  easiest way to run this with no native build setup — OR Android Studio
  with an emulator set up
- Phone and computer on the same Wi-Fi network (for Expo Go)

## Setup

```bash
# 1. Create the project folder and copy these files into it
#    (App.js, package.json, /screens, /data should all be at the root)
cd obe-admin-app

# 2. Install dependencies
npm install

# 3. Install Expo CLI if you don't have it (one-time, global)
npm install -g expo-cli
```

## Run on Android

### Option A — Expo Go (fastest, no Android Studio needed)

```bash
npx expo start
```

This opens a QR code in your terminal / browser. Open the **Expo Go** app
on your Android phone and scan the QR code — the app loads directly on
your device.

### Option B — Android emulator or a plugged-in device via ADB

```bash
npx expo start --android
```

This requires Android Studio's emulator running (or a device connected
with USB debugging enabled) — Expo will build and launch it there
automatically.

### Option C — a real installable APK (dev/testing build)

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

This produces a downloadable `.apk` link once the cloud build finishes —
useful for sharing the app with teammates without them needing Expo Go.

## Project structure

```
<<<<<<< HEAD
obe-admin-app/
├── App.js                       # navigation root (Login -> head, coordinator or teacher portal)
├── theme.js                     # colours, type sizes, spacing
├── components/
│   ├── Icon.js                  # small SVG icon set (uses react-native-svg)
│   ├── ui.js                    # shared buttons, rows, chips, sheets, inputs
│   ├── AssignSheets.js          # course-teacher, teacher-course, duty pickers
│   ├── Review.js                # review sheet, change cards, head notes, call/SMS
│   ├── DutiesView.js            # duties list (edit or review) + add duty sheet
│   └── MyTeaching.js            # own classes + Open teacher portal
├── context/
│   ├── AdminContext.js          # shared store + per-portal view (head / coordinator)
│   └── TeachersContext.js       # old import path, re-exports AdminContext
├── data/
│   ├── mockData.js              # years, teachers, courses, duties, notices, OBE checklist
│   ├── routineUtils.js          # periods, draft generator, clash checks, teacher load
│   └── changes.js               # working copy vs approved: diff, apply, describe
└── screens/
    ├── LoginScreen.js           # role selector + hardcoded credential check
    ├── TeacherPortalScreen.js   # placeholder until the teacher portal is merged
    ├── AdminDashboardScreen.js  # head: tabs Home, Courses, Teachers, Routine, OBE
    ├── coordinator/
    │   ├── CoordinatorDashboardScreen.js  # tabs Home, Courses, Routine, Duties
    │   └── CoordinatorHomeScreen.js
    ├── AssignCoursesScreen.js   # Courses tab
    ├── ManageTeachersScreen.js  # Teachers tab (teachers + duties)
    ├── PerformanceScreen.js     # OBE tab (readiness + attainment)
    └── admin/
        ├── HomeScreen.js
        ├── ApprovalsScreen.js
        ├── DutiesScreen.js
        ├── RoutineScreen.js
        ├── TeacherDetailScreen.js
        ├── NoticesScreen.js
        ├── ActivityScreen.js
        └── SettingsScreen.js
```

## Tables the backend will need

`teachers` (with phone), `courses` (year, term, type, credit, lab room),
`course_teacher` (course_id, teacher_id, section), `duties`
(type, scope, teacher_id), `routine_slots` (year, section, day, period,
course_id, room), `obe_checklist` (course_id, item, done),
`notices`, `settings`, `activity_log` (with actor).

For the approval flow, either keep a `status` (approved / draft) column on
`course_teacher`, `duties` and `routine_slots`, or keep a separate
`change_requests` table (type, target, before, after, status, sent_at,
reviewed_at). Head notes go in `suggestions` (target, text, kind
suggestion / returned, status open / done).

## Next steps (not done yet)
- Replace hardcoded login with a real auth API (Laravel Sanctum)
- Replace `getAttainmentData()` with a real endpoint once marks/attendance
  are stored in MySQL
- Persist teachers, assignments, duties, routines, notices and settings to
  the backend instead of local React state
- Let teachers tick off their OBE checklist items from the teacher portal
- Build out Student and Teacher portals
=======
App.js                         navigation root: Login → Admin | Coordinator | Teacher | Student
theme.js                       colours, radius, spacing (the admin look)
components/
  ui.js                        shared kit: Screen, Card, Button, Select, MarkInput, Chip, Notice …
  Charts.js                    CO / PO / PEO bar chart (tap a bar for details)
  teacher/MiniCalendar.js      month calendar
  student/ui.js                avatar, Best/Average/Worst tiles
context/
  DepartmentContext.js         teachers, coordinator, offerings + approval, course books,
                               feedback, project marks (saved on the device)
  AttendanceContext.js         class days, sheets, drafts, warnings (saved on the device)
  StudentContext.js            signed-in student + results from published marks
data/
  curriculum.js                GENERATED from the curriculum PDF: COs, CO→PO, taxonomy, PO→PEO
  workbookTemplate.js          GENERATED: the department workbook (base64) used for export
  attendanceData.js            batches, faculty, course offerings, routines, attendance rules
  studentData.js               grading, marks distribution, projects
utils/
  obe.js                       the workbook's calculation (CT, Attn_Assign, SectionA/B,
                               LabActivity, COCalc, COAttainment, POCalc, POCalcMax, Charts)
  obeBook.js                   course books: create from curriculum, publish, marked-so-far,
                               CO/PO/PEO series per course and per student
  workbook.js                  course book ⇄ CO-PO_Attainment.xlsx (export + import)
  zip.js, xlsxLite.js          small .xlsx reader/writer (only input cells are touched)
  reports.js                   per student/course/batch views + Excel report
  routine.js                   routine clash checks
  projects.js, feedback.js     project teams + rubric marks; anonymous feedback
  attendance.js, results.js    attendance maths; a student's results
  files.js, storage.js         download/share/pick files; on-device storage
screens/
  LoginScreen.js
  AdminDashboardScreen.js      head: Teachers · Courses (approvals) · Performance · Feedback
  ManageTeachersScreen.js      add/remove teachers, pick coordinator, call
  admin/ApprovalsScreen.js     approve / send back course offerings
  coordinator/                 Allocation · OfferingEditor (teachers, retakes, routine)
  shared/                      PerformanceScreen (reports), RoutineScreen, FeedbackScreen
  teacher/
    TeacherPortal.js           Today · My Courses · Profile
    CourseHomeScreen.js        one course: attendance, profile, assessments, performance
    CourseProfileScreen.js     COs, taxonomy, CO–PO map (from curriculum), threshold
    AssessmentScreen.js        set up CTs / assignments / term final / lab activities
    MarksEntryScreen.js        list or one-by-one marks entry with roll picker
    AttainmentScreen.js        CO/PO/PEO graphs, students, Excel download / import
    StudentOBEScreen.js        one student's CO/PO/PEO graph
    ProjectMarkingScreen.js    supervisor rubric marks (Bad / Okay / Good)
    … attendance screens (unchanged flow)
  student/                     Home · Courses · Project · Teachers · Profile · Feedback
```

## Roles

**Head (Admin)** adds/removes teachers (a removed teacher's courses go back to
the coordinator), picks the coordinator, calls a teacher, approves or sends
back course offerings, sees CO/PO/PEO reports and student feedback, and opens
their own classes with **My classes** (the head teaches too).

**Coordinator** offers each batch the courses of its curriculum level-term
(missing ones are listed), assigns teachers and retake students, and builds
the weekly routine (no rooms). Clashes are blocked (same batch/section at the
same time); teacher overlaps are warned. Everything goes to the head; only
approved offerings reach teachers and students.

**Teacher** — see below. **Student** sees only published marks and can rate
each teacher of a course once (anonymous).

## Teacher portal: the CO-PO workbook for any course of any term

Open a course → **Marks & OBE**:

| In the app | Workbook sheet |
|---|---|
| Course profile & CO–PO map | CourseProfile, COPOMap (+ COAttainment!K3 threshold) |
| Class tests: CT 1–3, Q1–Q3, marks + CO per question, weights | CT |
| Assignments (out of 30) + attendance & performance (30 − assignments) | Attn_Assign |
| Term final Section A / B: 4 questions × (a)–(d), 35 each, any 3 | SectionA, SectionB |
| Lab activities 1–5 (named), attendance, quiz, viva, other | LabActivity |
| Performance: CO / PO / PEO, per student | COCalc, COAttainment, POCalc, POCalcMax, Charts |

- A theory course and its sessional share **one** book, as they share one
  workbook (CSE 3209 + CSE 3210).
- For every question the teacher enters the marks and taps its CO — that is
  the whole CO mapping. Sub-questions can be added on the term final.
- Marks entry: **List** (rows like the sheet) or **One by one** (roll
  dropdown, previous/next, every question of a script). A mark above what the
  question carries is refused, as the workbook's validation does. Students
  below 60% attendance are left off the term-final list unless included.
- *Fill from register* turns attendance % into attendance marks.
- **Publish** per test: students only ever see published parts.
- **Performance**: choose CO / PO / PEO graph from the dropdown; *Marked so
  far* leaves out tests that are set but not yet marked, *Whole course* is
  exactly the workbook. Each student has their own graph.
- **Download Excel**: the department workbook with the course filled in
  (CourseProfile, every allocation, weight and mark); its own formulas
  calculate everything when opened. **Import Excel** reads a filled workbook
  back (unknown rolls are skipped).
- Project supervisors mark each member on the rubric (Bad/Okay/Good shortcut
  or exact marks).

### How the numbers were checked
`utils/obe.js` was compared with the workbook itself: random courses (40–125
students, 3–6 COs, theory-only, lab-only, students answering 0–3 questions)
were exported by the app, recalculated in LibreOffice and every CO/PO figure
compared. They agree, except where the workbook has a slip and the app does
what the sheet intends:
- CO6 is left out of the CT / assignment / section column totals (no theory or
  lab course in the curriculum has 6 COs, so this never shows in practice);
- a student who answers only 2 of 4 final questions gets the wrong complement
  questions (LOOKUP over an unsorted list);
- the 125th student row of COCalc / COCalc_LabUnnorm points at the wrong cell;
- class averages are taken over all 125 rows (empty ones count as 0);
- Charts!N6:N7 show the Theory+Lab PO1 for the unnormed / equal-weight rows;
- a lab-only course gives 0 in the workbook's Theory+Lab blocks (#DIV/0!
  hidden by IFERROR) — the app shows the Lab block for such courses.

## Attendance (teacher portal)

A teacher sees only the approved course offerings assigned to them.

**Course offering** = one course for one whole batch, taught by one or
more teachers. Its roster is the batch's real roll range plus any retake
students (2K22's Computer Networks: 120 + 1 retake = 121; 2K21's AI: 123).

**Section-wise attendance, merged per course**
- Theory class days are taken per section: **Section A** = rolls 001–060,
  **Section B** = 061 to the end of the batch.
- Lab class days are taken per lab group: **A1** = 001–030, **A2** = 031–060,
  **B1** = 061–090, **B2** = 091 to the end.
- Retake students sit in the section/group their own serial falls in
  (2107088 → Section B, B1).
- Each sheet shows only that section's students (60, 61, 30 …).
- After each class the sheets are merged: Section A + Section B on the same
  date (labs: A1 + A2 + B1 + B2 in the same week) form one class day for the
  whole batch. The course page lists merged days with each section's
  status ("Waiting for Sec B" until both are in) and a merged whole-batch
  sheet. A student's percentage counts only their own section's classes.

**Tabs**
- **Today**: today's classes from the routine with one-tap *Take attendance*,
  class days left un-submitted, and courses with students below 60% / 65%.
- **My Courses**: each assigned course with student count, classes held,
  average attendance and number below 60%.
- **Profile**: weekly routine, assigned courses, attendance rules.

**Attendance flow**
1. A class day is created automatically when the teacher taps *Take attendance*
   on a routine class, or by hand with *+ New class day* (extra or make-up
   class): pick the section (A/B) or lab group (A1/A2/B1/B2), the date on a
   calendar, the period, 1 or 2 periods (theory) or a 3-period lab, and an
   optional topic. A merged day missing a section has a "+ Add" shortcut.
2. The sheet opens with everyone present. Three ways to fill it:
   - **Grid**: one cell per enrolled roll; tap = absent, long-press = late.
   - **Roll call**: one student at a time with big Absent / Late / Present
     buttons that auto-advance, for calling names aloud.
   - **Quick entry**: type absent rolls like `5, 12, 40-43, 2107088`; short
     numbers are serials in this course, 7-digit numbers are full rolls
     (for retake students). Unknown rolls are flagged, not silently dropped.
3. Every change is kept as a draft on the phone until submitted, so
   leaving the screen or losing signal never loses a half-taken roll call.
4. *Submit* stamps who took it and when; later edits stamp who edited.

**Rules** (in `ATTENDANCE_RULES`, `data/attendanceData.js`)
- 60% needed for term-final eligibility; below 65% the teacher can send a
  warning notice to all affected students in one tap.
- Late counts as present.
- Class days can be added or edited up to 7 days back; older sheets are
  locked (read-only) to stop after-the-fact changes.
- Duplicate class days for the same course and time are blocked; if
  another course already has the same batch at that time, a warning shows.
- Only submitted class days count toward percentages. A double period
  counts as 2 classes, a lab as 1.
- Courses shared by two teachers (e.g. the CSE 3210 lab) can be taken by
  either; the sheet shows who submitted it.

## Student portal

Read-only: teachers enter marks and attendance, a student only sees their
own, and only what the teacher has **published**. The roll comes from login;
no screen inside the portal takes a roll as a parameter.

- **Home**: courses / average attendance / average score; notices (attendance
  warnings, below 60% / 65%); **Best / Average / Worst** course; upcoming
  tests; marks published in the last two weeks.
- **Courses** → one course:
  - *Theory*: class tests and assignments (own mark, class average, highest,
    COs of each test), term final once published.
  - *Sessional*: lab activities (as named by the teacher), quiz and viva.
  - **Attendance**: the same numbers the teacher sees, class by class.
  - **Overall**: marks secured of what's been published, grade at that
    rate, breakdown, **CO attainment** (with the CO statement) and **PO
    attainment**, calculated exactly as the department workbook does.
  - **Give feedback**: rate each teacher of the course once (anonymous).
- **Project**: topic, problem statement, reports, GitHub, team, supervisor and
  the student's own rubric marks (Good ≥ 75% / Okay 50–74% / Bad < 50%).
- **Teachers**, **Profile**: as before.

Marks distribution follows the workbook: theory out of 300 (attendance &
performance + assignments 30, CTs 60, term final 210), sessional out of 100
(attendance 10, quiz 20, viva 20, CO-mapped activities 50).

## Attendance backend (for the Laravel + MySQL side)

Tables the teacher portal expects:

| Table | Key columns |
|---|---|
| `batches` | `id` (2K22), `year_label`, `roll_prefix` (2207), `size` |
| `students` | `roll` PK, `name`, `batch_id` |
| `course_offerings` | `id`, `course_code`, `title`, `type` (theory/lab), `batch_id`, `term` |
| `offering_teachers` | `offering_id`, `teacher_id` |
| `offering_extra_students` | `offering_id`, `roll` (retake students) |
| `routine_slots` | `offering_id`, `group` (A/B/A1/A2/B1/B2), `weekday`, `period`, `length` |
| `class_sessions` | `id`, `offering_id`, `group` (A/B/A1/A2/B1/B2), `date` (DATE), `period`, `length`, `weight`, `topic`, `created_by`, `taken_by`, `taken_at`, `edited_by`, `edited_at`; UNIQUE(`offering_id`, `group`, `date`, `period`) |
| `attendance_records` | `session_id`, `roll`, `status` (P/A/L); PK(`session_id`, `roll`) |
| `attendance_warnings` | `id`, `offering_id`, `sent_by`, `sent_at` + `attendance_warning_students(warning_id, roll)` |

Endpoints (each matches one action in `context/AttendanceContext.js`):

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/teacher/offerings` | the signed-in teacher's offerings with roster |
| GET | `/api/offerings/{id}/class-sessions` | class days (all sections) with their records |
| GET | `/api/offerings/{id}/merged-days` | sections merged per date (theory) / week (lab) |
| POST | `/api/offerings/{id}/class-sessions` | create a class day |
| DELETE | `/api/class-sessions/{id}` | remove a class day that has no attendance yet |
| PUT | `/api/class-sessions/{id}/attendance` | submit/replace the whole sheet `{ roll: "P" \| "A" \| "L" }` |
| POST | `/api/offerings/{id}/attendance-warnings` | notify students below 65% |

The server should enforce the same rules as the app: the teacher is
assigned to the offering, rolls belong to the roster, no duplicate class
days, and no edits after the 7-day window (admin can override). The sheet
is sent as one PUT of about 3 KB for 123 students, so it's safe to retry
on a bad connection.

## Student portal backend

Tables (on top of the attendance tables above):

| Table | Key columns |
|---|---|
| `assessments` | `id`, `offering_id`, `kind` (ct/spot/quiz/final/lab_task), `no`, `co`, `max_marks`, `held_on`, `class_session_id` (lab tasks), `published_at` |
| `assessment_marks` | `assessment_id`, `roll`, `marks`, `entered_by`, `entered_at`; PK(`assessment_id`, `roll`) |
| `assessment_schemes` | `offering_id`, `component`, `weight`, `best_of` |
| `project_courses` | `id`, `course_code`, `title`, `batch_id`, `term` |
| `project_teams` | `id`, `project_course_id`, `team_no`, `topic`, `problem_statement`, `supervisor_id`, `github_url`, `proposal_file`, `report_file` |
| `project_team_members` | `team_id`, `roll` |
| `project_rubric` | `project_course_id`, `criterion`, `max_marks`, `co`, `optional` |
| `project_marks` | `team_id`, `roll`, `criterion`, `marks` (individual per member) |

Endpoints — the student is always taken from the auth token, never from
the URL or body:

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/student/me` | profile, batch, section, lab group |
| GET | `/api/student/courses` | enrolled offerings with score so far + attendance % |
| GET | `/api/student/courses/{offeringId}/results` | own marks per assessment + class avg/highest, components, CO attainment |
| GET | `/api/student/courses/{offeringId}/attendance` | own class-by-class attendance |
| GET | `/api/student/project` | own team, topic, documents, own rubric marks |
| GET | `/api/student/teachers` | teachers of enrolled courses |
| GET | `/api/student/notices` | attendance warnings + newly published marks |

All are GET: students have no write access to marks. The server must
return 403 for an offering the student isn't enrolled in, return only
published assessments, and never include another student's roll or marks
(class average/highest are aggregates only).

## Department backend (for the Laravel + MySQL side)

| Table | Key columns |
|---|---|
| `teachers` | `id`, `name`, `designation`, `email`, `phone`, `username`, `is_head` |
| `department_settings` | `coordinator_id` |
| `course_offerings` | + `course_id` (curriculum), `session`, `year`, `term`, `status` (proposed/approved/changes), `head_note` |
| `course_books` | `course_id`, `batch_id`, `threshold`, `copo` (JSON 6×12), `cos` (JSON), `labels`, `info`, `published` (JSON) |
| `book_sheets` | `book_id`, `sheet` (ct/assign/secA/secB/lab), `alloc` (JSON), `total`, `eq_wt`, `manual_wt`, lab maxima |
| `book_marks` | `book_id`, `sheet`, `roll`, `marks` (JSON row), lab `attn/quiz/viva/other`, `attn` (Attn_Assign!B) |
| `feedback` | `offering_id`, `teacher_id`, `ratings` (JSON), `comment` — no roll; `feedback_given(roll, offering_id, teacher_id)` |
| `project_marks` | `project_course_id`, `roll`, `criterion`, `marks` |

`utils/obe.js` is plain JavaScript with no React, so the same calculation can
run on the server (Node) or be ported line by line to PHP.

## Next steps
- Real auth (Laravel Sanctum) and the API above in place of on-device storage
- Upload of proposal / final report files for projects
- Script capture (camera / PDF) for term-final scripts
>>>>>>> 0762fc6 (added backend portions)
