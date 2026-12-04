// TeacherPortal — everything a teacher sees after login. The head of the
// department is a teacher too and opens this portal from the admin portal.
// Root stack → TeacherPortal (this) → its own stack: tabs + course screens.
import React, { useContext, useMemo } from 'react';
import { Platform } from 'react-native';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { TeacherContext } from '../../context/AttendanceContext';
import { useDepartment, useSignOut } from '../../context/DepartmentContext';
import { facultyById } from '../../data/attendanceData';
import { stackOptions, tabOptions } from '../../components/ui';
import { C } from '../../theme';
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
// Desktop (web, wide window): sidebar + header around the same stack.
import DesktopTeacherShell, { useIsDesktop } from '../desktop/DesktopTeacherShell';
import DesktopHeader from '../../components/desktop/DesktopHeader';
import DesktopDashboardScreen from '../desktop/dashboard/DesktopDashboardScreen';
import DesktopMarksScreen from '../desktop/marks/DesktopMarksScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const IS_WEB = Platform.OS === 'web';

// Desktop: every page gets DesktopHeader; the phone header is not used.
// Desktop: the desktop header on every page; the phone's pages (course page,
// attendance, profile …) keep their phone width in the middle of the window,
// only the dashboard and the marks grid use the full width.
const WIDE_ROUTES = ['DesktopDashboard', 'DesktopMarks', 'MarksEntry'];
const desktopStackOptions = ({ route }) => ({
  ...stackOptions,
  headerShown: true,
  header: (props) => <DesktopHeader {...props} />,
  contentStyle: WIDE_ROUTES.includes(route.name)
    ? { backgroundColor: C.bg }
    : { backgroundColor: C.bg, width: '100%', maxWidth: 720, alignSelf: 'center' },
});
const TAB_TITLES = { Today: 'Today', Courses: 'My Courses', Profile: 'Profile' };
const desktopTabsOptions = ({ route }) => ({ title: TAB_TITLES[getFocusedRouteNameFromRoute(route) || (route.params && route.params.screen) || 'Today'] });

// Marks: the phone screen, or on the desktop the spreadsheet grid. Both take
// the same params ({ offeringId, sheet, g, field }) and save the same way.
function MarksEntryRoute(props) {
  return useIsDesktop() ? <DesktopMarksScreen {...props} /> : <MarksEntryScreen {...props} />;
}

function TeacherTabs() {
  const { logout, fromAdmin } = useContext(TeacherContext);
  const desktop = useIsDesktop();
  const phoneOptions = tabOptions(logout, fromAdmin ? 'Back to admin' : 'Log out');
  // Desktop: the sidebar replaces the tab bar and DesktopHeader the tab header.
  const screenOptions = desktop ? (p) => ({ ...phoneOptions(p), headerShown: false, tabBarStyle: { display: 'none' } }) : phoneOptions;
  return (
    <Tab.Navigator screenOptions={screenOptions}>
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
  const desktop = useIsDesktop();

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
      <Stack.Navigator
        screenOptions={desktop ? desktopStackOptions : stackOptions}
        initialRouteName={desktop ? 'DesktopDashboard' : 'TeacherTabs'}
        layout={IS_WEB ? (props) => <DesktopTeacherShell desktop={desktop} {...props} /> : undefined}
      >
        <Stack.Screen name="TeacherTabs" component={TeacherTabs} options={desktop ? desktopTabsOptions : { headerShown: false }} />
        <Stack.Screen name="CourseHome" component={CourseHomeScreen} options={{ title: 'Course' }} />
        <Stack.Screen name="CourseProfile" component={CourseProfileScreen} options={{ title: 'Course profile' }} />
        <Stack.Screen name="Assessment" component={AssessmentScreen} options={{ title: 'Assessment' }} />
        <Stack.Screen name="MarksEntry" component={IS_WEB ? MarksEntryRoute : MarksEntryScreen} options={{ title: 'Marks' }} />
        <Stack.Screen name="Attainment" component={AttainmentScreen} options={{ title: 'Performance' }} />
        <Stack.Screen name="StudentOBE" component={StudentOBEScreen} options={{ title: 'Student' }} />
        <Stack.Screen name="ProjectMarking" component={ProjectMarkingScreen} options={{ title: 'Project supervision' }} />
        <Stack.Screen name="CourseAttendance" component={CourseAttendanceScreen} options={{ title: 'Attendance' }} />
        <Stack.Screen name="NewClass" component={NewClassScreen} options={{ title: 'New class day' }} />
        <Stack.Screen name="TakeAttendance" component={TakeAttendanceScreen} options={{ title: 'Take attendance' }} />
        <Stack.Screen name="StudentAttendance" component={StudentAttendanceScreen} options={{ title: 'Student' }} />
        <Stack.Screen name="MergedDay" component={MergedDayScreen} options={{ title: 'Merged sheet' }} />
        {IS_WEB ? (
          <>
            <Stack.Screen name="DesktopDashboard" component={DesktopDashboardScreen} options={{ title: 'Dashboard' }} />
            <Stack.Screen name="DesktopMarks" component={DesktopMarksScreen} options={{ title: 'Marks Entry' }} />
          </>
        ) : null}
      </Stack.Navigator>
    </TeacherContext.Provider>
  );
}

