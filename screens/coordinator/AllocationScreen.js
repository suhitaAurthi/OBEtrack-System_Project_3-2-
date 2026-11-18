// Allocation — the course & routine coordinator's list of course offerings:
// which curriculum course each batch takes this session, who teaches it and
// its weekly routine. Every new or changed offering goes to the head for
// approval; the head's notes come back here.
import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Button, Card, Chip, Notice, Pill, SectionTitle, TypeBadge, C } from '../../components/ui';
import { BATCHES, CURRENT_SESSION, facultyById } from '../../data/attendanceData';
import { coursesOfTerm } from '../../data/curriculum';

export const STATUS = {
  approved: { label: 'Approved', color: C.green, soft: C.greenSoft },
  proposed: { label: 'Waiting for head', color: C.amber, soft: C.amberSoft },
  changes: { label: 'Changes asked', color: C.red, soft: C.redSoft },
};

export default function AllocationScreen({ navigation }) {
  const { offerings } = useDepartment();
  const [batchId, setBatchId] = useState('2K22');
  const batch = BATCHES.find((b) => b.id === batchId);
  const mine = useMemo(
    () => offerings.filter((o) => o.batchId === batchId && o.session === CURRENT_SESSION && !o.archived && o.year === batch.year && o.term === batch.term),
    [offerings, batchId, batch]
  );
  const curriculum = coursesOfTerm(batch.year, batch.term).filter((c) => !c.optional || mine.some((o) => o.courseId === c.id));
  const offeredCodes = new Set(mine.map((o) => o.code));
  const missing = curriculum.flatMap((c) => c.parts.filter((p) => p.kind !== 'project' && !offeredCodes.has(p.code)).map((p) => ({ course: c, part: p })));
  const waiting = offerings.filter((o) => o.status === 'changes');

  return (
    <Screen>
      <PageHeader title="Course Allocation" subtitle={`Session ${CURRENT_SESSION}. Assign teachers and set routines; the head approves.`} />
      {waiting.length > 0 && <Notice kind="error">{waiting.length} offering{waiting.length === 1 ? '' : 's'} came back from the head with changes to make.</Notice>}

      <View style={s.chips}>
        {BATCHES.map((b) => (
          <Chip key={b.id} label={`${b.id} · Y${b.year}T${b.term}`} active={b.id === batchId} onPress={() => setBatchId(b.id)} />
        ))}
      </View>

      <Button title="+ New course offering" onPress={() => navigation.navigate('OfferingEditor', { batchId })} style={{ marginBottom: 6 }} />

      <SectionTitle>
        {batchId} · Year-{batch.year} Term-{batch.term} · {mine.length} offered
      </SectionTitle>
      {mine.map((o) => {
        const st = STATUS[o.status] || STATUS.proposed;
        return (
          <Card key={o.id} onPress={() => navigation.navigate('OfferingEditor', { offeringId: o.id })}>
            <View style={s.rowBetween}>
              <Text style={s.code}>{o.code}</Text>
              <View style={s.rowCenter}>
                <TypeBadge type={o.type} />
                <Pill label={st.label} color={st.color} soft={st.soft} style={{ marginLeft: 6 }} />
              </View>
            </View>
            <Text style={s.title}>{o.title}</Text>
            <Text style={s.sub}>{o.teacherIds.length ? o.teacherIds.map((id) => facultyById(id)?.name || 'Removed teacher').join(', ') : 'No teacher assigned'}</Text>
            <Text style={s.sub}>
              {(o.routine || []).length} routine slot{(o.routine || []).length === 1 ? '' : 's'}
              {o.extraRolls && o.extraRolls.length ? ` · ${o.extraRolls.length} retake` : ''}
            </Text>
            {o.status === 'changes' && !!o.headNote && <Notice kind="error" style={{ marginTop: 8, marginBottom: 0 }}>Head: {o.headNote}</Notice>}
          </Card>
        );
      })}

      {missing.length > 0 && (
        <>
          <SectionTitle>In the curriculum, not offered yet</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {missing.map(({ course, part }, i) => (
              <View key={part.code} style={[s.missRow, i === missing.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>
                    {part.code} · {part.title}
                  </Text>
                  <Text style={s.sub}>
                    {part.kind} · {part.credit} credit{course.optional ? ' · optional' : ''}
                  </Text>
                </View>
                <Button small kind="secondary" title="Offer" onPress={() => navigation.navigate('OfferingEditor', { batchId, code: part.code })} />
              </View>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  missRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTitle: { fontSize: 13, fontWeight: '700', color: C.ink },
});
