// ProjectMarking — a supervisor marks each member of their project teams on
// the course rubric (proposal, milestone, demo, report, viva, optional
// teamwork). Marks are individual. A one-tap Bad / Okay / Good rating fills
// a typical mark for that band; the exact mark can always be typed.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { useTeacher } from '../../context/AttendanceContext';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, Card, Chip, MarkInput, Pill, SectionTitle, C } from '../../components/ui';
import { PERFORMANCE_BANDS, RATING_COLOR } from '../../data/studentData';
import { memberCriteria, memberTotal, projectCourseById, teamFiles, teamKeyOf, teamsOf } from '../../utils/projects';
import ProjectFiles from '../../components/ProjectFiles';

const half = (n) => Math.round(n * 2) / 2;

export default function ProjectMarkingScreen({ route, navigation }) {
  const course = projectCourseById(route.params.courseId);
  const { teacher } = useTeacher();
  const { projectMarks, setProjectMarks, projectInfo } = useDepartment();
  const teams = useMemo(() => teamsOf(course).filter((t) => t.supervisorId === teacher.id), [course, teacher.id]);
  const [teamNo, setTeamNo] = useState(teams[0] ? teams[0].teamNo : null);
  const team = teams.find((t) => t.teamNo === teamNo) || teams[0];

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${course.code} supervision` });
  }, [navigation, course]);

  if (!team) {
    return (
      <Screen refresh={false}>
        <Text style={s.sub}>You don't supervise any team in this course.</Text>
      </Screen>
    );
  }

  return (
    <Screen refresh={false}>
      <Text style={s.lead}>
        {course.title} · {course.batchId}. Each member is marked on their own; students see only their own marks.
      </Text>
      <SectionTitle>Your teams</SectionTitle>
      <View style={s.chips}>
        {teams.map((t) => (
          <Chip key={t.teamNo} label={t.label} active={t.teamNo === team.teamNo} onPress={() => setTeamNo(t.teamNo)} />
        ))}
      </View>

      <Card>
        <Text style={s.title}>{team.topic.title}</Text>
        <Text style={s.sub}>{team.topic.problem}</Text>
      </Card>
      <SectionTitle>Reports & repository</SectionTitle>
      <ProjectFiles course={course} teamKey={teamKeyOf(course, team)} files={teamFiles(course, team, projectInfo)} canEdit={false} />

      {team.members.map((m) => {
        const criteria = memberCriteria(course, m.roll, projectMarks);
        const tot = memberTotal(criteria);
        return (
          <Card key={m.roll}>
            <View style={s.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={s.title}>{m.name}</Text>
                <Text style={s.sub}>{m.roll}</Text>
              </View>
              {tot.band ? (
                <Pill label={`${tot.obtained} / ${tot.gradedMax} · ${tot.band}`} color={RATING_COLOR[tot.band].color} soft={RATING_COLOR[tot.band].soft} />
              ) : (
                <Pill label="Not marked" />
              )}
            </View>
            {criteria.map((c) => (
              <View key={c.key} style={s.crit}>
                <View style={{ flex: 1 }}>
                  <Text style={s.critLabel}>
                    {c.label}
                    {c.optional ? ' (optional)' : ''}
                  </Text>
                  <Text style={s.sub}>
                    out of {c.max}
                    {c.co ? ` · ${c.co}` : ''}
                  </Text>
                </View>
                <View style={s.bands}>
                  {[...PERFORMANCE_BANDS].reverse().map((b) => {
                    const on = c.band === b.label;
                    return (
                      <TouchableOpacity
                        key={b.label}
                        style={[s.band, on && { backgroundColor: RATING_COLOR[b.label].color, borderColor: RATING_COLOR[b.label].color }]}
                        onPress={() => setProjectMarks(course.id, m.roll, { [c.key]: half(b.quick * c.max) })}
                      >
                        <Text style={[s.bandText, on && { color: '#fff' }]}>{b.label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <MarkInput key={`${m.roll}-${c.key}-${c.obtained}`} value={c.obtained} max={c.max} width={50} onChange={(v) => setProjectMarks(course.id, m.roll, { [c.key]: v })} />
              </View>
            ))}
          </Card>
        );
      })}
      <Text style={s.sub}>Bands: Good ≥ 75%, Okay 50–74%, Bad below 50% of a criterion's marks.</Text>
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: { fontSize: 13, color: C.muted, lineHeight: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  title: { fontSize: 15, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2, lineHeight: 17 },
  link: { fontSize: 13, color: C.blue, fontWeight: '700', marginTop: 6 },
  crit: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line },
  critLabel: { fontSize: 13, fontWeight: '700', color: C.ink },
  bands: { flexDirection: 'row', marginRight: 8 },
  band: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: C.lineStrong, marginLeft: 4 },
  bandText: { fontSize: 11, fontWeight: '700', color: C.text },
});
