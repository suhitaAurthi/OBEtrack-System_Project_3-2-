// Admin portal — the head of the department. Tabs: Teachers, Courses
// (approvals), Performance, Feedback. The head also teaches, so the header
// has a button into their own teacher portal.
import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useDepartment, useSignOut } from '../context/DepartmentContext';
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

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function AdminTabs({ navigation }) {
  const { offerings } = useDepartment();
  const head = headOfDepartment();
  const pending = offerings.filter((o) => o.status === 'proposed').length;
  const root = navigation.getParent();
  const signOut = useSignOut(root);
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
            <LogoutButton onPress={signOut} />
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
    </Tab.Navigator>
  );
}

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
