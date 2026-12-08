# OBEtrack

**An Outcome Based Education (OBE) tracking system for university departments.**
It is built for and currently runs with the Department of Computer Science and Engineering (CSE), KUET. A teacher enters marks and attendance once, and the system works out CO, PO and PEO attainment for every course, student and batch. It also produces the accreditation workbook the department already uses.

OBEtrack has four portals (Head, Coordinator, Teacher, Student). They run on an Android phone, in a web browser and as a desktop-width teacher workspace. All of them share one Laravel + MySQL backend.

<p align="center">
  <img src="docs/screenshots/01_login.png" width="190" alt="Login">
  <img src="docs/screenshots/02_head_home.png" width="190" alt="Head home">
  <img src="docs/screenshots/10_teacher_home.png" width="190" alt="Teacher home">
  <img src="docs/screenshots/20_student_home.png" width="190" alt="Student home">
</p>

---

## Contents

1. [The idea](#the-idea)
2. [How it works](#how-it-works)
3. [Features by portal](#features-by-portal)
4. [Screenshots](#screenshots)
5. [Architecture](#architecture)
6. [Tech stack](#tech-stack)
7. [OBE calculation](#obe-calculation)
8. [Attendance rules](#attendance-rules)
9. [Getting started](#getting-started)
10. [Sharing one database over Tailscale](#sharing-one-database-over-tailscale)
11. [Logins](#logins)
12. [Project structure](#project-structure)
13. [Testing](#testing)
14. [Limitations and future work](#limitations-and-future-work)
15. [Team](#team)

---

## The idea

Accreditation bodies such as BAETE ask every engineering programme to show that its students actually reach the stated **Course Outcomes (COs)** and **Program Outcomes (POs)**. In practice this means:

- every teacher keeps marks in a separate Excel workbook, with its own CT, attendance, section and lab sheets;
- the CO to PO mapping has to be copied from the curriculum by hand;
- the department collects these files at the end of the term, checks them and merges them into batch level PO reports;
- attendance is kept on paper or in yet another sheet, and students only learn they are short at the end.

This is slow, error prone and hard to audit, and the documentation burden falls on a few people right before accreditation visits.

**OBEtrack replaces that chain with one shared system.** The curriculum (COs, Bloom's levels, CO to PO map) is built in. Teachers record class days, attendance and marks. Attainment is calculated live and the department view is always up to date. The original Excel workbook can still be downloaded at any time, filled in with the same numbers, so nothing about the accreditation format has to change.

The design is general. Any department can plug in its own curriculum, faculty and routine. The current deployment holds KUET CSE data.

## How it works

```mermaid
flowchart LR
    H[Head of Department] -->|picks coordinator,<br/>approves changes| C[Course Coordinator]
    C -->|assigns courses,<br/>sections and routine| T[Teachers]
    T -->|class days, attendance,<br/>CT / lab / final marks| B[(Course books<br/>on the server)]
    B -->|CO / PO / PEO attainment| H
    B -->|own marks, attendance,<br/>CO and PO progress| S[Students]
    B -->|Excel export| X[Accreditation workbook]
```

1. The **Head** picks a course coordinator, sets OBE targets and approves changes.
2. The **Coordinator** assigns courses, sections (A/B, labs A1/A2/B1/B2) and the class routine, and sends these for approval.
3. **Teachers** open their courses, take attendance per class day, set up class tests, assignments, lab activities and the term final, then enter marks.
4. The server keeps one **course book** per course. Attainment is recalculated as marks come in.
5. **Students** see their own marks, attendance, warnings and CO/PO progress.
6. Anyone with access can export the course or batch report as an Excel workbook in the department format.

## Features by portal

### Head of Department
- Department home with teacher count, courses, pending approvals and notices
- Teacher list with designation, duties and an **email** button
- Course sections and teacher assignment review
- Class routine view with clash checks
- Approve or reject changes sent by the coordinator, with an activity log
- **OBE readiness** per course and **PO attainment** per batch
- OBE settings (KPI threshold and attainment levels)

### Course Coordinator
- Inbox of messages from the head
- Course allocation, sections and lab groups
- Routine editing
- Every change goes to the head for approval before it is applied

### Teacher
- Today view with the day's classes from the routine
- Per course: class days, attendance taking, attendance history per student
- Course profile: COs, Bloom's taxonomy level and CO to PO map from the curriculum
- Assessment setup: class tests, assignments, lab activities, term final, each mapped to COs
- Marks entry as a list or one by one with a roll picker
- CO / PO / PEO attainment graphs for the course and for each student
- Excel download and import of the course workbook
- Wide **desktop workspace** on the web with a spreadsheet style marks grid

### Student
- Home with all registered courses and alerts
- Class test and assessment marks per course
- Attendance with percentage, warning (below 65%) and eligibility (below 60%) status
- Overall CO and PO progress

### Shared
- Works online (shared server) or as an offline demo on one device
- Swipe down to refresh on every list
- Push notification for low attendance alerts
- Sync status indicator and safe concurrent edits (version checks on course books)

## Screenshots

### Sign in and Head portal

| Login | Head home | Teachers | Course sections |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/01_login.png" width="180"> | <img src="docs/screenshots/02_head_home.png" width="180"> | <img src="docs/screenshots/03_head_teacher_list.png" width="180"> | <img src="docs/screenshots/04_head_course_sections.png" width="180"> |

| Class routine | Review changes | OBE readiness | PO attainment (2K22) |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/05_head_class_routine.png" width="180"> | <img src="docs/screenshots/06_head_review_changes_demo.png" width="180"> | <img src="docs/screenshots/08_head_obe_readiness.png" width="180"> | <img src="docs/screenshots/09_head_po_attainment_2K22.png" width="180"> |

### Coordinator portal

| Coordinator home |
|:---:|
| <img src="docs/screenshots/07_coordinator_home.png" width="180"> |

### Teacher portal (phone)

| Today | Class days | Student attendance | New class day |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/10_teacher_home.png" width="180"> | <img src="docs/screenshots/11_teacher_class_days.png" width="180"> | <img src="docs/screenshots/12_teacher_student_attendance.png" width="180"> | <img src="docs/screenshots/13_teacher_new_class_day.png" width="180"> |

| Course page | Class test setup | Marks entry |
|:---:|:---:|:---:|
| <img src="docs/screenshots/14_teacher_course_page.png" width="180"> | <img src="docs/screenshots/15_teacher_class_test_setup.png" width="180"> | <img src="docs/screenshots/16_teacher_marks_entry_phone.png" width="180"> |

### Teacher workspace (desktop web)

| Dashboard |
|:---:|
| <img src="docs/screenshots/17_desktop_dashboard.png" width="760"> |

| Marks grid | CO attainment |
|:---:|:---:|
| <img src="docs/screenshots/18_desktop_marks_grid.png" width="380"> | <img src="docs/screenshots/19_desktop_co_attainment.png" width="380"> |

### Student portal

| Home | Class tests | Attendance | Overall |
|:---:|:---:|:---:|:---:|
| <img src="docs/screenshots/20_student_home.png" width="180"> | <img src="docs/screenshots/21_student_class_tests.png" width="180"> | <img src="docs/screenshots/22_student_attendance.png" width="180"> | <img src="docs/screenshots/23_student_overall.png" width="180"> |

> Marks shown for the 2K22 batch are generated **sample** data used for demonstration, not real results.

## Architecture

```mermaid
flowchart TB
    subgraph Clients
        A[Android app<br/>Expo / React Native]
        W[Web app<br/>phone layout, centred]
        D[Desktop teacher workspace<br/>React Native Web]
    end
    subgraph Server["Server (one PC, reached over Tailscale)"]
        L[Laravel 12 REST API<br/>Sanctum tokens, rate limited login]
        M[(MySQL / MariaDB)]
        F[(Uploaded files)]
    end
    A -- HTTPS JSON --> L
    W -- HTTPS JSON --> L
    D -- HTTPS JSON --> L
    L --> M
    L --> F
    L -. Expo push .-> A
```

- **One codebase** for Android, web and the desktop workspace (React Native + React Native Web).
- **One REST API** (36 routes, 9 controllers) with Sanctum bearer tokens. Login is rate limited.
- **One database** holding teachers, students, offerings, routine, attendance, approvals, notices and course books.
- **Course books** are stored as JSON and updated with small PATCH sets under a row lock and version number, so two teachers or devices cannot overwrite each other.
- The OBE calculation (`utils/obe.js`) runs on the client, so it also works in the offline demo and gives instant feedback while marks are typed.

## Tech stack

| Layer | Technology |
|---|---|
| Mobile and web app | Expo SDK 58, React Native 0.88, React 19, React Native Web |
| Navigation and UI | React Navigation, custom UI kit (`components/ui.js`), SVG charts |
| Local storage | AsyncStorage (offline demo, cache) |
| Excel | Small built in .xlsx reader/writer (`utils/xlsxLite.js`, `utils/zip.js`) |
| Backend | Laravel 12, PHP 8.2+, Laravel Sanctum 4 |
| Database | MySQL / MariaDB |
| Notifications | Expo push notifications |
| Networking | Tailscale for sharing the server between team machines |
| Build | Expo Go for development, EAS Build for the Android APK |

## OBE calculation

Each course has a **course book** with the same sheets as the department workbook:

| Workbook sheet | What it holds in OBEtrack |
|---|---|
| `CT` | Class test marks, best N counted |
| `Attn_Assign` | Attendance mark and assignment marks |
| `SectionA`, `SectionB` | Term final question marks per section |
| `LabActivity` | Lab tasks, reports, quizzes, viva |
| `COPOMap` | CO statements, Bloom's level, CO to PO map (from the curriculum) |

From these the app computes CO attainment, PO attainment and PEO attainment per student, per course and per batch:

- **KPI threshold:** a student attains a CO when they score at least **55%** of that CO's marks.
- **Attainment levels:** 55 / 65 / 75 / 85 / 95 / 100 % of students attaining.
- Supports **theory, lab and theory + lab** courses, as well as unnormed and equal weight variants.
- The numbers were checked cell by cell against the department's own `CO-PO_Attainment.xlsx`.
- PO to PEO mapping follows Section 13 of the OBE curriculum.

## Attendance rules

| Attendance | Attendance mark |
|---|---|
| 90% or more | 100% |
| 85% | 90% |
| 80% | 80% |
| 75% | 70% |
| 70% | 60% |
| 65% | 50% |
| 60% | 40% |
| below 60% | 0 |

- Students get a **warning below 65%** and are marked **not eligible below 60%**.
- Automatic alerts start after the first 3 classes and are also sent as push notifications.
- A class day can be edited for 7 days, after which it is locked.
- Sections: A = rolls 001 to 060, B = 061 onward. Lab groups: A1, A2, B1, B2.

## Getting started

### Prerequisites

- Node.js 20 or newer and npm
- PHP 8.2+, Composer, MySQL or MariaDB (for the online mode)
- Android phone with **Expo Go**, or an Android emulator

### 1. Run the app (offline demo)

```bash
git clone https://github.com/suhitaAurthi/OBEtrack-System_Project_3-2-.git
cd OBEtrack-System_Project_3-2-
npm install
npx expo start          # press a for Android, w for web
```

With no server set, the app runs as an offline demo with a sample department stored on the device.

### 2. Run the backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
# create an empty database called obetrack and set DB_* in .env
php artisan migrate --seed
php artisan db:seed --class=KuetRoutineSeeder     # faculty and class routine
php artisan serve --host 0.0.0.0 --port 9000
```

On Windows, `backend/start-server.bat` starts the server on a free port (9000 by default).

Useful artisan commands:

| Command | Purpose |
|---|---|
| `php artisan obe:import-students {batch} {file}` | Import a batch's student list |
| `php artisan obe:student-passwords {batch}` | Set student passwords to `student` + last 3 digits of roll |
| `php artisan obe:sample-2k22` | Add sample marks and attendance for 2K22 (`--remove` to undo) |
| `php artisan obe:remove-demo {batch}` | Remove a demo batch |

> On the shared database always use `php artisan migrate`. Do **not** run `migrate:fresh`, it deletes everyone's data.

### 3. Connect the app to the backend

Create `.env` in the project root:

```env
EXPO_PUBLIC_API_URL=http://<server-ip>:9000
```

Restart `npx expo start`. Leave the value empty to go back to the offline demo.

### 4. Build an Android APK

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

## Sharing one database over Tailscale

The team does not run separate copies of the data. One team PC runs the Laravel server and MySQL. All other machines and phones join the same **Tailscale** network and point `EXPO_PUBLIC_API_URL` at that PC's Tailscale address (for example `http://100.x.x.x:9000`). So the Android app, the web app and the desktop workspace all read and write the same database, from anywhere, without opening ports on the router.

## Logins

Default passwords come from `backend/.env` (`OBE_DEMO_*`) and should be changed for real use.

| Role | Username | Password |
|---|---|---|
| Head | `admin` | `admin123` |
| Coordinator | `coordinator` | `coord123` (works once the head has picked a coordinator) |
| Teacher | teacher initials in lower case, e.g. `mma` | demo teacher password (`teacher123`) |
| Student | roll number, e.g. `2207021` | `student` + last 3 digits of roll, e.g. `student021` |

## Project structure

```
.
├── App.js                  entry: login, role routing, web frame
├── screens/
│   ├── LoginScreen.js
│   ├── admin/              head portal screens
│   ├── coordinator/        coordinator portal
│   ├── teacher/            teacher portal (course, attendance, marks, attainment)
│   ├── student/            student portal
│   ├── desktop/            wide teacher workspace for the web
│   └── shared/             routine, reports, feedback
├── components/             UI kit, charts, icons, review, pull to refresh, web frame
├── context/                Admin, Department, Teachers, Attendance, Student state
├── data/                   curriculum, faculty, routine, workbook template
├── utils/                  obe.js (calculation), workbook export/import, api, alerts
├── scripts/                generators for backend seed and sample data
├── simulation/             standalone HTML walkthroughs of the portals
├── docs/screenshots/       images used in this README
└── backend/                Laravel 12 API
    ├── app/Http/Controllers/Api/
    ├── app/Console/Commands/
    ├── database/migrations/
    ├── database/seeders/
    └── routes/api.php
```

## Testing

- **API tests:** 260 checks over all routes (auth, roles, approvals, course book patches, attendance, uploads). 259 pass; the one known failure is a 500 instead of 401 when a request has no `Accept: application/json` header.
- **Browser tests:** 109 checks across the four portals.
- **Layouts:** checked on 7 screen sizes from small phones to wide desktop.
- **Calculation:** CO / PO results compared with the department Excel workbook.
- **Android:** release export builds and runs.

## Limitations and future work

- Currently loaded with CSE data only. Other departments need their curriculum and faculty imported.
- The server runs on a team PC. A proper deployment would use a hosted server with HTTPS and backups.
- Only 2 foreign keys in the database. More constraints would make the data safer.
- No iOS build yet.
- Planned: indirect assessment (course exit surveys), CQI reports, and more batch level analytics.

## Team

Department of Computer Science and Engineering, Khulna University of Engineering & Technology (KUET)
Course: CSE 3200, System Development Project

| Name | Roll | Main work |
|---|---|---|
| Zaina Rahman | 2207021 | Head and coordinator portals, approval flow, real department data |
| Suhita Islam Aurthi | 2207052 | Backend API, teacher and student portals, desktop workspace, Excel export |

**Supervisor:** Dr. Kazi Md. Rokibul Alam, Professor, Dept. of CSE, KUET
