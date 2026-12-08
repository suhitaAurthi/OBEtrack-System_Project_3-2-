// Profile — the signed-in student's details, enrolment and the rules that
// decide their results.
import React from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useStudent } from '../../context/StudentContext';
import { Button, Card, Pill, SectionTitle, C } from '../../components/teacher/ui';
import { Avatar, InfoRow } from '../../components/student/ui';
import { ATTENDANCE_RULES } from '../../data/attendanceData';
import { ASSESSMENT_SCHEMES, CO_PASS_PCT } from '../../data/studentData';
import { isRetakeIn } from '../../utils/results';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function StudentProfileScreen() {
  const refreshControl = usePullToRefresh();
  const { student, myOfferings, project, logout } = useStudent();
  const retakes = myOfferings.filter((o) => isRetakeIn(o, student.roll));

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={refreshControl}>
      <Card style={s.head}>
        <Avatar name={student.name} size={72} />
        <Text style={s.name}>{student.name}</Text>
        <Text style={s.sub}>Roll {student.roll}</Text>
        <Text style={s.sub}>Department of Computer Science and Engineering, KUET</Text>
      </Card>

      <SectionTitle>Academic details</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow label="Batch" value={`${student.batchId} · ${student.yearLabel}`} />
        <InfoRow label="Section" value={`Section ${student.section}`} />
        <InfoRow label="Lab group" value={student.labGroup} />
        <InfoRow label="Courses this term" value={String(myOfferings.length + (project ? 1 : 0))} last={!retakes.length} />
        {retakes.length > 0 && (
          <InfoRow label="Re-taking" value={retakes.map((o) => o.code).join(', ')} last />
        )}
      </Card>

      <SectionTitle>Enrolled courses</SectionTitle>
      <Card>
        {myOfferings.map((o) => (
          <View key={o.id} style={s.courseRow}>
            <Text style={s.course}>
              {o.code} {o.title}
            </Text>
            {isRetakeIn(o, student.roll) && <Pill label="Retake" color={C.violet} soft={C.violetSoft} />}
          </View>
        ))}
        {project && (
          <Text style={s.course}>
            {project.course.code} {project.course.title}
          </Text>
        )}
        {!myOfferings.length && !project && <Text style={s.sub}>None this term.</Text>}
      </Card>

      <SectionTitle>How your results work</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow label="Final-exam eligibility" value={`${ATTENDANCE_RULES.eligiblePct}% attendance`} />
        <InfoRow label="Attendance warning below" value={`${ATTENDANCE_RULES.warnPct}%`} />
        <InfoRow label="CO achieved at" value={`${CO_PASS_PCT}% of CO marks`} last />
      </Card>

      <SectionTitle>Marks distribution</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {['theory', 'lab'].map((type, ti) => (
          <View key={type} style={[s.scheme, ti === 1 && { borderBottomWidth: 0 }]}>
            <Text style={s.schemeTitle}>{type === 'lab' ? 'Lab courses' : 'Theory courses'}</Text>
            {ASSESSMENT_SCHEMES[type].map((c) => (
              <View key={c.key} style={s.schemeRow}>
                <Text style={s.schemeLabel}>
                  {c.label}
                  {c.bestOf ? ` (best ${c.bestOf})` : ''}
                </Text>
                <Text style={s.schemeValue}>{c.weight}%</Text>
              </View>
            ))}
          </View>
        ))}
      </Card>
      <Text style={s.note}>
        Marks and attendance are entered by your teachers. Only you can see your own marks; if something looks wrong,
        contact the course teacher.
      </Text>

      <Button title="Log out" kind="danger" onPress={logout} style={{ marginTop: 16 }} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  head: { alignItems: 'center', paddingVertical: 20 },
  name: { fontSize: 19, fontWeight: '700', color: C.ink, marginTop: 10 },
  sub: { fontSize: 12, color: C.muted, marginTop: 3, textAlign: 'center' },
  courseRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  course: { fontSize: 13, color: C.text, marginBottom: 6, flex: 1 },
  scheme: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  schemeTitle: { fontSize: 13, fontWeight: '700', color: C.ink, marginBottom: 4 },
  schemeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 },
  schemeLabel: { fontSize: 13, color: C.text },
  schemeValue: { fontSize: 13, fontWeight: '700', color: C.ink },
  note: { fontSize: 11, color: C.faint, marginTop: 8, lineHeight: 16 },
});
