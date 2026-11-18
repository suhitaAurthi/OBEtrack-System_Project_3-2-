// Entry used to build simulation/OBEtrack-3-portal-simulation.html (web only).
// To rebuild: copy this file over App.js in a scratch copy of the project, run
// `npx expo export -p web`, and inline the bundle into one HTML page.
// Imports are relative to the project root.
// Three-phone simulation (web only). Each phone is its own navigation
// container, but all three share ONE DepartmentProvider + AttendanceProvider,
// exactly as the real app would share one backend: what a teacher publishes
// on the left phone shows on the student's phone at once.
import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './screens/LoginScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';
import CoordinatorPortal from './screens/coordinator/CoordinatorPortal';
import TeacherPortal from './screens/teacher/TeacherPortal';
import StudentPortal from './screens/student/StudentPortal';
import { DepartmentProvider, useDepartment } from './context/DepartmentContext';
import { AttendanceProvider, useAttendance } from './context/AttendanceContext';

const PHONES = [
  {
    key: 'teacher',
    title: 'Teacher portal',
    tag: 'Attendance · marks · CO-PO workbook',
    start: { name: 'TeacherPortal', params: { teacherId: 't1' } },
    quick: [
      { label: 'Dr. Kamrul', route: { name: 'TeacherPortal', params: { teacherId: 't1' } } },
      { label: 'Dr. Shirin', route: { name: 'TeacherPortal', params: { teacherId: 't2' } } },
      { label: 'Jashim', route: { name: 'TeacherPortal', params: { teacherId: 't3' } } },
      { label: 'Login screen', route: { name: 'Login' } },
    ],
  },
  {
    key: 'student',
    title: 'Student portal',
    tag: 'Published marks · CO/PO · feedback',
    start: { name: 'StudentPortal', params: { roll: '2207021' } },
    quick: [
      { label: '2207021', route: { name: 'StudentPortal', params: { roll: '2207021' } } },
      { label: '2207029 (low att.)', route: { name: 'StudentPortal', params: { roll: '2207029' } } },
      { label: '2107088 (retake)', route: { name: 'StudentPortal', params: { roll: '2107088' } } },
      { label: '2107005 (4th yr)', route: { name: 'StudentPortal', params: { roll: '2107005' } } },
    ],
  },
  {
    key: 'admin',
    title: 'Head & coordinator',
    tag: 'Approvals · reports · routine',
    start: { name: 'AdminDashboard' },
    quick: [
      { label: 'Head (admin)', route: { name: 'AdminDashboard' } },
      { label: 'Coordinator', route: { name: 'CoordinatorPortal' } },
      { label: 'Head teaching', route: { name: 'TeacherPortal', params: { teacherId: 't0' } } },
    ],
  },
];

const TRY = [
  ['Teacher', 'My Courses → CSE 3209 "Marks & OBE" → Class tests → turn off "Publish to students" on CT 2. Watch CT 2 disappear from the student\'s Home and Courses.'],
  ['Teacher', 'Term final · Section A → Enter marks → One by one: type marks for 2207001. Then Performance → CO / PO / PEO graph dropdown, Students tab → a student\'s own graph.'],
  ['Coordinator', 'Allocation → Offer CSE 3218 → pick a teacher + routine slot → send. Head → Courses tab: approve it. The teacher\'s My Courses gets it at once.'],
  ['Student', 'Courses → CSE 3209 → Give feedback. Head → Feedback tab updates (anonymous).'],
  ['Head', 'Performance → batch / per course / per student views; Teachers → add, remove, make coordinator.'],
];

const Stack = createNativeStackNavigator();

function Phone({ cfg }) {
  const ref = useRef(createNavigationContainerRef()).current;
  const [active, setActive] = useState(0);
  const go = (route, i) => {
    setActive(i);
    if (ref.isReady()) ref.reset({ index: 0, routes: [route] });
  };
  return (
    <View style={s.col}>
      <Text style={s.colTitle}>{cfg.title}</Text>
      <Text style={s.colTag}>{cfg.tag}</Text>
      <View style={s.quick}>
        {cfg.quick.map((q, i) => (
          <TouchableOpacity key={q.label} style={[s.qBtn, active === i && s.qBtnOn]} onPress={() => go(q.route, i)}>
            <Text style={[s.qText, active === i && s.qTextOn]}>{q.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <View style={s.phone}>
        <View style={s.screen}>
          <NavigationContainer ref={ref} documentTitle={{ enabled: false }}>
            <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName={cfg.start.name}>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
              <Stack.Screen name="CoordinatorPortal" component={CoordinatorPortal} />
              <Stack.Screen name="TeacherPortal" component={TeacherPortal} initialParams={cfg.start.name === 'TeacherPortal' ? cfg.start.params : undefined} />
              <Stack.Screen name="StudentPortal" component={StudentPortal} initialParams={cfg.start.name === 'StudentPortal' ? cfg.start.params : undefined} />
            </Stack.Navigator>
          </NavigationContainer>
        </View>
      </View>
    </View>
  );
}

function ResetButton({ onDone }) {
  const { resetDemo } = useDepartment();
  const { resetAttendance } = useAttendance();
  return (
    <TouchableOpacity
      style={s.reset}
      onPress={async () => {
        await resetDemo();
        await resetAttendance();
        onDone();
      }}
    >
      <Text style={s.resetText}>↺ Reset demo data</Text>
    </TouchableOpacity>
  );
}

function Page() {
  const [gen, setGen] = useState(0);
  return (
    <ScrollView style={s.page} contentContainerStyle={s.pageInner}>
      <View style={s.head}>
        <View style={{ flex: 1, minWidth: 280 }}>
          <Text style={s.h1}>OBEtrack · live simulation</Text>
          <Text style={s.lead}>
            The real app (web build), three phones at once on one shared department. Every tap is live; changes on one phone show on the others immediately. Demo data resets with the button.
          </Text>
        </View>
        <ResetButton onDone={() => setGen((g) => g + 1)} />
      </View>
      <View style={s.tryBox}>
        <Text style={s.tryTitle}>Try this</Text>
        {TRY.map(([who, what], i) => (
          <Text key={i} style={s.tryLine}>
            <Text style={s.tryWho}>{i + 1}. {who}: </Text>
            {what}
          </Text>
        ))}
        <Text style={s.tryNote}>Excel downloads are blocked inside the claude.ai viewer; they work in the app and when this file is opened directly in a browser.</Text>
      </View>
      <View style={s.row} key={gen}>
        {PHONES.map((p) => (
          <Phone key={p.key} cfg={p} />
        ))}
      </View>
    </ScrollView>
  );
}

export default function App() {
  return (
    <DepartmentProvider>
      <AttendanceProvider>
        <Page />
      </AttendanceProvider>
    </DepartmentProvider>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#0B1120' },
  pageInner: { padding: 20, paddingBottom: 40 },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: 12, maxWidth: 1260, alignSelf: 'center', width: '100%' },
  h1: { color: '#fff', fontSize: 24, fontWeight: '700' },
  lead: { color: '#94A3B8', fontSize: 13, marginTop: 4, lineHeight: 19, maxWidth: 760 },
  reset: { borderWidth: 1, borderColor: '#334155', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, marginTop: 6 },
  resetText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  tryBox: { backgroundColor: '#111827', borderWidth: 1, borderColor: '#1F2937', borderRadius: 10, padding: 14, marginBottom: 18, maxWidth: 1260, alignSelf: 'center', width: '100%' },
  tryTitle: { color: '#E2E8F0', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  tryLine: { color: '#CBD5E1', fontSize: 13, lineHeight: 20 },
  tryWho: { color: '#93C5FD', fontWeight: '700' },
  tryNote: { color: '#64748B', fontSize: 11, marginTop: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  col: { width: 400, marginHorizontal: 10, marginBottom: 24, alignItems: 'center' },
  colTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  colTag: { color: '#94A3B8', fontSize: 12, marginTop: 2, marginBottom: 8 },
  quick: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginBottom: 10, minHeight: 64 },
  qBtn: { borderWidth: 1, borderColor: '#334155', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 5, margin: 3 },
  qBtnOn: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  qText: { color: '#CBD5E1', fontSize: 12, fontWeight: '600' },
  qTextOn: { color: '#fff' },
  phone: { width: 390, height: 800, borderRadius: 44, padding: 10, backgroundColor: '#020617', borderWidth: 2, borderColor: '#334155' },
  screen: { flex: 1, borderRadius: 34, overflow: 'hidden', backgroundColor: '#F8FAFC' },
});
