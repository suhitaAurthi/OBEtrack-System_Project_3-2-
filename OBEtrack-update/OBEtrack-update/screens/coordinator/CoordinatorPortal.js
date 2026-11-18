// Coordinator portal — the course & routine coordinator (a teacher the head
// picks). Tabs: Allocation, Routine, Performance, Feedback.
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { stackOptions, tabOptions } from '../../components/ui';
import { useSignOut } from '../../context/DepartmentContext';
import AllocationScreen from './AllocationScreen';
import OfferingEditorScreen from './OfferingEditorScreen';
import RoutineScreen from '../shared/RoutineScreen';
import PerformanceScreen from '../shared/PerformanceScreen';
import FeedbackScreen from '../shared/FeedbackScreen';
import AttainmentScreen from '../teacher/AttainmentScreen';
import StudentOBEScreen from '../teacher/StudentOBEScreen';
import CourseProfileScreen from '../teacher/CourseProfileScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function CoordinatorTabs({ navigation }) {
  const root = navigation.getParent();
  const signOut = useSignOut(root);
  return (
    <Tab.Navigator screenOptions={tabOptions(signOut)}>
      <Tab.Screen name="Allocation" component={AllocationScreen} options={{ title: 'Allocation' }} />
      <Tab.Screen name="Routine" component={RoutineScreen} options={{ title: 'Routine' }} initialParams={{ editable: true }} />
      <Tab.Screen name="Performance" component={PerformanceScreen} options={{ title: 'Performance' }} />
      <Tab.Screen name="Feedback" component={FeedbackScreen} options={{ title: 'Feedback' }} />
    </Tab.Navigator>
  );
}

export default function CoordinatorPortal() {
  return (
    <Stack.Navigator screenOptions={stackOptions}>
      <Stack.Screen name="CoordinatorTabs" component={CoordinatorTabs} options={{ headerShown: false }} />
      <Stack.Screen name="OfferingEditor" component={OfferingEditorScreen} options={{ title: 'Course offering' }} />
      <Stack.Screen name="CourseAttainment" component={AttainmentScreen} options={{ title: 'Performance' }} initialParams={{ readOnly: true }} />
      <Stack.Screen name="StudentOBE" component={StudentOBEScreen} options={{ title: 'Student' }} />
      <Stack.Screen name="CourseProfile" component={CourseProfileScreen} options={{ title: 'Course profile' }} initialParams={{ readOnly: true }} />
    </Stack.Navigator>
  );
}
