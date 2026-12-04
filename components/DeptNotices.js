// DeptNotices — department notices from the head or coordinator that are
// meant for the signed-in teacher or student (the server picks them).
// Shown on the teacher's Today screen and the student's home screen.
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useDepartment } from '../context/DepartmentContext';
import { Card, Pill, SectionTitle, C } from './ui';
import { formatShort } from '../utils/dates';

const FIRST = 3;

export default function DeptNotices() {
  const { deptNotices } = useDepartment();
  const [all, setAll] = useState(false);
  const list = deptNotices || [];
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, FIRST);
  return (
    <>
      <SectionTitle
        right={
          list.length > FIRST ? (
            <TouchableOpacity onPress={() => setAll((v) => !v)} accessibilityRole="button">
              <Text style={s.more}>{all ? 'Show fewer' : `Show all ${list.length}`}</Text>
            </TouchableOpacity>
          ) : null
        }
      >
        Department notices
      </SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {shown.map((n, i) => (
          <View key={n.id} style={[s.row, i === shown.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={s.head}>
              <Text style={s.title}>{n.title}</Text>
              {n.pinned ? <Pill label="Pinned" /> : null}
            </View>
            <Text style={s.body}>{n.body}</Text>
            <Text style={s.meta}>
              {n.postedBy || 'Department'} · {formatShort(n.date)}
            </Text>
          </View>
        ))}
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  row: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: 15, fontWeight: '700', color: C.ink },
  body: { fontSize: 13, color: C.text, marginTop: 4, lineHeight: 19 },
  meta: { fontSize: 12, color: C.muted, marginTop: 4 },
  more: { fontSize: 13, fontWeight: '700', color: C.blue },
});
