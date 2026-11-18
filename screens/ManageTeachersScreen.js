<<<<<<< HEAD
// ManageTeachersScreen.js
// Head's Teachers tab. Two views: the teacher list (add, call, open a
// profile) and the department duties (set by the coordinator; the head
// reviews them).
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { DESIGNATIONS } from '../data/mockData';
import DutiesView from '../components/DutiesView';
import { callTeacher } from '../components/Review';
import {
  Screen, PageHeader, Segmented, SearchBox, Section, Row, Avatar, Badge, Chip,
  Button, Sheet, Field, IconButton, ProgressBar, EmptyState,
} from '../components/ui';
import { colors, space } from '../theme';

export default function ManageTeachersScreen({ navigation, route }) {
  const { teachers, loads, settings, duties, headTeacher, coordinatorTeacher, pending } = useAdmin();
  const [tab, setTab] = useState('teachers');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('name');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const p = route.params || {};
    if (p.tab) setTab(p.tab);
    if (p.add) {
      setTab('teachers');
      setAdding(true);
    }
    if (p.sort) {
      setTab('teachers');
      setSort(p.sort);
    }
  }, [route.params]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const strip = (n) => n.replace(/^(Dr\.|Md\.)\s*/, '');
    const filtered = teachers.filter((t) => `${t.name} ${t.designation} ${t.email} ${t.phone || ''}`.toLowerCase().includes(q));
    return [...filtered].sort((a, b) =>
      sort === 'load' ? (loads[b.id]?.hours || 0) - (loads[a.id]?.hours || 0) : strip(a.name).localeCompare(strip(b.name))
    );
  }, [teachers, query, sort, loads]);

  const vacant = duties.filter((d) => !d.teacherId).length;
  const dutyApprovals = pending.filter((c) => c.type === 'duty').length;

  return (
    <Screen>
      <PageHeader
        title="Teachers"
        subtitle={
          tab === 'teachers'
            ? `${teachers.length} teachers in the department`
            : `${duties.length} duties, ${vacant} vacant. Set by ${coordinatorTeacher?.name || 'the coordinator'}.`
        }
        right={tab === 'teachers' ? <Button small icon="plus" label="Add teacher" onPress={() => setAdding(true)} /> : null}
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'teachers', label: 'Teachers' },
          { value: 'duties', label: dutyApprovals ? `Duties (${dutyApprovals} to approve)` : 'Duties' },
        ]}
      />

      {tab === 'teachers' ? (
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          <View style={{ marginTop: space.md }}>
            <SearchBox value={query} onChangeText={setQuery} placeholder="Search by name, designation or phone" />
          </View>
          <View style={styles.sortRow}>
            <Text style={{ fontSize: 12.5, color: colors.muted }}>Sort by</Text>
            <Chip small label="Name" active={sort === 'name'} onPress={() => setSort('name')} />
            <Chip small label="Teaching load" active={sort === 'load'} onPress={() => setSort('load')} />
          </View>

          <Section flush style={{ marginTop: space.md }}>
            {list.length ? (
              list.map((t, i) => {
                const load = loads[t.id] || { hours: 0, items: [] };
                const over = load.hours > settings.maxTeacherLoad;
                const role = t.id === headTeacher?.id ? 'Head' : t.id === coordinatorTeacher?.id ? 'Coordinator' : null;
                return (
                  <Row
                    key={t.id}
                    last={i === list.length - 1}
                    onPress={() => navigation.navigate('TeacherDetail', { teacherId: t.id })}
                    left={<Avatar name={t.name} muted={t.status === 'leave'} />}
                    title={t.name}
                    subtitle={
                      load.items.length
                        ? `${t.designation}. ${load.items.map((x) => x.course.code.replace('CSE ', '')).join(', ')}`
                        : `${t.designation}. No courses this term`
                    }
                    right={
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <View style={{ alignItems: 'flex-end', width: 70 }}>
                          {t.status === 'leave' ? (
                            <Badge label="On leave" tone="warn" />
                          ) : (
                            <>
                              {role ? <Badge label={role} tone="ink" /> : null}
                              <Text style={[styles.hours, over && { color: colors.brick }]}>{load.hours} h</Text>
                              <View style={{ width: 56, marginTop: 3 }}>
                                <ProgressBar value={load.hours} max={settings.maxTeacherLoad} tone={over ? 'bad' : 'good'} height={4} />
                              </View>
                            </>
                          )}
                        </View>
                        <IconButton name="phone" color={colors.primary} label={`Call ${t.name}`} onPress={() => callTeacher(t)} style={{ marginLeft: 4 }} />
                      </View>
                    }
                    chevron={false}
                  />
                );
              })
            ) : (
              <EmptyState title="No teacher matches" body="Check the spelling or add the teacher." />
            )}
          </Section>
          <Text style={styles.footnote}>
            Load is weekly contact hours in the running term. The limit is {settings.maxTeacherLoad} h; change it in OBE and workload targets.
            Course and duty assignments are made by the coordinator and approved by you.
          </Text>
        </ScrollView>
      ) : (
        <DutiesView />
      )}

      <AddTeacherSheet visible={adding} onClose={() => setAdding(false)} />
    </Screen>
  );
}

export function AddTeacherSheet({ visible, onClose, teacher }) {
  const { addTeacher, updateTeacher, teachers } = useAdmin();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [designation, setDesignation] = useState('Lecturer');
=======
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
>>>>>>> 0762fc6 (added backend portions)

  useEffect(() => {
    if (visible) {
      setName(teacher?.name || '');
      setEmail(teacher?.email || '');
      setPhone(teacher?.phone || '');
      setDesignation(teacher?.designation || 'Lecturer');
    }
  }, [visible, teacher]);

  const save = () => {
    if (!name.trim() || !email.trim()) {
<<<<<<< HEAD
      Alert.alert('Name and email needed', 'Enter both the teacher’s name and email.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      Alert.alert('Check the email', 'That email address doesn’t look complete.');
      return;
    }
    if (phone.trim() && phone.replace(/[^\d]/g, '').length < 10) {
      Alert.alert('Check the phone number', 'Enter the full mobile number, for example 01711-000000.');
      return;
    }
    const clash = teachers.find((t) => t.email.toLowerCase() === email.trim().toLowerCase() && t.id !== teacher?.id);
    if (clash) {
      Alert.alert('Email already used', `${clash.name} already has this email.`);
      return;
    }
    if (teacher) updateTeacher(teacher.id, { name: name.trim(), email: email.trim(), phone: phone.trim(), designation });
    else addTeacher({ name, email, phone, designation });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={teacher ? 'Edit details' : 'Add teacher'}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button label={teacher ? 'Save details' : 'Add teacher'} onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <Field label="Full name" value={name} onChangeText={setName} placeholder="e.g. Dr. Ayesha Siddiqua" />
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="name@cse.kuet.ac.bd" autoCapitalize="none" keyboardType="email-address" />
      <Field label="Mobile number" value={phone} onChangeText={setPhone} placeholder="01711-000000" keyboardType="phone-pad" />
      <Text style={styles.fieldLabel}>Designation</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {DESIGNATIONS.map((d) => (
          <Chip key={d} label={d} active={designation === d} onPress={() => setDesignation(d)} />
        ))}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  sortRow: { flexDirection: 'row', alignItems: 'center', marginTop: space.sm, paddingHorizontal: space.xl, gap: space.sm },
  hours: { fontSize: 14, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'], marginTop: 2 },
  footnote: { fontSize: 12, color: colors.faint, marginHorizontal: space.xl, marginTop: space.md, lineHeight: 17 },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
=======
      setError('Please enter both name and email.');
      return;
    }
    if (faculty.some((f) => f.email.toLowerCase() === email.trim().toLowerCase())) {
      setError('A teacher with this email already exists.');
      return;
    }
    addTeacher({ name, email, phone, designation });
    setName('');
    setEmail('');
    setPhone('');
    setDesignation('');
    setError('');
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
        <Button title="+ Add Teacher" kind="success" onPress={handleAdd} />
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
              {!t.isHead && !isCoord && <Button small kind="secondary" title="Make coordinator" onPress={() => setCoordinator(t.id)} style={{ flex: 1 }} />}
            </View>
            {confirm === t.id && (
              <View style={s.confirm}>
                <Text style={s.teacherEmail}>
                  Remove {t.name}?{courses.length ? ` Their ${courses.length} course(s) go back to the coordinator for a new teacher.` : ''}
                  {isCoord ? ' You will need to pick a new coordinator.' : ''}
                </Text>
                <View style={s.actions}>
                  <Button small kind="secondary" title="Cancel" onPress={() => setConfirm(null)} style={{ flex: 1, marginRight: 8 }} />
                  <Button small kind="danger" title="Remove" onPress={() => { removeTeacher(t.id); setConfirm(null); }} style={{ flex: 1 }} />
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
>>>>>>> 0762fc6 (added backend portions)
});
