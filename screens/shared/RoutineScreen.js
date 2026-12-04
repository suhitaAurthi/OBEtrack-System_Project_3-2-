// Routine — the class routine of a batch for the week (all approved and
// proposed offerings). The coordinator taps a class to edit its offering;
// the head sees the same routine read-only.
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Card, Chip, Pill, C } from '../../components/ui';
import { BATCHES, WEEKDAY_NAMES, facultyById } from '../../data/attendanceData';
import { periodLabel } from '../../utils/attendance';
import { batchWeek } from '../../utils/routine';
import { sessionOfBatch } from '../../data/adminSync';

export default function RoutineScreen({ navigation, route }) {
  const editable = Boolean(route && route.params && route.params.editable);
  const { offerings } = useDepartment();
  const [batchId, setBatchId] = useState('2K22');
  const batch = BATCHES.find((b) => b.id === batchId);
  // each batch's current courses run in their own session (2K22: 2024-2025)
  const session = sessionOfBatch(batchId, offerings);
  const week = batchWeek(offerings, batchId, session);

  return (
    <Screen>
      <PageHeader title="Class Routine" subtitle={`${batchId} · ${batch.yearLabel} · Session ${session}`} />
      <View style={s.chips}>
        {BATCHES.map((b) => (
          <Chip key={b.id} label={b.id} active={b.id === batchId} onPress={() => setBatchId(b.id)} />
        ))}
      </View>
      {week.map(({ day, items }) => (
        <Card key={day}>
          <Text style={s.day}>{WEEKDAY_NAMES[day]}</Text>
          {items.length === 0 && <Text style={s.free}>No classes</Text>}
          {items.map(({ offering: o, slot }) => (
            <TouchableOpacity
              key={`${o.id}${slot.group}${slot.period}`}
              style={s.item}
              disabled={!editable}
              onPress={() => navigation.navigate('OfferingEditor', { offeringId: o.id })}
            >
              <Text style={s.time}>{periodLabel(slot.period, slot.length)}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.course}>
                  {o.code} · {slot.group.length === 1 ? `Sec ${slot.group}` : slot.group}
                </Text>
                <Text style={s.sub} numberOfLines={1}>
                  {o.title} · {o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ') || 'no teacher'}
                </Text>
              </View>
              {o.status !== 'approved' && <Pill label={o.status === 'changes' ? 'Changes' : 'Pending'} color={C.amber} soft={C.amberSoft} />}
            </TouchableOpacity>
          ))}
        </Card>
      ))}
      <Text style={s.sub}>Rooms are not part of the routine. Friday and Saturday are off.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  day: { fontSize: 14, fontWeight: '700', color: C.ink, marginBottom: 4 },
  free: { fontSize: 12, color: C.faint },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, borderTopWidth: 1, borderTopColor: C.line },
  time: { width: 112, fontSize: 12, color: C.muted },
  course: { fontSize: 13, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
});
