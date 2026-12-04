// TeacherDetailScreen.js
// Head's view of one teacher: call or message them, status, load,
// courses, duties and weekly classes. Courses and duties are set by the
// coordinator, so here the head reviews them and can suggest changes.
import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../../context/AdminContext';
import { DUTY_TYPES } from '../../data/mockData';
import { DAYS, DAY_NAMES, periodByKey, slotTime, teacherWeek, contactHours } from '../../data/routineUtils';
import { AddTeacherSheet } from '../ManageTeachersScreen';
import { ReviewSheet, ChangeCard, callTeacher, messageTeacher } from '../../components/Review';
import {
  Section, Row, Avatar, Badge, Segmented, Button, ProgressBar, TypeBadge, EmptyState,
} from '../../components/headUi';
import { colors, space } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function TeacherDetailScreen({ route, navigation }) {
  const refreshControl = usePullToRefresh();
  const { teacherId } = route.params;
  const {
    teachersById, loads, settings, updateTeacher, removeTeacher, duties,
    routines, coursesById, clashes, years, pending, headTeacher, coordinatorTeacher,
  } = useAdmin();
  const teacher = teachersById[teacherId];
  const [editingDetails, setEditingDetails] = useState(false);
  const [suggesting, setSuggesting] = useState(false);

  const week = useMemo(() => (teacher ? teacherWeek(teacher.id, routines, coursesById) : []), [teacher, routines, coursesById]);

  if (!teacher) {
    return <EmptyState title="This teacher was removed" action="Back to teachers" onAction={() => navigation.goBack()} />;
  }

  const load = loads[teacher.id] || { hours: 0, items: [] };
  const over = load.hours > settings.maxTeacherLoad;
  const myDuties = duties.filter((d) => d.teacherId === teacher.id);
  const dutyLabel = (d) => DUTY_TYPES.find((x) => x.key === d.type)?.label;
  const clashSlotIds = new Set(clashes.filter((c) => c.kind === 'teacher' && c.teacherId === teacher.id).flatMap((c) => c.slots.map((s) => s.id)));
  const yearLabel = (y) => years.find((x) => x.year === y)?.label;
  const isHead = teacher.id === headTeacher?.id;
  const isCoord = teacher.id === coordinatorTeacher?.id;

  // Coordinator proposals that would change this teacher's courses or duties.
  const involves = (c) => {
    if (c.type === 'course') {
      const has = (a) => [...(a?.A || []), ...(a?.B || [])].includes(teacher.id);
      return has(c.before) || has(c.after);
    }
    if (c.type === 'duty') return c.before?.teacherId === teacher.id || c.after?.teacherId === teacher.id;
    return false;
  };
  const proposals = pending.filter(involves);

  const confirmRemove = () =>
    Alert.alert(
      `Remove ${teacher.name}?`,
      `${load.items.length} course${load.items.length === 1 ? '' : 's'} and ${myDuties.length} dut${myDuties.length === 1 ? 'y' : 'ies'} will become unassigned, and the coordinator will need to reassign them.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove teacher',
          style: 'destructive',
          onPress: () => {
            navigation.goBack();
            removeTeacher(teacher.id);
          },
        },
      ]
    );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} refreshControl={refreshControl} contentContainerStyle={{ paddingBottom: space.xxl }}>
      <View style={styles.head}>
        <Avatar name={teacher.name} size={60} muted={teacher.status === 'leave'} />
        <View style={{ flex: 1, marginLeft: space.lg }}>
          <Text style={styles.name}>{teacher.name}</Text>
          <Text style={styles.meta}>{teacher.designation || 'Designation not entered yet'}</Text>
          <Text style={styles.meta}>{teacher.email || 'No email yet'}</Text>
          <Text style={styles.meta}>{teacher.phone || 'No phone number yet'}</Text>
          {teacher.office ? <Text style={styles.meta}>Office {teacher.office}</Text> : null}
          {(isHead || isCoord) && (
            <View style={{ flexDirection: 'row', marginTop: 6 }}>
              <Badge label={isHead ? 'Head of Department' : 'Course and routine coordinator'} tone="ink" />
            </View>
          )}
        </View>
      </View>

      <View style={styles.actions}>
        <Button icon="phone" label="Call" onPress={() => callTeacher(teacher)} style={{ flex: 1 }} />
        <Button icon="message" variant="soft" label="SMS" onPress={() => messageTeacher(teacher)} style={{ flex: 1 }} />
        <Button icon="edit" variant="secondary" label="Edit" onPress={() => setEditingDetails(true)} style={{ flex: 1 }} />
      </View>

      <Segmented
        style={{ marginTop: space.lg }}
        value={teacher.status}
        onChange={(v) => v !== teacher.status && updateTeacher(teacher.id, { status: v })}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'leave', label: 'On leave' },
        ]}
      />
      {teacher.status === 'leave' && load.items.length > 0 && (
        <Text style={styles.warn}>Still teaching {load.items.length} course{load.items.length > 1 ? 's' : ''} this term. Ask the coordinator to reassign them.</Text>
      )}

      <Section title="Teaching load">
        <View style={{ paddingVertical: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', marginBottom: space.sm }}>
            <Text style={[styles.big, over && { color: colors.brick }]}>{load.hours}</Text>
            <Text style={styles.bigUnit}> of {settings.maxTeacherLoad} contact hours a week</Text>
          </View>
          <ProgressBar value={load.hours} max={Math.max(settings.maxTeacherLoad, load.hours)} tone={over ? 'bad' : 'good'} height={8} marker={settings.maxTeacherLoad} />
          {over && <Text style={[styles.warn, { marginHorizontal: 0 }]}>Above the department limit by {load.hours - settings.maxTeacherLoad} h.</Text>}
        </View>
      </Section>

      {proposals.length > 0 && (
        <Section title="Waiting for your approval" action="Review" onAction={() => navigation.navigate('Approvals')}>
          <View style={{ paddingVertical: space.md }}>
            {proposals.map((c) => <ChangeCard key={c.key} change={c} />)}
          </View>
        </Section>
      )}

      <Section title="Courses this term" action="Suggest a change" onAction={() => setSuggesting(true)} flush>
        {load.items.length ? (
          load.items.map(({ course, sections }, i) => (
            <Row
              key={course.id}
              last={i === load.items.length - 1}
              title={`${course.code}  ${course.title}`}
              subtitle={`${yearLabel(course.year)}, ${sections.length === 2 ? 'Sections A and B' : `Section ${sections[0]}`}, ${contactHours(course) * sections.length} h/week`}
              right={<TypeBadge type={course.type} />}
            />
          ))
        ) : (
          <EmptyState title="No courses this term" body="The coordinator assigns courses. Suggest one if this teacher should take a course." />
        )}
      </Section>

      <Section title="Duties" flush>
        {myDuties.length ? (
          myDuties.map((d, i) => <Row key={d.id} last={i === myDuties.length - 1} title={dutyLabel(d)} subtitle={d.scope} />)
        ) : (
          <Row title="No duties" subtitle="Duties are given by the coordinator and approved by you." last />
        )}
      </Section>

      <Section title="Weekly classes" flush>
        {week.length ? (
          DAYS.filter((d) => week.some((s) => s.day === d)).map((day, di, arr) => (
            <View key={day} style={[styles.dayBlock, di < arr.length - 1 && styles.divider]}>
              <Text style={styles.dayName}>{DAY_NAMES[day]}</Text>
              {week.filter((s) => s.day === day).map((s) => (
                <View key={s.id} style={styles.classLine}>
                  <Text style={styles.time}>{slotTime(s)}</Text>
                  <Text style={styles.classText}>
                    {s.course.code}, {yearLabel(s.year)} {s.section}, {s.room}
                  </Text>
                  {clashSlotIds.has(s.id) ? <Badge label="Clash" tone="bad" /> : null}
                </View>
              ))}
            </View>
          ))
        ) : (
          <EmptyState title="No classes in the routine yet" />
        )}
      </Section>

      {!isHead && (
        <View style={{ paddingHorizontal: space.xl, marginTop: space.xxl }}>
          <Button variant="danger" icon="trash" label="Remove teacher" onPress={confirmRemove} />
        </View>
      )}

      <AddTeacherSheet teacher={teacher} visible={editingDetails} onClose={() => setEditingDetails(false)} />
      <ReviewSheet
        visible={suggesting}
        onClose={() => setSuggesting(false)}
        title={`Suggest a change for ${teacher.name}`}
        subtitle="The coordinator sees this in their inbox and makes the change for your approval."
        target={{ type: 'teacher', teacherId: teacher.id }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.md },
  name: { fontSize: 22, fontWeight: '800', color: colors.ink },
  meta: { fontSize: 13.5, color: colors.muted, marginTop: 2 },
  actions: { flexDirection: 'row', gap: space.sm, paddingHorizontal: space.xl },
  warn: { color: colors.amber, fontWeight: '600', fontSize: 13, marginHorizontal: space.xl, marginTop: space.sm },
  big: { fontSize: 32, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  bigUnit: { fontSize: 14, color: colors.muted },
  dayBlock: { paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  dayName: { fontSize: 13, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  classLine: { flexDirection: 'row', alignItems: 'center', marginTop: 4, gap: space.sm },
  time: { width: 92, fontSize: 12.5, color: colors.muted, fontVariant: ['tabular-nums'] },
  classText: { flex: 1, fontSize: 13.5, color: colors.text },
});
