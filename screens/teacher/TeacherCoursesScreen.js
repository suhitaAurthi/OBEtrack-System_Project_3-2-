// My Courses — every course offering assigned to this teacher by the admin.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { Screen, Card, MenuRow, SectionTitle, TypeBadge, Bar, C, Button, STATUS_COLORS } from '../../components/ui';
import { teamsSupervisedBy } from '../../utils/projects';
import { offeringSubtitle, summarizeOffering, attendanceStatus, groupSizes, shortGroup } from '../../utils/attendance';
import { facultyById, groupsFor, WEEKDAY_NAMES } from '../../data/attendanceData';

const pageIntro = { fontSize: 13, color: C.muted, lineHeight: 18, marginBottom: 14 };

export default function TeacherCoursesScreen({ navigation }) {
  const { teacher, myOfferings, pastOfferings } = useTeacher();
  const { sessionsFor } = useAttendance();
  const supervised = teamsSupervisedBy(teacher.id);

  return (
    <Screen>
      {/* The tab header already says "My Courses"; this line explains the page. */}
      <Text style={pageIntro}>
        {`${myOfferings.length} course${myOfferings.length === 1 ? '' : 's'} assigned to you this term. Tap one for attendance, marks and CO/PO attainment.`}
      </Text>
      {myOfferings.map((o) => {
        const sum = summarizeOffering(o, sessionsFor(o.id));
        const avgColor = STATUS_COLORS[attendanceStatus(sum.avg, sum.held)].color;
        const coTeachers = o.teacherIds.filter((id) => id !== teacher.id).map((id) => facultyById(id)?.name);
        const retakes = o.extraRolls.length;
        return (
          <Card key={o.id} onPress={() => navigation.navigate('CourseHome', { offeringId: o.id })}>
            <View style={s.rowBetween}>
              <Text style={s.code}>{o.code}</Text>
              <TypeBadge type={o.type} />
            </View>
            <Text style={s.title}>{o.title}</Text>
            <Text style={s.sub}>{offeringSubtitle(o)}</Text>
            <View style={s.groupRow}>
              {groupSizes(o).map(({ group, count }) => (
                <View key={group} style={s.groupChip}>
                  <Text style={s.groupChipText}>
                    {shortGroup(group)} · {count}
                  </Text>
                </View>
              ))}
            </View>

            <View style={s.numbers}>
              <View style={s.num}>
                <Text style={s.numValue}>{sum.roster.length}</Text>
                <Text style={s.numLabel}>students{retakes ? ` (incl. ${retakes} retake)` : ''}</Text>
              </View>
              <View style={s.num}>
                <Text style={s.numValue}>{sum.held}</Text>
                <Text style={s.numLabel}>{o.type === 'lab' ? 'lab weeks held' : 'class days held'}</Text>
              </View>
              <View style={s.num}>
                <Text style={[s.numValue, { color: sum.risk ? C.red : C.ink }]}>{sum.risk}</Text>
                <Text style={s.numLabel}>below 60%</Text>
              </View>
            </View>

            <View style={s.barRow}>
              <Text style={s.barLabel}>Average attendance</Text>
              <Bar pct={sum.avg} color={avgColor} />
              <Text style={[s.barPct, { color: avgColor }]}>{sum.avg}%</Text>
            </View>

            <Text style={s.routine}>
              Routine:{' '}
              {groupsFor(o)
                .map(
                  (g) =>
                    `${g}: ${o.routine
                      .filter((r) => r.group === g)
                      .map((r) => `${WEEKDAY_NAMES[r.day]} P${r.period}`)
                      .join(', ')}`
                )
                .join('  ·  ')}
              {coTeachers.length ? `   ·   With ${coTeachers.join(', ')}` : ''}
            </Text>

            <View style={s.actions}>
              <Button
                small
                kind="secondary"
                title="Attendance"
                onPress={() => navigation.navigate('CourseAttendance', { offeringId: o.id })}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                small
                title="Marks & OBE"
                onPress={() => navigation.navigate('CourseHome', { offeringId: o.id })}
                style={{ flex: 1 }}
              />
            </View>
          </Card>
        );
      })}
      {myOfferings.length === 0 && (
        <Card>
          <Text style={s.sub}>No courses assigned yet. The course coordinator assigns courses and the head approves them.</Text>
        </Card>
      )}

      {supervised.length > 0 && (
        <>
          <SectionTitle>Project supervision</SectionTitle>
          <Card style={{ paddingVertical: 2 }}>
            {supervised.map(({ course, teams }, i) => (
              <MenuRow
                key={course.id}
                title={`${course.code} · ${course.title}`}
                sub={`${course.batchId} · ${teams.length} team${teams.length === 1 ? '' : 's'} · rubric marks`}
                onPress={() => navigation.navigate('ProjectMarking', { courseId: course.id })}
                last={i === supervised.length - 1}
              />
            ))}
          </Card>
        </>
      )}

      {pastOfferings.length > 0 && (
        <>
          <SectionTitle>Earlier terms</SectionTitle>
          <Card style={{ paddingVertical: 2 }}>
            {pastOfferings.map((o, i) => (
              <MenuRow
                key={o.id}
                title={`${o.code} · ${o.title}`}
                sub={`${o.batchId} · Year-${o.year} Term-${o.term} · ${o.session}`}
                onPress={() => navigation.navigate('CourseHome', { offeringId: o.id })}
                last={i === pastOfferings.length - 1}
              />
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 17, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  groupChip: { backgroundColor: C.bg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6, marginBottom: 4 },
  groupChipText: { fontSize: 11, fontWeight: '700', color: C.text },
  numbers: { flexDirection: 'row', marginTop: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  num: { flex: 1 },
  numValue: { fontSize: 20, fontWeight: '700', color: C.ink },
  numLabel: { fontSize: 11, color: C.muted },
  barRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  barLabel: { fontSize: 12, color: C.text, marginRight: 8 },
  barPct: { fontSize: 12, fontWeight: '700', marginLeft: 8, width: 36, textAlign: 'right' },
  routine: { fontSize: 11, color: C.muted, marginTop: 10 },
  actions: { flexDirection: 'row', marginTop: 12 },
});
