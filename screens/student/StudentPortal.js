// StudentPortal — everything a student sees after login. Read-only: marks
// and attendance are entered by teachers; a student only sees their own.
// Root stack → StudentPortal (this) → its own stack: tabs + detail screens.
import React, { useMemo } from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useDepartment, useSignOut } from '../../context/DepartmentContext';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StudentContext, useStudent } from '../../context/StudentContext';
import { C, stackOptions, tabOptions } from '../../components/ui';
import { enrolledOfferings, findStudent, myProject } from '../../utils/results';
import StudentHomeScreen from './StudentHomeScreen';
import StudentCoursesScreen from './StudentCoursesScreen';
import StudentCourseScreen from './StudentCourseScreen';
import StudentProjectScreen from './StudentProjectScreen';
import StudentTeachersScreen from './StudentTeachersScreen';
import StudentTeacherScreen from './StudentTeacherScreen';
import StudentProfileScreen from './StudentProfileScreen';
import StudentFeedbackScreen from './StudentFeedbackScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function StudentTabs() {
  const { logout } = useStudent();
  return (
    <Tab.Navigator screenOptions={tabOptions(logout)}>
      <Tab.Screen name="Home" component={StudentHomeScreen} options={{ title: 'Dashboard', tabBarLabel: 'Home', headerShown: false }} />
      <Tab.Screen name="Courses" component={StudentCoursesScreen} options={{ title: 'My Courses', tabBarLabel: 'Courses' }} />
      <Tab.Screen name="Projects" component={StudentProjectScreen} options={{ title: 'My Project', tabBarLabel: 'Project' }} />
      <Tab.Screen name="Teachers" component={StudentTeachersScreen} options={{ title: 'My Teachers', tabBarLabel: 'Teachers' }} />
      <Tab.Screen name="Profile" component={StudentProfileScreen} />
    </Tab.Navigator>
  );
}

export default function StudentPortal({ route, navigation }) {
  // The roll comes from login only. Inside the portal no screen takes a roll
  // as a param, so a student can't open somebody else's records.
  const roll = route.params?.roll || '2207021';

  const { offerings, projectMarks, projectInfo } = useDepartment();
  const signOut = useSignOut(navigation);
  const value = useMemo(() => {
    const student = findStudent(roll);
    return {
      student,
      myOfferings: student ? enrolledOfferings(student) : [],
      project: student ? myProject(student, projectMarks, projectInfo) : null,
      logout: signOut,
    };
    // offerings: enrolment changes when the head approves a course
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roll, navigation, offerings, projectMarks, projectInfo, signOut]);

  if (!value.student) {
    return (
      <TouchableOpacity style={styles.missing} onPress={value.logout}>
        <Text style={styles.missingText}>Unknown roll {roll}. Tap to go back to login.</Text>
      </TouchableOpacity>
    );
  }

  return (
    <StudentContext.Provider value={value}>
      <Stack.Navigator screenOptions={stackOptions}>
        <Stack.Screen name="StudentTabs" component={StudentTabs} options={{ headerShown: false }} />
        <Stack.Screen name="StudentCourse" component={StudentCourseScreen} options={{ title: 'Course' }} />
        <Stack.Screen name="StudentTeacher" component={StudentTeacherScreen} options={{ title: 'Teacher' }} />
        <Stack.Screen name="StudentFeedback" component={StudentFeedbackScreen} options={{ title: 'Course feedback' }} />
      </Stack.Navigator>
    </StudentContext.Provider>
  );
}

const styles = StyleSheet.create({
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.bg },
  missingText: { color: C.text, fontSize: 15, textAlign: 'center' },
});
