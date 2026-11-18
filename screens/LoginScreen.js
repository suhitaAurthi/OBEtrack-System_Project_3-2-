import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
<<<<<<< HEAD
import { SafeAreaView } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { colors } from '../theme';

const ROLES = ['Student', 'Teacher', 'Coordinator', 'Head'];

// Hardcoded credentials until the backend auth API is wired up.
// Head = department head (admin). Coordinator = course and routine coordinator.
const HARDCODED_USERS = {
  Head: { username: 'admin', password: 'admin123' },
  Coordinator: { username: 'coordinator', password: 'coord123' },
  Teacher: { username: 'teacher', password: 'teacher123' },
  Student: { username: 'student', password: 'student123' },
};

export default function LoginScreen({ navigation }) {
  const [role, setRole] = useState('Head');
=======
import { ADMIN_LOGIN, COORDINATOR_LOGIN, FACULTY_PASSWORD, facultyByUsername } from '../data/attendanceData';
import { STUDENT_PASSWORD } from '../data/studentData';
import { findStudent } from '../utils/results';
import { useDepartment } from '../context/DepartmentContext';
import { C } from '../theme';

const ROLES = ['Student', 'Teacher', 'Coordinator', 'Admin'];

// Head (Admin) and Coordinator use fixed ("static") logins; teachers and
// students sign in with their own username / roll, like KUET automation.
// Replace with the Laravel auth API (Sanctum) once it exists.

export default function LoginScreen({ navigation }) {
  const { coordinatorId } = useDepartment();
  const [role, setRole] = useState('Admin');
>>>>>>> 0762fc6 (added backend portions)
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [])
  );

  const handleLogin = () => {
<<<<<<< HEAD
    const expected = HARDCODED_USERS[role];
    if (username === expected.username && password === expected.password) {
      if (role === 'Head') navigation.replace('AdminDashboard');
      else if (role === 'Coordinator') navigation.replace('CoordinatorDashboard');
      else if (role === 'Teacher') navigation.replace('TeacherPortal', {});
      else Alert.alert('Student portal', 'The student portal isn’t part of this build yet.');
=======
    // Faculty (non-admin teachers) sign in with their own username.
    if (role === 'Teacher') {
      const teacher = facultyByUsername(username);
      if (teacher && password === FACULTY_PASSWORD) {
        navigation.replace('TeacherPortal', { teacherId: teacher.id });
      } else {
        Alert.alert('Login failed', 'Incorrect username or password for this role.');
      }
      return;
    }
    // Students sign in with their 7-digit roll (e.g. 2207021).
    if (role === 'Student') {
      const student = findStudent(username);
      if (student && password === STUDENT_PASSWORD) {
        navigation.replace('StudentPortal', { roll: student.roll });
      } else {
        Alert.alert('Login failed', 'Use your 7-digit roll as the username, e.g. 2207021.');
      }
      return;
    }
    if (role === 'Coordinator') {
      if (username.trim().toLowerCase() === COORDINATOR_LOGIN.username && password === COORDINATOR_LOGIN.password) {
        if (!coordinatorId) {
          Alert.alert('No coordinator', 'The head of the department has not picked a course coordinator yet.');
          return;
        }
        navigation.replace('CoordinatorPortal');
      } else {
        Alert.alert('Login failed', 'Incorrect username or password for this role.');
      }
      return;
    }
    if (username.trim().toLowerCase() === ADMIN_LOGIN.username && password === ADMIN_LOGIN.password) {
      navigation.replace('AdminDashboard');
>>>>>>> 0762fc6 (added backend portions)
    } else {
      Alert.alert('Login failed', 'Incorrect username or password for this role.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <Text style={styles.kicker}>CSE, KUET</Text>
          <Text style={styles.title}>OBE System</Text>
          <Text style={styles.subtitle}>Outcome-based education records for the department. Sign in with your role.</Text>

          <Text style={styles.label}>Select role</Text>
          <View style={styles.roleRow}>
            {ROLES.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.roleChip, role === r && styles.roleChipActive]}
                onPress={() => setRole(r)}
              >
                <Text style={[styles.roleChipText, role === r && styles.roleChipTextActive]}>
                  {r}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Username</Text>
          <TextInput
            style={styles.input}
<<<<<<< HEAD
            placeholder="Enter username"
            placeholderTextColor="#7D89A3"
=======
            placeholder={role === 'Student' ? 'Roll, e.g. 2207021' : 'Enter username'}
>>>>>>> 0762fc6 (added backend portions)
            autoCapitalize="none"
            keyboardType={role === 'Student' ? 'number-pad' : 'default'}
            value={username}
            onChangeText={setUsername}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter password"
            placeholderTextColor="#7D89A3"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity style={styles.button} onPress={handleLogin}>
            <Text style={styles.buttonText}>Log In</Text>
          </TouchableOpacity>

          <Text style={styles.hint}>
<<<<<<< HEAD
            {'Demo logins\nHead: admin / admin123\nCoordinator: coordinator / coord123'}
=======
            {role === 'Teacher'
              ? 'Demo teacher login → kamrul / teacher123 (also shirin, jashim, anwar)'
              : role === 'Student'
              ? 'Demo student login → 2207021 / student123 (any 2K21–2K24 roll works)'
              : role === 'Coordinator'
              ? 'Demo coordinator login → coordinator / coord123'
              : 'Demo admin (head) login → admin / admin123'}
>>>>>>> 0762fc6 (added backend portions)
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
<<<<<<< HEAD
  safe: { flex: 1, backgroundColor: colors.ink },
=======
  safe: { flex: 1, backgroundColor: C.navy },
>>>>>>> 0762fc6 (added backend portions)
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  kicker: { color: colors.onInkMuted, fontSize: 14, fontWeight: '700' },
  title: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 4 },
  subtitle: { fontSize: 14, color: colors.onInkMuted, marginTop: 8, marginBottom: 28, lineHeight: 20 },
  label: { color: '#D5DBE8', marginBottom: 6, marginTop: 16, fontSize: 13, fontWeight: '600' },
  roleRow: { flexDirection: 'row', backgroundColor: '#22314F', borderRadius: 10, padding: 3 },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
<<<<<<< HEAD
  roleChipActive: { backgroundColor: '#fff' },
  roleChipText: { color: colors.onInkMuted, fontWeight: '700', fontSize: 12.5 },
  roleChipTextActive: { color: colors.ink },
=======
  roleChipActive: { backgroundColor: C.blue, borderColor: C.blue },
  roleChipText: { color: '#94A3B8', fontWeight: '600', fontSize: 12 },
  roleChipTextActive: { color: '#fff' },
>>>>>>> 0762fc6 (added backend portions)
  input: {
    backgroundColor: '#1C2A47',
    color: '#fff',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#2E3F63',
  },
  button: {
<<<<<<< HEAD
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 15,
=======
    backgroundColor: C.blue,
    borderRadius: 8,
    paddingVertical: 14,
>>>>>>> 0762fc6 (added backend portions)
    alignItems: 'center',
    marginTop: 28,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hint: { color: '#7D89A3', fontSize: 12.5, textAlign: 'center', marginTop: 16 },
});
