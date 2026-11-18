import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import LoginScreen from './screens/LoginScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';
<<<<<<< HEAD
import CoordinatorDashboardScreen from './screens/coordinator/CoordinatorDashboardScreen';
import TeacherPortalScreen from './screens/TeacherPortalScreen';
import { StoreProvider } from './context/AdminContext';
=======
import CoordinatorPortal from './screens/coordinator/CoordinatorPortal';
import TeacherPortal from './screens/teacher/TeacherPortal';
import StudentPortal from './screens/student/StudentPortal';
import { DepartmentProvider } from './context/DepartmentContext';
import { AttendanceProvider } from './context/AttendanceContext';
>>>>>>> 0762fc6 (added backend portions)

const Stack = createNativeStackNavigator();

export default function App() {
  return (
<<<<<<< HEAD
    <SafeAreaProvider>
      {/* One shared store, so the coordinator's changes are still there when the head signs in. */}
      <StoreProvider>
        <NavigationContainer>
          <StatusBar style="dark" />
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
            <Stack.Screen name="CoordinatorDashboard" component={CoordinatorDashboardScreen} />
            {/* Placeholder until the teacher portal is merged in. */}
            <Stack.Screen name="TeacherPortal" component={TeacherPortalScreen} />
          </Stack.Navigator>
        </NavigationContainer>
      </StoreProvider>
    </SafeAreaProvider>
=======
    <DepartmentProvider>
      <AttendanceProvider>
        <NavigationContainer>
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="AdminDashboard" component={AdminDashboardScreen} />
            <Stack.Screen name="CoordinatorPortal" component={CoordinatorPortal} />
            <Stack.Screen name="TeacherPortal" component={TeacherPortal} />
            <Stack.Screen name="StudentPortal" component={StudentPortal} />
          </Stack.Navigator>
        </NavigationContainer>
      </AttendanceProvider>
    </DepartmentProvider>
>>>>>>> 0762fc6 (added backend portions)
  );
}
