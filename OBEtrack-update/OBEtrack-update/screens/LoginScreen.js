import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { ADMIN_LOGIN, COORDINATOR_LOGIN, FACULTY_PASSWORD, facultyByUsername } from '../data/attendanceData';
import { STUDENT_PASSWORD } from '../data/studentData';
import { findStudent } from '../utils/results';
import { useDepartment } from '../context/DepartmentContext';
import { C } from '../theme';

const ROLES = ['Student', 'Teacher', 'Coordinator', 'Admin'];

// Head (Admin) and Coordinator use fixed ("static") logins; teachers and
// students sign in with their own username / roll, like KUET automation.
// Online (EXPO_PUBLIC_API_URL set) the server checks the password and the
// role (Laravel Sanctum); offline the demo logins below are used.

// Where each role lands after signing in.
function portalFor(user) {
  if (user.role === 'admin') return ['AdminDashboard'];
  if (user.role === 'coordinator') return ['CoordinatorPortal'];
  if (user.role === 'teacher') return ['TeacherPortal', { teacherId: user.teacherId }];
  return ['StudentPortal', { roll: user.roll }];
}

export default function LoginScreen({ navigation }) {
  const { coordinatorId, online, apiUrl, login, session, ready } = useDepartment();
  const [role, setRole] = useState('Admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const restored = useRef(false);

  // Online: a session saved on this phone signs straight in.
  useEffect(() => {
    if (online && ready && session && !restored.current) {
      restored.current = true;
      const [name, params] = portalFor(session.user);
      navigation.replace(name, params);
    }
  }, [online, ready, session, navigation]);

  const handleLogin = async () => {
    setError('');
    if (online) {
      if (!username.trim() || !password) {
        setError('Enter your username and password.');
        return;
      }
      setBusy(true);
      try {
        const user = await login(role, username, password);
        restored.current = true;
        const [name, params] = portalFor(user);
        navigation.replace(name, params);
      } catch (e) {
        setError(e.message || 'Could not sign in.');
        setBusy(false);
      }
      return;
    }
    const fail = (msg) => {
      setError(msg);
      Alert.alert('Login failed', msg);
    };
    // Faculty (non-admin teachers) sign in with their own username.
    if (role === 'Teacher') {
      const teacher = facultyByUsername(username);
      if (teacher && password === FACULTY_PASSWORD) {
        navigation.replace('TeacherPortal', { teacherId: teacher.id });
      } else {
        fail('Incorrect username or password for this role.');
      }
      return;
    }
    // Students sign in with their 7-digit roll (e.g. 2207021).
    if (role === 'Student') {
      const student = findStudent(username);
      if (student && password === STUDENT_PASSWORD) {
        navigation.replace('StudentPortal', { roll: student.roll });
      } else {
        fail('Use your 7-digit roll as the username, e.g. 2207021.');
      }
      return;
    }
    if (role === 'Coordinator') {
      if (username.trim().toLowerCase() === COORDINATOR_LOGIN.username && password === COORDINATOR_LOGIN.password) {
        if (!coordinatorId) {
          fail('The head of the department has not picked a course coordinator yet.');
          return;
        }
        navigation.replace('CoordinatorPortal');
      } else {
        fail('Incorrect username or password for this role.');
      }
      return;
    }
    if (username.trim().toLowerCase() === ADMIN_LOGIN.username && password === ADMIN_LOGIN.password) {
      navigation.replace('AdminDashboard');
    } else {
      fail('Incorrect username or password for this role.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <Text style={styles.title}>OBE System</Text>
          <Text style={styles.subtitle}>Sign in to continue</Text>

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
            placeholder={role === 'Student' ? 'Roll, e.g. 2207021' : 'Enter username'}
            autoCapitalize="none"
            keyboardType={role === 'Student' ? 'number-pad' : 'default'}
            value={username}
            onChangeText={setUsername}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter password"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {!!error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity style={[styles.button, busy && { opacity: 0.7 }]} onPress={handleLogin} disabled={busy || (online && !ready)}>
            {busy || (online && !ready) ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log In</Text>}
          </TouchableOpacity>

          <Text style={styles.hint}>
            {role === 'Teacher'
              ? 'Demo teacher login → kamrul / teacher123 (also shirin, jashim, anwar)'
              : role === 'Student'
              ? 'Demo student login → 2207021 / student123 (any 2K21–2K24 roll works)'
              : role === 'Coordinator'
              ? 'Demo coordinator login → coordinator / coord123'
              : 'Demo admin (head) login → admin / admin123'}
          </Text>
          <Text style={styles.mode}>{online ? `Connected to ${apiUrl}` : 'Offline demo (no server set)'}</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.navy },
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 28 },
  title: { fontSize: 30, fontWeight: '700', color: '#fff', textAlign: 'center' },
  subtitle: { fontSize: 14, color: '#94A3B8', textAlign: 'center', marginBottom: 32 },
  label: { color: '#CBD5E1', marginBottom: 6, marginTop: 14, fontSize: 13 },
  roleRow: { flexDirection: 'row', justifyContent: 'space-between' },
  roleChip: {
    flex: 1,
    paddingVertical: 10,
    marginHorizontal: 3,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
  },
  roleChipActive: { backgroundColor: C.blue, borderColor: C.blue },
  roleChipText: { color: '#94A3B8', fontWeight: '600', fontSize: 12 },
  roleChipTextActive: { color: '#fff' },
  input: {
    backgroundColor: '#1E293B',
    color: '#fff',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    borderWidth: 1,
    borderColor: '#334155',
  },
  button: {
    backgroundColor: C.blue,
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 26,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hint: { color: '#64748B', fontSize: 12, textAlign: 'center', marginTop: 14 },
  error: { color: '#FCA5A5', fontSize: 13, textAlign: 'center', marginTop: 14 },
  mode: { color: '#475569', fontSize: 11, textAlign: 'center', marginTop: 6 },
});
