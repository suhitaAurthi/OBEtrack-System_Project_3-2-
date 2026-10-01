import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import ManageTeachersScreen from './ManageTeachersScreen';
import PerformanceScreen from './PerformanceScreen';

const Tab = createBottomTabNavigator();

export default function AdminDashboardScreen({ navigation }) {
  return (
    <Tab.Navigator
      screenOptions={{
        headerRight: () => (
          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => navigation.replace('Login')}
          >
            <Text style={styles.logoutText}>Log out</Text>
          </TouchableOpacity>
        ),
        tabBarActiveTintColor: '#2563EB',
      }}
    >
      <Tab.Screen
        name="Teachers"
        component={ManageTeachersScreen}
        options={{ title: 'Teachers' }}
      />
      <Tab.Screen
        name="Performance"
        component={PerformanceScreen}
        options={{ title: 'Performance' }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  logoutBtn: { marginRight: 14 },
  logoutText: { color: '#DC2626', fontWeight: '700' },
});
