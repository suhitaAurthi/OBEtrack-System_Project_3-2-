<<<<<<< HEAD
// ApprovalsScreen.js
// Head: everything the coordinator has sent for approval, grouped by
// area, plus the notes and suggestions the head has sent back.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TextInput, Alert, StyleSheet } from 'react-native';
import { useAdmin, timeAgo } from '../../context/AdminContext';
import { describeChange, targetLabel } from '../../data/changes';
import { ChangeCard } from '../../components/Review';
import { Section, Segmented, Button, Badge, EmptyState } from '../../components/ui';
import { colors, space, radius } from '../../theme';

export default function ApprovalsScreen({ route }) {
  const ctx = useAdmin();
  const { pending, approveChanges, sendBackChanges, suggestions, withdrawSuggestion, coordinatorTeacher, draftClashIds } = ctx;
  const [tab, setTab] = useState(route.params?.tab || 'pending');
  const [sendingBack, setSendingBack] = useState(null); // change key or 'all:<group>'
  const [note, setNote] = useState('');
  const coordName = coordinatorTeacher?.name || 'the coordinator';

  useEffect(() => {
    if (route.params?.tab) setTab(route.params.tab);
  }, [route.params]);

  const groups = useMemo(() => {
    const out = [];
    pending.forEach((c) => {
      const d = describeChange(c, ctx);
      let g = out.find((x) => x.name === d.group);
      if (!g) out.push((g = { name: d.group, items: [] }));
      g.items.push(c);
    });
    return out;
  }, [pending, ctx]);

  const approveAll = () =>
    Alert.alert(`Approve all ${pending.length} changes?`, 'They go live for teachers and students right away.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Approve all', onPress: () => approveChanges(pending) },
    ]);

  const notes = [...suggestions].sort((a, b) => (a.status === b.status ? b.at.localeCompare(a.at) : a.status === 'open' ? -1 : 1));
  const openNotes = notes.filter((s) => s.status === 'open').length;

  const sendBackBox = (list) => (
    <View style={{ marginTop: space.sm }}>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={`What should ${coordName.split(' ')[0]} fix? (optional)`}
        placeholderTextColor={colors.faint}
        style={styles.input}
        multiline
      />
      <View style={styles.row}>
        <Button small variant="secondary" label="Cancel" onPress={() => setSendingBack(null)} style={{ flex: 1 }} />
        <Button
          small
          variant="danger"
          label={list.length > 1 ? `Send back ${list.length}` : 'Send back'}
          onPress={() => {
            sendBackChanges(list, note);
            setSendingBack(null);
            setNote('');
          }}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <Segmented
        style={{ marginTop: space.sm }}
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: `To approve (${pending.length})` },
          { value: 'notes', label: `Your notes (${openNotes} open)` },
        ]}
      />

      {tab === 'pending' ? (
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          {pending.length ? (
            <>
              <Text style={styles.intro}>
                {coordName} sent these. Approving makes them live for teachers and students. Sending back undoes the change in the coordinator's copy and leaves your note in their inbox.
              </Text>
              <View style={{ paddingHorizontal: space.xl, marginTop: space.md }}>
                <Button icon="check" label={`Approve all ${pending.length}`} onPress={approveAll} />
              </View>
            </>
          ) : (
            <EmptyState title="Nothing waiting for approval" body={`When ${coordName} sends changes to courses, duties or the routine, they appear here.`} />
          )}

          {groups.map((g) => (
            <Section key={g.name} title={g.name} action={g.items.length > 1 ? `Approve these ${g.items.length}` : undefined} onAction={() => approveChanges(g.items)}>
              <View style={{ paddingVertical: space.md }}>
                {g.items.map((c) => (
                  <ChangeCard key={c.key} change={c}>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                      <Badge label={`Sent ${timeAgo(c.sentAt)}`} />
                      {c.type === 'slot' && c.after && draftClashIds.has(c.after.id) ? <Badge label="Clashes with another class" tone="bad" /> : null}
                    </View>
                    {sendingBack === c.key ? (
                      sendBackBox([c])
                    ) : (
                      <View style={styles.row}>
                        <Button small variant="secondary" label="Send back" onPress={() => { setSendingBack(c.key); setNote(''); }} style={{ flex: 1 }} />
                        <Button small icon="check" label="Approve" onPress={() => approveChanges([c])} style={{ flex: 1 }} />
                      </View>
                    )}
                  </ChangeCard>
                ))}
              </View>
            </Section>
          ))}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }}>
          {notes.length ? (
            <Section flush>
              {notes.map((s, i) => (
                <View key={s.id} style={[styles.note, i < notes.length - 1 && styles.divider]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Badge label={s.kind === 'returned' ? 'Sent back' : 'Suggestion'} tone={s.kind === 'returned' ? 'bad' : 'neutral'} />
                    <Badge label={s.status === 'open' ? 'Open' : 'Done'} tone={s.status === 'open' ? 'warn' : 'good'} />
                    <Text style={styles.when}>{timeAgo(s.at)}</Text>
                  </View>
                  <Text style={styles.noteTarget}>{targetLabel(s.target, ctx)}</Text>
                  <Text style={styles.noteText}>{s.text}</Text>
                  {s.status === 'open' ? (
                    <Text style={styles.withdraw} onPress={() => withdrawSuggestion(s.id)}>Withdraw</Text>
                  ) : (
                    <Text style={styles.when}>Marked done {timeAgo(s.doneAt)}</Text>
                  )}
                </View>
              ))}
            </Section>
          ) : (
            <EmptyState title="No notes yet" body="Suggestions you send from a course, duty, class or teacher show up here with their status." />
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  intro: { fontSize: 13, color: colors.muted, marginHorizontal: space.xl, marginTop: space.md, lineHeight: 19 },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: colors.text, minHeight: 64, textAlignVertical: 'top', backgroundColor: colors.surface,
  },
  note: { paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  noteTarget: { fontSize: 13, fontWeight: '700', color: colors.ink, marginTop: 6 },
  noteText: { fontSize: 14, color: colors.text, marginTop: 2, lineHeight: 20 },
  when: { fontSize: 12, color: colors.faint, marginTop: 4 },
  withdraw: { fontSize: 12.5, fontWeight: '700', color: colors.brick, marginTop: 6 },
=======
// Approvals — the head reviews course offerings the coordinator sent:
// approve, or send back with a note. Approved offerings of this session are
// listed under it.
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, PageHeader, Button, Card, Input, Notice, Pill, SectionTitle, TypeBadge, C } from '../../components/ui';
import { CURRENT_SESSION, WEEKDAY_NAMES, facultyById } from '../../data/attendanceData';
import { periodLabel } from '../../utils/attendance';
import { routineProblems } from '../../utils/routine';

export default function ApprovalsScreen({ navigation }) {
  const { offerings, reviewOffering, coordinatorId } = useDepartment();
  const [notes, setNotes] = useState({});
  const [asking, setAsking] = useState(null);
  const pending = offerings.filter((o) => o.status === 'proposed');
  const returned = offerings.filter((o) => o.status === 'changes');
  const approved = offerings.filter((o) => o.status === 'approved' && !o.archived && o.session === CURRENT_SESSION);
  const coord = facultyById(coordinatorId);

  return (
    <Screen>
      <PageHeader title="Course Approvals" subtitle={`The coordinator${coord ? ` (${coord.name})` : ''} assigns courses and sets routines; you approve or ask for changes.`} />
      <Button small kind="secondary" title="View class routine" onPress={() => navigation.navigate('Routine')} style={{ alignSelf: 'flex-start', marginBottom: 6 }} />

      <SectionTitle>Waiting for you ({pending.length})</SectionTitle>
      {pending.length === 0 && <Text style={s.empty}>Nothing to review.</Text>}
      {pending.map((o) => {
        const pr = routineProblems(o, offerings);
        return (
          <Card key={o.id}>
            <View style={s.rowBetween}>
              <Text style={s.code}>
                {o.code} · {o.batchId}
              </Text>
              <TypeBadge type={o.type} />
            </View>
            <Text style={s.title}>{o.title}</Text>
            <Text style={s.sub}>Teachers: {o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ') || 'none'}</Text>
            <Text style={s.sub}>
              Year-{o.year} Term-{o.term} · {o.session}
              {o.extraRolls && o.extraRolls.length ? ` · retake: ${o.extraRolls.join(', ')}` : ''}
            </Text>
            <View style={{ marginTop: 6 }}>
              {(o.routine || []).map((r) => (
                <Text key={`${r.group}${r.day}${r.period}`} style={s.slot}>
                  {WEEKDAY_NAMES[r.day]} {periodLabel(r.period, r.length)} · {r.group}
                </Text>
              ))}
            </View>
            {pr.warnings.slice(0, 2).map((w) => (
              <Notice key={w} kind="warn" style={{ marginTop: 6, marginBottom: 0 }}>
                {w}
              </Notice>
            ))}
            {asking === o.id ? (
              <>
                <Input value={notes[o.id] || ''} onChangeText={(t) => setNotes((n) => ({ ...n, [o.id]: t }))} placeholder="What should the coordinator change?" style={{ marginTop: 10 }} multiline />
                <View style={s.actions}>
                  <Button small kind="secondary" title="Cancel" onPress={() => setAsking(null)} style={{ flex: 1, marginRight: 8 }} />
                  <Button small kind="danger" title="Send back" disabled={!(notes[o.id] || '').trim()} onPress={() => { reviewOffering(o, 'changes', notes[o.id].trim()); setAsking(null); }} style={{ flex: 1 }} />
                </View>
              </>
            ) : (
              <View style={s.actions}>
                <Button small kind="secondary" title="Ask for changes" onPress={() => setAsking(o.id)} style={{ flex: 1, marginRight: 8 }} />
                <Button small kind="success" title="Approve" onPress={() => reviewOffering(o, 'approved')} style={{ flex: 1 }} />
              </View>
            )}
          </Card>
        );
      })}

      {returned.length > 0 && (
        <>
          <SectionTitle>Sent back to the coordinator</SectionTitle>
          {returned.map((o) => (
            <Card key={o.id}>
              <Text style={s.code}>
                {o.code} · {o.batchId}
              </Text>
              <Text style={s.sub}>Your note: {o.headNote}</Text>
            </Card>
          ))}
        </>
      )}

      <SectionTitle>Approved this session ({approved.length})</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {approved.map((o, i) => (
          <View key={o.id} style={[s.listRow, i === approved.length - 1 && { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={s.listTitle}>
                {o.code} · {o.batchId}
              </Text>
              <Text style={s.sub}>
                {o.title} · {o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ')}
              </Text>
            </View>
            <Pill label="Approved" color={C.green} soft={C.greenSoft} />
          </View>
        ))}
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 16, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  slot: { fontSize: 12, color: C.text, marginTop: 2 },
  actions: { flexDirection: 'row', marginTop: 10 },
  empty: { fontSize: 13, color: C.faint },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  listTitle: { fontSize: 13, fontWeight: '700', color: C.ink },
>>>>>>> 0762fc6 (added backend portions)
});
