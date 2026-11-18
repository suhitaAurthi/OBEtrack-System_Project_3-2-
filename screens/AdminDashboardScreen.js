<<<<<<< HEAD
// AdminDashboardScreen.js
// Root of the head's (admin) portal: five tabs plus pushed detail screens.
// The head sees approved data and reviews the coordinator's changes.
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PortalProvider } from '../context/AdminContext';
import Icon from '../components/Icon';
import { colors } from '../theme';
import HomeScreen from './admin/HomeScreen';
import AssignCoursesScreen from './AssignCoursesScreen';
import ManageTeachersScreen from './ManageTeachersScreen';
import RoutineScreen from './admin/RoutineScreen';
import PerformanceScreen from './PerformanceScreen';
import TeacherDetailScreen from './admin/TeacherDetailScreen';
import NoticesScreen from './admin/NoticesScreen';
import ActivityScreen from './admin/ActivityScreen';
import SettingsScreen from './admin/SettingsScreen';
import ApprovalsScreen from './admin/ApprovalsScreen';
=======
// Admin portal — the head of the department. Tabs: Teachers, Courses
// (approvals), Performance, Feedback. The head also teaches, so the header
// has a button into their own teacher portal.
import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useDepartment } from '../context/DepartmentContext';
import { C, LogoutButton, TabIcon, stackOptions } from '../components/ui';
import { headOfDepartment } from '../data/attendanceData';
import ManageTeachersScreen from './ManageTeachersScreen';
import ApprovalsScreen from './admin/ApprovalsScreen';
import PerformanceScreen from './shared/PerformanceScreen';
import FeedbackScreen from './shared/FeedbackScreen';
import RoutineScreen from './shared/RoutineScreen';
import AttainmentScreen from './teacher/AttainmentScreen';
import StudentOBEScreen from './teacher/StudentOBEScreen';
import CourseProfileScreen from './teacher/CourseProfileScreen';
>>>>>>> 0762fc6 (added backend portions)

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

<<<<<<< HEAD
const tabIcon = (name) => ({ color }) => <Icon name={name} size={22} color={color} />;

function AdminTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarIcon: tabIcon('home') }} />
      <Tab.Screen name="Courses" component={AssignCoursesScreen} options={{ tabBarIcon: tabIcon('book') }} />
      <Tab.Screen name="Teachers" component={ManageTeachersScreen} options={{ tabBarIcon: tabIcon('people') }} />
      <Tab.Screen name="Routine" component={RoutineScreen} options={{ tabBarIcon: tabIcon('calendar') }} />
      <Tab.Screen name="OBE" component={PerformanceScreen} options={{ tabBarIcon: tabIcon('chart') }} />
=======
function AdminTabs({ navigation }) {
  const { offerings } = useDepartment();
  const head = headOfDepartment();
  const pending = offerings.filter((o) => o.status === 'proposed').length;
  const root = navigation.getParent();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerRight: () => (
          <View style={styles.headerRight}>
            {head && (
              <TouchableOpacity style={styles.teachBtn} onPress={() => root.navigate('TeacherPortal', { teacherId: head.id, fromAdmin: true })}>
                <Text style={styles.teachText}>My classes</Text>
              </TouchableOpacity>
            )}
            <LogoutButton onPress={() => root.replace('Login')} />
          </View>
        ),
        tabBarActiveTintColor: C.blue,
        tabBarInactiveTintColor: C.faint,
        sceneStyle: { backgroundColor: C.bg },
        tabBarIcon: ({ color }) => <TabIcon name={route.name.toLowerCase()} color={color} />,
      })}
    >
      <Tab.Screen name="Teachers" component={ManageTeachersScreen} options={{ title: 'Teachers' }} />
      <Tab.Screen name="Courses" component={ApprovalsScreen} options={{ title: 'Courses', tabBarBadge: pending || undefined }} />
      <Tab.Screen name="Performance" component={PerformanceScreen} options={{ title: 'Performance' }} />
      <Tab.Screen name="Feedback" component={FeedbackScreen} options={{ title: 'Feedback' }} />
>>>>>>> 0762fc6 (added backend portions)
    </Tab.Navigator>
  );
}

<<<<<<< HEAD
export default function AdminDashboardScreen({ navigation }) {
  return (
    <PortalProvider role="head" onLogout={() => navigation.replace('Login')}>
      <Stack.Navigator
        screenOptions={{
          headerStyle: { backgroundColor: colors.paper },
          headerTintColor: colors.ink,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.paper },
        }}
      >
        <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
        <Stack.Screen name="TeacherDetail" component={TeacherDetailScreen} options={{ title: 'Teacher profile' }} />
        <Stack.Screen name="Notices" component={NoticesScreen} options={{ title: 'Notices' }} />
        <Stack.Screen name="Activity" component={ActivityScreen} options={{ title: 'Activity log' }} />
        <Stack.Screen name="Settings" component={SettingsScreen} options={{ title: 'OBE and workload targets' }} />
        <Stack.Screen name="Approvals" component={ApprovalsScreen} options={{ title: 'Coordinator’s changes' }} />
      </Stack.Navigator>
    </PortalProvider>
  );
}
=======
export default function AdminDashboardScreen() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="AdminTabs" component={AdminTabs} options={{ headerShown: false }} />
      <Stack.Screen name="Routine" component={RoutineScreen} options={{ title: 'Routine' }} />
      <Stack.Screen name="CourseAttainment" component={AttainmentScreen} options={{ title: 'Performance' }} initialParams={{ readOnly: true }} />
      <Stack.Screen name="StudentOBE" component={StudentOBEScreen} options={{ title: 'Student' }} />
      <Stack.Screen name="CourseProfile" component={CourseProfileScreen} options={{ title: 'Course profile' }} initialParams={{ readOnly: true }} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  headerRight: { flexDirection: 'row', alignItems: 'center' },
  teachBtn: { marginRight: 14 },
  teachText: { color: C.blue, fontWeight: '700' },
});
>>>>>>> 0762fc6 (added backend portions)
