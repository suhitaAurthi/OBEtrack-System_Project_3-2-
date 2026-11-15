# OBEtrack System Project

This is our system project for tracking parameters of outcome-based education (OBE).

# OBE Admin App (React Native / Expo)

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
