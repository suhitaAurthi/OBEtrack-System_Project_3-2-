// My Project — topic, problem statement, team, supervisor, proposal and
// final reports, GitHub repository and the student's own rubric marks.
import React from 'react';
import { ScrollView, View, Text, StyleSheet, Linking, TouchableOpacity } from 'react-native';
import { useStudent } from '../../context/StudentContext';
import { Bar, Button, Card, Notice, Pill, SectionTitle, C } from '../../components/teacher/ui';
import { Avatar, Empty, RatingPill, scoreColor } from '../../components/student/ui';
import { CO_PASS_PCT } from '../../data/studentData';
import { fmtMark } from '../../utils/results';
import { formatShort } from '../../utils/dates';

export default function StudentProjectScreen({ navigation }) {
  const { project: p } = useStudent();

  if (!p) {
    return (
      <View style={s.container}>
        <Card>
          <Text style={s.title}>No project this term</Text>
          <Empty>
            Your batch doesn't have a project course this term. When your supervisor sets one up, the topic, reports and
            marks will show here.
          </Empty>
        </Card>
      </View>
    );
  }

  const sc = scoreColor(p.pct);
  const openUrl = (url) => Linking.openURL(url).catch(() => {});

  return (
    <ScrollView contentContainerStyle={s.container}>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.code}>
            {p.course.code} · {p.label}
          </Text>
          <Pill label="Project" color="#0E7490" soft="#CFFAFE" />
        </View>
        <Text style={s.caption}>Project topic</Text>
        <Text style={s.title}>{p.topic.title}</Text>
        <Text style={s.caption}>Problem statement</Text>
        <Text style={s.body}>{p.topic.problem}</Text>
      </Card>

      <SectionTitle>Project marks</SectionTitle>
      <Card>
        <View style={s.bigRow}>
          <Text style={[s.big, { color: sc.color }]}>{fmtMark(p.obtained)}</Text>
          <Text style={s.bigMax}> / {p.gradedMax} marks graded so far</Text>
          <RatingPill band={p.band} />
        </View>
        <Bar pct={p.pct || 0} color={sc.color} height={8} />
        <Text style={s.note}>
          {p.pct}% of the graded criteria · course total is {p.total} marks.
        </Text>

        {p.criteria.map((c) => (
          <View key={c.key} style={s.crit}>
            <View style={s.rowBetween}>
              <Text style={s.critLabel}>
                {c.label}
                {c.optional ? <Text style={s.optional}>  optional</Text> : null}
              </Text>
              {c.graded ? (
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[s.critMark, { color: scoreColor(c.pct).color }]}>
                    {fmtMark(c.obtained)} / {c.max}
                  </Text>
                  <RatingPill band={c.band} style={{ marginLeft: 8 }} />
                </View>
              ) : (
                <Text style={s.pending}>Not graded · {c.max}</Text>
              )}
            </View>
            {c.graded && <Bar pct={c.pct} color={scoreColor(c.pct).color} />}
            {c.co && <Text style={s.small}>{c.co}</Text>}
          </View>
        ))}
        <Text style={s.note}>
          Good ≥ 75%, Okay 50–74%, Bad below 50% of a criterion's marks. Marks are individual — your team-mates' marks
          aren't shown to you.
        </Text>
      </Card>

      <SectionTitle>Submissions</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {p.documents.map((d) => (
          <View key={d.key} style={s.docRow}>
            <View style={{ flex: 1 }}>
              <Text style={s.docLabel}>{d.label}</Text>
              <Text style={s.small}>
                {d.file ? `${d.file}${d.submittedOn ? ` · submitted ${formatShort(d.submittedOn)}` : ''}` : 'Not submitted yet'}
              </Text>
            </View>
            {d.url ? <Button small kind="secondary" title="Open" onPress={() => openUrl(d.url)} /> : d.file ? (
              <Pill label="Submitted" color={C.green} soft={C.greenSoft} />
            ) : (
              <Pill label="Due" color={C.amber} soft={C.amberSoft} />
            )}
          </View>
        ))}
        <View style={[s.docRow, { borderBottomWidth: 0 }]}>
          <View style={{ flex: 1 }}>
            <Text style={s.docLabel}>GitHub repository</Text>
            <Text style={s.small} numberOfLines={1}>
              {p.github ? p.github.replace('https://', '') : 'No repository linked yet'}
            </Text>
          </View>
          {p.github && <Button small title="Open" onPress={() => openUrl(p.github)} />}
        </View>
      </Card>

      <SectionTitle>Team & supervisor</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {p.members.map((m) => (
          <View key={m.roll} style={s.member}>
            <Avatar name={m.name} size={34} color={m.me ? C.blue : C.faint} />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={s.memberName}>
                {m.name}
                {m.me ? ' (you)' : ''}
              </Text>
              <Text style={s.small}>{m.roll}</Text>
            </View>
          </View>
        ))}
        {p.supervisor && (
          <TouchableOpacity
            style={[s.member, { borderBottomWidth: 0 }]}
            onPress={() => navigation.navigate('StudentTeacher', { teacherId: p.supervisor.id })}
          >
            <Avatar name={p.supervisor.name} size={34} color="#0E7490" />
            <View style={{ marginLeft: 10, flex: 1 }}>
              <Text style={s.memberName}>{p.supervisor.name}</Text>
              <Text style={s.small}>Supervisor · {p.supervisor.designation}</Text>
            </View>
            <Text style={s.chevron}>›</Text>
          </TouchableOpacity>
        )}
      </Card>

      {p.pct != null && p.pct < CO_PASS_PCT && (
        <Notice kind="warn">
          You're below {CO_PASS_PCT}% on the graded criteria so far. Talk to your supervisor before the next review.
        </Notice>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  caption: { fontSize: 11, fontWeight: '700', color: C.muted, textTransform: 'uppercase', marginTop: 12 },
  title: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 4, marginBottom: 4 },
  body: { fontSize: 14, color: C.text, lineHeight: 20, marginTop: 4 },
  bigRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  big: { fontSize: 30, fontWeight: '700' },
  bigMax: { fontSize: 13, color: C.muted, fontWeight: '600', flex: 1 },
  note: { fontSize: 11, color: C.faint, marginTop: 8, lineHeight: 16 },
  crit: { marginTop: 12 },
  critLabel: { fontSize: 14, fontWeight: '700', color: C.ink, marginBottom: 6 },
  optional: { fontSize: 11, color: C.faint, fontWeight: '600' },
  critMark: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  pending: { fontSize: 12, color: C.faint, marginBottom: 6 },
  small: { fontSize: 11, color: C.muted, marginTop: 3 },
  docRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  docLabel: { fontSize: 14, fontWeight: '700', color: C.ink },
  member: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  memberName: { fontSize: 14, fontWeight: '700', color: C.ink },
  chevron: { fontSize: 24, color: C.faint },
});
