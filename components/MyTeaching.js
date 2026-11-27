// MyTeaching.js
// The signed-in head or coordinator is also a teacher. This card shows
// their own classes and opens the teacher portal.
import React from 'react';
import { View, Text, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { DAYS, DAY_NAMES, periodByKey, teacherWeek } from '../data/routineUtils';
import { facultyById, headOfDepartment } from '../data/attendanceData';
import { Section, Button } from './headUi';
import { colors, space } from '../theme';

function classDay() {
  const d = new Date().getDay(); // 0 = Sunday
  return d <= 4 ? DAYS[d] : 'Sun';
}

export default function MyTeaching({ navigation }) {
  const { me, headTeacher, loads, liveRoutines, coursesById, years } = useAdmin();
  if (!me) return null;
  const load = loads[me.id] || { hours: 0, items: [] };
  const day = classDay();
  const today = teacherWeek(me.id, liveRoutines, coursesById).filter((s) => s.day === day);
  const isToday = DAYS[new Date().getDay()] === day;
  const yearLabel = (y) => years.find((x) => x.year === y)?.label;

  return (
    <Section title="My teaching">
      <View style={{ paddingVertical: space.md }}>
        <Text style={styles.name}>{me.name}</Text>
        <Text style={styles.meta}>
          {load.items.length
            ? `${load.items.map((i) => i.course.code).join(', ')}. ${load.hours} h a week.`
            : 'No courses this term.'}
        </Text>
        <Text style={styles.dayTitle}>{isToday ? 'Today' : DAY_NAMES[day]}</Text>
        {today.length ? (
          today.map((s) => (
            <View key={s.id} style={styles.line}>
              <Text style={styles.time}>{periodByKey[s.period].time}</Text>
              <Text style={styles.text}>{s.course.code}, {yearLabel(s.year)} {s.section}, {s.room}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.meta}>No classes.</Text>
        )}
        <Button
          icon="book"
          variant="soft"
          label="Open teacher portal"
          onPress={() => {
            // The teacher portal keeps its own teacher list. Same id there, or
            // the head of department, opens it; "Back to admin" returns here.
            const facultyId = facultyById(me.id) ? me.id : me.id === headTeacher?.id ? headOfDepartment()?.id : null;
            if (facultyId) navigation.navigate('TeacherPortal', { teacherId: facultyId, fromAdmin: true });
            else Alert.alert('Teacher portal', `${me.name} doesn't have a teacher portal account yet.`);
          }}
          style={{ marginTop: space.md }}
        />
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 16, fontWeight: '700', color: colors.ink },
  meta: { fontSize: 13, color: colors.muted, marginTop: 2 },
  dayTitle: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginTop: space.md },
  line: { flexDirection: 'row', marginTop: 4 },
  time: { width: 92, fontSize: 12.5, color: colors.muted, fontVariant: ['tabular-nums'] },
  text: { flex: 1, fontSize: 13.5, color: colors.text },
});
