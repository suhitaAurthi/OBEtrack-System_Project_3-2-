// Review.js
// Pieces of the coordinator-to-head approval flow:
//  - ReviewSheet: the head looks at an item, approves or sends back the
//    coordinator's proposed change, and can leave a suggestion.
//  - ChangeBadge: shows an item's status (not sent / waiting / needs approval).
//  - HeadNotes: the head's suggestions on an item, shown to the coordinator.
//  - ChangeCard: one proposed change with before and after.
//  - callTeacher / messageTeacher: open the phone's dialer or SMS app.
import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Alert, Linking, StyleSheet } from 'react-native';
import { useAdmin, timeAgo } from '../context/AdminContext';
import { describeChange } from '../data/changes';
import { Sheet, Button, Badge } from './headUi';
import { colors, space, radius } from '../theme';

export function callTeacher(teacher) {
  const digits = (teacher?.phone || '').replace(/[^\d+]/g, '');
  if (!digits) {
    Alert.alert('No phone number', `Add a phone number for ${teacher?.name || 'this teacher'} from Edit details.`);
    return;
  }
  Linking.openURL(`tel:${digits}`).catch(() => Alert.alert('Can’t start a call', `Call ${teacher.phone} from your phone app.`));
}

export function messageTeacher(teacher) {
  const digits = (teacher?.phone || '').replace(/[^\d+]/g, '');
  if (!digits) return callTeacher(teacher);
  Linking.openURL(`sms:${digits}`).catch(() => Alert.alert('Can’t open messages', `Text ${teacher.phone} from your messages app.`));
}

export function ChangeBadge({ target }) {
  const { role, changesFor } = useAdmin();
  const list = changesFor(target);
  if (!list.length) return null;
  if (role === 'head') return <Badge label="Needs your approval" tone="warn" />;
  return list.some((c) => c.submitted) ? <Badge label="Waiting for approval" tone="warn" /> : <Badge label="Not sent yet" tone="neutral" />;
}

export function ChangeCard({ change, children, compact }) {
  const ctx = useAdmin();
  const d = describeChange(change, ctx);
  return (
    <View style={styles.change}>
      {!compact && <Text style={styles.changeTitle}>{d.title}</Text>}
      <View style={styles.line}>
        <Text style={styles.lineLabel}>Now</Text>
        <Text style={styles.lineText}>{d.before}</Text>
      </View>
      <View style={styles.line}>
        <Text style={[styles.lineLabel, { color: colors.amber }]}>Proposed</Text>
        <Text style={[styles.lineText, { fontWeight: '700' }]}>{d.after}</Text>
      </View>
      {children}
    </View>
  );
}

// Head's suggestions and send-back notes on one item, for the coordinator.
export function HeadNotes({ target }) {
  const { role, suggestionsFor, resolveSuggestion } = useAdmin();
  const list = suggestionsFor(target);
  if (role !== 'coordinator' || !list.length) return null;
  return (
    <View style={{ marginTop: space.sm }}>
      {list.map((s) => (
        <View key={s.id} style={styles.note}>
          <Text style={styles.noteHead}>{s.kind === 'returned' ? 'Sent back by the head' : 'Head suggests'}</Text>
          <Text style={styles.noteText}>{s.text}</Text>
          <Button small variant="secondary" label="Mark done" onPress={() => resolveSuggestion(s.id)} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
      ))}
    </View>
  );
}

export function ReviewSheet({ visible, onClose, title, subtitle, target, children }) {
  const { changesFor, suggestionsFor, approveChanges, sendBackChanges, suggest, withdrawSuggestion, coordinatorTeacher } = useAdmin();
  const [text, setText] = useState('');
  const [sendingBack, setSendingBack] = useState(null); // change being sent back
  const [note, setNote] = useState('');

  useEffect(() => {
    if (visible) {
      setText('');
      setSendingBack(null);
      setNote('');
    }
  }, [visible]);

  if (!target) return null;
  const pending = changesFor(target);
  const mine = suggestionsFor(target);
  const coordName = coordinatorTeacher?.name || 'the coordinator';

  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle}>
      {children}

      {pending.length > 0 && (
        <>
          <Text style={styles.label}>Proposed by {coordName}</Text>
          {pending.map((c) => (
            <ChangeCard key={c.key} change={c} compact>
              {sendingBack === c.key ? (
                <View style={{ marginTop: space.sm }}>
                  <TextInput
                    value={note}
                    onChangeText={setNote}
                    placeholder="Tell the coordinator what to fix (optional)"
                    placeholderTextColor={colors.faint}
                    style={styles.input}
                    multiline
                  />
                  <View style={styles.row}>
                    <Button small variant="secondary" label="Cancel" onPress={() => setSendingBack(null)} style={{ flex: 1 }} />
                    <Button small variant="danger" label="Send back" onPress={() => { sendBackChanges([c], note); setSendingBack(null); }} style={{ flex: 1 }} />
                  </View>
                </View>
              ) : (
                <View style={styles.row}>
                  <Button small variant="secondary" label="Send back" onPress={() => { setSendingBack(c.key); setNote(''); }} style={{ flex: 1 }} />
                  <Button small icon="check" label="Approve" onPress={() => approveChanges([c])} style={{ flex: 1 }} />
                </View>
              )}
            </ChangeCard>
          ))}
        </>
      )}

      {mine.length > 0 && (
        <>
          <Text style={styles.label}>Your notes to {coordName}</Text>
          {mine.map((s) => (
            <View key={s.id} style={styles.mine}>
              <Text style={styles.noteText}>{s.text}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                <Text style={styles.when}>{s.kind === 'returned' ? 'Sent back' : 'Suggested'} {timeAgo(s.at)}</Text>
                <Text style={styles.withdraw} onPress={() => withdrawSuggestion(s.id)}>Withdraw</Text>
              </View>
            </View>
          ))}
        </>
      )}

      <Text style={styles.label}>Suggest a change</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={`e.g. Please move this to Sunday. ${coordName.split(' ')[0]} will see it in their inbox.`}
        placeholderTextColor={colors.faint}
        style={styles.input}
        multiline
      />
      <Button
        label="Send suggestion"
        icon="megaphone"
        disabled={!text.trim()}
        onPress={() => {
          suggest(target, text);
          setText('');
        }}
        style={{ marginTop: space.sm }}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, fontWeight: '700', color: colors.inkSoft, marginTop: space.lg, marginBottom: 6 },
  change: { borderWidth: 1, borderColor: colors.amberSoft, backgroundColor: '#FCF8EE', borderRadius: radius.md, padding: space.md, marginBottom: space.sm },
  changeTitle: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  line: { flexDirection: 'row', marginTop: 3 },
  lineLabel: { width: 70, fontSize: 12, fontWeight: '700', color: colors.faint, paddingTop: 1 },
  lineText: { flex: 1, fontSize: 13, color: colors.text, lineHeight: 18 },
  row: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
  input: {
    borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10,
    fontSize: 14, color: colors.text, minHeight: 70, textAlignVertical: 'top', backgroundColor: colors.surface,
  },
  note: { backgroundColor: colors.amberSoft, borderRadius: radius.md, padding: space.md, marginBottom: 6 },
  noteHead: { fontSize: 12, fontWeight: '800', color: colors.amber },
  noteText: { fontSize: 13.5, color: colors.text, marginTop: 2, lineHeight: 19 },
  mine: { backgroundColor: colors.lineSoft, borderRadius: radius.md, padding: space.md, marginBottom: 6 },
  when: { fontSize: 12, color: colors.faint },
  withdraw: { fontSize: 12.5, fontWeight: '700', color: colors.brick },
});
