import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { ADMIN_LOGIN, COORDINATOR_LOGIN, FACULTY_PASSWORD, facultyByUsername } from '../data/attendanceData';
import { STUDENT_PASSWORD } from '../data/studentData';
import { findStudent } from '../utils/results';
import { useDepartment } from '../context/DepartmentContext';
import { colors } from '../theme';

// Web: the browser paints saved usernames and passwords on a light blue
// background; keep the dark fields instead.
if (Platform.OS === 'web' && typeof document !== 'undefined' && !document.getElementById('login-autofill')) {
  const tag = document.createElement('style');
  tag.id = 'login-autofill';
  tag.textContent =
    ['#login-username', '#login-password']
      .map((id) => `${id}:-webkit-autofill,${id}:-webkit-autofill:hover,${id}:-webkit-autofill:focus`)
      .join(',') +
    '{' +
    '-webkit-box-shadow:0 0 0 1000px #1C2A47 inset;-webkit-text-fill-color:#fff;caret-color:#fff;' +
    'transition:background-color 9999s ease-out 0s}';
  document.head.appendChild(tag);
}

// What the user sees → the role name the server expects.
const ROLES = ['Student', 'Teacher', 'Coordinator', 'Head'];
const SERVER_ROLE = { Student: 'Student', Teacher: 'Teacher', Coordinator: 'Coordinator', Head: 'Admin' };

// Head and Coordinator use fixed ("static") logins; teachers and students
// sign in with their own username / roll, like KUET automation.
// Online (EXPO_PUBLIC_API_URL set) the server checks the password and the
// role (Laravel Sanctum); offline the demo logins below are used.

// Where each role lands after signing in.
function portalFor(user) {
  if (user.role === 'admin') return ['AdminDashboard'];
  if (user.role === 'coordinator') return ['CoordinatorDashboard'];
  if (user.role === 'teacher') return ['TeacherPortal', { teacherId: user.teacherId }];
  return ['StudentPortal', { roll: user.roll }];
}

const HINTS = {
  Head: 'Demo head login: admin / admin123',
  Coordinator: 'Demo coordinator login: coordinator / coord123',
  Teacher: 'Demo teacher login: kamrul / teacher123 (also shirin, jashim, anwar)',
  Student: 'Demo student login: 2207021 / student123 (any 2K21–2K24 roll works)',
};

export default function LoginScreen({ navigation }) {
  const { online, apiUrl, login, session, ready } = useDepartment();
  const [role, setRole] = useState('Head');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const restored = useRef(false);

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [])
  );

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
        const user = await login(SERVER_ROLE[role], username, password);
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
    const u = username.trim().toLowerCase();
    if (role === 'Teacher') {
      const teacher = facultyByUsername(username);
      if (teacher && password === FACULTY_PASSWORD) navigation.replace('TeacherPortal', { teacherId: teacher.id });
      else fail('Incorrect username or password for this role.');
      return;
    }
    if (role === 'Student') {
      const student = findStudent(username);
      if (student && password === STUDENT_PASSWORD) navigation.replace('StudentPortal', { roll: student.roll });
      else fail('Use your 7-digit roll as the username, e.g. 2207021.');
      return;
    }
    if (role === 'Coordinator') {
      if (u === COORDINATOR_LOGIN.username && password === COORDINATOR_LOGIN.password) navigation.replace('CoordinatorDashboard');
      else fail('Incorrect username or password for this role.');
      return;
    }
    if (u === ADMIN_LOGIN.username && password === ADMIN_LOGIN.password) navigation.replace('AdminDashboard');
    else fail('Incorrect username or password for this role.');
  };

  const waiting = busy || (online && !ready);

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={styles.container}>
          <Text style={styles.kicker}>Department of Computer Science and Engineering, KUET</Text>
          <Text style={styles.title}>OBE System</Text>
          <Text style={styles.subtitle}>Outcome-based education records for the department. Sign in with your role.</Text>

          <Text style={styles.label}>Select role</Text>
          <View style={styles.roleRow}>
            {ROLES.map((r) => (
              <TouchableOpacity
                key={r}
                style={[styles.roleChip, role === r && styles.roleChipActive]}
                onPress={() => {
                  setRole(r);
                  setError('');
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: role === r }}
              >
                <Text style={[styles.roleChipText, role === r && styles.roleChipTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>Username</Text>
          <TextInput
            nativeID="login-username"
            style={styles.input}
            placeholder={role === 'Student' ? 'Roll, e.g. 2207021' : 'Enter username'}
            placeholderTextColor="#7D89A3"
            autoCapitalize="none"
            keyboardType={role === 'Student' ? 'number-pad' : 'default'}
            value={username}
            onChangeText={setUsername}
          />

          <Text style={styles.label}>Password</Text>
          <TextInput
            nativeID="login-password"
            style={styles.input}
            placeholder="Enter password"
            placeholderTextColor="#7D89A3"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          {!!error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity style={[styles.button, waiting && { opacity: 0.7 }]} onPress={handleLogin} disabled={waiting}>
            {waiting ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Log In</Text>}
          </TouchableOpacity>

          {/* demo logins: offline only, never shown with the real database */}
          {!online && <Text style={styles.hint}>{HINTS[role]}</Text>}
          <Text style={styles.mode}>{online ? `Connected to ${apiUrl}` : 'Offline demo (no server set)'}</Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.ink },
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: 28, width: '100%', maxWidth: 480, alignSelf: 'center' },
  kicker: { color: colors.onInkMuted, fontSize: 14, fontWeight: '700' },
  title: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -0.5, marginTop: 4 },
  subtitle: { fontSize: 14, color: colors.onInkMuted, marginTop: 8, marginBottom: 28, lineHeight: 20 },
  label: { color: '#D5DBE8', marginBottom: 6, marginTop: 16, fontSize: 13, fontWeight: '600' },
  roleRow: { flexDirection: 'row', backgroundColor: '#22314F', borderRadius: 10, padding: 3 },
  roleChip: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  roleChipActive: { backgroundColor: '#fff' },
  roleChipText: { color: colors.onInkMuted, fontWeight: '700', fontSize: 12.5 },
  roleChipTextActive: { color: colors.ink },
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
  button: { backgroundColor: colors.primary, borderRadius: 10, paddingVertical: 15, alignItems: 'center', marginTop: 28 },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  error: { color: '#FCA5A5', fontSize: 13, textAlign: 'center', marginTop: 14 },
  hint: { color: '#7D89A3', fontSize: 12.5, textAlign: 'center', marginTop: 16 },
  mode: { color: '#5B6886', fontSize: 11, textAlign: 'center', marginTop: 6 },
});
