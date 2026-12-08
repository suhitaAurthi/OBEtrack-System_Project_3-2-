// A teacher's profile as students see it: designation, department,
// contact, consultation hours, research interests and courses.
import React, { useLayoutEffect, useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet, Linking } from 'react-native';
import { useStudent } from '../../context/StudentContext';
import { Button, Card, Pill, SectionTitle, TypeBadge, ProjectBadge, C } from '../../components/teacher/ui';
import { Avatar, InfoRow } from '../../components/student/ui';
import { facultyById } from '../../data/attendanceData';
import { FACULTY_PROFILE } from '../../data/studentData';
import { coursesTaughtBy, myTeachers } from '../../utils/results';

export default function StudentTeacherScreen({ route, navigation }) {
  const { teacherId } = route.params;
  const { myOfferings, project } = useStudent();
  const teacher = facultyById(teacherId);
  const extra = FACULTY_PROFILE[teacherId] || {};
  const mine = useMemo(
    () => myTeachers(myOfferings, project).find((t) => t.id === teacherId),
    [myOfferings, project, teacherId]
  );
  const all = useMemo(() => coursesTaughtBy(teacherId), [teacherId]);

  useLayoutEffect(() => {
    if (teacher) navigation.setOptions({ title: teacher.name.replace(/^(Dr\.|Md\.)\s*/, '') });
  }, [navigation, teacher]);

  if (!teacher) {
    return (
      <View style={s.container}>
        <Text style={s.sub}>Teacher not found.</Text>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={s.container}>
      <Card style={s.head}>
        <Avatar name={teacher.name} size={72} />
        <Text style={s.name}>{teacher.name}</Text>
        {teacher.designation ? <Text style={s.sub}>{teacher.designation}</Text> : null}
        <Text style={s.sub}>Department of Computer Science and Engineering, KUET</Text>
        {teacher.email ? (
          <Button
            small
            kind="secondary"
            title={`Email ${teacher.email}`}
            onPress={() => Linking.openURL(`mailto:${teacher.email}`).catch(() => {})}
            style={{ marginTop: 12 }}
          />
        ) : null}
      </Card>

      <SectionTitle>Contact</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        <InfoRow label="Email" value={teacher.email || '—'} />
        <InfoRow label="Office" value={teacher.office || extra.office || '—'} />
        <InfoRow label="Consultation hours" value={extra.consultation || '—'} last />
      </Card>

      {mine && (
        <>
          <SectionTitle>Teaches you</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {mine.teaches.map((c, i) => (
              <View key={c.code + c.title} style={[s.course, i === mine.teaches.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.code}>{c.code}</Text>
                  <Text style={s.courseTitle}>{c.title}</Text>
                </View>
                {c.type === 'project' ? <ProjectBadge /> : <TypeBadge type={c.type} />}
              </View>
            ))}
          </Card>
        </>
      )}

      <SectionTitle>All courses this term</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {all.map((c, i) => (
          <View key={c.code + c.batchId + c.title} style={[s.course, i === all.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.courseTitle}>
                {c.code} {c.title}
              </Text>
              <Text style={s.batch}>{c.batchId}</Text>
            </View>
          </View>
        ))}
      </Card>

      {extra.interests && (
        <>
          <SectionTitle>Research interests</SectionTitle>
          <View style={s.tags}>
            {extra.interests.map((t) => (
              <Pill key={t} label={t} style={s.tag} />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  head: { alignItems: 'center', paddingVertical: 20 },
  name: { fontSize: 19, fontWeight: '700', color: C.ink, marginTop: 10 },
  sub: { fontSize: 12, color: C.muted, marginTop: 3, textAlign: 'center' },
  course: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  batch: { fontSize: 12, color: C.muted, marginTop: 2 },
  code: { fontSize: 12, fontWeight: '700', color: C.blue },
  courseTitle: { fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap' },
  tag: { marginRight: 6, marginBottom: 6 },
});
