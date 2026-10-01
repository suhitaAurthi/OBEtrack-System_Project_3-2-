import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Dimensions } from 'react-native';
import { SafeAreaView } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { BarChart } from 'react-native-chart-kit';
import {
  SESSIONS,
  TERMS,
  COURSES,
  STUDENTS,
  getAttainmentData,
} from '../data/mockData';

const VIEW_MODES = [
  { key: 'student_course', label: 'Per Student, Per Course' },
  { key: 'student_all', label: 'Per Student, All Courses' },
  { key: 'course_all', label: 'Per Course, All Students' },
  { key: 'batch_total', label: 'Total Batch (All Courses)' },
];

const screenWidth = Dimensions.get('window').width - 40;

const chartConfig = {
  backgroundGradientFrom: '#fff',
  backgroundGradientTo: '#fff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(37, 99, 235, ${opacity})`,
  labelColor: () => '#334155',
  barPercentage: 0.6,
};

function AttainmentChart({ title, type, session, term, studentId, courseId }) {
  const data = useMemo(
    () => getAttainmentData({ type, session, term, studentId, courseId }),
    [type, session, term, studentId, courseId]
  );

  return (
    <View style={styles.chartBlock}>
      <Text style={styles.chartTitle}>{title}</Text>
      <BarChart
        data={{
          labels: data.labels,
          datasets: [{ data: data.values }],
        }}
        width={screenWidth}
        height={190}
        fromZero
        yAxisSuffix="%"
        yAxisLabel=""
        chartConfig={chartConfig}
        style={{ borderRadius: 8 }}
      />
    </View>
  );
}

export default function PerformanceScreen() {
  const [session, setSession] = useState(SESSIONS[0]);
  const [term, setTerm] = useState(TERMS[0]);
  const [viewMode, setViewMode] = useState(VIEW_MODES[3].key);
  const [studentId, setStudentId] = useState(STUDENTS[0].id);
  const [courseId, setCourseId] = useState(COURSES[0].id);

  const needsStudent = viewMode === 'student_course' || viewMode === 'student_all';
  const needsCourse = viewMode === 'student_course' || viewMode === 'course_all';

  const chartArgs = {
    session,
    term,
    studentId: needsStudent ? studentId : undefined,
    courseId: needsCourse ? courseId : undefined,
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.header}>CO / PO / PEO Attainment</Text>

        <Text style={styles.label}>Session</Text>
        <View style={styles.pickerWrap}>
          <Picker selectedValue={session} onValueChange={setSession}>
            {SESSIONS.map((s) => (
              <Picker.Item key={s} label={s} value={s} />
            ))}
          </Picker>
        </View>

        <Text style={styles.label}>Term</Text>
        <View style={styles.pickerWrap}>
          <Picker selectedValue={term} onValueChange={setTerm}>
            {TERMS.map((t) => (
              <Picker.Item key={t} label={t} value={t} />
            ))}
          </Picker>
        </View>

        <Text style={styles.label}>View</Text>
        <View style={styles.viewModeWrap}>
          {VIEW_MODES.map((v) => (
            <TouchableOpacity
              key={v.key}
              style={[styles.viewChip, viewMode === v.key && styles.viewChipActive]}
              onPress={() => setViewMode(v.key)}
            >
              <Text
                style={[
                  styles.viewChipText,
                  viewMode === v.key && styles.viewChipTextActive,
                ]}
              >
                {v.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {needsStudent && (
          <>
            <Text style={styles.label}>Student</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={studentId} onValueChange={setStudentId}>
                {STUDENTS.map((s) => (
                  <Picker.Item key={s.id} label={`${s.roll} — ${s.name}`} value={s.id} />
                ))}
              </Picker>
            </View>
          </>
        )}

        {needsCourse && (
          <>
            <Text style={styles.label}>Course</Text>
            <View style={styles.pickerWrap}>
              <Picker selectedValue={courseId} onValueChange={setCourseId}>
                {COURSES.map((c) => (
                  <Picker.Item key={c.id} label={`${c.code} — ${c.title}`} value={c.id} />
                ))}
              </Picker>
            </View>
          </>
        )}

        <AttainmentChart title="CO Attainment (%)" type="CO" {...chartArgs} />
        <AttainmentChart title="PO Attainment (%)" type="PO" {...chartArgs} />
        <AttainmentChart title="PEO Attainment (%)" type="PEO" {...chartArgs} />

        <Text style={styles.note}>
          Values are hardcoded placeholders. Once marks/attendance are stored in
          the database, replace getAttainmentData() with a real API call.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { padding: 20, paddingBottom: 40 },
  header: { fontSize: 22, fontWeight: '700', color: '#0F172A', marginBottom: 14 },
  label: { color: '#334155', fontWeight: '600', fontSize: 13, marginTop: 14, marginBottom: 6 },
  pickerWrap: {
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  viewModeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  viewChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    marginRight: 8,
    marginBottom: 8,
  },
  viewChipActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  viewChipText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  viewChipTextActive: { color: '#fff' },
  chartBlock: { marginTop: 22 },
  chartTitle: { fontSize: 14, fontWeight: '700', color: '#0F172A', marginBottom: 8 },
  note: { fontSize: 11, color: '#94A3B8', marginTop: 20, textAlign: 'center' },
});
