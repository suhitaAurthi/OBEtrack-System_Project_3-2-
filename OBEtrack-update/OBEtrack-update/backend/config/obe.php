<?php

// OBEtrack rules. The same values are in the app (data/attendanceData.js
// ATTENDANCE_RULES); keep them in step.
return [
    'eligible_pct' => 60,          // below this a student can't sit the term final
    'warn_pct' => 65,              // below this the student is warned
    'late_counts_as_present' => true,
    'edit_window_days' => 7,
    'alert_min_classes' => (int) env('OBE_ALERT_MIN_CLASSES', 3),
    'push_enabled' => filter_var(env('OBE_PUSH_ENABLED', true), FILTER_VALIDATE_BOOLEAN),
    'expo_push_url' => env('OBE_EXPO_PUSH_URL', 'https://exp.host/--/api/v2/push/send'),
    'section_split' => 60,         // Section A = serials 1-60, Section B = the rest
    'lab_group_size' => 30,        // A1 1-30, A2 31-60, B1 61-90, B2 91-…
    'max_document_kb' => 20480,    // project report uploads (20 MB)
    'demo' => [
        'admin_password' => env('OBE_DEMO_ADMIN_PASSWORD', 'admin123'),
        'coordinator_password' => env('OBE_DEMO_COORDINATOR_PASSWORD', 'coord123'),
        'teacher_password' => env('OBE_DEMO_TEACHER_PASSWORD', 'teacher123'),
        'student_password' => env('OBE_DEMO_STUDENT_PASSWORD', 'student123'),
    ],
];
