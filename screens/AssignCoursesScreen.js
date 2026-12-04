// AssignCoursesScreen.js
// Every course with its teachers, section by section.
// Coordinator: tap a course to change who teaches it (goes to the head for approval).
// Head: tap a course to review a proposed change or suggest one.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, SectionList, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { CourseTeachersSheet } from '../components/AssignSheets';
import { Screen, PageHeader, Segmented, Chip, ChipRow, SearchBox, TypeBadge, EmptyState } from '../components/headUi';
import { ReviewSheet, ChangeBadge, HeadNotes } from '../components/Review';
import { describeChange } from '../data/changes';
import Icon from '../components/Icon';
import { colors, space, radius } from '../theme';
import { usePullToRefresh } from '../components/PullRefresh';

export default function AssignCoursesScreen({ route }) {
  const refreshControl = usePullToRefresh();
  const ctx = useAdmin();
  const { courses, years, teachersById, role, changesFor, coordinatorTeacher } = ctx;
  const isHead = role === 'head';
  const [termView, setTermView] = useState('running');
  const [year, setYear] = useState(0); // 0 = all years
  const [query, setQuery] = useState('');
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [onlyChanged, setOnlyChanged] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Deep links from the Home screen.
  useEffect(() => {
    const p = route.params || {};
    if (p.onlyOpen) {
      setOnlyOpen(true);
      setTermView('running');
      setYear(0);
    }
    if (p.year) setYear(p.year);
    if (p.query) {
      setQuery(p.query);
      setYear(0);
      setOnlyOpen(false);
    }
    if (p.onlyChanged) {
      setOnlyChanged(true);
      setOnlyOpen(false);
    }
  }, [route.params]);

  const isRunning = (co) => years.find((y) => y.year === co.year)?.runningTerm === co.term;

  const sections = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = courses.filter((co) => {
      if (termView === 'running' ? !isRunning(co) : isRunning(co)) return false;
      if (year && co.year !== year) return false;
      if (onlyOpen && co.assign.A.length && co.assign.B.length) return false;
      if (onlyChanged && !changesFor({ type: 'course', courseId: co.id }).length) return false;
      if (q) {
        const names = [...co.assign.A, ...co.assign.B].map((id) => teachersById[id]?.name || '').join(' ');
        if (!`${co.code} ${co.title} ${names}`.toLowerCase().includes(q)) return false;
      }
      return true;
    });
    return years
      .map((y) => ({ year: y, data: list.filter((co) => co.year === y.year) }))
      .filter((s) => s.data.length);
  }, [courses, years, termView, year, query, onlyOpen, onlyChanged, teachersById, changesFor]); // eslint-disable-line react-hooks/exhaustive-deps

  const editing = courses.find((co) => co.id === editingId);
  const openCount = courses.filter((co) => isRunning(co)).reduce((n, co) => n + (!co.assign.A.length) + (!co.assign.B.length), 0);

  return (
    <Screen>
      <PageHeader
        title="Courses"
        subtitle={
          (isHead ? `Assigned by ${coordinatorTeacher?.name || 'the coordinator'}. ` : '') +
          (openCount ? `${openCount} running section${openCount > 1 ? 's still need' : ' still needs'} a teacher.` : 'Every running section has a teacher.')
        }
      />
      <Segmented
        value={termView}
        onChange={setTermView}
        options={[
          { value: 'running', label: 'Running term' },
          { value: 'next', label: 'Next term' },
        ]}
      />
      <View style={{ marginTop: space.md }}>
        <ChipRow>
          <Chip label="All years" active={year === 0} onPress={() => setYear(0)} tone="ink" />
          {years.map((y) => (
            <Chip key={y.year} label={y.label} active={year === y.year} onPress={() => setYear(y.year)} tone="ink" />
          ))}
        </ChipRow>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: space.md }}>
        <View style={{ flex: 1 }}>
          <SearchBox value={query} onChangeText={setQuery} placeholder="Course code, title or teacher" />
        </View>
      </View>
      <View style={{ paddingHorizontal: space.xl, marginTop: space.sm, flexDirection: 'row', gap: space.sm }}>
        <Chip small label="Without a teacher" active={onlyOpen} onPress={() => setOnlyOpen(!onlyOpen)} />
        <Chip small label={isHead ? 'Needs your approval' : 'Changed by you'} active={onlyChanged} onPress={() => setOnlyChanged(!onlyChanged)} />
      </View>

      <SectionList refreshControl={refreshControl}
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: space.xxl }}
        renderSectionHeader={({ section }) => (
          <Text style={styles.groupTitle}>
            {section.year.label}, {section.year.batch}, Term {section.data[0].term}
          </Text>
        )}
        renderItem={({ item, index, section }) => (
          <CourseRow
            course={item}
            ctx={ctx}
            teachersById={teachersById}
            first={index === 0}
            last={index === section.data.length - 1}
            onPress={() => setEditingId(item.id)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            title={onlyOpen ? 'No open sections here' : onlyChanged ? 'Nothing waiting here' : 'No courses match'}
            body={onlyOpen ? 'Every section in this view already has a teacher.' : onlyChanged ? 'No course in this view has a proposed change.' : 'Try another year or clear the search.'}
          />
        }
      />

      {isHead ? (
        <ReviewSheet
          visible={!!editing}
          onClose={() => setEditingId(null)}
          title={editing ? `${editing.code} ${editing.title}` : ''}
          subtitle={editing ? `${editing.type}, ${editing.credit} credit. Approved teachers:` : ''}
          target={editing ? { type: 'course', courseId: editing.id } : null}
        >
          {editing && <TeacherLines course={editing} teachersById={teachersById} />}
        </ReviewSheet>
      ) : (
        <CourseTeachersSheet course={editing} visible={!!editing} onClose={() => setEditingId(null)} />
      )}
    </Screen>
  );
}

function TeacherLines({ course, teachersById }) {
  const names = (ids) => ids.map((id) => teachersById[id]?.name).filter(Boolean);
  const a = names(course.assign.A);
  const b = names(course.assign.B);
  const same = a.join() === b.join();
  const line = (label, list) => (
    <View style={styles.teacherLine} key={label}>
      <Text style={styles.secLabel}>{label}</Text>
      <Text style={[styles.teacherNames, !list.length && styles.missing]} numberOfLines={2}>
        {list.length ? list.join(', ') : 'No teacher yet'}
      </Text>
    </View>
  );
  return same ? line('A and B', a) : [line('Sec A', a), line('Sec B', b)];
}

function CourseRow({ course, ctx, teachersById, first, last, onPress }) {
  const isHead = ctx.role === 'head';
  const target = { type: 'course', courseId: course.id };
  const proposals = ctx.changesFor(target);
  const onLeave = [...course.assign.A, ...course.assign.B].some((id) => teachersById[id]?.status === 'leave');

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.6}
      style={[styles.card, first && styles.cardFirst, last && styles.cardLast, !last && styles.divider]}
      accessibilityRole="button"
      accessibilityLabel={`${isHead ? 'Review' : 'Edit'} teachers for ${course.code}`}
    >
      <View style={{ flex: 1 }}>
        <View style={styles.topLine}>
          <Text style={styles.code}>{course.code}</Text>
          <TypeBadge type={course.type} />
          <Text style={styles.credit}>{course.credit} cr</Text>
        </View>
        <Text style={styles.title}>{course.title}</Text>
        <TeacherLines course={course} teachersById={teachersById} />
        {onLeave ? <Text style={styles.leave}>A teacher here is on leave</Text> : null}
        {isHead && proposals.length > 0 && (
          <Text style={styles.proposed}>Proposed: {describeChange(proposals[0], ctx).after}</Text>
        )}
        <View style={{ flexDirection: 'row', marginTop: proposals.length ? 6 : 0 }}>
          <ChangeBadge target={target} />
        </View>
        <HeadNotes target={target} />
      </View>
      <View style={styles.editPill}>
        <Icon name={isHead ? 'check' : 'edit'} size={16} color={colors.primary} />
        <Text style={styles.editText}>{isHead ? 'Review' : 'Edit'}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  groupTitle: {
    fontSize: 13, fontWeight: '700', color: colors.muted,
    paddingHorizontal: space.xl, marginTop: space.xl, marginBottom: space.sm,
  },
  card: {
    flexDirection: 'row', alignItems: 'flex-start', backgroundColor: colors.surface,
    marginHorizontal: space.lg, paddingHorizontal: space.lg, paddingVertical: space.md,
    borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  cardFirst: { borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md, borderTopWidth: StyleSheet.hairlineWidth },
  cardLast: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, borderBottomWidth: StyleSheet.hairlineWidth },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  code: { fontSize: 15, fontWeight: '800', color: colors.ink, fontVariant: ['tabular-nums'] },
  credit: { fontSize: 12, color: colors.faint, fontWeight: '600' },
  title: { fontSize: 14, color: colors.inkSoft, marginTop: 3, marginBottom: 6 },
  teacherLine: { flexDirection: 'row', marginTop: 3 },
  secLabel: { width: 58, fontSize: 12, fontWeight: '700', color: colors.faint, paddingTop: 1 },
  teacherNames: { flex: 1, fontSize: 13, color: colors.text, fontWeight: '600' },
  missing: { color: colors.brick },
  leave: { fontSize: 12, color: colors.amber, fontWeight: '600', marginTop: 4 },
  proposed: { fontSize: 13, color: colors.amber, fontWeight: '700', marginTop: 6 },
  editPill: {
    flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: space.sm,
    paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.primarySoft,
  },
  editText: { color: colors.primary, fontWeight: '700', fontSize: 12.5 },
});
