// StudentFeedback — rate each teacher of a course once per term.
// Anonymous: the answer is stored without the roll (see utils/feedback.js).
import React, { useLayoutEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useStudent } from '../../context/StudentContext';
import { useDepartment } from '../../context/DepartmentContext';
import { Screen, Button, Card, Input, Notice, SectionTitle, C } from '../../components/ui';
import { facultyById } from '../../data/attendanceData';
import { FEEDBACK_QUESTIONS, RATING_WORDS, feedbackKey } from '../../utils/feedback';

export default function StudentFeedbackScreen({ route, navigation }) {
  const { student, myOfferings } = useStudent();
  const { feedbackGiven, submitFeedback } = useDepartment();
  const offering = myOfferings.find((o) => o.id === route.params.offeringId);
  const [teacherId, setTeacherId] = useState(offering ? offering.teacherIds.find((t) => !feedbackGiven[feedbackKey(student.roll, offering.id, t)]) || offering.teacherIds[0] : null);
  const [ratings, setRatings] = useState({});
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState('');

  useLayoutEffect(() => {
    if (offering) navigation.setOptions({ title: `Feedback · ${offering.code}` });
  }, [navigation, offering]);

  // Hooks first: they must run on every render, even when we return early.
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!offering) {
    return (
      <Screen refresh={false}>
        <Notice kind="error">You are not enrolled in this course.</Notice>
      </Screen>
    );
  }
  const done = feedbackGiven[feedbackKey(student.roll, offering.id, teacherId)];
  const complete = FEEDBACK_QUESTIONS.every((q) => ratings[q.key]);
  const teacher = facultyById(teacherId);

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await submitFeedback({ offeringId: offering.id, teacherId, roll: student.roll, ratings, comment });
    } catch (e) {
      setError(e.message || 'Could not send your feedback.');
      setBusy(false);
      return;
    }
    setBusy(false);
    setSent(`Thanks. Your feedback for ${teacher ? teacher.name : 'the teacher'} was sent anonymously.`);
    setRatings({});
    setComment('');
    const next = offering.teacherIds.find((t) => t !== teacherId && !feedbackGiven[feedbackKey(student.roll, offering.id, t)]);
    if (next) setTeacherId(next);
  };

  return (
    <Screen refresh={false}>
      <Text style={s.lead}>
        {offering.code} · {offering.title}. Your name and roll are not stored with your answers; teachers, the coordinator and the head only see averages and comments.
      </Text>
      {offering.teacherIds.length > 1 && (
        <View style={s.teachers}>
          {offering.teacherIds.map((t) => {
            const f = facultyById(t);
            const given = feedbackGiven[feedbackKey(student.roll, offering.id, t)];
            return (
              <TouchableOpacity key={t} style={[s.teacher, t === teacherId && s.teacherOn]} onPress={() => setTeacherId(t)}>
                <Text style={[s.teacherText, t === teacherId && { color: '#fff' }]}>
                  {f ? f.name : t}
                  {given ? ' ✓' : ''}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      {!!sent && <Notice kind="ok">{sent}</Notice>}
      {done ? (
        <Notice kind="info">You have already given feedback for {teacher ? teacher.name : 'this teacher'} in this course.</Notice>
      ) : (
        <>
          <SectionTitle>{teacher ? teacher.name : ''}</SectionTitle>
          {FEEDBACK_QUESTIONS.map((q) => (
            <Card key={q.key}>
              <Text style={s.q}>{q.label}</Text>
              <View style={s.scale}>
                {[1, 2, 3, 4, 5].map((v) => (
                  <TouchableOpacity key={v} style={[s.dot, ratings[q.key] === v && s.dotOn]} onPress={() => setRatings((r) => ({ ...r, [q.key]: v }))}>
                    <Text style={[s.dotText, ratings[q.key] === v && { color: '#fff' }]}>{v}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Text style={s.word}>{ratings[q.key] ? RATING_WORDS[ratings[q.key]] : '1 = poor · 5 = excellent'}</Text>
            </Card>
          ))}
          <Input value={comment} onChangeText={setComment} placeholder="Comment (optional)" multiline style={{ minHeight: 70, textAlignVertical: 'top' }} />
          {!!error && <Notice kind="error" style={{ marginTop: 10 }}>{error}</Notice>}
          <Button title="Send feedback" onPress={submit} disabled={!complete} loading={busy} style={{ marginTop: 12 }} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: { fontSize: 13, color: C.muted, lineHeight: 18, marginBottom: 10 },
  teachers: { flexDirection: 'row', flexWrap: 'wrap' },
  teacher: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: C.lineStrong, marginRight: 8, marginBottom: 8 },
  teacherOn: { backgroundColor: C.blue, borderColor: C.blue },
  teacherText: { fontSize: 12, fontWeight: '600', color: C.text },
  q: { fontSize: 14, color: C.ink, fontWeight: '600' },
  scale: { flexDirection: 'row', marginTop: 10 },
  dot: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.lineStrong, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  dotOn: { backgroundColor: C.blue, borderColor: C.blue },
  dotText: { fontSize: 14, fontWeight: '700', color: C.text },
  word: { fontSize: 12, color: C.muted, marginTop: 6 },
});
