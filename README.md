# OBEtrack System Project

This is our system project for tracking parameters of outcome-based education (OBE).

# OBEtrack app (React Native / Expo)

Four portals in one app: **Head** (admin, the head of the department),
**Coordinator** (course & routine coordinator), **Teacher** and **Student**.

- Head and coordinator: `context/AdminContext.js` (shared store with the
  approval flow) and `components/headUi.js`.
- Teacher and student: `context/DepartmentContext.js` +
  `context/AttendanceContext.js` and `components/ui.js`.
- Both halves read their colours from `theme.js`.

The teacher portal is built around the department's **CO-PO_Attainment.xlsx**
workbook: every course of every term has a "course book" with the same sheets
(CT, Attn_Assign, SectionA, SectionB, LabActivity, COPOMap), the same
calculation (`utils/obe.js`), and it downloads as that very workbook with the
teacher's data filled in. CO statements, Bloom's levels and the CO→PO map of
every course come from the OBE curriculum (`data/curriculum.js`, generated
from *OBE_Curriculum_UG.pdf*); PO→PEO follows the curriculum's Section 13.

The app runs in two modes:

- **Online** — `EXPO_PUBLIC_API_URL` points at the Laravel + MySQL server in
  `backend/`. Real logins, every phone sees the same data, project documents
  are uploaded to the server, and students get automatic low-attendance
  alerts (with a push notification). See *Connecting to the backend* below.
- **Offline demo** — no `EXPO_PUBLIC_API_URL`. Everything is kept on the
  device (AsyncStorage) with the same demo department, so the app can be
  shown without a server.

## Demo logins
| Role | Username | Password |
|---|---|---|
| Head (admin) | `admin` | `admin123` |
| Coordinator | `coordinator` | `coord123` (static login; acts for the teacher the head picks under Teachers → Duties) |
| Teacher | `kamrul`, `shirin`, `jashim`, `anwar` (head) | `teacher123` |
| Student | 7-digit roll, e.g. `2207021` | `student123` |

Student rolls to try: `2207021` (3rd year, project team 7), `2207029` (low
attendance), `2107088` (4th year re-taking CSE 3209), `2407118` (no courses).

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

## Connecting to the backend

1. Set up and start the server — see `backend/README.md` (Composer, MySQL,
   `php artisan migrate --seed`, `php artisan serve --host 0.0.0.0 --port 8000`).
2. Find your PC's Wi-Fi address with `ipconfig` (e.g. `192.168.0.105`).
3. In this folder create a file called `.env` (it's git-ignored; see `.env.example`):

   ```
   EXPO_PUBLIC_API_URL=http://192.168.0.105:8000
   ```

4. Restart Expo with the cache cleared: `npx expo start -c`.

The login screen then shows "Connected to 192.168.0.105:8000". Delete the
line (and restart with `-c`) to go back to the offline demo.

If the server can't be reached while you work, changes are kept and sent
again; a red bar at the bottom says so and offers **Reload**. Pull down on
the student dashboard or the teacher's Today screen to fetch the latest data.

### Push notifications

Automatic attendance alerts always appear on the student's dashboard. To
also get them as phone notifications:

- Run `npx eas init` once (free Expo account) so the app gets a project ID.
- Use a development build or APK (Option C below). Expo Go on Android can't
  receive remote push notifications since SDK 53.
- Allow notifications when the app asks after the student logs in.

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
App.js                         navigation root: Login → Admin | Coordinator | Teacher | Student
theme.js                       colours, radius, spacing (both halves' tokens)
components/
  ui.js                        teacher/student kit: Screen, Card, Button, Select, MarkInput, Chip, Notice …
  headUi.js                    head/coordinator kit: Section, Row, Sheet, Chip, Segmented, Badge …
  Icon.js                      SVG icons for the head/coordinator portals
  AssignSheets.js, DutiesView.js  course-teacher and duty pickers (coordinator), duty review (head)
  Review.js                    review sheet, change cards, head notes, call/SMS
  MyTeaching.js                head/coordinator's own classes + Open teacher portal
  Charts.js                    CO / PO / PEO bar chart (tap a bar for details)
  teacher/MiniCalendar.js      month calendar
  student/ui.js                avatar, Best/Average/Worst tiles
  SyncStatus.js                red bar when the server can't be reached (Reload)
  ProjectFiles.js              proposal / final report upload + GitHub link
context/
  AdminContext.js              head + coordinator store: approved data, coordinator's working
                               copy, approvals, suggestions, notices, settings, activity log
  DepartmentContext.js         login/session, teachers, coordinator, offerings + approval,
                               course books (sent to the server as small diffs), feedback,
                               project marks + documents; on the device when offline
  AttendanceContext.js         class days, sheets, drafts, warnings, automatic alerts
  StudentContext.js            signed-in student + results from published marks
data/
  mockData.js                  head/coordinator demo data: teachers, courses, duties, notices
  routineUtils.js              periods, routine draft generator, clash checks, teacher load
  changes.js                   coordinator's working copy vs approved: diff, apply, describe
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
  api.js                       calls to the Laravel API (token, timeouts, uploads)
  bookSync.js                  what changed in a course book since the last save
  alerts.js                    automatic 65% / 60% attendance alerts (offline mode)
  push.js                      Expo push token registration + notification display
screens/
  LoginScreen.js               Student · Teacher · Coordinator · Head
  AdminDashboardScreen.js      head: Home · Courses · Teachers · Routine · OBE
  AssignCoursesScreen.js       Courses tab (head reviews, coordinator edits)
  ManageTeachersScreen.js      Teachers tab: add/remove, call, duties, pick coordinator
  PerformanceScreen.js         OBE tab: course readiness + attainment
  admin/                       Home, Approvals, Routine, Teacher profile, Duties, Notices,
                               Settings (OBE targets), Activity log
  coordinator/
    CoordinatorDashboardScreen.js  coordinator: Home · Courses · Routine · Duties
    CoordinatorHomeScreen.js       inbox from the head, send changes for approval
    AllocationScreen.js, OfferingEditorScreen.js, CoordinatorPortal.js
                                   earlier offering-based coordinator (not routed now)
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
backend/                       Laravel 12 + MySQL API (own README)
```

## Roles

**Head** and **Coordinator**: see *Head and coordinator: who does what*
below. In short, the coordinator sets course teachers, duties and routines;
the head approves or sends them back, suggests changes, manages the teacher
list, picks the coordinator and calls teachers.

**Teacher** — see below. **Student** sees only published marks and can rate
each teacher of a course once (anonymous).

## Head and coordinator: who does what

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
own classes and an **Open teacher portal** button. It opens the teacher
portal for the head (Prof. Dr. Anwar Hossain), and **Back to admin**
returns. The teacher portal keeps its own teacher list
(`data/attendanceData.js`), so a coordinator who isn't in that list sees
a short message instead.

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

## Automatic attendance alerts

Each time a teacher submits a sheet, the course is recalculated. A student
with at least 3 submitted classes who falls below **65%** gets a warning
alert; below **60%** a "not eligible for the term final" alert. Each level is
sent once — a student isn't alerted again until they recover and drop
again, or fall further. The alert shows on the student's dashboard and the
course page, as a phone notification (online), and in the teacher's warning
history marked *automatic*. The teacher's manual **Warn** button still works.

## Project documents

On the **Project** tab a team member uploads the proposal and the final
report (PDF or Word, up to 20 MB) and sets the GitHub link. Uploading again
replaces the file; earlier versions stay listed. The supervisor sees them on
**My Courses → Project supervision → team**. Files are stored on the server
and opened through a link that works for 30 minutes and only for that team
and its supervisor. In the offline demo, files stay on that phone only
(the supervisor can't open them) and the screen says so.

## Backend

`backend/` is the Laravel 12 + MySQL server: Sanctum logins for all four
roles, the role rules (students only ever receive their own marks and class
averages), course workbooks stored as JSON and updated by small diffs so a
theory and a lab teacher can work on one course at once, attendance,
automatic alerts and push, project uploads, and a seeder with the same demo
department as the offline app. Setup, the full API and the table list are
in `backend/README.md`; `backend/tests/api/api_test.py` runs 72 end-to-end
checks against a running server.

`utils/obe.js` (the workbook calculation) is plain JavaScript and still runs
in the app; the server stores the workbook data and enforces who may change
which part.

## Next steps
- Connect the two halves: the head/coordinator store (`context/AdminContext.js`)
  and the teacher/student data (`context/DepartmentContext.js`) are still
  separate demo data sets with separate teacher lists. On the backend they
  should become one: courses the head approves are the offerings teachers see.
- Script capture (camera / PDF) for term-final scripts
- Feedback trends across terms
- Test on a real Android phone against the server on the same Wi-Fi
