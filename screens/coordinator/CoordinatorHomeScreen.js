// CoordinatorHomeScreen.js
// The coordinator's desk: notes from the head, changes not yet sent,
// changes waiting for approval, and problems to fix in the working copy.
import React, { useCallback, useMemo } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { setStatusBarStyle } from 'expo-status-bar';
import { useFocusEffect } from '@react-navigation/native';
import { useAdmin, timeAgo } from '../../context/AdminContext';
import { targetLabel } from '../../data/changes';
import { DAY_NAMES, periodByKey } from '../../data/routineUtils';
import Icon from '../../components/Icon';
import { Section, Row, Button, Badge } from '../../components/headUi';
import { ChangeCard } from '../../components/Review';
import MyTeaching from '../../components/MyTeaching';
import { colors, space } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function CoordinatorHomeScreen({ navigation }) {
  const refreshControl = usePullToRefresh();
  const ctx = useAdmin();
  const {
    me, headTeacher, openSuggestions, resolveSuggestion, unsent, pending, sendForApproval, discardChange,
    running, clashes, teachers, loads, settings, teachersById, coursesById, logout,
  } = ctx;
  const headName = headTeacher?.name || 'the head';

  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('light');
      return () => setStatusBarStyle('dark');
    }, [])
  );

  const inbox = [...openSuggestions].sort((a, b) => b.at.localeCompare(a.at));

  const open = (t) => {
    if (!t) return;
    if (t.type === 'course') navigation.navigate('Courses', { query: coursesById[t.courseId]?.code, ts: Date.now() });
    else if (t.type === 'duty') navigation.navigate('Duties');
    else if (t.type === 'slot') navigation.navigate('Routine', { year: t.year, section: t.section, day: t.day, ts: Date.now() });
    else if (t.type === 'teacher') navigation.navigate('Courses', { query: teachersById[t.teacherId]?.name, ts: Date.now() });
  };

  const problems = useMemo(() => {
    const items = [];
    const openSecs = running.flatMap((co) => ['A', 'B'].filter((s) => !co.assign[s].length).map((s) => `${co.code} ${s}`));
    if (openSecs.length) {
      items.push({
        key: 'open',
        title: `${openSecs.length} section${openSecs.length > 1 ? 's have' : ' has'} no teacher`,
        subtitle: openSecs.join(', '),
        go: () => navigation.navigate('Courses', { onlyOpen: true, ts: Date.now() }),
      });
    }
    if (clashes.length) {
      const c = clashes[0];
      items.push({
        key: 'clash',
        title: `${clashes.length} routine clash${clashes.length > 1 ? 'es' : ''}`,
        subtitle: `${c.kind === 'teacher' ? teachersById[c.teacherId]?.name : c.room} on ${DAY_NAMES[c.day]}, ${periodByKey[c.period].label} period`,
        go: () => navigation.navigate('Routine', { year: c.slots[0].year, section: c.slots[0].section, day: c.day, ts: Date.now() }),
      });
    }
    const over = teachers.filter((t) => (loads[t.id]?.hours || 0) > settings.maxTeacherLoad);
    if (over.length) {
      items.push({
        key: 'load',
        title: `${over.length} teacher${over.length > 1 ? 's are' : ' is'} above ${settings.maxTeacherLoad} h/week`,
        subtitle: over.map((t) => `${t.name} (${loads[t.id].hours} h)`).join(', '),
        go: () => navigation.navigate('Courses'),
      });
    }
    teachers
      .filter((t) => t.status === 'leave' && loads[t.id]?.items.length)
      .forEach((t) =>
        items.push({
          key: `leave-${t.id}`,
          title: `${t.name} is on leave`,
          subtitle: `Still assigned to ${loads[t.id].items.map((i) => i.course.code).join(', ')}`,
          go: () => navigation.navigate('Courses', { query: t.name, ts: Date.now() }),
        })
      );
    return items;
  }, [running, clashes, teachers, loads, settings, teachersById, navigation]);


  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: colors.ink }} />
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl}>
        <View style={styles.band}>
          <View style={styles.bandTop}>
            <Text style={styles.kicker} numberOfLines={1}>{me?.name || 'Coordinator'}, Course and routine coordinator</Text>
            <TouchableOpacity onPress={logout} style={{ padding: 8 }} accessibilityRole="button" accessibilityLabel="Log out">
              <Icon name="logout" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
          <Text style={styles.title}>Courses, duties and routines</Text>
          <Text style={styles.sub}>
            You set them; {headName} approves. Nothing reaches teachers or students until it's approved.
          </Text>
        </View>

        <Section title={inbox.length ? `From ${headName} (${inbox.length})` : `From ${headName}`} flush>
          {inbox.length ? (
            inbox.map((s, i) => (
              <View key={s.id} style={[styles.inboxItem, i < inbox.length - 1 && styles.divider]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Badge label={s.kind === 'returned' ? 'Sent back' : 'Suggestion'} tone={s.kind === 'returned' ? 'bad' : 'warn'} />
                  <Text style={styles.when}>{timeAgo(s.at)}</Text>
                </View>
                <Text style={styles.inboxTarget}>{targetLabel(s.target, ctx)}</Text>
                <Text style={styles.inboxText}>{s.text}</Text>
                <View style={styles.row}>
                  {s.target?.type !== 'general' && <Button small variant="soft" label="Open" onPress={() => open(s.target)} style={{ flex: 1 }} />}
                  <Button small variant="secondary" icon="check" label="Mark done" onPress={() => resolveSuggestion(s.id)} style={{ flex: 1 }} />
                </View>
              </View>
            ))
          ) : (
            <Row title="No notes" subtitle="Suggestions and send-backs from the head show up here." last />
          )}
        </Section>

        <Section title={`Not sent yet (${unsent.length})`}>
          {unsent.length ? (
            <View style={{ paddingVertical: space.md }}>
              {unsent.map((c) => (
                <ChangeCard key={c.key} change={c}>
                  <Text style={styles.discard} onPress={() => discardChange(c)}>Discard this change</Text>
                </ChangeCard>
              ))}
              {clashes.length > 0 && (
                <Text style={styles.warn}>Your routine still has {clashes.length} clash{clashes.length > 1 ? 'es' : ''}. You can send anyway, but the head will see them.</Text>
              )}
              <Button icon="send" label={`Send ${unsent.length} to ${headName}`} onPress={() => sendForApproval()} style={{ marginTop: space.sm }} />
            </View>
          ) : (
            <Row title="Everything is sent" subtitle="Edit courses, duties or the routine; your changes collect here." last />
          )}
        </Section>

        <Section title={`Waiting for approval (${pending.length})`} flush>
          {pending.length ? (
            pending.map((c, i) => (
              <View key={c.key} style={{ paddingTop: space.md }}>
                <ChangeCard change={c}>
                  <Text style={styles.when}>Sent {timeAgo(c.sentAt)}</Text>
                </ChangeCard>
                {i === pending.length - 1 ? <View style={{ height: space.sm }} /> : null}
              </View>
            ))
          ) : (
            <Row title="Nothing waiting" last />
          )}
        </Section>

        <Section title={problems.length ? 'To fix' : 'Nothing to fix'} flush>
          {problems.length ? (
            problems.map((p, i) => <Row key={p.key} last={i === problems.length - 1} onPress={p.go} title={p.title} subtitle={p.subtitle} />)
          ) : (
            <Row title="Every section has a teacher and your routine has no clashes." last />
          )}
        </Section>

        <MyTeaching navigation={navigation} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: colors.ink, paddingHorizontal: space.xl, paddingTop: space.sm, paddingBottom: space.xl },
  bandTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kicker: { flex: 1, color: colors.onInkMuted, fontSize: 13, fontWeight: '600' },
  title: { color: '#fff', fontSize: 26, fontWeight: '800', letterSpacing: -0.4, marginTop: space.sm, lineHeight: 31 },
  sub: { color: colors.onInkMuted, fontSize: 14, marginTop: space.sm, lineHeight: 20 },
  inboxItem: { paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  inboxTarget: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 6 },
  inboxText: { fontSize: 14, color: colors.text, marginTop: 2, lineHeight: 20 },
  when: { fontSize: 12, color: colors.faint, marginTop: 4 },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  warn: { fontSize: 13, color: colors.amber, fontWeight: '600', marginTop: space.sm, lineHeight: 18 },
  discard: { fontSize: 12.5, fontWeight: '700', color: colors.brick, marginTop: 6 },
});
