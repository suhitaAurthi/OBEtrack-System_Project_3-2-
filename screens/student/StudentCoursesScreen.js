// My Courses — every course offering the student is enrolled in this term.
import React from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useStudent, useMyResults } from '../../context/StudentContext';
import { Card, TypeBadge, Bar, Pill, C, STATUS_COLORS } from '../../components/teacher/ui';
import { scoreColor, Empty } from '../../components/student/ui';
import { facultyById } from '../../data/attendanceData';
import { isRetakeIn } from '../../utils/results';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function StudentCoursesScreen({ navigation }) {
  const refreshControl = usePullToRefresh();
  const { student } = useStudent();
  const results = useMyResults();

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={refreshControl}>
      <Text style={s.lead}>Tap a course to see your class tests, lab work, attendance and overall result.</Text>
      {results.map((r) => {
        const o = r.offering;
        const sc = scoreColor(r.soFarPct);
        const ac = STATUS_COLORS[r.att.status];
        const published = r.items.filter((i) => i.published && i.kind !== 'labTask').length;
        const listed = r.items.filter((i) => i.kind !== 'labTask').length;
        const teachers = o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean);
        return (
          <Card key={o.id} onPress={() => navigation.navigate('StudentCourse', { offeringId: o.id })}>
            <View style={s.rowBetween}>
              <Text style={s.code}>{o.code}</Text>
              <View style={{ flexDirection: 'row' }}>
                {isRetakeIn(o, student.roll) && (
                  <Pill label="Retake" color={C.violet} soft={C.violetSoft} style={{ marginRight: 6 }} />
                )}
                <TypeBadge type={o.type} />
              </View>
            </View>
            <Text style={s.title}>{o.title}</Text>
            <Text style={s.sub}>
              {teachers.join(', ')} · {o.type === 'lab' ? `Lab group ${r.me.labGroup}` : `Section ${r.me.section}`}
            </Text>

            <View style={s.numbers}>
              <View style={s.num}>
                <Text style={[s.numValue, { color: sc.color }]}>{r.soFarPct == null ? '—' : `${r.soFarPct}%`}</Text>
                <Text style={s.numLabel}>score so far</Text>
              </View>
              <View style={s.num}>
                <Text style={[s.numValue, { color: ac.color }]}>{r.att.total ? `${r.att.pct}%` : '—'}</Text>
                <Text style={s.numLabel}>attendance</Text>
              </View>
              <View style={s.num}>
                <Text style={s.numValue}>
                  {published}
                  <Text style={s.numOf}>/{listed}</Text>
                </Text>
                <Text style={s.numLabel}>assessments published</Text>
              </View>
            </View>

            <View style={s.barRow}>
              <Text style={s.barLabel}>Secured</Text>
              <Bar pct={r.soFarPct || 0} color={sc.color} />
              <Text style={[s.barPct, { color: sc.color }]}>
                {r.secured}/{r.assessedWeight}
              </Text>
            </View>
            <Text style={s.hint}>
              Marks out of the {r.assessedWeight} of 100 course marks assessed so far
              {r.complete ? '' : ` (${r.components.filter((c) => c.pending).map((c) => c.label.toLowerCase()).join(', ')} pending)`}.
            </Text>
          </Card>
        );
      })}
      {results.length === 0 && (
        <Card>
          <Empty>You aren't enrolled in any course offerings this term yet.</Empty>
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  lead: { fontSize: 13, color: C.muted, marginBottom: 12, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 17, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  numbers: { flexDirection: 'row', marginTop: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  num: { flex: 1 },
  numValue: { fontSize: 20, fontWeight: '700', color: C.ink },
  numOf: { fontSize: 13, color: C.muted, fontWeight: '700' },
  numLabel: { fontSize: 11, color: C.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  barLabel: { fontSize: 12, color: C.text, marginRight: 8 },
  barPct: { fontSize: 12, fontWeight: '700', marginLeft: 8, minWidth: 50, textAlign: 'right' },
  hint: { fontSize: 11, color: C.faint, marginTop: 6 },
});
