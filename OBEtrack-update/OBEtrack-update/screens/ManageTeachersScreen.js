// Manage Teachers — the head of the department adds and removes teachers,
// picks the course & routine coordinator, and can call a teacher.
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Linking } from 'react-native';
import { useDepartment } from '../context/DepartmentContext';
import { Screen, PageHeader, Button, Card, Input, Notice, Pill, C } from '../components/ui';
import { isLive } from '../data/attendanceData';

export default function ManageTeachersScreen() {
  const { faculty, offerings, coordinatorId, addTeacher, removeTeacher, setCoordinator } = useDepartment();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('');
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);

  const [added, setAdded] = useState('');
  const [busy, setBusy] = useState(false);

  const handleAdd = async () => {
    if (!name.trim() || !email.trim()) {
      setError('Please enter both name and email.');
      return;
    }
    if (faculty.some((f) => f.email.toLowerCase() === email.trim().toLowerCase())) {
      setError('A teacher with this email already exists.');
      return;
    }
    setBusy(true);
    try {
      const res = await addTeacher({ name, email, phone, designation });
      setAdded(`${res.teacher.name} added. Login: ${res.teacher.username} / ${res.password} (ask them to change it).`);
      setName('');
      setEmail('');
      setPhone('');
      setDesignation('');
      setError('');
    } catch (e) {
      setError(e.message || 'Could not add the teacher.');
    }
    setBusy(false);
  };

  return (
    <Screen>
      <PageHeader title="Manage Teachers" />
      <View style={s.form}>
        <Input placeholder="Teacher name" value={name} onChangeText={setName} style={s.input} />
        <Input placeholder="Email" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} style={s.input} />
        <Input placeholder="Phone (optional)" keyboardType="phone-pad" value={phone} onChangeText={setPhone} style={s.input} />
        <Input placeholder="Designation (e.g. Lecturer)" value={designation} onChangeText={setDesignation} style={s.input} />
        {!!error && <Notice kind="error">{error}</Notice>}
        <Button title="+ Add Teacher" kind="success" onPress={handleAdd} loading={busy} />
        {!!added && <Notice kind="ok" style={{ marginTop: 8 }}>{added}</Notice>}
        <Text style={s.hint}>A new teacher signs in with the part of their email before @ and the demo password teacher123.</Text>
      </View>

      <Text style={s.listLabel}>{faculty.length} teacher(s)</Text>
      {faculty.map((t) => {
        const courses = offerings.filter((o) => isLive(o) && o.teacherIds.includes(t.id));
        const isCoord = coordinatorId === t.id;
        return (
          <Card key={t.id}>
            <View style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.teacherName}>{t.name}</Text>
                <Text style={s.teacherEmail}>
                  {t.designation} · {t.email}
                </Text>
                <Text style={s.teacherCourses}>{courses.length > 0 ? `Courses: ${courses.map((o) => `${o.code} (${o.batchId})`).join(', ')}` : 'No courses assigned yet'}</Text>
                <View style={s.pills}>
                  {t.isHead && <Pill label="Head" color={C.violet} soft={C.violetSoft} style={s.pill} />}
                  {isCoord && <Pill label="Coordinator" color={C.amber} soft={C.amberSoft} style={s.pill} />}
                </View>
              </View>
              {!t.isHead && (
                <TouchableOpacity style={s.removeButton} onPress={() => setConfirm(t.id)}>
                  <Text style={s.removeButtonText}>Remove</Text>
                </TouchableOpacity>
              )}
            </View>
            <View style={s.actions}>
              {!!t.phone && <Button small kind="secondary" title={`Call ${t.phone}`} onPress={() => Linking.openURL(`tel:${t.phone}`)} style={{ flex: 1, marginRight: 8 }} />}
              {!t.isHead && !isCoord && <Button small kind="secondary" title="Make coordinator" onPress={() => setCoordinator(t.id).catch(() => {})} style={{ flex: 1 }} />}
            </View>
            {confirm === t.id && (
              <View style={s.confirm}>
                <Text style={s.teacherEmail}>
                  Remove {t.name}?{courses.length ? ` Their ${courses.length} course(s) go back to the coordinator for a new teacher.` : ''}
                  {isCoord ? ' You will need to pick a new coordinator.' : ''}
                </Text>
                <View style={s.actions}>
                  <Button small kind="secondary" title="Cancel" onPress={() => setConfirm(null)} style={{ flex: 1, marginRight: 8 }} />
                  <Button small kind="danger" title="Remove" onPress={() => { removeTeacher(t.id).catch(() => {}); setConfirm(null); }} style={{ flex: 1 }} />
                </View>
              </View>
            )}
          </Card>
        );
      })}
      {!coordinatorId && <Notice kind="warn">No course coordinator. Pick one with "Make coordinator".</Notice>}
    </Screen>
  );
}

const s = StyleSheet.create({
  form: { marginBottom: 18 },
  input: { marginBottom: 10 },
  hint: { fontSize: 11, color: C.faint, marginTop: 8 },
  listLabel: { color: C.muted, fontSize: 13, marginBottom: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  teacherName: { fontSize: 15, fontWeight: '700', color: C.ink },
  teacherEmail: { fontSize: 12, color: C.muted, marginTop: 2 },
  teacherCourses: { fontSize: 12, color: C.blue, marginTop: 4 },
  pills: { flexDirection: 'row', marginTop: 6 },
  pill: { marginRight: 6 },
  removeButton: { backgroundColor: C.redSoft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  removeButtonText: { color: C.red, fontWeight: '700', fontSize: 12 },
  actions: { flexDirection: 'row', marginTop: 10 },
  confirm: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: C.line },
});
