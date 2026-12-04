// Feedback — student feedback for each teacher (coordinator and head).
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Label, Select, SectionTitle, Card, C } from '../../components/ui';
import { isLive } from '../../data/attendanceData';
import { summarizeFeedback } from '../../utils/feedback';
import FeedbackSummary from './FeedbackSummary';

export default function FeedbackScreen() {
  const { faculty, feedback, offerings } = useDepartment();
  const [teacherId, setTeacherId] = useState(faculty[0] ? faculty[0].id : null);
  const teacher = faculty.find((f) => f.id === teacherId) || faculty[0];
  const theirs = offerings.filter((o) => isLive(o) && teacher && o.teacherIds.includes(teacher.id));

  return (
    <Screen>
      <PageHeader title="Student Feedback" subtitle="Collected anonymously from students for each teacher of each course." />
      <Card style={{ paddingVertical: 4 }}>
        {faculty.map((f, i) => {
          const sum = summarizeFeedback(feedback, f.id);
          return (
            <View key={f.id} style={[s.row, i === faculty.length - 1 && { borderBottomWidth: 0 }]}>
              <Text style={s.name}>{f.name}</Text>
              <Text style={s.val}>{sum.overall == null ? '–' : `${sum.overall} / 5`}</Text>
              <Text style={s.count}>{sum.count}</Text>
            </View>
          );
        })}
      </Card>
      {teacher && (
        <>
          <Label>Teacher</Label>
          <Select value={teacher.id} options={faculty.map((f) => ({ value: f.id, label: f.name, sub: f.designation || undefined }))} onChange={setTeacherId} title="Teacher" />
          <SectionTitle>{teacher.name}</SectionTitle>
          <FeedbackSummary key={teacher.id} entries={feedback} teacherId={teacher.id} offerings={theirs} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  name: { flex: 1, fontSize: 13, fontWeight: '700', color: C.ink },
  val: { width: 64, textAlign: 'right', fontSize: 13, color: C.ink },
  count: { width: 40, textAlign: 'right', fontSize: 12, color: C.muted },
});
