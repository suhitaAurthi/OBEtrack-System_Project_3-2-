// Approvals — the head reviews course offerings the coordinator sent:
// approve, or send back with a note. Approved offerings of this session are
// listed under it.
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Button, Card, Input, Notice, Pill, SectionTitle, TypeBadge, C } from '../../components/ui';
import { CURRENT_SESSION, WEEKDAY_NAMES, facultyById } from '../../data/attendanceData';
import { periodLabel } from '../../utils/attendance';
import { routineProblems } from '../../utils/routine';

export default function ApprovalsScreen({ navigation }) {
  const { offerings, reviewOffering, coordinatorId } = useDepartment();
  const [notes, setNotes] = useState({});
  const [asking, setAsking] = useState(null);
  const pending = offerings.filter((o) => o.status === 'proposed');
  const returned = offerings.filter((o) => o.status === 'changes');
  const approved = offerings.filter((o) => o.status === 'approved' && !o.archived && o.session === CURRENT_SESSION);
  const coord = facultyById(coordinatorId);

  return (
    <Screen>
      <PageHeader title="Course Approvals" subtitle={`The coordinator${coord ? ` (${coord.name})` : ''} assigns courses and sets routines; you approve or ask for changes.`} />
      <Button small kind="secondary" title="View class routine" onPress={() => navigation.navigate('Routine')} style={{ alignSelf: 'flex-start', marginBottom: 6 }} />

      <SectionTitle>Waiting for you ({pending.length})</SectionTitle>
      {pending.length === 0 && <Text style={s.empty}>Nothing to review.</Text>}
      {pending.map((o) => {
        const pr = routineProblems(o, offerings);
        return (
          <Card key={o.id}>
            <View style={s.rowBetween}>
              <Text style={s.code}>
                {o.code} · {o.batchId}
              </Text>
              <TypeBadge type={o.type} />
            </View>
            <Text style={s.title}>{o.title}</Text>
            <Text style={s.sub}>Teachers: {o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ') || 'none'}</Text>
            <Text style={s.sub}>
              Year-{o.year} Term-{o.term} · {o.session}
              {o.extraRolls && o.extraRolls.length ? ` · retake: ${o.extraRolls.join(', ')}` : ''}
            </Text>
            <View style={{ marginTop: 6 }}>
              {(o.routine || []).map((r) => (
                <Text key={`${r.group}${r.day}${r.period}`} style={s.slot}>
                  {WEEKDAY_NAMES[r.day]} {periodLabel(r.period, r.length)} · {r.group}
                </Text>
              ))}
            </View>
            {pr.warnings.slice(0, 2).map((w) => (
              <Notice key={w} kind="warn" style={{ marginTop: 6, marginBottom: 0 }}>
                {w}
              </Notice>
            ))}
            {asking === o.id ? (
              <>
                <Input value={notes[o.id] || ''} onChangeText={(t) => setNotes((n) => ({ ...n, [o.id]: t }))} placeholder="What should the coordinator change?" style={{ marginTop: 10 }} multiline />
                <View style={s.actions}>
                  <Button small kind="secondary" title="Cancel" onPress={() => setAsking(null)} style={{ flex: 1, marginRight: 8 }} />
                  <Button small kind="danger" title="Send back" disabled={!(notes[o.id] || '').trim()} onPress={() => { reviewOffering(o, 'changes', notes[o.id].trim()).then(() => setAsking(null)).catch(() => {}); }} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <View style={s.actions}>
                <Button small kind="secondary" title="Ask for changes" onPress={() => setAsking(o.id)} style={{ flex: 1, marginRight: 8 }} />
                <Button small kind="success" title="Approve" onPress={() => reviewOffering(o, 'approved').catch(() => {})} style={{ flex: 1 }} />
              </View>
            )}
          </Card>
        );
      })}

      {returned.length > 0 && (
        <>
          <SectionTitle>Sent back to the coordinator</SectionTitle>
          {returned.map((o) => (
            <Card key={o.id}>
              <Text style={s.code}>
                {o.code} · {o.batchId}
              </Text>
              <Text style={s.sub}>Your note: {o.headNote}</Text>
            </Card>
          ))}
        </>
      )}

      <SectionTitle>Approved this session ({approved.length})</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {approved.map((o, i) => (
          <View key={o.id} style={[s.listRow, i === approved.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.listTitle}>
                {o.code} · {o.batchId}
              </Text>
              <Text style={s.sub}>
                {o.title} · {o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ')}
              </Text>
            </View>
            <Pill label="Approved" color={C.green} soft={C.greenSoft} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  slot: { fontSize: 12, color: C.text, marginTop: 2 },
  actions: { flexDirection: 'row', marginTop: 10 },
  empty: { fontSize: 13, color: C.faint },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  listTitle: { fontSize: 13, fontWeight: '700', color: C.ink },
});
