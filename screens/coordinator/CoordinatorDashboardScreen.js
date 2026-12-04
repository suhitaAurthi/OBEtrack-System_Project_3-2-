// CoordinatorDashboardScreen.js
// Root of the coordinator portal. The coordinator edits a working copy of
// course assignments, duties and routines; the head approves.
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { PortalProvider } from '../../context/AdminContext';
import { useSignOut } from '../../context/DepartmentContext';
import Icon from '../../components/Icon';
import { colors } from '../../theme';
import CoordinatorHomeScreen from './CoordinatorHomeScreen';
import AssignCoursesScreen from '../AssignCoursesScreen';
import RoutineScreen from '../admin/RoutineScreen';
import DutiesScreen from '../admin/DutiesScreen';

const Tab = createBottomTabNavigator();
const tabIcon = (name) => ({ color }) => <Icon name={name} size={22} color={color} />;

export default function CoordinatorDashboardScreen({ navigation }) {
  // Ends the online session too; replace('Login') alone sent the login
  // screen's saved-session check straight back into this portal.
  const signOut = useSignOut(navigation);
  return (
    <PortalProvider role="coordinator" onLogout={signOut}>
      <Tab.Navigator
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.faint,
          tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
          tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        }}
      >
        <Tab.Screen name="Home" component={CoordinatorHomeScreen} options={{ tabBarIcon: tabIcon('inbox') }} />
        <Tab.Screen name="Courses" component={AssignCoursesScreen} options={{ tabBarIcon: tabIcon('book') }} />
        <Tab.Screen name="Routine" component={RoutineScreen} options={{ tabBarIcon: tabIcon('calendar') }} />
        <Tab.Screen name="Duties" component={DutiesScreen} options={{ tabBarIcon: tabIcon('badge') }} />
      </Tab.Navigator>
    </PortalProvider>
  );
}
