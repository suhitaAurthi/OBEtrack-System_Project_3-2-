import React from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './screens/LoginScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';
import CoordinatorDashboardScreen from './screens/coordinator/CoordinatorDashboardScreen';
import TeacherPortal from './screens/teacher/TeacherPortal';
import StudentPortal from './screens/student/StudentPortal';
import SyncStatus from './components/SyncStatus';
import { StoreProvider } from './context/AdminContext';
import { DepartmentProvider } from './context/DepartmentContext';
import { AttendanceProvider } from './context/AttendanceContext';
import { setupNotificationHandling } from './utils/push';
import { installWebConfirm } from './utils/webConfirm';
import { C } from './theme';

// Page colour behind every screen (also around the centred phone-width
// pages of the desktop teacher portal).
const NAV_THEME = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.bg } };

const Stack = createNativeStackNavigator();

// Show attendance alerts that arrive while the app is open.
setupNotificationHandling();
// Web: "Delete this?" questions use the browser's confirm box.
installWebConfirm();

// Head (admin) and coordinator portals use StoreProvider (context/AdminContext),
// which reads the signed-in session and shared data from DepartmentProvider.
// Teacher and student portals use DepartmentProvider + AttendanceProvider.
export default function App() {
  return (
    <SafeAreaProvider>
      {/* One shared store, so the coordinator's changes are still there when the head signs in. */}
      <DepartmentProvider>
        <StoreProvider>
          <AttendanceProvider>
            <View style={{ flex: 1 }}>
              <NavigationContainer theme={NAV_THEME}>
                <StatusBar style="dark" />
                <Stack.Navigator screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="Login" component={LoginScreen} />
                  <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
                  <Stack.Screen name="CoordinatorDashboard" component={CoordinatorDashboardScreen} />
                  <Stack.Screen name="TeacherPortal" component={TeacherPortal} />
                  <Stack.Screen name="StudentPortal" component={StudentPortal} />
                </Stack.Navigator>
              </NavigationContainer>
              <SyncStatus />
            </View>
          </AttendanceProvider>
        </StoreProvider>
      </DepartmentProvider>
    </SafeAreaProvider>
  );
}
