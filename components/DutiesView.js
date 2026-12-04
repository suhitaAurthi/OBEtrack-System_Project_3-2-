// DutiesView.js
// Department duties grouped by type.
// Coordinator: tap to choose the teacher, delete, add (all go to the head for approval).
// Head: tap to review a proposed change or suggest one.
// The "Course and routine coordinator" duty is the head's alone: the head
// picks the coordinator directly (no approval step) and the coordinator
// can only see it.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { DUTY_TYPES } from '../data/mockData';
import { TeacherPickerSheet } from './AssignSheets';
import { ReviewSheet, ChangeBadge, HeadNotes } from './Review';
import { Section, Row, Avatar, IconButton, EmptyState, Sheet, Button, Chip, OptionRow } from './headUi';
import { colors, space } from '../theme';
import { usePullToRefresh } from './PullRefresh';

export default function DutiesView({ onAdd }) {
  const refreshControl = usePullToRefresh();
  const { role, duties, teachersById, setDutyTeacher, removeDuty, setCoordinator } = useAdmin();
  const isHead = role === 'head';
  const [picking, setPicking] = useState(null);
  const [reviewing, setReviewing] = useState(null);
  const [pickingCoordinator, setPickingCoordinator] = useState(false);

  // Coordinator post first, then the rest in the usual order.
  const ordered = [...DUTY_TYPES].sort((a, b) => (a.key === 'routine' ? -1 : b.key === 'routine' ? 1 : 0));
  const groups = ordered
    .map((t) => ({ type: t, items: duties.filter((d) => d.type === t.key) }))
    .filter((g) => g.items.length || (isHead && g.type.key === 'routine'));
  const coordinatorDuty = duties.find((d) => d.type === 'routine');
  const reviewingDuty = reviewing && duties.find((d) => d.id === reviewing);
  const reviewHolder = reviewingDuty?.teacherId ? teachersById[reviewingDuty.teacherId] : null;

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl}>
      {groups.map((g) => (
        <Section key={g.type.key} title={g.type.label} flush>
          {g.type.key === 'routine' && !g.items.length && (
            <Row
              last
              onPress={() => setPickingCoordinator(true)}
              left={<View style={styles.vacantDot} />}
              title="Department"
              subtitle="Nobody yet. Tap to choose the coordinator."
            />
          )}
          {g.items.map((d, i) => {
            const t = teachersById[d.teacherId];
            const target = { type: 'duty', dutyId: d.id };
            if (d.type === 'routine') {
              return (
                <Row
                  key={d.id}
                  last={i === g.items.length - 1}
                  onPress={isHead ? () => setPickingCoordinator(true) : undefined}
                  left={t ? <Avatar name={t.name} size={30} /> : <View style={styles.vacantDot} />}
                  title={t ? t.name : 'Nobody yet'}
                  subtitle={
                    isHead
                      ? 'Assigns courses, duties and routines for your approval. Tap to change; it applies right away.'
                      : 'Chosen by the head.'
                  }
                />
              );
            }
            return (
              <Row
                key={d.id}
                last={i === g.items.length - 1}
                onPress={() => (isHead ? setReviewing(d.id) : setPicking(d))}
                left={t ? <Avatar name={t.name} size={30} /> : <View style={styles.vacantDot} />}
                title={d.scope}
                subtitle={t ? t.name : isHead ? 'Vacant' : 'Vacant, tap to assign'}
                right={
                  isHead ? null : (
                    <IconButton
                      name="trash"
                      color={colors.faint}
                      label={`Delete ${g.type.label} ${d.scope}`}
                      onPress={() =>
                        Alert.alert('Delete duty', `Delete ${g.type.label} (${d.scope})? The head will be asked to approve.`, [
                          { text: 'Cancel', style: 'cancel' },
                          { text: 'Delete', style: 'destructive', onPress: () => removeDuty(d.id) },
                        ])
                      }
                    />
                  )
                }
                chevron={isHead}
              >
                <View style={{ flexDirection: 'row', marginTop: 4 }}>
                  <ChangeBadge target={target} />
                </View>
                <HeadNotes target={target} />
              </Row>
            );
          })}
        </Section>
      ))}
      {!groups.length && (
        <EmptyState
          title="No duties yet"
          body="Batch advisors, exam committees and lab in-charges show up here."
          action={onAdd ? 'Add duty' : undefined}
          onAction={onAdd}
        />
      )}

      <TeacherPickerSheet
        visible={!!picking}
        title={picking ? DUTY_TYPES.find((x) => x.key === picking.type)?.label : ''}
        subtitle={picking?.scope}
        selectedId={picking?.teacherId}
        onClose={() => setPicking(null)}
        onSelect={(teacherId) => {
          setDutyTeacher(picking.id, teacherId);
          setPicking(null);
        }}
      />

      <TeacherPickerSheet
        visible={pickingCoordinator}
        title="Course and routine coordinator"
        subtitle="They will sign in to the coordinator portal. This applies right away."
        selectedId={coordinatorDuty?.teacherId}
        allowNone={false}
        onClose={() => setPickingCoordinator(false)}
        onSelect={(teacherId) => {
          setCoordinator(teacherId);
          setPickingCoordinator(false);
        }}
      />

      <ReviewSheet
        visible={!!reviewingDuty}
        onClose={() => setReviewing(null)}
        title={reviewingDuty ? DUTY_TYPES.find((x) => x.key === reviewingDuty.type)?.label : ''}
        subtitle={reviewingDuty?.scope}
        target={reviewingDuty ? { type: 'duty', dutyId: reviewingDuty.id } : null}
      >
        <Text style={styles.current}>Approved: {reviewHolder ? reviewHolder.name : 'nobody yet'}</Text>
      </ReviewSheet>
    </ScrollView>
  );
}

export function AddDutySheet({ visible, onClose, presetTeacherId }) {
  const { years, teachers, addDuty, duties, labs } = useAdmin();
  const [type, setType] = useState(DUTY_TYPES[0].key);
  const [scope, setScope] = useState(null);
  const [teacherId, setTeacherId] = useState(null);

  useEffect(() => {
    if (visible) {
      setType(DUTY_TYPES[0].key);
      setScope(null);
      setTeacherId(presetTeacherId || null);
    }
  }, [visible, presetTeacherId]);

  const dutyType = DUTY_TYPES.find((d) => d.key === type);
  const scopes = dutyType.scopes === 'years' ? years.map((y) => y.label) : dutyType.scopes === 'labs' ? labs : ['Department'];
  const chosenScope = scope && scopes.includes(scope) ? scope : scopes[0];
  const exists = duties.find((d) => d.type === type && d.scope === chosenScope);
  const multiple = type === 'examMember';

  const save = () => {
    if (exists && !multiple) {
      Alert.alert('Duty already exists', `${dutyType.label} (${chosenScope}) is already on the list. Tap it there to change the teacher.`);
      return;
    }
    addDuty({ type, scope: chosenScope, teacherId });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Add duty"
      subtitle="The head approves new duties before they apply"
      footer={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button label="Add duty" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <Text style={styles.fieldLabel}>Duty</Text>
      <View style={styles.wrap}>
        {DUTY_TYPES.filter((d) => d.key !== 'routine').map((d) => (
          <Chip key={d.key} small label={d.label} active={type === d.key} onPress={() => setType(d.key)} />
        ))}
      </View>
      {scopes.length > 1 && (
        <>
          <Text style={[styles.fieldLabel, { marginTop: space.lg }]}>For</Text>
          <View style={styles.wrap}>
            {scopes.map((s) => (
              <Chip key={s} small label={s} active={chosenScope === s} onPress={() => setScope(s)} tone="ink" />
            ))}
          </View>
        </>
      )}
      <Text style={[styles.fieldLabel, { marginTop: space.lg }]}>Teacher</Text>
      <OptionRow multi={false} selected={!teacherId} onPress={() => setTeacherId(null)} title="Decide later" />
      {teachers.map((t, i) => (
        <OptionRow
          key={t.id}
          multi={false}
          last={i === teachers.length - 1}
          selected={teacherId === t.id}
          onPress={() => setTeacherId(t.id)}
          title={t.name}
          subtitle={t.designation || undefined}
        />
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  vacantDot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.brick },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  current: { fontSize: 15, fontWeight: '600', color: colors.ink, marginTop: space.sm },
});
