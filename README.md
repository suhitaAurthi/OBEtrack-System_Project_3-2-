# OBEtrack System Project

This is our system project for tracking parameters of outcome-based education (OBE).

# OBE Admin App (React Native / Expo)

Admin portal only, for now: login with role selection, teacher
add/remove, and CO/PO/PEO attainment graphs. All data in `data/mockData.js`
is hardcoded — swap `getAttainmentData()` and the teacher list for real
API calls once the Laravel backend is ready.

## Demo login
- Role: **Admin**
- Username: `admin`
- Password: `admin123`

(Teacher/Student roles are selectable but just show a placeholder alert —
only the Admin portal is built here.)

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
├── App.js                       # navigation root (Login -> AdminDashboard)
├── package.json
├── data/
│   └── mockData.js              # hardcoded sessions, terms, courses, students, teachers
└── screens/
    ├── LoginScreen.js           # role selector + hardcoded credential check
    ├── AdminDashboardScreen.js  # bottom tabs: Teachers, Performance
    ├── ManageTeachersScreen.js  # add/remove teacher (in-memory state)
    └── PerformanceScreen.js     # session/term/view selectors + CO/PO/PEO bar charts
```

## Next steps (not done yet)
- Replace hardcoded login with a real auth API (Laravel Sanctum)
- Replace `getAttainmentData()` with a real endpoint once marks/attendance
  are stored in MySQL
- Persist teacher add/remove to the backend instead of local React state
- Build out Student and Teacher portals
