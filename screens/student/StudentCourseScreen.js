// One course for the signed-in student: class tests and assignments
// (theory) or lab activities, quiz and viva (sessional), attendance, and the
// overall result with CO / PO attainment. Read-only — marks come from the
// course teacher's book, and only what the teacher has published.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useStudent, useMyResult } from '../../context/StudentContext';
import { useAttendance } from '../../context/AttendanceContext';
import { useDepartment } from '../../context/DepartmentContext';
import {
  Bar,
  Card,
  Chip,
  MARK,
  Notice,
  Pill,
  SectionTitle,
  Segmented,
  TypeBadge,
  C,
  STATUS_COLORS,
  Button,
} from '../../components/ui';
import { Empty, ScoreTile, scoreColor } from '../../components/student/ui';
import { ATTENDANCE_RULES, facultyById } from '../../data/attendanceData';
import { feedbackKey } from '../../utils/feedback';
import { fmtMark, itemLabel } from '../../utils/results';
import { classesNeeded, inGroup, periodLabel } from '../../utils/attendance';
import { formatShort, relativeDay } from '../../utils/dates';
import { usePullToRefresh } from '../../components/PullRefresh';

const TABS = {
  theory: [
    { value: 'tests', label: 'Class tests' },
    { value: 'attendance', label: 'Attendance' },
    { value: 'overall', label: 'Overall' },
  ],
  lab: [
    { value: 'tasks', label: 'Activities' },
    { value: 'spot', label: 'Quiz & viva' },
    { value: 'attendance', label: 'Attend.' },
    { value: 'overall', label: 'Overall' },
  ],
};

export default function StudentCourseScreen({ route, navigation }) {
  const refreshControl = usePullToRefresh();
  const { offeringId } = route.params;
  const { myOfferings, student } = useStudent();
  const { feedbackGiven } = useDepartment();
  // Only courses the student is enrolled in can be opened.
  const enrolled = myOfferings.some((o) => o.id === offeringId);
  const r = useMyResult(enrolled ? offeringId : null);
  const tabs = r ? TABS[r.offering.type] || TABS.theory : TABS.theory;
  const [tab, setTab] = useState(route.params?.tab || tabs[0].value);

  useLayoutEffect(() => {
    if (r) navigation.setOptions({ title: r.offering.code });
  }, [navigation, r]);

  if (!r) {
    return (
      <View style={s.container}>
        <Notice kind="error">You are not enrolled in this course.</Notice>
      </View>
    );
  }

  const o = r.offering;
  const sc = scoreColor(r.soFarPct);
  const ac = STATUS_COLORS[r.att.status];
  const teachers = o.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean);

  return (
    <ScrollView contentContainerStyle={s.container} refreshControl={refreshControl}>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.code}>{o.code}</Text>
          <TypeBadge type={o.type} />
        </View>
        <Text style={s.title}>{o.title}</Text>
        <Text style={s.sub}>
          {teachers.join(', ')} · {o.type === 'lab' ? `Lab group ${r.me.labGroup}` : `Section ${r.me.section}`}
        </Text>
        <View style={s.headNums}>
          <HeadNum value={r.soFarPct == null ? '—' : `${r.soFarPct}%`} label="score so far" color={sc.color} />
          <HeadNum value={r.grade ? r.grade.grade : '—'} label="grade at this rate" color={sc.color} />
          <HeadNum value={r.att.total ? `${r.att.pct}%` : '—'} label="attendance" color={ac.color} />
        </View>
        {o.teacherIds.some((t) => !feedbackGiven[feedbackKey(student.roll, o.id, t)]) ? (
          <Button small kind="secondary" title="Give feedback on your teachers" onPress={() => navigation.navigate('StudentFeedback', { offeringId: o.id })} style={{ marginTop: 12 }} />
        ) : (
          <Text style={[s.sub, { marginTop: 10 }]}>Feedback sent for this course. Thank you.</Text>
        )}
      </Card>

      <Segmented options={tabs} value={tab} onChange={setTab} style={{ marginBottom: 6 }} />

      {tab === 'tests' && <MarksView items={r.items.filter((i) => i.kind === 'ct')} what="class test" />}
      {tab === 'tests' && r.items.some((i) => i.kind === 'assign') && (
        <>
          <SectionTitle>Assignments</SectionTitle>
          <MarksView items={r.items.filter((i) => i.kind === 'assign')} what="assignment" compact />
        </>
      )}
      {tab === 'tests' && <FinalCard item={r.items.find((i) => i.kind === 'final')} />}
      {tab === 'tasks' && <MarksView items={r.items.filter((i) => i.kind === 'labTask')} what="lab activity" />}
      {tab === 'spot' && <MarksView items={r.items.filter((i) => i.kind === 'quiz' || i.kind === 'viva')} what="quiz or viva" />}
      {tab === 'attendance' && <AttendanceView r={r} />}
      {tab === 'overall' && <OverallView r={r} />}
    </ScrollView>
  );
}

function HeadNum({ value, label, color }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[s.headValue, { color }]}>{value}</Text>
      <Text style={s.headLabel}>{label}</Text>
    </View>
  );
}

// ─── CTs / spot tests / quiz ───────────────────────────────────────────────
// Pick a test → see its CO, marks, class average and highest.

function MarksView({ items, countedIds, bestOf, what, compact }) {
  const firstPublished = [...items].reverse().find((i) => i.published) || items[0];
  const [selId, setSelId] = useState(firstPublished ? firstPublished.id : null);
  const sel = items.find((i) => i.id === selId);
  const published = items.filter((i) => i.published);

  if (!items.length) {
    return (
      <Card>
        <Empty>No {what}s set for this course yet.</Empty>
      </Card>
    );
  }

  const pcts = published.map((i) => ({ i, pct: Math.round((i.obtained / i.max) * 1000) / 10 }));
  const best = pcts.length ? pcts.reduce((a, b) => (b.pct > a.pct ? b : a)) : null;
  const worst = pcts.length ? pcts.reduce((a, b) => (b.pct < a.pct ? b : a)) : null;
  const avg = pcts.length ? Math.round((pcts.reduce((a, b) => a + b.pct, 0) / pcts.length) * 10) / 10 : null;

  return (
    <>
      {pcts.length > 1 && !compact && (
        <View style={s.tiles}>
          <ScoreTile label="Best" pct={best.pct} caption={itemLabel(best.i)} />
          <ScoreTile label="Average" pct={avg} caption={`${pcts.length} published`} />
          <ScoreTile label="Worst" pct={worst.pct} caption={itemLabel(worst.i)} />
        </View>
      )}

      {!compact && <SectionTitle>Select a {what}</SectionTitle>}
      {!compact && (
        <View style={s.chips}>
          {items.map((i) => (
            <Chip key={i.id} label={itemLabel(i)} active={i.id === selId} onPress={() => setSelId(i.id)} />
          ))}
        </View>
      )}

      {sel && !compact && <ItemDetail item={sel} counted={countedIds ? countedIds.includes(sel.id) : null} bestOf={bestOf} />}

      {!compact && <SectionTitle>All results</SectionTitle>}
      <View style={s.table}>
        <View style={[s.tr, s.thRow]}>
          <Text style={[s.th, { flex: 1.3 }]}>{{ ct: 'CT', assign: 'Assignment', labTask: 'Activity' }[items[0].kind] || 'Test'}</Text>
          <Text style={[s.th, { flex: 1 }]}>CO</Text>
          <Text style={[s.th, { flex: 1.3, textAlign: 'right' }]}>Obtained</Text>
        </View>
        {items.map((i) => (
          <TouchableOpacity
            key={i.id}
            style={[s.tr, i.id === selId && { backgroundColor: C.blueSoft }]}
            onPress={() => setSelId(i.id)}
          >
            <View style={{ flex: 1.3 }}>
              <Text style={s.td}>{itemLabel(i)}</Text>
              {countedIds && i.published && (
                <Text style={[s.tdSmall, { color: countedIds.includes(i.id) ? C.green : C.faint }]}>
                  {countedIds.includes(i.id) ? 'Counted' : 'Not counted'}
                </Text>
              )}
            </View>
            <Text style={[s.td, { flex: 1 }]}>{i.co || '—'}</Text>
            <Text style={[s.td, s.tdMark, { flex: 1.3 }]}>
              {i.published ? (i.missed ? `Absent · 0 / ${i.max}` : `${fmtMark(i.obtained)} / ${i.max}`) : i.upcoming ? 'Upcoming' : 'Not published'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {items[0].kind === 'ct' && published.length > 0 && (
        <Text style={s.note}>Every class test counts, scaled to its weight in the course (as on the department's CT sheet).</Text>
      )}
    </>
  );
}

function ItemDetail({ item, counted, bestOf }) {
  if (!item.published) {
    return (
      <Card>
        <Text style={s.detailTitle}>
          {itemLabel(item)}
          {item.co ? ` · ${item.co}` : ''}
        </Text>
        <Text style={s.sub}>{item.topic}</Text>
        <Notice kind="info">
          {item.upcoming
            ? `Scheduled for ${formatShort(item.date)} (${relativeDay(item.date).toLowerCase()}). ${item.max} marks.`
            : item.date
            ? `Held on ${formatShort(item.date)}. Marks haven't been published yet.`
            : 'Marks haven\'t been published yet.'}
        </Notice>
      </Card>
    );
  }
  const pct = Math.round((item.obtained / item.max) * 1000) / 10;
  const c = scoreColor(pct);
  return (
    <Card>
      <View style={s.rowBetween}>
        <Text style={s.detailTitle}>{itemLabel(item)}</Text>
        {item.co && <Pill label={item.co} color={C.blue} soft={C.blueSoft} />}
      </View>
      <Text style={s.sub}>
        {item.topic}
        {item.date ? ` · ${formatShort(item.date)}` : ''}
      </Text>
      <View style={s.bigRow}>
        <Text style={[s.big, { color: c.color }]}>{fmtMark(item.obtained)}</Text>
        <Text style={s.bigMax}> / {item.max}</Text>
        <Text style={[s.bigPct, { color: c.color }]}>{pct}%</Text>
      </View>
      <Bar pct={pct} color={c.color} height={8} />
      <View style={s.compare}>
        <Text style={s.compareText}>Class average {fmtMark(item.avg)}</Text>
        <Text style={s.compareText}>Highest {fmtMark(item.highest)}</Text>
      </View>
      {counted != null && (
        <Text style={[s.tdSmall, { marginTop: 6, color: counted ? C.green : C.muted }]}>
          {counted ? `Counted in your best ${bestOf}.` : `Not in your best ${bestOf}, so it doesn't count.`}
        </Text>
      )}
    </Card>
  );
}

function FinalCard({ item }) {
  if (!item) return null;
  return (
    <Card style={{ marginTop: 14 }}>
      <View style={s.rowBetween}>
        <Text style={s.detailTitle}>Term final</Text>
        <Pill label={item.published ? 'Published' : 'Pending'} />
      </View>
      <Text style={s.sub}>
        {item.published
          ? `${fmtMark(item.obtained)} / ${item.max}`
          : `${item.max} marks · results are published after the term-final exam.`}
      </Text>
    </Card>
  );
}

// ─── Attendance (same numbers the teacher sees) ───────────────────────────

function AttendanceView({ r }) {
  const { sessionsFor } = useAttendance();
  const roll = r.me.roll;
  const st = r.att;
  const taken = useMemo(
    () =>
      sessionsFor(r.offering.id)
        .filter((x) => x.records && inGroup(r.me, x.group))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [sessionsFor, r]
  );
  const col = STATUS_COLORS[st.status];
  const needed = classesNeeded(st.attended, st.total, ATTENDANCE_RULES.eligiblePct);
  const neededWarn = classesNeeded(st.attended, st.total, ATTENDANCE_RULES.warnPct);
  const absences = taken.filter((x) => x.records[roll] === 'A').length;

  return (
    <>
      <Card>
        <View style={s.pctRow}>
          <Text style={[s.pct, { color: col.color }]}>{st.total ? `${st.pct}%` : '—'}</Text>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Bar pct={st.pct} color={col.color} height={8} />
            <Text style={s.frac}>
              Attended {st.attended} of {st.total} classes · {absences} absent · {st.late} late
            </Text>
          </View>
        </View>
        <Text style={s.note}>
          Counts the classes of your {r.offering.type === 'lab' ? `lab group ${r.me.labGroup}` : `section ${r.me.section}`}.
          {ATTENDANCE_RULES.lateCountsAsPresent ? ' Late counts as present.' : ''}
        </Text>
      </Card>
      {st.status === 'risk' && (
        <Notice kind="error">
          Below {ATTENDANCE_RULES.eligiblePct}% — you aren't eligible for the term final right now. Attend the next{' '}
          {needed} class{needed === 1 ? '' : 'es'} in a row to get back to {ATTENDANCE_RULES.eligiblePct}%.
        </Notice>
      )}
      {st.status === 'warn' && (
        <Notice kind="warn">
          Below {ATTENDANCE_RULES.warnPct}%. Attend the next {neededWarn} class{neededWarn === 1 ? '' : 'es'} in a row
          to get back above {ATTENDANCE_RULES.warnPct}%.
        </Notice>
      )}
      {st.status === 'ok' && st.total > 0 && (
        <Notice kind="ok">You're above {ATTENDANCE_RULES.warnPct}% and eligible for the term final.</Notice>
      )}

      <SectionTitle>Class by class</SectionTitle>
      <View style={s.list}>
        {taken.map((ses) => {
          const m = MARK[ses.records[roll] || 'A'];
          return (
            <View key={ses.id} style={s.listRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.td}>{formatShort(ses.date)}</Text>
                <Text style={s.tdSmall} numberOfLines={1}>
                  {periodLabel(ses.period, ses.length)}
                  {ses.topic ? ` · ${ses.topic}` : ''}
                </Text>
              </View>
              <Pill label={m.label} color={m.color} soft={m.soft} />
            </View>
          );
        })}
        {taken.length === 0 && (
          <View style={{ paddingVertical: 10 }}>
            <Empty>No attendance submitted yet.</Empty>
          </View>
        )}
      </View>
    </>
  );
}

// ─── Overall result + CO attainment ───────────────────────────────────────

function OverallView({ r }) {
  const sc = scoreColor(r.soFarPct);
  return (
    <>
      <Card>
        <Text style={s.detailTitle}>Overall course performance</Text>
        <View style={s.bigRow}>
          <Text style={[s.big, { color: sc.color }]}>{r.secured}</Text>
          <Text style={s.bigMax}> / {r.assessedWeight} marks so far</Text>
          <Text style={[s.bigPct, { color: sc.color }]}>{r.soFarPct == null ? '—' : `${r.soFarPct}%`}</Text>
        </View>
        <Bar pct={r.soFarPct || 0} color={sc.color} height={8} />
        <Text style={s.note}>
          {r.complete
            ? `Result: ${r.grade.grade} (GP ${r.grade.gp.toFixed(2)}).`
            : `${r.assessedWeight}% of the course has been assessed and published. If you keep scoring at this rate you'd get ${
                r.grade ? r.grade.grade : '—'
              }. ${r.offering.type === 'lab' ? 'The remaining lab assessments' : 'The term final'} can still change this a lot.`}
        </Text>
      </Card>

      <SectionTitle>Breakdown</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {r.components.map((c, i) => {
          const cc = scoreColor(c.pct);
          return (
            <View key={c.key} style={[s.compRow, i === r.components.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={s.rowBetween}>
                <Text style={s.compLabel}>
                  {c.label} <Text style={s.compWeight}>· {c.weight}%</Text>
                </Text>
                <Text style={[s.compValue, { color: c.pending ? C.faint : cc.color }]}>
                  {c.pending ? 'Pending' : `${c.secured} / ${c.weight}`}
                </Text>
              </View>
              {!c.pending && <Bar pct={c.pct} color={cc.color} />}
              <Text style={s.tdSmall}>
                {c.detail}
                {c.provisional ? ' · more to come' : ''}
              </Text>
            </View>
          );
        })}
      </Card>

      <SectionTitle>CO attainment</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {r.cos.map((co, i) => {
          const ok = co.achieved;
          return (
            <View key={co.co} style={[s.compRow, i === r.cos.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={s.rowBetween}>
                <Text style={[s.compLabel, { flex: 1 }]} numberOfLines={2}>
                  {co.co}
                  {co.text ? <Text style={s.compWeight}> · {co.text}</Text> : null}
                </Text>
                <Pill
                  label={ok ? 'Achieved' : 'Not yet'}
                  color={ok ? C.green : C.red}
                  soft={ok ? C.greenSoft : C.redSoft}
                />
              </View>
              <View style={s.barRow}>
                <Bar pct={co.pct} color={ok ? C.green : C.red} />
                <Text style={[s.barPct, { color: ok ? C.green : C.red }]}>{co.pct}%</Text>
              </View>
              <Text style={s.tdSmall}>
                {fmtMark(Math.round(co.obtained * 10) / 10)} of {fmtMark(Math.round(co.max * 10) / 10)} mapped marks
              </Text>
            </View>
          );
        })}
        {r.cos.length === 0 && (
          <View style={{ paddingVertical: 10 }}>
            <Empty>No CO-tagged marks published yet.</Empty>
          </View>
        )}
      </Card>
      <Text style={s.note}>
        A CO is achieved when you score at least {r.threshold}% of all the marks mapped to it.
      </Text>

      {r.pos.length > 0 && (
        <>
          <SectionTitle>PO attainment</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {r.pos.map((p, i) => (
              <View key={p.po} style={[s.compRow, i === r.pos.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={s.rowBetween}>
                  <Text style={s.compLabel}>{p.po}</Text>
                  <Text style={[s.compValue, { color: p.achieved ? C.green : C.red }]}>{p.pct}%</Text>
                </View>
                <Bar pct={p.pct} color={p.achieved ? C.green : C.red} />
              </View>
            ))}
          </Card>
          <Text style={s.note}>Each PO is the average of your COs that the curriculum maps to it.</Text>
        </>
      )}
    </>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  headNums: { flexDirection: 'row', marginTop: 12, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  headValue: { fontSize: 20, fontWeight: '700' },
  headLabel: { fontSize: 11, color: C.muted },
  tiles: { flexDirection: 'row', marginHorizontal: -3, marginTop: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  detailTitle: { fontSize: 16, fontWeight: '700', color: C.ink },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 10, marginBottom: 8 },
  big: { fontSize: 32, fontWeight: '700' },
  bigMax: { fontSize: 14, color: C.muted, fontWeight: '600', flex: 1 },
  bigPct: { fontSize: 16, fontWeight: '700' },
  compare: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  compareText: { fontSize: 12, color: C.muted },
  table: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  tr: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  thRow: { backgroundColor: C.bg, paddingVertical: 8 },
  th: { fontSize: 11, fontWeight: '700', color: C.muted, textTransform: 'uppercase' },
  td: { fontSize: 14, color: C.ink, fontWeight: '600' },
  tdSmall: { fontSize: 11, color: C.muted, marginTop: 2 },
  tdMark: { textAlign: 'right', fontWeight: '700' },
  note: { fontSize: 11, color: C.faint, marginTop: 8, lineHeight: 16 },
  pctRow: { flexDirection: 'row', alignItems: 'center' },
  pct: { fontSize: 32, fontWeight: '700' },
  frac: { fontSize: 12, color: C.muted, marginTop: 6 },
  list: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14 },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  compRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  compLabel: { fontSize: 14, fontWeight: '700', color: C.ink, marginBottom: 6 },
  compWeight: { fontSize: 12, color: C.muted, fontWeight: '600' },
  compValue: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  barRow: { flexDirection: 'row', alignItems: 'center' },
  barPct: { fontSize: 12, fontWeight: '700', marginLeft: 8, width: 48, textAlign: 'right' },
});
