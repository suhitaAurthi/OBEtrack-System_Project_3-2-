// Performance — CO / PO / PEO attainment for the head and the coordinator.
// Same look as the original admin screen: session / batch / term pickers,
// view chips, then the graph picked from a dropdown. Real numbers from the
// course books; reports download as Excel for BAETE / IEB files.
// `embedded`: shown inside the head's OBE tab (no page title, course rows
// don't open the teacher's course screen).
import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Button, Card, Chip, Label, Notice, SectionTitle, Select, C } from '../../components/ui';
import { AttainmentChart } from '../../components/Charts';
import { BATCHES, SESSIONS } from '../../data/attendanceData';
import { sessionOfBatch } from '../../data/adminSync';
import { POS, PEOS } from '../../data/curriculum';
import { LEVELS } from '../../utils/obe';
import { studentSeries } from '../../utils/obeBook';
import { batchSummary, buildReportXlsx, coursesInScope, studentAcross, studentsInScope } from '../../utils/reports';
import { exportWorkbook } from '../../utils/workbook';
import { saveAndShare } from '../../utils/files';
import { usePullToRefresh } from '../../components/PullRefresh';

const VIEW_MODES = [
  { key: 'student_course', label: 'Per Student, Per Course' },
  { key: 'student_all', label: 'Per Student, All Courses' },
  { key: 'course_all', label: 'Per Course, All Students' },
  { key: 'batch_total', label: 'Total Batch (All Courses)' },
];
const GRAPHS = [
  { value: 'co', label: 'CO graph' },
  { value: 'po', label: 'PO graph' },
  { value: 'peo', label: 'PEO graph' },
];
const r1 = (v) => (v == null ? '–' : (Math.round(v * 10) / 10).toString());

export default function PerformanceScreen({ navigation, embedded }) {
  const { offerings, bookFor, rosterFor, books } = useDepartment();
  const [batchId, setBatchIdRaw] = useState('2K22');
  const [chosenSession, setSession] = useState(null);
  // Sessions that have approved courses; a batch opens on its own session.
  const sessions = useMemo(() => {
    const set = new Set(offerings.filter((o) => o.status === 'approved' && o.session).map((o) => o.session));
    return set.size ? [...set].sort().reverse() : SESSIONS;
  }, [offerings]);
  const session = chosenSession || sessionOfBatch(batchId, offerings) || sessions[0];
  const setBatchId = (id) => {
    setBatchIdRaw(id);
    setSession(null);
  };
  const [lt, setLt] = useState(null); // 'y-t'
  const [viewMode, setViewMode] = useState('batch_total');
  const [courseId, setCourseId] = useState(null);
  const [roll, setRoll] = useState(null);
  const [graph, setGraph] = useState('po');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);

  // Level-terms this batch has courses in, in this session.
  const terms = useMemo(() => {
    const set = {};
    offerings.forEach((o) => {
      if (o.status === 'approved' && o.session === session && o.batchId === batchId) set[`${o.year}-${o.term}`] = { year: o.year, term: o.term };
    });
    return Object.keys(set).sort().reverse().map((k) => ({ value: k, label: `Year-${set[k].year} Term-${set[k].term}`, ...set[k] }));
  }, [offerings, session, batchId]);
  const term = terms.find((t) => t.value === lt) || terms[0] || null;

  const courses = useMemo(
    () => (term ? coursesInScope(offerings, bookFor, rosterFor, { session, batchId, year: term.year, term: term.term }) : []),
    // books: recompute when marks change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [offerings, books, session, batchId, term && term.value]
  );
  const course = courses.find((c) => c.id === courseId) || courses[0] || null;
  const students = useMemo(() => studentsInScope(viewMode === 'student_course' && course ? [course] : courses), [courses, course, viewMode]);
  const student = students.find((s) => s.roll === roll) || students[0] || null;
  const needsStudent = viewMode === 'student_course' || viewMode === 'student_all';
  const needsCourse = viewMode === 'student_course' || viewMode === 'course_all';

  // The graph for the chosen view.
  const view = useMemo(() => {
    if (!courses.length) return null;
    if (viewMode === 'batch_total') {
      const b = batchSummary(courses);
      return { ...b, coTitle: 'Mean CO attainment per course', unit: 'of students', target: LEVELS[1].min };
    }
    if (viewMode === 'course_all' && course) {
      return { ...course.series, coTitle: `CO attainment · ${course.code}`, unit: 'of students', target: LEVELS[1].min, course };
    }
    if (viewMode === 'student_course' && course && student) {
      const ss = studentSeries(course.view, course.result, student.roll, course.variant);
      return ss ? { ...ss, coTitle: `CO attainment · ${course.code}`, unit: 'of marks', target: course.result.threshold, course } : null;
    }
    if (viewMode === 'student_all' && student) {
      const a = studentAcross(courses, student.roll);
      return { ...a, coTitle: 'COs achieved per course', unit: 'of COs', target: null };
    }
    return null;
  }, [courses, course, student, viewMode]);

  const data = view
    ? view[graph].map((d, i) => ({
        ...d,
        detail:
          d.detail ||
          (graph === 'po' ? POS[i] && POS[i].title : graph === 'peo' ? PEOS[i] && PEOS[i].text : view.course ? (view.course.book.cos[i] || {}).text : d.code),
      }))
    : [];

  const downloadReport = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await new Promise((r) => setTimeout(r, 30));
      const scope = viewMode === 'course_all' || viewMode === 'student_course' ? [course] : courses;
      const title = `${batchId} · ${term.label} · ${session}${scope.length === 1 ? ` · ${scope[0].code}` : ''}`;
      const bytes = buildReportXlsx({ title, courses: scope, students: studentsInScope(scope) });
      const res = await saveAndShare(bytes, `OBE_Report_${batchId}_Y${term.year}T${term.term}_${session}.xlsx`);
      setMsg({ kind: 'ok', text: res.message });
    } catch (e) {
      setMsg({ kind: 'error', text: e.message || 'Could not build the report.' });
    }
    setBusy(false);
  };
  const downloadWorkbook = async () => {
    setBusy(true);
    setMsg(null);
    try {
      await new Promise((r) => setTimeout(r, 30));
      const bytes = exportWorkbook({ book: course.book, roster: course.roster, heading: `${course.code}: ${course.book.title} (${course.primary.batchId}, ${course.primary.session})` });
      const res = await saveAndShare(bytes, `CO-PO_Attainment_${course.primary.code}_${course.primary.batchId}.xlsx`);
      setMsg({ kind: 'ok', text: res.message });
    } catch (e) {
      setMsg({ kind: 'error', text: e.message || 'Could not build the workbook.' });
    }
    setBusy(false);
  };

  return (
    <Wrap embedded={embedded}>
      {!embedded && <PageHeader title="CO / PO / PEO Attainment" />}

      <Label style={{ marginTop: 0 }}>Session</Label>
      <Select value={session} options={sessions.map((x) => ({ value: x, label: x }))} onChange={setSession} title="Session" />
      <Label>Batch</Label>
      <Select value={batchId} options={BATCHES.map((b) => ({ value: b.id, label: `${b.id} · ${b.yearLabel}`, sub: `Now in Year-${b.year} Term-${b.term}` }))} onChange={setBatchId} title="Batch" />
      <Label>Term</Label>
      <Select value={term ? term.value : null} options={terms} onChange={setLt} placeholder="No courses in this session" title="Level and term" disabled={!terms.length} />

      <Label>View</Label>
      <View style={s.viewModeWrap}>
        {VIEW_MODES.map((v) => (
          <Chip key={v.key} label={v.label} active={viewMode === v.key} onPress={() => setViewMode(v.key)} />
        ))}
      </View>

      {needsCourse && courses.length > 0 && (
        <>
          <Label style={{ marginTop: 4 }}>Course</Label>
          <Select value={course && course.id} options={courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.book.title}`, sub: c.marked ? `${c.result.n} students` : 'No marks yet' }))} onChange={setCourseId} title="Course" />
        </>
      )}
      {needsStudent && students.length > 0 && (
        <>
          <Label>Student</Label>
          <Select value={student && student.roll} options={students.map((st) => ({ value: st.roll, label: `${st.roll} — ${st.name}` }))} onChange={setRoll} title="Student" searchable />
        </>
      )}

      {!courses.length && <Notice kind="info" style={{ marginTop: 16 }}>No approved courses for {batchId} in {session}.</Notice>}

      {view && (
        <>
          <Label>Graph</Label>
          <Select value={graph} options={GRAPHS} onChange={setGraph} title="Select a graph" />
          <SectionTitle>
            {graph === 'co' ? view.coTitle : graph === 'po' ? 'PO attainment' : 'PEO attainment'} (% {graph === 'co' ? view.unit : view.unit === 'of COs' ? 'of marks, mean over courses' : view.unit})
          </SectionTitle>
          <AttainmentChart
            data={data}
            target={graph === 'co' && viewMode === 'student_all' ? null : view.target}
            targetLabel={view.unit === 'of students' ? `KPI: ${view.target}% of students (Level 1)` : view.target != null ? `Achieved at ${view.target}%` : undefined}
            emptyText="No marks entered for these courses yet."
          />
          {viewMode === 'batch_total' && (
            <Text style={s.note}>
              {view.courses} course{view.courses === 1 ? '' : 's'} with marks; in a running term only marked work counts. A PO's value is the mean over the courses that measure it; PEOs follow the curriculum's PO→PEO table.
            </Text>
          )}

          <SectionTitle>Courses</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {(needsCourse && course ? [course] : courses).map((c, i, arr) => (
              <TouchableOpacity key={c.id} style={[s.row, i === arr.length - 1 && { borderBottomWidth: 0 }]} disabled={embedded} onPress={() => navigation.navigate('CourseAttainment', { offeringId: c.primary.id })}>
                <View style={{ flex: 1 }}>
                  <Text style={s.rowTitle}>{c.code}</Text>
                  <Text style={s.rowSub}>
                    {c.book.title} · {c.primary.teacherIds.length ? '' : 'no teacher · '}
                    {c.marked ? `${c.series.co.filter((x) => x.measured && x.value >= LEVELS[1].min).length} of ${c.series.co.filter((x) => x.measured).length} COs at KPI` : 'no marks yet'}
                  </Text>
                </View>
                {!embedded && <Text style={s.chev}>›</Text>}
              </TouchableOpacity>
            ))}
          </Card>
        </>
      )}

      {courses.length > 0 && (
        <>
          <SectionTitle>Download</SectionTitle>
          <Card>
            <Text style={s.body}>
              Report (Excel): course summary, CO attainment with statements, and every student's PO / PEO and CO for the {needsCourse ? 'course' : 'term'} shown — for BAETE / IEB files.
            </Text>
            <View style={s.btnRow}>
              <Button title="Download report" onPress={downloadReport} loading={busy} disabled={busy || !term} style={{ flex: 1, marginRight: needsCourse ? 8 : 0 }} />
              {needsCourse && course && <Button kind="secondary" title="Course workbook" onPress={downloadWorkbook} disabled={busy} style={{ flex: 1 }} />}
            </View>
            {msg && <Notice kind={msg.kind} style={{ marginTop: 10, marginBottom: 0 }}>{msg.text}</Notice>}
          </Card>
        </>
      )}
    </Wrap>
  );
}

function Wrap({ embedded, children }) {
  const refreshControl = usePullToRefresh();
  if (!embedded) return <Screen>{children}</Screen>;
  return <ScrollView contentContainerStyle={s.embedded} refreshControl={refreshControl} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
}

const s = StyleSheet.create({
  embedded: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 48 },
  viewModeWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  note: { fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 17 },
  body: { fontSize: 13, color: C.text, lineHeight: 19 },
  btnRow: { flexDirection: 'row', marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  rowSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  chev: { fontSize: 22, color: C.faint, marginLeft: 8 },
});
