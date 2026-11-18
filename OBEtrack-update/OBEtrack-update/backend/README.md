# OBEtrack backend (Laravel 12 + MySQL)

The server behind the OBEtrack app: real logins for all four roles, one shared copy of
every course's marks and attendance, project document uploads, and automatic
low-attendance alerts with phone push notifications.

When the app is started **without** `EXPO_PUBLIC_API_URL` it runs in offline demo mode
and never talks to this server. Set the variable and the same app logs in here instead.

## Requirements

- PHP 8.2 or newer with the `pdo_mysql`, `mbstring`, `openssl`, `fileinfo` and `curl` extensions
- Composer 2
- MySQL 8 or MariaDB 10.6+ (XAMPP, WAMP, Laragon or a plain MySQL Server install all work)
- Python 3 only if you want to run the end-to-end API checks

## Setup (Windows, from `E:\OBEtrack-System_Project_3-2-\backend`)

```bat
composer install
copy .env.example .env
php artisan key:generate
```

Create an empty database called `obetrack` (phpMyAdmin → New, or `CREATE DATABASE obetrack;`),
then put your MySQL user and password in `.env` (`DB_USERNAME`, `DB_PASSWORD`). XAMPP's
default is `root` with an empty password, which is what `.env.example` already says.

```bat
php artisan migrate --seed
php artisan serve --host 0.0.0.0 --port 8000
```

`--seed` loads the same demo department the offline app shows: 4 batches, 482 students,
11 course offerings, 8 course workbooks with marks, 175 class days of attendance,
feedback and 101 project teams. Dates are shifted so the demo term always ends today.

`--host 0.0.0.0` lets phones on the same Wi-Fi reach the server. Find the PC's address
with `ipconfig` (IPv4 Address, e.g. `192.168.0.105`), set `APP_URL=http://192.168.0.105:8000`
in this `.env`, and allow PHP through Windows Firewall when it asks.

To start over with fresh demo data at any time: `php artisan migrate:fresh --seed`.

## Demo logins

| Role | Username | Password |
|---|---|---|
| Head (admin) | `admin` | `admin123` |
| Course coordinator | `coordinator` | `coord123` (acts for the teacher the head picked; Dr. Shirin in the demo) |
| Teacher | `kamrul`, `shirin`, `jashim`, `anwar` (head) | `teacher123` |
| Student | roll number, e.g. `2207021` | `student123` |

The passwords come from the `OBE_DEMO_*` lines in `.env`. They are stored hashed (bcrypt).
Teachers added later by the head get a generated password, shown once in the app.
If the head hasn't picked a coordinator yet, the coordinator login is refused with a message saying so.
Five wrong passwords in a minute locks that username for a minute.

## Connecting the app

In the app folder (one level up), create `.env`:

```
EXPO_PUBLIC_API_URL=http://192.168.0.105:8000
```

then restart Expo with `npx expo start -c`. The login screen shows "Connected to …"
when it is using the server and "Offline demo" when it is not.

## What the server does

**Login and roles.** `POST /api/login` checks the username, password and chosen role and
returns a Sanctum token; the app keeps it and sends it on every call. Each role only gets
what it may see: a student's copy of a course carries only their own marks, published
assessments, and class average/highest per item; a teacher can only change books and
attendance for courses they teach; only the head adds teachers and approves offerings;
only the coordinator proposes offerings.

**Course workbooks.** Each course+batch has one workbook (`course_books`, stored as JSON,
the same shape as the app's Excel import). The app sends only what changed
(`PATCH /api/books/{id}` with path/value pairs), so two teachers of the same course
(theory and lab) can enter marks at the same time without overwriting each other.
Theory teachers can only touch theory parts and lab teachers lab parts.

**Attendance.** Class days are created, edited (within 7 days) and submitted through the
API. Late counts as present. Eligibility is 60%; 65% is the warning line.

**Automatic attendance alerts.** Every time a teacher submits a sheet the server
recalculates that course. A student who has had at least 3 submitted classes and drops
below 65% gets a "warning" alert; below 60% gets a "not eligible" alert. Each level is
sent once: the student is not alerted again until they recover above it and fall again,
or fall further. The alert appears on the student's dashboard, in the teacher's warning
history (marked automatic), and as a push notification on the student's phone.
Teachers can still send manual warnings as before.

**Project documents.** Team members upload the proposal and final report (PDF, DOC or
DOCX, up to 20 MB) from the Project tab; uploading again replaces the current file and
keeps the old one in the history. The supervisor sees both on the supervision screen.
Files live in `storage/app/private/project-docs` and are only reachable through a link
the server signs for 30 minutes after checking the person is in that team or supervises it.
Students can also set the team's GitHub link.

**Push notifications.** The app registers its Expo push token after login
(`POST /api/push-tokens`). Pushes go out through Expo's service after the response is
sent, so submitting attendance stays fast. Tokens that Expo reports as no longer valid
are deleted. Set `OBE_PUSH_ENABLED=false` to turn pushes off; in-app alerts still work.

## API

All routes are under `/api` and, apart from login, need `Authorization: Bearer <token>`.

| Method | Path | Who | What |
|---|---|---|---|
| POST | `/login` | anyone | `{role, username, password}` → `{token, user}` |
| GET | `/me` | signed in | current user |
| POST | `/logout` | signed in | ends this token, forgets its push token |
| POST | `/push-tokens` | signed in | register an Expo push token |
| GET | `/bootstrap` | signed in | everything this role needs to start |
| POST / DELETE | `/teachers`, `/teachers/{id}` | head | add / remove a teacher |
| PUT | `/settings/coordinator` | head | choose the course coordinator |
| POST | `/offerings/{id}/review` | head | approve or send back an offering |
| POST / PUT / DELETE | `/offerings`, `/offerings/{id}` | coordinator | propose and edit offerings |
| GET / PUT / PATCH | `/books/{id}` | teachers of the course | read, create, change a workbook |
| POST | `/offerings/{id}/class-sessions` | teacher | create a class day |
| DELETE | `/class-sessions/{id}` | teacher | delete a class day |
| PUT | `/class-sessions/{id}/attendance` | teacher | submit a sheet (runs automatic alerts) |
| POST | `/offerings/{id}/attendance-warnings` | teacher | manual warning |
| POST | `/feedback` | student | anonymous course feedback, once per course |
| GET | `/notices`, POST `/notices/read` | student | alerts and read state |
| PUT | `/projects/{courseId}/marks/{roll}` | supervisor | rubric marks |
| PUT | `/projects/{courseId}/github` | team member | GitHub link |
| POST | `/projects/{courseId}/documents` | team member | upload proposal/report (multipart) |
| GET | `/projects/documents/{id}/link` | team or supervisor | 30-minute download link |

Errors come back as JSON with a `message`, e.g. 401 (not signed in), 403 (not allowed),
409 (workbook changed on the server — the app reloads and retries), 422 (bad input).

## Database

Migrations are in `database/migrations`. Main tables: `users`, `teachers`, `batches`,
`students`, `offerings`, `course_books`, `class_sessions`, `attendance_warnings`,
`attendance_alert_states`, `student_notices`, `push_tokens`, `feedback`,
`feedback_given` (who has answered, kept apart so feedback stays anonymous),
`project_courses`, `project_teams`, `project_marks`, `project_documents`,
`settings`, plus Laravel's own `personal_access_tokens`, `sessions`, `cache`, `jobs`.

## Checking it works

With the server running on a freshly seeded database:

```bat
python tests\api\api_test.py http://127.0.0.1:8000
```

This runs 72 end-to-end checks (logins and lockout, role limits, what students can and
can't see, two teachers editing one workbook, attendance and automatic alerts, uploads
and signed links, push token handling). It should end with `ALL PASSED`.
It changes data, so run `php artisan migrate:fresh --seed` before using the demo again.
