// feedback.js — student feedback on each teacher of a course.
// Anonymous by design: an entry stores the course, the teacher, the ratings
// and an optional comment — never the roll. A separate list of who has
// already answered only prevents double submissions.

import { unit } from './obeBook';

export const FEEDBACK_QUESTIONS = [
  { key: 'clarity', label: 'Explains topics clearly' },
  { key: 'prepared', label: 'Comes prepared and on time' },
  { key: 'engage', label: 'Encourages questions and discussion' },
  { key: 'fair', label: 'Marks fairly and returns scripts on time' },
  { key: 'outcomes', label: 'Classes follow the course outcomes' },
];

export const RATING_WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

export const feedbackKey = (roll, offeringId, teacherId) => `${roll}|${offeringId}|${teacherId}`;

const round1 = (n) => Math.round(n * 10) / 10;

// Average per question + overall for one teacher (optionally one course).
export function summarizeFeedback(entries, teacherId, offeringId) {
  const mine = entries.filter((f) => f.teacherId === teacherId && (!offeringId || f.offeringId === offeringId));
  const perQuestion = FEEDBACK_QUESTIONS.map((q) => {
    const vals = mine.map((f) => f.ratings[q.key]).filter((v) => v != null);
    return { ...q, avg: vals.length ? round1(vals.reduce((a, b) => a + b, 0) / vals.length) : null };
  });
  const rated = perQuestion.filter((q) => q.avg != null);
  return {
    count: mine.length,
    perQuestion,
    overall: rated.length ? round1(rated.reduce((a, q) => a + q.avg, 0) / rated.length) : null,
    comments: mine.filter((f) => f.comment).map((f) => ({ id: f.id, text: f.comment, offeringId: f.offeringId })),
  };
}

const COMMENTS = [
  'Slides are clear. More solved examples before class tests would help.',
  'Explains well, but the last period goes a bit fast.',
  'Lab tasks are useful. Feedback on reports comes late sometimes.',
  'Very approachable during consultation hours.',
  'Please share CT marks a little earlier.',
  'Good link between theory and the lab work.',
];

// Demo answers from about a sixth of each class.
export function seedFeedback(offerings, rosterOf) {
  const list = [];
  const given = {};
  offerings.forEach((o) => {
    if (o.status !== 'approved' || o.archived) return;
    o.teacherIds.forEach((teacherId) => {
      const lean = 3.3 + unit(`${teacherId}|${o.id}|lean`) * 1.2;
      rosterOf(o).forEach((st) => {
        if (unit(`${st.roll}|${o.id}|${teacherId}|fb`) > 0.16) return;
        const ratings = {};
        FEEDBACK_QUESTIONS.forEach((q) => {
          const v = Math.round(lean + (unit(`${st.roll}|${o.id}|${teacherId}|${q.key}`) - 0.5) * 2.4);
          ratings[q.key] = Math.max(1, Math.min(5, v));
        });
        const pick = unit(`${st.roll}|${o.id}|${teacherId}|c`);
        list.push({
          id: `fb-${o.id}-${teacherId}-${list.length}`,
          offeringId: o.id,
          teacherId,
          ratings,
          comment: pick < 0.3 ? COMMENTS[Math.floor(pick * 20) % COMMENTS.length] : '',
        });
        given[feedbackKey(st.roll, o.id, teacherId)] = true;
      });
    });
  });
  return { list, given };
}
