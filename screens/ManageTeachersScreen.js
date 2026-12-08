// ManageTeachersScreen.js
// Head's Teachers tab. Two views: the teacher list (add, email, open a
// profile) and the department duties (set by the coordinator; the head
// reviews them).
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { DESIGNATIONS } from '../data/mockData';
import DutiesView from '../components/DutiesView';
import { emailTeacher } from '../components/Review';
import {
  Screen, PageHeader, Segmented, SearchBox, Section, Row, Avatar, Badge, Chip,
  Button, Sheet, Field, IconButton, ProgressBar, EmptyState,
} from '../components/headUi';
import { colors, space } from '../theme';
import { usePullToRefresh } from '../components/PullRefresh';

export default function ManageTeachersScreen({ navigation, route }) {
  const refreshControl = usePullToRefresh();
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
    const filtered = teachers.filter((t) => `${t.name} ${t.designation || ''} ${t.email || ''} ${t.phone || ''}`.toLowerCase().includes(q));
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
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl} keyboardShouldPersistTaps="handled">
          <View style={{ marginTop: space.md }}>
            <SearchBox value={query} onChangeText={setQuery} placeholder="Search by name, designation or email" />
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
                        ? `${t.designation ? `${t.designation}. ` : ''}${load.items.map((x) => x.course.code.replace('CSE ', '')).join(', ')}`
                        : `${t.designation ? `${t.designation}. ` : ''}No courses this term`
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
                        <IconButton name="mail" color={t.email ? colors.primary : colors.faint} label={`Email ${t.name}`} onPress={() => emailTeacher(t)} style={{ marginLeft: 4 }} />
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

  useEffect(() => {
    if (visible) {
      setName(teacher?.name || '');
      setEmail(teacher?.email || '');
      setPhone(teacher?.phone || '');
      setDesignation(teacher ? teacher.designation || '' : 'Lecturer');
    }
  }, [visible, teacher]);

  const save = () => {
    // a new teacher needs an email (it becomes their login); an existing
    // one may still be without it until the department has it
    if (!name.trim() || (!teacher && !email.trim())) {
      Alert.alert('Name and email needed', 'Enter both the teacher’s name and email.');
      return;
    }
    if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) {
      Alert.alert('Check the email', 'That email address doesn’t look complete.');
      return;
    }
    if (phone.trim() && phone.replace(/[^\d]/g, '').length < 10) {
      Alert.alert('Check the phone number', 'Enter the full mobile number, for example 01711-000000.');
      return;
    }
    const clash = email.trim() && teachers.find((t) => (t.email || '').toLowerCase() === email.trim().toLowerCase() && t.id !== teacher?.id);
    if (clash) {
      Alert.alert('Email already used', `${clash.name} already has this email.`);
      return;
    }
    if (teacher) updateTeacher(teacher.id, { name: name.trim(), email: email.trim() || null, phone: phone.trim(), designation: designation || null });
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
});
