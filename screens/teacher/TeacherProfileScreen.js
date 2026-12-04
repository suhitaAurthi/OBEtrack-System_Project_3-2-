// Profile — who's signed in, their courses and the attendance rules in force.
import React from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useTeacher } from '../../context/AttendanceContext';
import { useDepartment } from '../../context/DepartmentContext';
import { Card, Button, SectionTitle, C } from '../../components/ui';
import FeedbackSummary from '../shared/FeedbackSummary';
import { ATTENDANCE_RULES, WEEKDAY_NAMES } from '../../data/attendanceData';
import { getGroupRoster, getRoster, shortGroup, periodLabel } from '../../utils/attendance';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function TeacherProfileScreen() {
  const refreshControl = usePullToRefresh();
  const { teacher, myOfferings, logout, fromAdmin } = useTeacher();
  const { feedback } = useDepartment();
  const initials = teacher.name
    .replace(/^(?:(?:Mr|Mrs|Ms|Dr|Prof|Md|Engr)\.?\s+)+/i, '')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('');

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={refreshControl}>
      <Card style={s.head}>
        <View style={s.avatar}>
          <Text style={s.avatarText}>{initials}</Text>
        </View>
        <Text style={s.name}>{teacher.name}</Text>
        <Text style={s.sub}>{[teacher.designation, 'Department of Computer Science and Engineering, KUET'].filter(Boolean).join(' · ')}</Text>
        {teacher.email ? <Text style={s.sub}>{teacher.email}</Text> : null}
        {teacher.office ? <Text style={s.sub}>Office {teacher.office}</Text> : null}
      </Card>

      <SectionTitle>Weekly routine</SectionTitle>
      <Card>
        {[0, 1, 2, 3, 4].map((d) => {
          const slots = myOfferings
            .flatMap((o) => o.routine.filter((r) => r.day === d).map((r) => ({ o, r })))
            .sort((a, b) => a.r.period - b.r.period);
          return (
            <View key={d} style={s.dayRow}>
              <Text style={s.day}>{WEEKDAY_NAMES[d]}</Text>
              <View style={{ flex: 1 }}>
                {slots.length === 0 ? (
                  <Text style={s.free}>No classes</Text>
                ) : (
                  slots.map(({ o, r }) => (
                    <Text key={o.id + r.group + r.period} style={s.slot}>
                      {periodLabel(r.period, r.length)}  ·  {o.code} {shortGroup(r.group)} · {getGroupRoster(o, r.group).length}
                    </Text>
                  ))
                )}
              </View>
            </View>
          );
        })}
      </Card>

      <SectionTitle>Assigned courses</SectionTitle>
      <Card>
        {myOfferings.map((o) => (
          <Text key={o.id} style={s.course}>
            {o.code} {o.title} — {o.batchId}, {getRoster(o).length} students
          </Text>
        ))}
        <Text style={s.note}>Courses are assigned by the course coordinator and approved by the head of the department.</Text>
      </Card>

      <SectionTitle>Student feedback</SectionTitle>
      <FeedbackSummary entries={feedback} teacherId={teacher.id} offerings={myOfferings} />

      <SectionTitle>Attendance rules</SectionTitle>
      <Card>
        <Rule label="Final-exam eligibility" value={`${ATTENDANCE_RULES.eligiblePct}%`} />
        <Rule label="Warning sent below" value={`${ATTENDANCE_RULES.warnPct}%`} />
        <Rule label="Late counts as present" value={ATTENDANCE_RULES.lateCountsAsPresent ? 'Yes' : 'No'} />
        <Rule label="Edit window" value={`${ATTENDANCE_RULES.editWindowDays} days`} />
      </Card>

      <Button title={fromAdmin ? 'Back to admin portal' : 'Log out'} kind="danger" onPress={logout} style={{ marginTop: 16 }} />
    </ScrollView>
  );
}

function Rule({ label, value }) {
  return (
    <View style={s.rule}>
      <Text style={s.ruleLabel}>{label}</Text>
      <Text style={s.ruleValue}>{value}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  head: { alignItems: 'center', paddingVertical: 20 },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.blue,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  avatarText: { color: '#fff', fontSize: 22, fontWeight: '700' },
  name: { fontSize: 18, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 3 },
  dayRow: { flexDirection: 'row', paddingVertical: 7, borderBottomWidth: 1, borderBottomColor: C.line },
  day: { width: 44, fontSize: 13, fontWeight: '700', color: C.ink },
  free: { fontSize: 12, color: C.faint },
  slot: { fontSize: 12, color: C.text, marginBottom: 2 },
  course: { fontSize: 13, color: C.text, marginBottom: 6 },
  note: { fontSize: 11, color: C.faint, marginTop: 4 },
  rule: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  ruleLabel: { fontSize: 13, color: C.text },
  ruleValue: { fontSize: 13, fontWeight: '700', color: C.ink },
});
