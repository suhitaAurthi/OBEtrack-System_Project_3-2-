// AdminDashboardScreen.js
// Root of the head's (admin) portal: five tabs plus pushed detail screens.
// The head sees approved data and reviews the coordinator's changes.
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { PortalProvider } from '../context/AdminContext';
import { useSignOut } from '../context/DepartmentContext';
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

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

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
    </Tab.Navigator>
  );
}

export default function AdminDashboardScreen({ navigation }) {
  // Ends the online session too; replace('Login') alone sent the login
  // screen's saved-session check straight back into this portal.
  const signOut = useSignOut(navigation);
  return (
    <PortalProvider role="head" onLogout={signOut}>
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
