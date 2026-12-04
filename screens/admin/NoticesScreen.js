// NoticesScreen.js
// Department notices to teachers, students or one batch.
import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, Alert, StyleSheet } from 'react-native';
import { useAdmin } from '../../context/AdminContext';
import { Section, Button, Sheet, Field, Chip, Badge, IconButton, EmptyState, OptionRow } from '../../components/headUi';
import { colors, space } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function NoticesScreen({ route }) {
  const refreshControl = usePullToRefresh();
  const { notices, years, addNotice, removeNotice, togglePin } = useAdmin();
  const [composing, setComposing] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState('All teachers');
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (route.params?.compose) setComposing(true);
  }, [route.params]);

  const audiences = ['Everyone', 'All teachers', 'All students', ...years.map((y) => `${y.label} students (${y.batch})`)];
  const sorted = [...notices].sort((a, b) => (b.pinned - a.pinned) || b.date.localeCompare(a.date));

  const post = () => {
    if (!title.trim() || !body.trim()) {
      Alert.alert('Title and message needed', 'Write a short title and the message before posting.');
      return;
    }
    addNotice({ title, body, audience, pinned });
    setTitle('');
    setBody('');
    setPinned(false);
    setComposing(false);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl}>
        <View style={{ paddingHorizontal: space.xl, paddingTop: space.sm }}>
          <Button icon="plus" label="New notice" onPress={() => setComposing(true)} />
        </View>
        {sorted.length ? (
          <Section flush>
            {sorted.map((n, i) => (
              <View key={n.id} style={[styles.notice, i < sorted.length - 1 && styles.divider]}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.title}>{n.title}</Text>
                    <View style={{ flexDirection: 'row', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      {n.pinned ? <Badge label="Pinned" tone="ink" /> : null}
                      <Badge label={n.audience} />
                      <Text style={styles.date}>{n.date}</Text>
                    </View>
                  </View>
                  <IconButton name="pin" label={n.pinned ? 'Unpin' : 'Pin'} color={n.pinned ? colors.ink : colors.faint} onPress={() => togglePin(n.id)} />
                  <IconButton
                    name="trash"
                    label="Delete notice"
                    color={colors.faint}
                    onPress={() =>
                      Alert.alert('Delete notice', `Delete "${n.title}"? Readers will no longer see it.`, [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => removeNotice(n.id) },
                      ])
                    }
                  />
                </View>
                <Text style={styles.body}>{n.body}</Text>
              </View>
            ))}
          </Section>
        ) : (
          <EmptyState title="No notices yet" body="Post one to let teachers or a batch know about deadlines, exams or meetings." />
        )}
      </ScrollView>

      <Sheet
        visible={composing}
        onClose={() => setComposing(false)}
        title="New notice"
        footer={
          <>
            <Button label="Cancel" variant="secondary" onPress={() => setComposing(false)} style={{ flex: 1 }} />
            <Button label="Post notice" icon="megaphone" onPress={post} style={{ flex: 1 }} />
          </>
        }
      >
        <Field label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Course-end reports due" />
        <Field label="Message" value={body} onChangeText={setBody} placeholder="What should readers know or do?" multiline />
        <Text style={styles.label}>Send to</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {audiences.map((a) => (
            <Chip key={a} small label={a} active={audience === a} onPress={() => setAudience(a)} tone="ink" />
          ))}
        </View>
        <View style={{ marginTop: space.md }}>
          <OptionRow selected={pinned} onPress={() => setPinned(!pinned)} title="Pin to the top" subtitle="Pinned notices stay first until you unpin them" last />
        </View>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  title: { fontSize: 15.5, fontWeight: '700', color: colors.ink },
  date: { fontSize: 12, color: colors.faint, alignSelf: 'center' },
  body: { fontSize: 14, color: colors.inkSoft, marginTop: space.sm, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
});
