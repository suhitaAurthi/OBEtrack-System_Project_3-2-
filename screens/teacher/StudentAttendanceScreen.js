// StudentAttendance — one student's record in one course, class by class.
import React, { useLayoutEffect, useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useAttendance } from '../../context/AttendanceContext';
import { Card, Bar, Pill, Notice, C, MARK, STATUS_COLORS } from '../../components/teacher/ui';
import { ATTENDANCE_RULES, OFFERINGS } from '../../data/attendanceData';
import { classesNeeded, computeStudentStats, getRoster, inGroup, periodLabel } from '../../utils/attendance';
import { formatShort } from '../../utils/dates';

export default function StudentAttendanceScreen({ route, navigation }) {
  const { offeringId, roll } = route.params;
  const offering = OFFERINGS.find((o) => o.id === offeringId);
  const student = getRoster(offering).find((st) => st.roll === roll);
  const { sessionsFor, warnings } = useAttendance();
  const sessions = sessionsFor(offeringId);

  useLayoutEffect(() => {
    navigation.setOptions({ title: roll });
  }, [navigation, roll]);

  const st = useMemo(() => computeStudentStats([student], sessions)[roll], [student, sessions, roll]);
  const taken = useMemo(
    () => sessions.filter((s) => s.records && inGroup(student, s.group)).sort((a, b) => (a.date < b.date ? 1 : -1)),
    [sessions, student]
  );
  const col = STATUS_COLORS[st.status];
  const needed = classesNeeded(st.attended, st.total, ATTENDANCE_RULES.eligiblePct);
  const neededWarn = classesNeeded(st.attended, st.total, ATTENDANCE_RULES.warnPct);
  const warned = warnings.filter((w) => w.offeringId === offeringId && w.rolls.includes(roll)).length;
  const absences = taken.filter((s) => s.records[roll] === 'A').length;

  return (
    <ScrollView contentContainerStyle={s.container}>
      <Card>
        <Text style={s.name}>{student.name}</Text>
        <Text style={s.sub}>
          {roll} · {offering.code} {offering.title}
        </Text>
        <Text style={s.sub}>
          {offering.type === 'lab' ? `Lab group ${student.labGroup}` : `Section ${student.section}`} — only that{' '}
          {offering.type === 'lab' ? "group's" : "section's"} classes count toward this student
        </Text>
        {student.retake && <Pill label="Retake student" color={C.violet} soft={C.violetSoft} style={{ marginTop: 6 }} />}
        <View style={s.pctRow}>
          <Text style={[s.pct, { color: col.color }]}>{st.total ? `${st.pct}%` : '—'}</Text>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Bar pct={st.pct} color={col.color} height={8} />
            <Text style={s.frac}>
              Attended {st.attended} of {st.total} classes · {absences} absent · {st.late} late
            </Text>
          </View>
        </View>
      </Card>

      {st.status === 'risk' && (
        <Notice kind="error">
          Below {ATTENDANCE_RULES.eligiblePct}% — not eligible for the term final right now. Needs to attend the next{' '}
          {needed} class{needed === 1 ? '' : 'es'} in a row to get back to {ATTENDANCE_RULES.eligiblePct}%.
        </Notice>
      )}
      {st.status === 'warn' && (
        <Notice kind="warn">
          Between {ATTENDANCE_RULES.eligiblePct}% and {ATTENDANCE_RULES.warnPct}%. {neededWarn} more class
          {neededWarn === 1 ? '' : 'es'} in a row brings this back above {ATTENDANCE_RULES.warnPct}%.
        </Notice>
      )}
      {warned > 0 && <Notice kind="info">Warning notice sent {warned} time{warned === 1 ? '' : 's'} this term.</Notice>}

      <Text style={s.section}>Class by class</Text>
      <View style={s.list}>
        {taken.map((ses) => {
          const m = MARK[ses.records[roll] || 'A'];
          return (
            <View key={ses.id} style={s.row}>
              <View style={{ flex: 1 }}>
                <Text style={s.date}>{formatShort(ses.date)}</Text>
                <Text style={s.meta} numberOfLines={1}>
                  {periodLabel(ses.period, ses.length)}
                  {ses.topic ? ` · ${ses.topic}` : ''}
                </Text>
              </View>
              <Pill label={m.label} color={m.color} soft={m.soft} />
            </View>
          );
        })}
        {taken.length === 0 && <Text style={s.meta}>No attendance submitted yet.</Text>}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  name: { fontSize: 19, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 3 },
  pctRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14 },
  pct: { fontSize: 32, fontWeight: '700' },
  frac: { fontSize: 12, color: C.muted, marginTop: 6 },
  section: { fontSize: 13, fontWeight: '700', color: C.muted, textTransform: 'uppercase', marginTop: 14, marginBottom: 8 },
  list: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  date: { fontSize: 14, fontWeight: '700', color: C.ink },
  meta: { fontSize: 12, color: C.muted, marginTop: 2 },
});
