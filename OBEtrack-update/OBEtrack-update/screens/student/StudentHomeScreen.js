// Dashboard — profile summary, Best / Average / Worst, notices, courses,
// upcoming tests and recently published marks.
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { useStudent, useMyResults } from '../../context/StudentContext';
import { useAttendance } from '../../context/AttendanceContext';
import { Card, Bar, Notice, Pill, SectionTitle, TypeBadge, C, STATUS_COLORS } from '../../components/teacher/ui';
import { Avatar, ScoreTile, scoreColor, Empty } from '../../components/student/ui';
import { buildNotices, fmtMark, itemLabel, overallStanding, recentMarks, upcomingTests } from '../../utils/results';
import { attendanceStatus } from '../../utils/attendance';
import { formatShort, relativeDay } from '../../utils/dates';

export default function StudentHomeScreen({ navigation }) {
  const { student, myOfferings, project } = useStudent();
  const { warnings } = useAttendance();
  const { online, reload } = useDepartment();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await reload().catch(() => {});
    setRefreshing(false);
  };
  const results = useMyResults();

  const standing = useMemo(() => overallStanding(results, project), [results, project]);
  const notices = useMemo(() => buildNotices(student, results, warnings), [student, results, warnings]);
  const upcoming = useMemo(() => upcomingTests(results), [results]);
  const recent = useMemo(() => recentMarks(results), [results]);

  const withAtt = results.filter((r) => r.att.total);
  const avgAtt = withAtt.length ? Math.round(withAtt.reduce((s, r) => s + r.att.pct, 0) / withAtt.length) : null;
  const openCourse = (offeringId) => navigation.navigate('StudentCourse', { offeringId });
  const openRow = (row) => (row.project ? navigation.navigate('Projects') : openCourse(row.id));

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={online ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined}>
      <Card style={s.hero}>
        <Avatar name={student.name} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={s.hello}>Hi, {student.name.split(' ')[0]}</Text>
          <Text style={s.sub}>
            {student.roll} · {student.batchId} · {student.yearLabel}
          </Text>
          <View style={s.pills}>
            <Pill label={`Section ${student.section}`} style={s.pill} />
            <Pill label={`Lab group ${student.labGroup}`} style={s.pill} />
          </View>
        </View>
      </Card>

      <Card style={s.statsCard}>
        <Stat value={myOfferings.length + (project ? 1 : 0)} label="courses this term" />
        <Stat
          value={avgAtt == null ? '—' : `${avgAtt}%`}
          label="avg attendance"
          color={avgAtt == null ? C.ink : STATUS_COLORS[attendanceStatus(avgAtt, 1)].color}
        />
        <Stat
          value={standing ? `${standing.avg}%` : '—'}
          label="avg score so far"
          color={standing ? scoreColor(standing.avg).color : C.ink}
        />
      </Card>

      {notices.map((n, i) => (
        <TouchableOpacity key={i} activeOpacity={0.8} onPress={() => openCourse(n.offeringId)}>
          <Notice kind={n.kind}>{n.text}</Notice>
        </TouchableOpacity>
      ))}

      <SectionTitle>Academic performance</SectionTitle>
      {standing ? (
        <>
          <View style={s.tiles}>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => openRow(standing.best)} activeOpacity={0.8}>
              <ScoreTile label="Best" pct={standing.best.pct} caption={standing.best.code} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <ScoreTile label="Average" pct={standing.avg} caption={`across ${standing.rows.length} courses`} />
            </View>
            <TouchableOpacity style={{ flex: 1 }} onPress={() => openRow(standing.worst)} activeOpacity={0.8}>
              <ScoreTile label="Worst" pct={standing.worst.pct} caption={standing.worst.code} />
            </TouchableOpacity>
          </View>
          <Text style={s.note}>% of the marks published so far in each course. Term finals are not in yet.</Text>
        </>
      ) : (
        <Card>
          <Empty>No marks have been published for your courses yet.</Empty>
        </Card>
      )}

      <SectionTitle>My courses</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {results.map((r, i) => {
          const c = scoreColor(r.soFarPct);
          return (
            <TouchableOpacity
              key={r.offering.id}
              style={[s.courseRow, i === results.length - 1 && !project && { borderBottomWidth: 0 }]}
              onPress={() => openCourse(r.offering.id)}
              activeOpacity={0.7}
            >
              <View style={{ flex: 1 }}>
                <View style={s.rowTop}>
                  <Text style={s.code}>{r.offering.code}</Text>
                  <TypeBadge type={r.offering.type} />
                </View>
                <Text style={s.courseTitle} numberOfLines={1}>
                  {r.offering.title}
                </Text>
                <View style={s.barRow}>
                  <Bar pct={r.soFarPct || 0} color={c.color} />
                  <Text style={[s.barPct, { color: c.color }]}>{r.soFarPct == null ? '—' : `${r.soFarPct}%`}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}
        {project && (
          <TouchableOpacity style={[s.courseRow, { borderBottomWidth: 0 }]} onPress={() => navigation.navigate('Projects')}>
            <View style={{ flex: 1 }}>
              <View style={s.rowTop}>
                <Text style={s.code}>{project.course.code}</Text>
                <Pill label="Project" color="#0E7490" soft="#CFFAFE" />
              </View>
              <Text style={s.courseTitle} numberOfLines={1}>
                {project.topic.title}
              </Text>
              <View style={s.barRow}>
                <Bar pct={project.pct || 0} color={scoreColor(project.pct).color} />
                <Text style={[s.barPct, { color: scoreColor(project.pct).color }]}>
                  {project.pct == null ? '—' : `${project.pct}%`}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
        {results.length === 0 && !project && (
          <View style={{ paddingVertical: 10 }}>
            <Empty>You aren't enrolled in any course offerings yet.</Empty>
          </View>
        )}
      </Card>

      {upcoming.length > 0 && (
        <>
          <SectionTitle>Upcoming</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {upcoming.map((it, i) => (
              <TouchableOpacity
                key={it.id}
                style={[s.line, i === upcoming.length - 1 && { borderBottomWidth: 0 }]}
                onPress={() => openCourse(it.offering.id)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.lineTitle}>
                    {it.offering.code} · {itemLabel(it)}
                  </Text>
                  <Text style={s.lineSub} numberOfLines={1}>
                    {it.topic}
                    {it.co ? ` · ${it.co}` : ''} · {it.max} marks
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={s.lineRight}>{formatShort(it.date)}</Text>
                  <Text style={s.lineSub}>{relativeDay(it.date)}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>Recently published marks</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {recent.map((it, i) => {
          const pct = Math.round((it.obtained / it.max) * 100);
          return (
            <TouchableOpacity
              key={it.id}
              style={[s.line, i === recent.length - 1 && { borderBottomWidth: 0 }]}
              onPress={() => openCourse(it.offering.id)}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.lineTitle}>
                  {it.offering.code} · {itemLabel(it)}
                  {it.co ? ` (${it.co})` : ''}
                </Text>
                <Text style={s.lineSub}>
                  Held {formatShort(it.date)} · class avg {fmtMark(it.avg)}
                </Text>
              </View>
              <Text style={[s.mark, { color: scoreColor(pct).color }]}>
                {fmtMark(it.obtained)}
                <Text style={s.markMax}> / {it.max}</Text>
              </Text>
            </TouchableOpacity>
          );
        })}
        {recent.length === 0 && (
          <View style={{ paddingVertical: 10 }}>
            <Empty>Nothing new in the last two weeks.</Empty>
          </View>
        )}
      </Card>
    </ScrollView>
  );
}

function Stat({ value, label, color = C.ink }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  hero: { flexDirection: 'row', alignItems: 'center' },
  hello: { fontSize: 19, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  pills: { flexDirection: 'row', marginTop: 6 },
  pill: { marginRight: 6 },
  statsCard: { flexDirection: 'row', paddingVertical: 12 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: C.muted, marginTop: 2, textAlign: 'center' },
  tiles: { flexDirection: 'row', marginHorizontal: -3 },
  note: { fontSize: 11, color: C.faint, marginTop: 6 },
  courseRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 12, fontWeight: '700', color: C.blue },
  courseTitle: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 2 },
  barRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8 },
  barPct: { fontSize: 12, fontWeight: '700', marginLeft: 8, width: 48, textAlign: 'right' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  lineTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  lineSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  lineRight: { fontSize: 13, fontWeight: '700', color: C.ink },
  mark: { fontSize: 18, fontWeight: '700' },
  markMax: { fontSize: 12, fontWeight: '600', color: C.muted },
});
