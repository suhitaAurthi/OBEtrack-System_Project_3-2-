// StudentOBE — one student's own CO / PO / PEO graph for a course, with the
// marks behind it. Opened from the Performance screen (teacher, coordinator
// and head see the same thing).
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useBook } from '../../context/DepartmentContext';
import { Screen, Card, InfoRow, Label, Notice, SectionTitle, Select, C } from '../../components/ui';
import { AttainmentChart } from '../../components/Charts';
import { offeringById } from '../../data/attendanceData';
import { computeBook, isComplete, markedBook, studentSeries } from '../../utils/obeBook';

const GRAPHS = [
  { value: 'co', label: 'CO graph' },
  { value: 'po', label: 'PO graph' },
  { value: 'peo', label: 'PEO graph' },
];
const r1 = (v) => (v == null ? '–' : (Math.round(v * 10) / 10).toString());

export default function StudentOBEScreen({ route, navigation }) {
  const { roll, variant, scope } = route.params;
  const offering = offeringById(route.params.offeringId);
  const { book, roster } = useBook(offering);
  const [graph, setGraph] = useState('co');
  const st = roster.find((x) => x.roll === roll);

  useLayoutEffect(() => {
    navigation.setOptions({ title: roll });
  }, [navigation, roll]);

  const view = useMemo(() => (scope === 'marked' ? markedBook(book) : book), [book, scope]);
  const result = useMemo(() => computeBook(view, roster), [view, roster]);
  const series = useMemo(() => studentSeries(view, result, roll, variant), [view, result, roll, variant]);
  if (!st || !series) {
    return (
      <Screen>
        <Notice kind="error">This student is not on the course list.</Notice>
      </Screen>
    );
  }
  const rec = series.student;
  const data = series[graph].map((d) => ({
    ...d,
    detail: d.measured ? `${d.achieved ? 'Achieved' : 'Not achieved'} (needs ${result.threshold}%).` : 'Not measured in this course.',
  }));
  // A letter grade only means something once everything is marked.
  const finished = isComplete(book);
  const achieved = series.co.filter((c) => c.measured && c.achieved).length;
  const measured = series.co.filter((c) => c.measured).length;

  return (
    <Screen>
      <Card>
        <Text style={s.name}>{st.name}</Text>
        <Text style={s.sub}>
          {st.roll} · Section {st.section} · Lab group {st.labGroup}
          {st.retake ? ' · retake' : ''}
        </Text>
        <Text style={s.sub}>
          {offering.code} · {book.title}
        </Text>
        <View style={s.nums}>
          <Num value={`${achieved} / ${measured}`} label="COs achieved" />
          {rec.theory && <Num value={finished ? rec.theory.grade || '–' : r1(rec.theory.total)} label={`theory · ${finished ? `${r1(rec.theory.total)} / 300` : 'of 300 so far'}`} />}
          {rec.lab && <Num value={finished ? rec.lab.grade || '–' : r1(rec.lab.total)} label={`sessional · ${finished ? `${r1(rec.lab.total)} / 100` : 'of 100 so far'}`} />}
        </View>
      </Card>

      <Label>Graph</Label>
      <Select value={graph} options={GRAPHS} onChange={setGraph} title="Select a graph" />
      <SectionTitle>{graph.toUpperCase()} attainment · % of mapped marks</SectionTitle>
      <AttainmentChart data={data} target={result.threshold} targetLabel={`Achieved at ${result.threshold}%`} emptyText="No marks entered for this student yet." />

      {rec.theory && (
        <>
          <SectionTitle>Theory marks</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            <InfoRow label="Class tests (scaled)" value={`${r1(rec.ct.coScaled.reduce((a, b) => a + b, 0))} / ${r1(result.sheets.ct.scaledTotal)}`} />
            {result.sheets.assign.scaledTotal > 0 && <InfoRow label="Assignments (scaled)" value={`${r1(rec.assign.coScaled.reduce((a, b) => a + b, 0))} / ${r1(result.sheets.assign.scaledTotal)}`} />}
            <InfoRow label="Attendance & performance" value={rec.attn == null ? '–' : `${r1(rec.attn)} / ${result.attnMax}`} />
            <InfoRow label={`Section A · answered ${rec.secA.answered.map((q) => q + 1).join(', ') || 'none'}`} value={`${r1(rec.secA.raw)} / 105`} />
            <InfoRow label={`Section B · answered ${rec.secB.answered.map((q) => q + 1).join(', ') || 'none'}`} value={`${r1(rec.secB.raw)} / 105`} last />
          </Card>
        </>
      )}
      {rec.lab && (
        <>
          <SectionTitle>Sessional marks</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            <InfoRow label="CO-mapped activities (scaled)" value={`${r1(rec.lab.coScaled.reduce((a, b) => a + b, 0))} / ${r1(result.sheets.lab.scaledTotal)}`} />
            <InfoRow label="Total" value={`${r1(rec.lab.total)} / ${result.sheets.lab.fullMarks}`} last />
          </Card>
        </>
      )}
    </Screen>
  );
}

function Num({ value, label }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={s.numValue}>{value}</Text>
      <Text style={s.numLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  name: { fontSize: 18, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  nums: { flexDirection: 'row', marginTop: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  numValue: { fontSize: 18, fontWeight: '700', color: C.ink },
  numLabel: { fontSize: 11, color: C.muted, marginTop: 2 },
});
