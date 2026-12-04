// DesktopDashboardScreen — the landing page of the desktop teacher portal.
// The teacher, their courses this term (approved offerings from
// TeacherContext) and, for each course, the marks-entry sheets that can be
// opened right away. Same data as the phone portal; nothing new is fetched.
import React, { useContext, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { TeacherContext } from '../../../context/AttendanceContext';
import { useDepartment } from '../../../context/DepartmentContext';
import { Button, Notice, Pill, TypeBadge } from '../../../components/ui';
import { courseLine, marksTargets } from '../marks/DesktopMarksScreen';
import { C } from '../../../theme';
import DeptNotices from '../../../components/DeptNotices';

function Stat({ value, label }) {
  return (
    <View style={s.stat}>
      <Text style={s.statValue}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

function SheetChip({ x, onPress }) {
  const done = x.total && x.entered >= x.total;
  return (
    <Pressable onPress={onPress} style={({ hovered }) => [s.chip, done && s.chipDone, hovered && s.chipHover]}>
      <Text style={[s.chipText, done && { color: C.green }]}>{x.label}</Text>
      <Text style={s.chipSub}>
        {x.entered}/{x.total}
      </Text>
    </Pressable>
  );
}

export default function DesktopDashboardScreen({ navigation }) {
  const { teacher, myOfferings, pastOfferings } = useContext(TeacherContext);
  const { bookFor, rosterFor } = useDepartment();

  const rows = useMemo(
    () =>
      myOfferings.map((o) => {
        const roster = rosterFor(o);
        return { o, students: roster.length, targets: marksTargets(bookFor(o), o, roster) };
      }),
    [myOfferings, bookFor, rosterFor]
  );
  const theory = myOfferings.filter((o) => o.type === 'theory').length;
  const students = rows.reduce((sum, r) => sum + r.students, 0);
  const go = (name, o, params) => navigation.navigate(name, { offeringId: o.id, ...params });

  return (
    <ScrollView style={s.page} contentContainerStyle={s.pad}>
      <View style={s.top}>
        <View style={[s.card, s.teacher]}>
          <View style={s.teacherRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.kicker}>Teacher</Text>
              <Text style={s.name}>{teacher.name}</Text>
              {teacher.designation ? <Text style={s.designation}>{teacher.designation}</Text> : null}
            </View>
            {teacher.isHead ? <Pill label="Head of department" color={C.violet} soft={C.violetSoft} /> : null}
          </View>
          <View style={s.contact}>
            {teacher.email ? <Text style={s.contactText}>{teacher.email}</Text> : null}
            {teacher.phone ? <Text style={s.contactText}>{teacher.phone}</Text> : null}
          </View>
        </View>
        <View style={s.stats}>
          <Stat value={myOfferings.length} label="Courses this term" />
          <Stat value={theory} label="Theory" />
          <Stat value={myOfferings.length - theory} label="Sessional (lab)" />
          <Stat value={students} label="Students (all courses)" />
        </View>
      </View>

      <Text style={s.section}>Assigned courses</Text>
      {rows.length === 0 ? (
        <Notice kind="info">No approved courses are assigned to you this term.</Notice>
      ) : (
        <View style={s.table}>
          <View style={[s.tr, s.thRow]}>
            <Text style={[s.th, s.cCourse]}>Course</Text>
            <Text style={[s.th, s.cType]}>Type</Text>
            <Text style={[s.th, s.cBatch]}>Batch · session</Text>
            <Text style={[s.th, s.cStudents]}>Students</Text>
            <Text style={[s.th, s.cSheets]}>Marks-entry sheets</Text>
            <Text style={[s.th, s.cAct]} />
          </View>
          {rows.map(({ o, students: n, targets }) => {
            const ready = targets.filter((x) => x.ready);
            return (
              <View key={o.id} style={s.tr}>
                <View style={s.cCourse}>
                  <Text style={s.code}>{o.code}</Text>
                  <Text style={s.title} numberOfLines={2}>{o.title}</Text>
                </View>
                <View style={s.cType}>
                  <TypeBadge type={o.type} />
                </View>
                <View style={s.cBatch}>
                  <Text style={s.td}>{courseLine({ ...o, session: null })}</Text>
                  <Text style={s.sub}>{o.session}</Text>
                </View>
                <Text style={[s.td, s.cStudents]}>{n}</Text>
                <View style={[s.cSheets, s.chips]}>
                  {ready.length ? (
                    ready.map((x) => <SheetChip key={x.key} x={x} onPress={() => go('MarksEntry', o, x.params)} />)
                  ) : (
                    <Text style={s.none}>Nothing set up yet</Text>
                  )}
                </View>
                <View style={[s.cAct, s.actCol]}>
                  <Button small kind="secondary" title="All sheets" onPress={() => navigation.navigate('DesktopMarks', { offeringId: o.id })} style={s.actBtn} />
                  <Button small kind="secondary" title="Course page" onPress={() => go('CourseHome', o)} style={s.actBtn} />
                </View>
              </View>
            );
          })}
        </View>
      )}
      {pastOfferings.length > 0 ? (
        <Text style={s.foot}>
          {pastOfferings.length} course{pastOfferings.length === 1 ? '' : 's'} from earlier terms: under Marks Entry and My Courses.
        </Text>
      ) : null}
      <View style={{ marginTop: 24, maxWidth: 820 }}>
        <DeptNotices />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  pad: { padding: 28, maxWidth: 1280 },
  top: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 24 },
  card: { backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 20 },
  teacher: { flex: 1.1, marginRight: 16 },
  teacherRow: { flexDirection: 'row', alignItems: 'flex-start' },
  kicker: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 },
  name: { fontSize: 22, fontWeight: '800', color: C.ink, marginTop: 6 },
  designation: { fontSize: 14, color: C.text, marginTop: 2 },
  contact: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, gap: 18 },
  contactText: { fontSize: 13, color: C.muted },
  stats: { flex: 1.4, flexDirection: 'row', gap: 12 },
  stat: { flex: 1, backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 18, justifyContent: 'center' },
  statValue: { fontSize: 28, fontWeight: '800', color: C.ink },
  statLabel: { fontSize: 13, color: C.muted, marginTop: 4 },
  section: { fontSize: 17, fontWeight: '800', color: C.ink, marginBottom: 10 },
  table: { backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: C.line },
  thRow: { borderTopWidth: 0, backgroundColor: C.bg, paddingVertical: 10 },
  th: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  td: { fontSize: 13, color: C.text },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  code: { fontSize: 15, fontWeight: '800', color: C.ink },
  title: { fontSize: 13, color: C.text, marginTop: 2 },
  cCourse: { flex: 2, paddingRight: 12 },
  cType: { flex: 0.8, alignItems: 'flex-start' },
  cBatch: { flex: 1.5, paddingRight: 8 },
  cStudents: { flex: 0.7 },
  cSheets: { flex: 3.2 },
  cAct: { flex: 1.1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.lineStrong, borderRadius: 999, paddingVertical: 4, paddingHorizontal: 10, backgroundColor: C.card },
  chipDone: { borderColor: C.blueLine, backgroundColor: C.blueFaint },
  chipHover: { borderColor: C.blue },
  chipText: { fontSize: 12, fontWeight: '700', color: C.ink },
  chipSub: { fontSize: 11, color: C.muted, marginLeft: 6 },
  none: { fontSize: 13, color: C.faint },
  actCol: { alignItems: 'flex-end' },
  actBtn: { marginBottom: 6, minWidth: 110 },
  foot: { fontSize: 12, color: C.muted, marginTop: 14 },
});
