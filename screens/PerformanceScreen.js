<<<<<<< HEAD
// PerformanceScreen.js
// OBE tab. Readiness: which courses have finished their OBE paperwork,
// with CO-PO mapping approval and reminders. Attainment: CO / PO / PEO
// charts plus the courses whose COs fall below the department target.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, Dimensions, StyleSheet } from 'react-native';
import { BarChart } from 'react-native-chart-kit';
import { useAdmin } from '../context/AdminContext';
import {
  SESSIONS, TERMS, STUDENTS, CO_LABELS, OBE_CHECKLIST, getAttainmentData, readinessOf, seededPercent,
} from '../data/mockData';
import {
  Screen, PageHeader, Segmented, Chip, ChipRow, Section, Row, Button, Sheet, OptionRow, IconButton,
  ProgressBar, TypeBadge, Badge, EmptyState,
} from '../components/ui';
import { colors, space } from '../theme';

const VIEW_MODES = [
  { key: 'batch_total', label: 'Whole batch' },
  { key: 'course_all', label: 'One course' },
  { key: 'student_all', label: 'One student' },
  { key: 'student_course', label: 'Student in a course' },
];

const chartWidth = Dimensions.get('window').width - 64;

const chartConfig = {
  backgroundGradientFrom: '#fff',
  backgroundGradientTo: '#fff',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(31, 111, 92, ${opacity})`,
  labelColor: () => colors.inkSoft,
  barPercentage: 0.6,
  propsForBackgroundLines: { stroke: colors.lineSoft },
};

export default function PerformanceScreen({ navigation, route }) {
  const [tab, setTab] = useState('readiness');

  useEffect(() => {
    if (route.params?.filter) setTab('readiness');
  }, [route.params]);

  return (
    <Screen>
      <PageHeader
        title="OBE"
        subtitle={tab === 'readiness' ? 'Paperwork each course needs for accreditation' : 'How well outcomes are being achieved'}
        right={<IconButton name="sliders" label="OBE and workload targets" onPress={() => navigation.navigate('Settings')} />}
      />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'readiness', label: 'Course readiness' },
          { value: 'attainment', label: 'Attainment' },
        ]}
      />
      {tab === 'readiness' ? <Readiness initialFilter={route.params?.filter} /> : <Attainment />}
    </Screen>
  );
}

function Readiness({ initialFilter }) {
  const { years, running, checklist, toggleChecklist, remindCourseTeachers, teachersById } = useAdmin();
  const [filter, setFilter] = useState(initialFilter || 'all');
  const [openId, setOpenId] = useState(null);
  const [reminded, setReminded] = useState({});

  useEffect(() => {
    if (initialFilter) setFilter(initialFilter);
  }, [initialFilter]);

  const overall = running.length
    ? Math.round(running.reduce((n, co) => n + readinessOf(checklist, co.id).pct, 0) / running.length)
    : 0;

  const shown = running.filter((co) => {
    if (filter === 'approval') return !checklist[co.id]?.mapping;
    if (filter === 'behind') return readinessOf(checklist, co.id).pct < 50;
    return true;
  });

  const open = running.find((co) => co.id === openId);
  const openItems = open ? checklist[open.id] || {} : {};
  const missing = open ? OBE_CHECKLIST.filter((i) => !openItems[i.key] && !i.adminAction).map((i) => i.label) : [];
  const teacherNames = open ? [...new Set([...open.assign.A, ...open.assign.B])].map((id) => teachersById[id]?.name).filter(Boolean) : [];

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
      <View style={styles.overall}>
        <Text style={styles.overallNum}>{overall}%</Text>
        <View style={{ flex: 1, marginLeft: space.md }}>
          <Text style={styles.overallText}>of OBE items done across {running.length} running courses</Text>
          <View style={{ marginTop: 6 }}>
            <ProgressBar value={overall} tone={overall < 50 ? 'warn' : 'good'} height={8} />
          </View>
        </View>
      </View>

      <ChipRow style={{ marginTop: space.md }}>
        <Chip label="All courses" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Mapping not approved" active={filter === 'approval'} onPress={() => setFilter('approval')} />
        <Chip label="Under half done" active={filter === 'behind'} onPress={() => setFilter('behind')} />
      </ChipRow>

      {years.map((y) => {
        const list = shown.filter((co) => co.year === y.year);
        if (!list.length) return null;
        return (
          <Section key={y.year} title={`${y.label}, ${y.batch}`} flush>
            {list.map((co, i) => {
              const r = readinessOf(checklist, co.id);
              const approved = checklist[co.id]?.mapping;
              return (
                <Row key={co.id} last={i === list.length - 1} onPress={() => setOpenId(co.id)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                    <Text style={styles.code}>{co.code}</Text>
                    <TypeBadge type={co.type} />
                    {!approved ? <Badge label="Mapping pending" tone="warn" /> : null}
                  </View>
                  <Text style={styles.title} numberOfLines={1}>{co.title}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 6 }}>
                    <View style={{ flex: 1 }}>
                      <ProgressBar value={r.done} max={r.total} tone={r.pct < 50 ? 'warn' : 'good'} />
                    </View>
                    <Text style={styles.count}>{r.done} of {r.total}</Text>
                  </View>
                </Row>
              );
            })}
          </Section>
        );
      })}
      {!shown.length && <EmptyState title="Nothing in this filter" body="Every course here is up to date." />}

      <Sheet
        visible={!!open}
        onClose={() => setOpenId(null)}
        title={open ? `${open.code} OBE checklist` : ''}
        subtitle={open ? `${open.title}. ${teacherNames.join(', ') || 'No teacher yet'}` : ''}
        footer={
          open ? (
            <>
              <Button label="Close" variant="secondary" onPress={() => setOpenId(null)} style={{ flex: 1 }} />
              <Button
                label={reminded[open.id] ? 'Reminder sent' : 'Remind teachers'}
                icon={reminded[open.id] ? 'check' : 'megaphone'}
                disabled={!missing.length || reminded[open.id] || !teacherNames.length}
                onPress={() => {
                  remindCourseTeachers(open.id, missing);
                  setReminded((prev) => ({ ...prev, [open.id]: true }));
                }}
                style={{ flex: 1.3 }}
              />
            </>
          ) : null
        }
      >
        {open &&
          OBE_CHECKLIST.map((item, i) => {
            const done = !!openItems[item.key];
            return item.adminAction ? (
              <OptionRow
                key={item.key}
                last={i === OBE_CHECKLIST.length - 1}
                selected={done}
                onPress={() => toggleChecklist(open.id, item.key)}
                title={item.label}
                subtitle={done ? 'Approved by you. Tap to withdraw.' : 'Your approval. Tap to approve.'}
              />
            ) : (
              <View key={item.key} style={[styles.checkRow, i < OBE_CHECKLIST.length - 1 && styles.divider]}>
                <View style={[styles.dot, done && { backgroundColor: colors.primary, borderColor: colors.primary }]} />
                <Text style={[styles.checkText, !done && { color: colors.muted }]}>{item.label}</Text>
                <Text style={[styles.checkState, { color: done ? colors.primary : colors.amber }]}>{done ? 'Done' : 'Pending'}</Text>
              </View>
            );
          })}
        <Text style={[styles.footnote, { marginHorizontal: 0 }]}>Teachers tick off their items from the teacher portal. Reminders are posted as notices to the course teachers.</Text>
      </Sheet>
    </ScrollView>
  );
}

function Attainment() {
  const { running, years, settings } = useAdmin();
  const [session, setSession] = useState(SESSIONS[SESSIONS.length - 1]);
  const [term, setTerm] = useState(TERMS[0]);
  const [viewMode, setViewMode] = useState('batch_total');
  const [studentId, setStudentId] = useState(STUDENTS[0].id);
  const [courseId, setCourseId] = useState(running[0]?.id);
  const [year, setYear] = useState(3);

  const needsStudent = viewMode === 'student_course' || viewMode === 'student_all';
  const needsCourse = viewMode === 'student_course' || viewMode === 'course_all';
  const args = { session, term, studentId: needsStudent ? studentId : undefined, courseId: needsCourse ? courseId : undefined };

  // Course-level CO attainment: % of students who reached the pass mark
  // in each CO. Placeholder numbers until marks come from the backend.
  const courseRows = useMemo(
    () =>
      running
        .filter((co) => co.year === year)
        .map((co) => {
          const values = CO_LABELS.map((label) => seededPercent(`${session}-${co.code}-${label}`, 35, 95));
          return { co, values, below: values.filter((v) => v < settings.attainmentTarget).length };
        }),
    [running, year, session, settings.attainmentTarget]
  );

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
      <Text style={styles.filterLabel}>Session</Text>
      <ChipRow>
        {SESSIONS.map((s) => <Chip key={s} small label={s} active={session === s} onPress={() => setSession(s)} tone="ink" />)}
      </ChipRow>
      <Text style={styles.filterLabel}>Term</Text>
      <ChipRow>
        {TERMS.map((t) => <Chip key={t} small label={t.replace('-', ' ')} active={term === t} onPress={() => setTerm(t)} tone="ink" />)}
      </ChipRow>
      <Text style={styles.filterLabel}>Show</Text>
      <ChipRow>
        {VIEW_MODES.map((v) => <Chip key={v.key} small label={v.label} active={viewMode === v.key} onPress={() => setViewMode(v.key)} />)}
      </ChipRow>
      {needsCourse && (
        <>
          <Text style={styles.filterLabel}>Course</Text>
          <ChipRow>
            {running.map((co) => <Chip key={co.id} small label={co.code} active={courseId === co.id} onPress={() => setCourseId(co.id)} />)}
          </ChipRow>
        </>
      )}
      {needsStudent && (
        <>
          <Text style={styles.filterLabel}>Student</Text>
          <ChipRow>
            {STUDENTS.map((s) => <Chip key={s.id} small label={`${s.roll} ${s.name.split(' ')[0]}`} active={studentId === s.id} onPress={() => setStudentId(s.id)} />)}
          </ChipRow>
        </>
      )}

      {['CO', 'PO', 'PEO'].map((t) => {
        const data = getAttainmentData({ type: t, ...args });
        return (
          <Section key={t} title={`${t} attainment`}>
            <View style={{ paddingVertical: space.md, marginLeft: -space.md }}>
              <BarChart
                data={{ labels: data.labels, datasets: [{ data: data.values }] }}
                width={chartWidth}
                height={180}
                fromZero
                yAxisSuffix="%"
                yAxisLabel=""
                chartConfig={chartConfig}
              />
            </View>
          </Section>
        );
      })}

      <Section title="Courses against the CO target" flush>
        <View style={{ paddingTop: space.md }}>
          <ChipRow style={{ paddingHorizontal: 0 }}>
            {years.map((y) => <Chip key={y.year} small label={y.label} active={year === y.year} onPress={() => setYear(y.year)} tone="ink" />)}
          </ChipRow>
          <Text style={styles.footnoteTight}>
            Share of students scoring at least {settings.coPassMark}% in each CO. The line marks the {settings.attainmentTarget}% target.
          </Text>
        </View>
        {courseRows.map(({ co, values, below }, i) => (
          <View key={co.id} style={[styles.coRow, i < courseRows.length - 1 && styles.divider]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={styles.code}>{co.code}</Text>
              {below ? <Badge label={`${below} CO${below > 1 ? 's' : ''} below target`} tone="bad" /> : <Badge label="All COs met" tone="good" />}
            </View>
            {values.map((v, k) => (
              <View key={k} style={styles.coLine}>
                <Text style={styles.coLabel}>{CO_LABELS[k]}</Text>
                <View style={{ flex: 1 }}>
                  <ProgressBar value={v} tone={v < settings.attainmentTarget ? 'bad' : 'good'} marker={settings.attainmentTarget} />
                </View>
                <Text style={styles.coValue}>{v}%</Text>
              </View>
            ))}
          </View>
        ))}
      </Section>
      <Text style={styles.footnote}>Values are placeholders until marks are stored in the database.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  overall: { flexDirection: 'row', alignItems: 'center', marginHorizontal: space.xl, marginTop: space.lg },
  overallNum: { fontSize: 34, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  overallText: { fontSize: 13, color: colors.muted },
  code: { fontSize: 14.5, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 13, color: colors.inkSoft, marginTop: 2 },
  count: { fontSize: 12, fontWeight: '700', color: colors.muted, fontVariant: ['tabular-nums'] },
  checkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: colors.line, marginLeft: 5, marginRight: space.md + 5 },
  checkText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  checkState: { fontSize: 12.5, fontWeight: '700' },
  footnote: { fontSize: 12, color: colors.faint, marginTop: space.md, marginHorizontal: space.xl, lineHeight: 17 },
  footnoteTight: { fontSize: 12, color: colors.muted, marginTop: space.sm, lineHeight: 17 },
  filterLabel: { fontSize: 12.5, fontWeight: '600', color: colors.muted, marginHorizontal: space.xl, marginTop: space.md, marginBottom: 6 },
  coRow: { paddingVertical: space.md },
  coLine: { flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: space.sm },
  coLabel: { width: 34, fontSize: 12, fontWeight: '700', color: colors.inkSoft },
  coValue: { width: 38, textAlign: 'right', fontSize: 12, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
});
=======
export { default } from './shared/PerformanceScreen';
>>>>>>> 0762fc6 (added backend portions)
