// AssignSheets.js
// The three assignment sheets the admin uses everywhere:
//  - CourseTeachersSheet: pick teachers for a course, per section
//  - TeacherCoursesSheet: pick courses (and sections) for one teacher
//  - TeacherPickerSheet: choose one teacher for a duty
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAdmin } from '../context/AdminContext';
import { contactHours } from '../data/routineUtils';
import { Sheet, OptionRow, Button, Segmented, Badge, Chip, TypeBadge, SearchBox } from './headUi';
import { colors, space } from '../theme';

const sameList = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

export function CourseTeachersSheet({ course, visible, onClose }) {
  const { teachers, loads, setCourseAssign, settings, years, online } = useAdmin();
  const [draft, setDraft] = useState({ A: [], B: [] });
  const [section, setSection] = useState('A');
  const [linked, setLinked] = useState(true);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (course && visible) {
      setDraft({ A: [...course.assign.A], B: [...course.assign.B] });
      setLinked(online || sameList(course.assign.A, course.assign.B));
      setSection('A');
      setQuery('');
    }
  }, [course, visible, online]);

  if (!course) return null;
  const isRunning = years.find((y) => y.year === course.year)?.runningTerm === course.term;
  const hrs = contactHours(course);

  const toggle = (teacherId) => {
    setDraft((prev) => {
      const flip = (list) => (list.includes(teacherId) ? list.filter((x) => x !== teacherId) : [...list, teacherId]);
      if (linked) {
        const next = flip(prev[section]);
        return { A: next, B: [...next] };
      }
      return { ...prev, [section]: flip(prev[section]) };
    });
  };

  const setLink = (value) => {
    setLinked(value);
    if (value) setDraft((prev) => ({ A: prev[section], B: [...prev[section]] }));
  };

  const filtered = teachers.filter((t) => t.name.toLowerCase().includes(query.toLowerCase()));

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`${course.code} teachers`}
      subtitle={`${course.title}, ${course.credit} credit ${course.type.toLowerCase()}`}
      footer={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button
            label="Save teachers"
            onPress={() => {
              setCourseAssign(course.id, draft);
              onClose();
            }}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      {online ? (
        // KUET: the same teachers take both sections; a theory course's two
        // teachers decide between themselves who takes Part 1 and Part 2.
        <Text style={sheetStyles.linkText}>
          {course.type === 'Theory'
            ? 'Pick the two teachers. They take both sections and choose between themselves who takes Part 1 and Part 2.'
            : 'Pick the lab teachers. They take every lab class of both sections together.'}
        </Text>
      ) : (
        <TouchableOpacity style={sheetStyles.linkRow} onPress={() => setLink(!linked)} accessibilityRole="switch" accessibilityState={{ checked: linked }}>
          <View style={[sheetStyles.toggle, linked && sheetStyles.toggleOn]}>
            <View style={[sheetStyles.knob, linked && { alignSelf: 'flex-end' }]} />
          </View>
          <Text style={sheetStyles.linkText}>Same teachers for both sections</Text>
        </TouchableOpacity>
      )}

      {!linked && (
        <Segmented
          style={{ marginHorizontal: 0, marginBottom: space.md }}
          value={section}
          onChange={setSection}
          options={[
            { value: 'A', label: `Section A (${draft.A.length})` },
            { value: 'B', label: `Section B (${draft.B.length})` },
          ]}
        />
      )}

      {teachers.length > 6 && (
        <View style={{ marginBottom: space.sm, marginHorizontal: -space.xl }}>
          <SearchBox value={query} onChangeText={setQuery} placeholder="Search teachers" />
        </View>
      )}

      {filtered.map((t, i) => {
        const selected = draft[section].includes(t.id);
        const current = loads[t.id]?.hours || 0;
        const wasOn = ['A', 'B'].filter((s) => course.assign[s].includes(t.id)).length;
        const willBe = ['A', 'B'].filter((s) => draft[s].includes(t.id)).length;
        const projected = isRunning ? current + (willBe - wasOn) * hrs : current;
        const over = projected > settings.maxTeacherLoad;
        return (
          <OptionRow
            key={t.id}
            last={i === filtered.length - 1}
            selected={selected}
            onPress={() => toggle(t.id)}
            title={t.name}
            subtitle={`${t.designation ? `${t.designation}, ` : ''}${projected} h/week${isRunning && projected !== current ? ` (now ${current})` : ''}`}
            right={
              t.status === 'leave' ? <Badge label="On leave" tone="warn" /> : over ? <Badge label="Over load" tone="bad" /> : null
            }
          />
        );
      })}
    </Sheet>
  );
}

export function TeacherCoursesSheet({ teacher, visible, onClose }) {
  const { courses, years, assignTeacherToCourse, teachersById } = useAdmin();
  const [termView, setTermView] = useState('running');
  const [draft, setDraft] = useState({});

  const initial = useMemo(() => {
    const out = {};
    if (!teacher) return out;
    courses.forEach((co) => {
      const secs = ['A', 'B'].filter((s) => co.assign[s].includes(teacher.id));
      if (secs.length) out[co.id] = secs;
    });
    return out;
  }, [teacher, courses]);

  useEffect(() => {
    if (visible) {
      setDraft(initial);
      setTermView('running');
    }
  }, [visible]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!teacher) return null;

  const isRunning = (co) => years.find((y) => y.year === co.year)?.runningTerm === co.term;
  const list = courses.filter((co) => (termView === 'running' ? isRunning(co) : !isRunning(co)));

  const toggleSection = (courseId, s) => {
    setDraft((prev) => {
      const cur = prev[courseId] || [];
      const next = cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s].sort();
      return { ...prev, [courseId]: next };
    });
  };

  const save = () => {
    const ids = new Set([...Object.keys(initial), ...Object.keys(draft)]);
    ids.forEach((id) => {
      const before = initial[id] || [];
      const after = draft[id] || [];
      if (!sameList(before, after)) assignTeacherToCourse(teacher.id, id, after);
    });
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`Courses for ${teacher.name}`}
      subtitle="Tap a section to add or remove it"
      footer={
        <>
          <Button label="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
          <Button label="Save courses" onPress={save} style={{ flex: 1 }} />
        </>
      }
    >
      <Segmented
        style={{ marginHorizontal: 0, marginBottom: space.sm }}
        value={termView}
        onChange={setTermView}
        options={[
          { value: 'running', label: 'Running term' },
          { value: 'next', label: 'Next term' },
        ]}
      />
      {years.map((y) => {
        const yearCourses = list.filter((co) => co.year === y.year);
        if (!yearCourses.length) return null;
        return (
          <View key={y.year} style={{ marginTop: space.md }}>
            <Text style={sheetStyles.groupTitle}>{y.label} ({y.batch})</Text>
            {yearCourses.map((co) => {
              const mine = draft[co.id] || [];
              const others = ['A', 'B']
                .map((s) => co.assign[s].filter((x) => x !== teacher.id).map((x) => teachersById[x]?.name).filter(Boolean))
                .flat();
              return (
                <View key={co.id} style={sheetStyles.courseRow}>
                  <View style={{ flex: 1, paddingRight: space.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={sheetStyles.code}>{co.code}</Text>
                      <TypeBadge type={co.type} />
                    </View>
                    <Text style={sheetStyles.title}>{co.title}</Text>
                    {others.length ? <Text style={sheetStyles.others}>Also: {[...new Set(others)].join(', ')}</Text> : null}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    {['A', 'B'].map((s) => (
                      <Chip key={s} small label={s} active={mine.includes(s)} onPress={() => toggleSection(co.id, s)} />
                    ))}
                  </View>
                </View>
              );
            })}
          </View>
        );
      })}
    </Sheet>
  );
}

export function TeacherPickerSheet({ visible, title, subtitle, selectedId, onSelect, onClose, allowNone = true }) {
  const { teachers, loads } = useAdmin();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      {allowNone && (
        <OptionRow multi={false} selected={!selectedId} onPress={() => onSelect(null)} title="Nobody yet" subtitle="Leave this duty vacant" />
      )}
      {teachers.map((t, i) => (
        <OptionRow
          key={t.id}
          multi={false}
          last={i === teachers.length - 1}
          selected={selectedId === t.id}
          onPress={() => onSelect(t.id)}
          title={t.name}
          subtitle={`${t.designation ? `${t.designation}, ` : ''}${loads[t.id]?.hours || 0} h/week`}
          right={t.status === 'leave' ? <Badge label="On leave" tone="warn" /> : null}
        />
      ))}
    </Sheet>
  );
}

const sheetStyles = StyleSheet.create({
  linkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm, marginBottom: space.sm },
  linkText: { marginLeft: space.md, fontSize: 14, fontWeight: '600', color: colors.inkSoft },
  toggle: { width: 42, height: 24, borderRadius: 12, backgroundColor: colors.line, padding: 3, justifyContent: 'center' },
  toggleOn: { backgroundColor: colors.primary },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  groupTitle: { fontSize: 13, fontWeight: '700', color: colors.muted, marginBottom: 4 },
  courseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  code: { fontSize: 14, fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  title: { fontSize: 13, color: colors.inkSoft, marginTop: 2 },
  others: { fontSize: 12, color: colors.faint, marginTop: 2 },
});
