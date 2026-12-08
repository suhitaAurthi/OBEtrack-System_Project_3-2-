// ActivityScreen.js
// Every change made from the admin portal, newest first. Useful as an
// audit trail when the department is reviewed for accreditation.
import React from 'react';
import { FlatList, Text, View, StyleSheet } from 'react-native';
import { useAdmin, timeAgo } from '../../context/AdminContext';
import { EmptyState } from '../../components/headUi';
import { colors, space, radius } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function ActivityScreen() {
  const refreshControl = usePullToRefresh();
  const { activity } = useAdmin();
  return (
    <FlatList refreshControl={refreshControl}
      style={{ flex: 1, backgroundColor: colors.paper }}
      contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxl }}
      data={activity}
      keyExtractor={(a) => a.id}
      renderItem={({ item, index }) => (
        <View style={[styles.item, index === 0 && styles.first, index === activity.length - 1 && styles.last]}>
          <Text style={styles.text}>{item.text}</Text>
          <Text style={styles.when}>
            {item.actor || 'Head'}, {timeAgo(item.at)}, {new Date(item.at).toLocaleString()}
          </Text>
        </View>
      )}
      ListEmptyComponent={<EmptyState title="No changes yet" body="Assignments, routine edits and notices will be listed here." />}
    />
  );
}

const styles = StyleSheet.create({
  item: {
    backgroundColor: colors.surface, paddingHorizontal: space.lg, paddingVertical: space.md,
    borderColor: colors.line, borderLeftWidth: StyleSheet.hairlineWidth, borderRightWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  first: { borderTopWidth: StyleSheet.hairlineWidth, borderTopLeftRadius: radius.md, borderTopRightRadius: radius.md },
  last: { borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md },
  text: { fontSize: 14, color: colors.text, lineHeight: 20 },
  when: { fontSize: 12, color: colors.faint, marginTop: 3 },
});
