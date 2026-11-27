// TeacherPortal — everything a teacher sees after login. The head of the
// department is a teacher too and opens this portal from the admin portal.
// Root stack → TeacherPortal (this) → its own stack: tabs + course screens.
import React, { useContext, useMemo } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { TeacherContext } from '../../context/AttendanceContext';
import { useDepartment, useSignOut } from '../../context/DepartmentContext';
import { facultyById } from '../../data/attendanceData';
import { stackOptions, tabOptions } from '../../components/ui';
import TeacherTodayScreen from './TeacherTodayScreen';
import TeacherCoursesScreen from './TeacherCoursesScreen';
import TeacherProfileScreen from './TeacherProfileScreen';
import CourseHomeScreen from './CourseHomeScreen';
import CourseProfileScreen from './CourseProfileScreen';
import AssessmentScreen from './AssessmentScreen';
import MarksEntryScreen from './MarksEntryScreen';
import AttainmentScreen from './AttainmentScreen';
import StudentOBEScreen from './StudentOBEScreen';
import ProjectMarkingScreen from './ProjectMarkingScreen';
import CourseAttendanceScreen from './CourseAttendanceScreen';
import NewClassScreen from './NewClassScreen';
import TakeAttendanceScreen from './TakeAttendanceScreen';
import StudentAttendanceScreen from './StudentAttendanceScreen';
import MergedDayScreen from './MergedDayScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function TeacherTabs() {
  const { logout, fromAdmin } = useContext(TeacherContext);
  return (
    <Tab.Navigator screenOptions={tabOptions(logout, fromAdmin ? 'Back to admin' : 'Log out')}>
      <Tab.Screen name="Today" component={TeacherTodayScreen} options={{ headerShown: false }} />
      <Tab.Screen name="Courses" component={TeacherCoursesScreen} options={{ title: 'My Courses' }} />
      <Tab.Screen name="Profile" component={TeacherProfileScreen} />
    </Tab.Navigator>
  );
}

export default function TeacherPortal({ route, navigation }) {
  const teacherId = route.params?.teacherId || 't1';
  const fromAdmin = Boolean(route.params?.fromAdmin);
  const { offerings, faculty } = useDepartment();
  const signOut = useSignOut(navigation);

  const value = useMemo(() => {
    const mine = offerings.filter((o) => o.status === 'approved' && o.teacherIds.includes(teacherId));
    return {
      teacher: facultyById(teacherId),
      myOfferings: mine.filter((o) => !o.archived),
      pastOfferings: mine.filter((o) => o.archived),
      // The head returns to the admin portal; everyone else signs out.
      logout: () => (fromAdmin ? navigation.goBack() : signOut()),
      fromAdmin,
    };
    // faculty: re-read the teacher after an edit
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [teacherId, offerings, faculty, navigation, fromAdmin, signOut]);

  if (!value.teacher) return null;

  return (
    <TeacherContext.Provider value={value}>
      <Stack.Navigator screenOptions={stackOptions}>
        <Stack.Screen name="TeacherTabs" component={TeacherTabs} options={{ headerShown: false }} />
        <Stack.Screen name="CourseHome" component={CourseHomeScreen} options={{ title: 'Course' }} />
        <Stack.Screen name="CourseProfile" component={CourseProfileScreen} options={{ title: 'Course profile' }} />
        <Stack.Screen name="Assessment" component={AssessmentScreen} options={{ title: 'Assessment' }} />
        <Stack.Screen name="MarksEntry" component={MarksEntryScreen} options={{ title: 'Marks' }} />
        <Stack.Screen name="Attainment" component={AttainmentScreen} options={{ title: 'Performance' }} />
        <Stack.Screen name="StudentOBE" component={StudentOBEScreen} options={{ title: 'Student' }} />
        <Stack.Screen name="ProjectMarking" component={ProjectMarkingScreen} options={{ title: 'Project supervision' }} />
        <Stack.Screen name="CourseAttendance" component={CourseAttendanceScreen} options={{ title: 'Attendance' }} />
        <Stack.Screen name="NewClass" component={NewClassScreen} options={{ title: 'New class day' }} />
        <Stack.Screen name="TakeAttendance" component={TakeAttendanceScreen} options={{ title: 'Take attendance' }} />
        <Stack.Screen name="StudentAttendance" component={StudentAttendanceScreen} options={{ title: 'Student' }} />
        <Stack.Screen name="MergedDay" component={MergedDayScreen} options={{ title: 'Merged sheet' }} />
      </Stack.Navigator>
    </TeacherContext.Provider>
  );
}

