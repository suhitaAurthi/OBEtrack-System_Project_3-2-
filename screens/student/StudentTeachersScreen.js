// My Teachers — everyone teaching or supervising the student this term.
import React, { useMemo } from 'react';
import { ScrollView, View, Text, StyleSheet } from 'react-native';
import { useStudent } from '../../context/StudentContext';
import { Card, C } from '../../components/teacher/ui';
import { Avatar, Empty } from '../../components/student/ui';
import { myTeachers } from '../../utils/results';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function StudentTeachersScreen({ navigation }) {
  const refreshControl = usePullToRefresh();
  const { myOfferings, project } = useStudent();
  const teachers = useMemo(() => myTeachers(myOfferings, project), [myOfferings, project]);

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={refreshControl}>
      <Text style={s.lead}>Teachers of your courses this term. Tap one to see their profile and consultation hours.</Text>
      {teachers.map((t) => (
        <Card key={t.id} onPress={() => navigation.navigate('StudentTeacher', { teacherId: t.id })} style={s.row}>
          <Avatar name={t.name} size={46} />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={s.name}>{t.name}</Text>
            <Text style={s.sub}>{[t.designation, 'Department of Computer Science and Engineering'].filter(Boolean).join(' · ')}</Text>
            <Text style={s.teaches} numberOfLines={2}>
              {t.teaches.map((c) => c.code).join(' · ')}
            </Text>
          </View>
          <Text style={s.chevron}>›</Text>
        </Card>
      ))}
      {teachers.length === 0 && (
        <Card>
          <Empty>No teachers yet — you aren't enrolled in any course this term.</Empty>
        </Card>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  lead: { fontSize: 13, color: C.muted, marginBottom: 12, lineHeight: 18 },
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { fontSize: 16, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  teaches: { fontSize: 12, color: C.blue, fontWeight: '700', marginTop: 4 },
  chevron: { fontSize: 26, color: C.faint, marginLeft: 6 },
});
