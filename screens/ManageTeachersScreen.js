import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  SafeAreaView,
} from 'react-native';
import { INITIAL_TEACHERS } from '../data/mockData';

export default function ManageTeachersScreen() {
  const [teachers, setTeachers] = useState(INITIAL_TEACHERS);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  const handleAdd = () => {
    if (!name.trim() || !email.trim()) {
      Alert.alert('Missing info', 'Please enter both name and email.');
      return;
    }
    const newTeacher = {
      id: 't_' + Date.now(),
      name: name.trim(),
      email: email.trim(),
      assignedCourses: [],
    };
    setTeachers((prev) => [...prev, newTeacher]);
    setName('');
    setEmail('');
  };

  const handleRemove = (id, teacherName) => {
    Alert.alert(
      'Remove teacher',
      `Remove ${teacherName}? Their assigned courses will need reassigning.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => setTeachers((prev) => prev.filter((t) => t.id !== id)),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.header}>Manage Teachers</Text>

        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Teacher name"
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={styles.input}
            placeholder="Email"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TouchableOpacity style={styles.addButton} onPress={handleAdd}>
            <Text style={styles.addButtonText}>+ Add Teacher</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.listLabel}>{teachers.length} teacher(s)</Text>

        <FlatList
          data={teachers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingBottom: 20 }}
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.teacherName}>{item.name}</Text>
                <Text style={styles.teacherEmail}>{item.email}</Text>
                <Text style={styles.teacherCourses}>
                  {item.assignedCourses.length > 0
                    ? `Courses: ${item.assignedCourses.join(', ')}`
                    : 'No courses assigned yet'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.removeButton}
                onPress={() => handleRemove(item.id, item.name)}
              >
                <Text style={styles.removeButtonText}>Remove</Text>
              </TouchableOpacity>
            </View>
          )}
          ListEmptyComponent={
            <Text style={styles.empty}>No teachers yet — add one above.</Text>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1, padding: 20 },
  header: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginBottom: 16 },
  form: { marginBottom: 18 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    fontSize: 14,
  },
  addButton: {
    backgroundColor: '#16A34A',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addButtonText: { color: '#fff', fontWeight: '700' },
  listLabel: { color: '#64748B', fontSize: 13, marginBottom: 8 },
  card: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  teacherName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  teacherEmail: { fontSize: 12, color: '#64748B', marginTop: 2 },
  teacherCourses: { fontSize: 12, color: '#2563EB', marginTop: 4 },
  removeButton: {
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  removeButtonText: { color: '#DC2626', fontWeight: '700', fontSize: 12 },
  empty: { textAlign: 'center', color: '#94A3B8', marginTop: 30 },
});
