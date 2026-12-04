// HomeScreen.js
// The department head's overview: changes waiting for approval, what
// needs attention, how each year is doing, the head's own teaching, and
// shortcuts to the common jobs.
import React, { useCallback, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { useAdmin, timeAgo } from '../../context/AdminContext';
import { DEPARTMENT, DUTY_TYPES, readinessOf } from '../../data/mockData';
import { DAY_NAMES, periodByKey } from '../../data/routineUtils';
import Icon from '../../components/Icon';
import { Section, Row, ProgressBar, Button } from '../../components/headUi';
import { ReviewSheet } from '../../components/Review';
import MyTeaching from '../../components/MyTeaching';
import { colors, space, radius } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function HomeScreen({ navigation }) {
  const refreshControl = usePullToRefresh();
  const {
    years, teachers, teachersById, running, clashes, loads, duties, checklist, sessionLabel,
    settings, activity, notices, logout, pending, coordinatorTeacher, me, suggestions,
  } = useAdmin();
  const [suggesting, setSuggesting] = useState(false);
  const coordName = coordinatorTeacher?.name || 'the coordinator';
  const count = (type) => pending.filter((c) => c.type === type).length;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const pendingParts = [
    count('course') && plural(count('course'), 'course assignment'),
    count('slot') && plural(count('slot'), 'routine change'),
    count('duty') && plural(count('duty'), 'duty change'),
  ].filter(Boolean);
  const latestSent = pending.map((c) => c.sentAt).sort().pop();
  const openNotes = suggestions.filter((s) => s.status === 'open').length;

  // Light status bar icons over the dark band, dark everywhere else.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [])
  );

  const attention = useMemo(() => {
    const items = [];

    const open = running.flatMap((co) => ['A', 'B'].filter((s) => !co.assign[s].length).map((s) => `${co.code} ${s}`));
    if (open.length) {
      items.push({
        key: 'open',
        tone: 'bad',
        title: `${open.length} course section${open.length > 1 ? 's have' : ' has'} no approved teacher`,
        subtitle: open.slice(0, 4).join(', ') + (open.length > 4 ? ` and ${open.length - 4} more` : ''),
        go: () => navigation.navigate('Courses', { onlyOpen: true, ts: Date.now() }),
      });
    }

    if (clashes.length) {
      const first = clashes[0];
      const who = first.kind === 'teacher' ? teachersById[first.teacherId]?.name : first.room;
      items.push({
        key: 'clash',
        tone: 'bad',
        title: `${clashes.length} routine clash${clashes.length > 1 ? 'es' : ''}`,
        subtitle: `${who} is double-booked on ${DAY_NAMES[first.day]}, ${periodByKey[first.period].label} period`,
        go: () => navigation.navigate('Routine', { year: first.slots[0].year, section: first.slots[0].section, day: first.day, ts: Date.now() }),
      });
    }

    teachers
      .filter((t) => t.status === 'leave' && loads[t.id]?.items.length)
      .forEach((t) => {
        items.push({
          key: `leave-${t.id}`,
          tone: 'warn',
          title: `${t.name} is on leave`,
          subtitle: `Still assigned to ${loads[t.id].items.map((i) => i.course.code).join(', ')}`,
          go: () => navigation.navigate('TeacherDetail', { teacherId: t.id }),
        });
      });

    const over = teachers.filter((t) => (loads[t.id]?.hours || 0) > settings.maxTeacherLoad);
    if (over.length) {
      items.push({
        key: 'load',
        tone: 'warn',
        title: `${over.length} teacher${over.length > 1 ? 's are' : ' is'} above ${settings.maxTeacherLoad} h/week`,
        subtitle: over.map((t) => `${t.name} (${loads[t.id].hours} h)`).join(', '),
        go: () => navigation.navigate('Teachers', { sort: 'load', ts: Date.now() }),
      });
    }

    const vacant = duties.filter((d) => !d.teacherId);
    if (vacant.length) {
      items.push({
        key: 'duty',
        tone: 'warn',
        title: `${vacant.length} dut${vacant.length > 1 ? 'ies are' : 'y is'} vacant`,
        subtitle: vacant.map((d) => `${DUTY_TYPES.find((x) => x.key === d.type)?.label}, ${d.scope}`).join('; '),
        go: () => navigation.navigate('Teachers', { tab: 'duties', ts: Date.now() }),
      });
    }

    const toApprove = running.filter((co) => !checklist[co.id]?.mapping);
    if (toApprove.length) {
      items.push({
        key: 'mapping',
        tone: 'neutral',
        title: `${toApprove.length} CO-PO mapping${toApprove.length > 1 ? 's' : ''} waiting for approval`,
        subtitle: toApprove.slice(0, 5).map((co) => co.code).join(', ') + (toApprove.length > 5 ? '…' : ''),
        go: () => navigation.navigate('OBE', { filter: 'approval', ts: Date.now() }),
      });
    }
    return items;
  }, [running, clashes, teachers, teachersById, loads, duties, checklist, settings, navigation]);

  const yearRows = years.map((y) => {
    const list = running.filter((co) => co.year === y.year);
    const sections = list.length * 2;
    const staffed = list.reduce((n, co) => n + ['A', 'B'].filter((s) => co.assign[s].length).length, 0);
    const ready = list.length
      ? Math.round(list.reduce((n, co) => n + readinessOf(checklist, co.id).pct, 0) / list.length)
      : 0;
    const advisor = duties.find((d) => d.type === 'advisor' && d.scope === y.label);
    return { ...y, list, sections, staffed, ready, advisor: advisor?.teacherId ? teachersById[advisor.teacherId]?.name : null };
  });

  const toneColor = { bad: colors.brick, warn: colors.amber, neutral: colors.inkSoft };
  const pinned = notices.filter((n) => n.pinned).length;

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.ink }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl}>
        <View style={styles.band}>
          <View style={styles.bandTop}>
            <Text style={styles.bandKicker} numberOfLines={1}>{me?.name || DEPARTMENT.university}, Head of Department</Text>
            <View style={{ flexDirection: 'row' }}>
              <TouchableOpacity onPress={() => navigation.navigate('Notices')} style={styles.bandIcon} accessibilityRole="button" accessibilityLabel="Notices">
                <Icon name="megaphone" size={20} color="#fff" />
                {pinned ? <View style={styles.dot} /> : null}
              </TouchableOpacity>
              <TouchableOpacity onPress={logout} style={styles.bandIcon} accessibilityRole="button" accessibilityLabel="Log out">
                <Icon name="logout" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
          </View>
          <Text style={styles.bandTitle}>Department of Computer Science and Engineering</Text>
          <Text style={styles.bandSub}>
            Session {sessionLabel}. {teachers.length} teachers, {running.length} courses running across four years.
          </Text>
        </View>

        <Section title="Waiting for your approval" flush>
          {pending.length ? (
            <Row
              onPress={() => navigation.navigate('Approvals')}
              left={<View style={[styles.mark, { backgroundColor: colors.amber }]} />}
              title={`${plural(pending.length, 'change')} from ${coordName}`}
              subtitle={`${pendingParts.join(', ')}. Sent ${timeAgo(latestSent)}.`}
              last
            />
          ) : (
            <Row title="Nothing to approve" subtitle={`${coordName} hasn't sent any changes.`} last />
          )}
        </Section>
        <View style={styles.approveRow}>
          <Button small variant="soft" icon="megaphone" label={`Suggest to ${coordName.replace(/^(?:(?:Mr|Mrs|Ms|Dr|Prof|Md|Engr)\.?\s+)+/i, '').split(' ')[0]}`} onPress={() => setSuggesting(true)} style={{ flex: 1 }} />
          <Button small variant="secondary" label={openNotes ? `Your notes (${openNotes} open)` : 'Your notes'} onPress={() => navigation.navigate('Approvals', { tab: 'notes' })} style={{ flex: 1 }} />
        </View>

        <Section title={attention.length ? 'Needs your attention' : 'All clear'} flush>
          {attention.length ? (
            attention.map((a, i) => (
              <Row
                key={a.key}
                last={i === attention.length - 1}
                onPress={a.go}
                left={<View style={[styles.mark, { backgroundColor: toneColor[a.tone] }]} />}
                title={a.title}
                subtitle={a.subtitle}
              />
            ))
          ) : (
            <Row title="Every section has a teacher and the routine has no clashes." last />
          )}
        </Section>

        <Section title="Years" flush>
          {yearRows.map((y, i) => (
            <TouchableOpacity
              key={y.year}
              onPress={() => navigation.navigate('Routine', { year: y.year, ts: Date.now() })}
              style={[styles.yearRow, i < yearRows.length - 1 && styles.divider]}
              accessibilityRole="button"
              accessibilityLabel={`${y.label} routine`}
            >
              <View style={styles.yearBadge}>
                <Text style={styles.yearNum}>{y.year}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={styles.yearTitle}>{y.label}, {y.batch}</Text>
                  <Text style={styles.yearMeta}>Term {y.runningTerm}</Text>
                </View>
                <Text style={styles.yearSub}>
                  {y.students.A + y.students.B} students, {y.list.length} courses. Advisor: {y.advisor || 'not set'}
                </Text>
                <View style={styles.yearBars}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.barLabel}>Staffed {y.staffed}/{y.sections}</Text>
                    <ProgressBar value={y.staffed} max={y.sections} tone={y.staffed < y.sections ? 'bad' : 'good'} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.barLabel}>OBE paperwork {y.ready}%</Text>
                    <ProgressBar value={y.ready} tone={y.ready < 50 ? 'warn' : 'good'} />
                  </View>
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </Section>

        <MyTeaching navigation={navigation} />

        <View style={styles.quickRow}>
          {[
            { icon: 'check', label: 'Review changes', go: () => navigation.navigate('Approvals') },
            { icon: 'megaphone', label: 'Post notice', go: () => navigation.navigate('Notices', { compose: true, ts: Date.now() }) },
            { icon: 'people', label: 'Add teacher', go: () => navigation.navigate('Teachers', { add: true, ts: Date.now() }) },
            { icon: 'sliders', label: 'OBE targets', go: () => navigation.navigate('Settings') },
          ].map((q) => (
            <TouchableOpacity key={q.label} onPress={q.go} style={styles.quick} accessibilityRole="button">
              <Icon name={q.icon} size={22} color={colors.primary} />
              <Text style={styles.quickText}>{q.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Section title="Recent changes" action="See all" onAction={() => navigation.navigate('Activity')} flush>
          {activity.slice(0, 4).map((a, i, arr) => (
            <Row key={a.id} last={i === arr.length - 1} title={a.text} subtitle={`${a.actor || 'Head'}, ${timeAgo(a.at)}`} />
          ))}
        </Section>
      </ScrollView>

      <ReviewSheet
        visible={suggesting}
        onClose={() => setSuggesting(false)}
        title={`Suggestion for ${coordName}`}
        subtitle="Anything about courses, duties or the routine. It lands in the coordinator's inbox."
        target={{ type: 'general' }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.ink, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl },
  bandTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bandKicker: { color: colors.onInkMuted, fontSize: 13, fontWeight: '600' },
  bandIcon: { padding: 8, marginLeft: 4 },
  dot: { position: 'absolute', top: 6, right: 6, width: 8, height: 8, borderRadius: 4, backgroundColor: '#E8B33C' },
  bandTitle: { color: '#fff', fontSize: 27, fontWeight: '800', letterSpacing: -0.4, marginTop: space.sm, lineHeight: 32 },
  bandSub: { color: colors.onInkMuted, fontSize: 14, marginTop: space.sm, lineHeight: 20 },
  mark: { width: 4, height: 34, borderRadius: 2 },
  yearRow: { flexDirection: 'row', paddingVertical: space.md, alignItems: 'flex-start' },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  yearBadge: {
    width: 36, height: 36, borderRadius: radius.sm, backgroundColor: colors.ink,
    alignItems: 'center', justifyContent: 'center', marginRight: space.md,
  },
  yearNum: { color: '#fff', fontWeight: '800', fontSize: 17 },
  yearTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  yearMeta: { fontSize: 12, fontWeight: '600', color: colors.muted },
  yearSub: { fontSize: 12.5, color: colors.muted, marginTop: 2 },
  yearBars: { flexDirection: 'row', gap: space.lg, marginTop: space.sm },
  barLabel: { fontSize: 11.5, color: colors.inkSoft, marginBottom: 4, fontWeight: '600' },
  approveRow: { flexDirection: 'row', gap: space.sm, marginHorizontal: space.lg, marginTop: space.sm },
  quickRow: { flexDirection: 'row', marginHorizontal: space.lg, marginTop: space.xl, gap: space.sm },
  quick: {
    flex: 1, alignItems: 'center', paddingVertical: space.md, backgroundColor: colors.surface,
    borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  quickText: { fontSize: 11.5, fontWeight: '600', color: colors.inkSoft, marginTop: 6, textAlign: 'center' },
});
