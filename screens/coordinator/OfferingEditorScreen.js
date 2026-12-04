// OfferingEditor — create or change one course offering (course_offerings:
// term + course + teachers) and its weekly routine. Saving sends it to the
// head; teachers and students only see it once the head approves.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, Button, Card, Chip, Input, Label, Notice, SectionTitle, Select, C } from '../../components/ui';
import { BATCHES, CURRENT_SESSION, LAB_GROUPS, PERIODS, THEORY_GROUPS, WEEKDAY_NAMES, offeringById } from '../../data/attendanceData';
import { coursesOfTerm, CURRICULUM } from '../../data/curriculum';
import { findStudent } from '../../utils/results';
import { periodLabel } from '../../utils/attendance';
import { routineProblems } from '../../utils/routine';
import { STATUS } from './AllocationScreen';

function partOptions(batch) {
  return coursesOfTerm(batch.year, batch.term).flatMap((c) =>
    c.parts.filter((p) => p.kind !== 'project').map((p) => ({ value: p.code, label: `${p.code} · ${p.title}`, sub: `${p.kind} · ${p.credit} credit${c.optional ? ' · optional' : ''}`, course: c, part: p }))
  );
}

export default function OfferingEditorScreen({ route, navigation }) {
  const { offerings, faculty, saveOffering, deleteOffering } = useDepartment();
  const existing = route.params.offeringId ? offeringById(route.params.offeringId) : null;
  const [batchId, setBatchId] = useState(existing ? existing.batchId : route.params.batchId || '2K22');
  const batch = BATCHES.find((b) => b.id === batchId);
  const options = useMemo(() => partOptions(batch), [batch]);
  const [code, setCode] = useState(existing ? existing.code : route.params.code || null);
  const [teacherIds, setTeacherIds] = useState(existing ? existing.teacherIds : []);
  const [extraText, setExtraText] = useState(existing ? (existing.extraRolls || []).join(', ') : '');
  const [routine, setRoutine] = useState(existing ? existing.routine || [] : []);
  const [slot, setSlot] = useState({ group: null, day: 0, period: 1 });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const picked = options.find((o) => o.value === code) || null;
  const type = picked ? (picked.part.kind === 'theory' ? 'theory' : 'lab') : existing ? existing.type : 'theory';
  const groups = type === 'lab' ? LAB_GROUPS : THEORY_GROUPS;
  const slotLength = type === 'lab' ? 3 : 1;

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? existing.code : 'New offering' });
  }, [navigation, existing]);

  const extraRolls = extraText.split(/[\s,;]+/).map((t) => t.trim()).filter(Boolean);
  const badRolls = extraRolls.filter((r) => !findStudent(r) || r.slice(0, 4) === batch.rollPrefix);

  const draft = {
    ...(existing || {}),
    id: existing ? existing.id : null,
    code: picked ? picked.part.code : existing ? existing.code : '',
    title: picked ? picked.part.title : existing ? existing.title : '',
    type,
    courseId: picked ? picked.course.id : existing ? existing.courseId : null,
    batchId,
    session: existing ? existing.session : CURRENT_SESSION,
    year: batch.year,
    term: batch.term,
    teacherIds,
    extraRolls,
    routine,
  };
  const duplicate = offerings.find((o) => o.id !== draft.id && o.code === draft.code && o.batchId === batchId && o.session === draft.session && !o.archived);
  const problems = routineProblems({ ...draft, id: draft.id || '__new' }, offerings);
  const errors = [
    ...(!picked && !existing ? ['Pick a course from the curriculum.'] : []),
    ...(teacherIds.length ? [] : ['Assign at least one teacher.']),
    ...(duplicate ? [`${draft.code} is already offered to ${batchId} this session.`] : []),
    ...(badRolls.length ? [`Not valid retake rolls: ${badRolls.join(', ')}.`] : []),
    ...problems.errors,
  ];

  const addSlot = () => {
    if (!slot.group) return;
    setRoutine((r) => [...r, { group: slot.group, day: slot.day, period: slot.period, length: slotLength }].sort((a, b) => a.day - b.day || a.period - b.period));
  };
  const [sendError, setSendError] = useState('');
  const [sending, setSending] = useState(false);
  const send = async () => {
    setSending(true);
    setSendError('');
    try {
      await saveOffering(draft);
      navigation.goBack();
    } catch (e) {
      setSendError(e.message || 'Could not send it to the head.');
      setSending(false);
    }
  };
  const st = existing ? STATUS[existing.status] : null;
  const curr = draft.courseId ? CURRICULUM.find((c) => c.id === draft.courseId) : null;

  return (
    <Screen refresh={false}>
      {existing && st && (
        <Notice kind={existing.status === 'approved' ? 'ok' : existing.status === 'changes' ? 'error' : 'warn'}>
          {st.label}
          {existing.status === 'changes' && existing.headNote ? ` — ${existing.headNote}` : ''}
          {existing.status === 'approved' ? '. Saving a change sends it to the head again.' : ''}
        </Notice>
      )}

      <Label style={{ marginTop: 0 }}>Batch</Label>
      <Select
        value={batchId}
        options={BATCHES.map((b) => ({ value: b.id, label: `${b.id} · ${b.yearLabel}`, sub: `Year-${b.year} Term-${b.term}` }))}
        onChange={(v) => { setBatchId(v); setCode(null); setRoutine([]); }}
        disabled={Boolean(existing)}
        title="Batch"
      />
      <Label>Course (Year-{batch.year} Term-{batch.term} of the curriculum)</Label>
      <Select value={code} options={options} onChange={(v) => { setCode(v); setRoutine([]); }} placeholder="Select course" title="Course" disabled={Boolean(existing)} />
      {curr && <Text style={s.hint}>{curr.cos.length} course outcomes · CO–PO map from the curriculum.</Text>}

      <Label>Teachers</Label>
      <View style={s.chips}>
        {faculty.map((f) => (
          <Chip
            key={f.id}
            label={f.name}
            active={teacherIds.includes(f.id)}
            onPress={() => setTeacherIds((ids) => (ids.includes(f.id) ? ids.filter((x) => x !== f.id) : [...ids, f.id]))}
          />
        ))}
      </View>

      <Label>Retake students (rolls from other batches)</Label>
      <Input value={extraText} onChangeText={setExtraText} placeholder="e.g. 2107088, 2007033" keyboardType="number-pad" />

      <SectionTitle>Weekly routine</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {routine.map((r, i) => (
          <View key={`${r.group}${r.day}${r.period}`} style={[s.slotRow, i === routine.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={s.slotText}>
              {WEEKDAY_NAMES[r.day]} · {periodLabel(r.period, r.length)} · {r.group.length === 1 ? `Section ${r.group}` : `Group ${r.group}`}
            </Text>
            <TouchableOpacity onPress={() => setRoutine((x) => x.filter((_, j) => j !== i))}>
              <Text style={s.remove}>Remove</Text>
            </TouchableOpacity>
          </View>
        ))}
        {routine.length === 0 && <Text style={s.hint}>No slots yet.</Text>}
      </Card>
      <Card>
        <Text style={s.small}>{type === 'lab' ? 'Lab group' : 'Section'}</Text>
        <View style={s.chips}>
          {groups.map((g) => (
            <Chip key={g} label={g} active={slot.group === g} onPress={() => setSlot((x) => ({ ...x, group: g }))} />
          ))}
        </View>
        <Text style={s.small}>Day</Text>
        <View style={s.chips}>
          {[0, 1, 2, 3, 4].map((d) => (
            <Chip key={d} label={WEEKDAY_NAMES[d]} active={slot.day === d} onPress={() => setSlot((x) => ({ ...x, day: d }))} />
          ))}
        </View>
        <Text style={s.small}>Starting period{type === 'lab' ? ' (a lab takes 3 periods)' : ''}</Text>
        <View style={s.chips}>
          {PERIODS.filter((p) => p.no + slotLength - 1 <= 9).map((p) => (
            <Chip key={p.no} label={`P${p.no} ${p.start}`} active={slot.period === p.no} onPress={() => setSlot((x) => ({ ...x, period: p.no }))} />
          ))}
        </View>
        <Button small kind="secondary" title="+ Add slot" onPress={addSlot} disabled={!slot.group} />
      </Card>

      {errors.map((e) => (
        <Notice key={e} kind="error">
          {e}
        </Notice>
      ))}
      {problems.warnings.map((w) => (
        <Notice key={w} kind="warn">
          {w}
        </Notice>
      ))}

      {!!sendError && <Notice kind="error">{sendError}</Notice>}
      <Button title={existing ? 'Save and send to head' : 'Send to head for approval'} onPress={send} loading={sending} disabled={errors.length > 0} style={{ marginTop: 6 }} />
      {existing && existing.status !== 'approved' && !confirmDelete && (
        <Button title="Delete this offering" kind="danger" onPress={() => setConfirmDelete(true)} style={{ marginTop: 10 }} />
      )}
      {confirmDelete && (
        <Card style={{ marginTop: 10 }}>
          <Text style={s.small}>Delete {existing.code} for {existing.batchId}? It hasn't been approved, so no marks or attendance are lost.</Text>
          <View style={{ flexDirection: 'row', marginTop: 10 }}>
            <Button small kind="secondary" title="Keep" onPress={() => setConfirmDelete(false)} style={{ flex: 1, marginRight: 8 }} />
            <Button small kind="danger" title="Delete" onPress={() => { deleteOffering(existing.id).then(() => navigation.goBack()).catch((e) => setSendError(e.message)); }} style={{ flex: 1 }} />
          </View>
        </Card>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  hint: { fontSize: 12, color: C.muted, marginTop: 6, lineHeight: 17 },
  small: { fontSize: 12, color: C.muted, marginBottom: 6, marginTop: 4 },
  slotRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  slotText: { fontSize: 13, color: C.ink, flex: 1 },
  remove: { fontSize: 12, color: C.red, fontWeight: '700' },
});
