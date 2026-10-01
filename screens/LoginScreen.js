import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';

const ROLES = ['Student', 'Teacher', 'Admin'];

// Hardcoded credentials until the backend auth API is wired up.
const HARDCODED_USERS = {
  Admin: { username: 'admin', password: 'admin123' },
  Teacher: { username: 'teacher', password: 'teacher123' },
  Student: { username: 'student', password: 'student123' },
};

export default function LoginScreen({ navigation }) {
  const [role, setRole] = useState('Admin');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const handleLogin = () => {
    const expected = HARDCODED_USERS[role];
    if (username === expected.username && password === expected.password) {
      if (role === 'Admin') {
        navigation.replace('AdminDashboard');
      } else {
        Alert.alert(
          `${role} login`,
          `${role} portal isn't built yet in this app — only Admin is wired up so far.`
        );
      }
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
            placeholder="Enter username"
            autoCapitalize="none"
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

          <TouchableOpacity style={styles.button} onPress={handleLogin}>
            <Text style={styles.buttonText}>Log In</Text>
          </TouchableOpacity>

          <Text style={styles.hint}>
            Demo admin login → admin / admin123
          </Text>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0F172A' },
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
  roleChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  roleChipText: { color: '#94A3B8', fontWeight: '600', fontSize: 13 },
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
    backgroundColor: '#2563EB',
    borderRadius: 8,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 26,
  },
  buttonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  hint: { color: '#64748B', fontSize: 12, textAlign: 'center', marginTop: 14 },
});
