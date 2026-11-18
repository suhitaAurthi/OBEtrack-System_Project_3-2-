// FeedbackSummary — anonymous student feedback for one teacher: average per
// question, overall, and the written comments. Used by the teacher's own
// profile, the coordinator and the head.
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Bar, Card, Chip, C } from '../../components/ui';
import { RATING_WORDS, summarizeFeedback } from '../../utils/feedback';

export default function FeedbackSummary({ entries, teacherId, offerings }) {
  const withAny = offerings.filter((o) => entries.some((f) => f.teacherId === teacherId && f.offeringId === o.id));
  const [offeringId, setOfferingId] = useState(null);
  const sum = summarizeFeedback(entries, teacherId, offeringId);
  return (
    <Card>
      {withAny.length > 1 && (
        <View style={s.chips}>
          <Chip label="All courses" active={!offeringId} onPress={() => setOfferingId(null)} />
          {withAny.map((o) => (
            <Chip key={o.id} label={o.code} active={offeringId === o.id} onPress={() => setOfferingId(o.id)} />
          ))}
        </View>
      )}
      {sum.count === 0 ? (
        <Text style={s.empty}>No feedback yet.</Text>
      ) : (
        <>
          <View style={s.head}>
            <Text style={s.overall}>{sum.overall}</Text>
            <Text style={s.sub}>
              / 5 · {RATING_WORDS[Math.round(sum.overall)]} · {sum.count} response{sum.count === 1 ? '' : 's'}
            </Text>
          </View>
          {sum.perQuestion.map((q) => (
            <View key={q.key} style={s.q}>
              <Text style={s.qLabel}>{q.label}</Text>
              <View style={s.barRow}>
                <Bar pct={((q.avg || 0) / 5) * 100} color={C.blue} />
                <Text style={s.qVal}>{q.avg ?? '–'}</Text>
              </View>
            </View>
          ))}
          {sum.comments.length > 0 && (
            <View style={{ marginTop: 8 }}>
              <Text style={s.qLabel}>Comments</Text>
              {sum.comments.slice(0, 8).map((c) => (
                <Text key={c.id} style={s.comment}>
                  “{c.text}”
                </Text>
              ))}
            </View>
          )}
        </>
      )}
      <Text style={s.note}>Anonymous: students' rolls are never stored with their answers.</Text>
    </Card>
  );
}

const s = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 },
  head: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 8 },
  overall: { fontSize: 26, fontWeight: '700', color: C.ink, marginRight: 6 },
  sub: { fontSize: 12, color: C.muted },
  q: { marginBottom: 8 },
  qLabel: { fontSize: 13, color: C.text, marginBottom: 4 },
  barRow: { flexDirection: 'row', alignItems: 'center' },
  qVal: { width: 32, textAlign: 'right', fontSize: 12, fontWeight: '700', color: C.ink },
  comment: { fontSize: 13, color: C.text, marginTop: 6, lineHeight: 18 },
  empty: { fontSize: 13, color: C.faint, paddingVertical: 8 },
  note: { fontSize: 11, color: C.faint, marginTop: 10 },
});
