import React from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './screens/LoginScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';
import CoordinatorPortal from './screens/coordinator/CoordinatorPortal';
import TeacherPortal from './screens/teacher/TeacherPortal';
import StudentPortal from './screens/student/StudentPortal';
import SyncStatus from './components/SyncStatus';
import { DepartmentProvider } from './context/DepartmentContext';
import { AttendanceProvider } from './context/AttendanceContext';
import { setupNotificationHandling } from './utils/push';

const Stack = createNativeStackNavigator();

// Show attendance alerts that arrive while the app is open.
setupNotificationHandling();

export default function App() {
  return (
    <SafeAreaProvider>
      <DepartmentProvider>
        <AttendanceProvider>
          <View style={{ flex: 1 }}>
            <NavigationContainer>
              <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="Login" component={LoginScreen} />
                <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
                <Stack.Screen name="CoordinatorPortal" component={CoordinatorPortal} />
                <Stack.Screen name="TeacherPortal" component={TeacherPortal} />
                <Stack.Screen name="StudentPortal" component={StudentPortal} />
              </Stack.Navigator>
            </NavigationContainer>
            <SyncStatus />
          </View>
        </AttendanceProvider>
      </DepartmentProvider>
    </SafeAreaProvider>
  );
}
