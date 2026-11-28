// DesktopMarksScreen — "Marks Entry" in the desktop teacher portal.
// Left: the teacher's courses. Right: every marks-entry sheet of the chosen
// course, how many students have marks in it, and a button that opens the
// existing marks screen (MarksEntry) with the same params the phone uses:
//   { offeringId, sheet: 'ct' | 'assign' | 'lab', g }   one test / activity
//   { offeringId, sheet: 'attn' }                       attendance & performance
//   { offeringId, sheet: 'secA' | 'secB' }               term-final section
//   { offeringId, sheet: 'labFixed', field }             lab attendance / quiz / viva / other
// Sheets that aren't set up yet link to the Assessment screen instead.
// Everything comes from the course book (useDepartment().bookFor); nothing is
// calculated here.
import React, { useContext, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { TeacherContext } from '../../../context/AttendanceContext';
import { useDepartment } from '../../../context/DepartmentContext';
import { Bar, Button, Notice, TypeBadge } from '../../../components/ui';
import { batchById } from '../../../data/attendanceData';
import { QUESTIONS_TO_ANSWER, QUESTION_MARKS } from '../../../utils/obe';
import { SHEETS, groupCols, groupEntered, groupLabel, groupTotal } from '../../../utils/obeBook';
import { C } from '../../../theme';

const fmt = (n) => (Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString());
const ALL16 = Array.from({ length: 16 }, (_, c) => c);
const LAB_FIXED = [
  ['attn', 'Lab attendance', 'attnMax'],
  ['quiz', 'Lab quiz', 'quizMax'],
  ['viva', 'Central viva', 'vivaMax'],
  ['other', 'Other activity', 'otherMax'],
];

// The marks-entry sheets of one offering, in the order the course page lists
// them. A theory offering has the theory sheets of the book, a sessional the
// lab sheet (the two share one book, as in the department workbook).
// → [{ key, group, label, outOf, entered, ready, params, setup }]
//   params: MarksEntry params (without offeringId); setup: Assessment params.
export function marksTargets(book, offering, roster) {
  const out = [];
  const n = roster.length;
  if (offering.type === 'theory') {
    const t = book.theory;
    if (!t) return out;
    [['ct', 'Class tests'], ['assign', 'Assignments']].forEach(([sheet, group]) => {
      let any = false;
      for (let g = 0; g < SHEETS[sheet].groups; g += 1) {
        const total = groupTotal(t[sheet].alloc, sheet, g);
        if (!total) continue;
        any = true;
        out.push({
          key: `${sheet}:${g}`,
          group,
          label: groupLabel(book, sheet, g),
          outOf: `out of ${fmt(total)}`,
          entered: groupEntered(t[sheet].marks, groupCols(sheet, g)),
          ready: true,
          params: { sheet, g },
          setup: { sheet },
        });
      }
      // No assignment is a valid choice (total 0); no class test isn't.
      if (!any && (sheet === 'ct' || Number(t.assign.total) > 0)) {
        out.push({ key: `${sheet}:none`, group, label: `No ${SHEETS[sheet].one} set up yet`, ready: false, setup: { sheet } });
      }
    });
    out.push({
      key: 'attn',
      group: 'Attendance & performance',
      label: 'Attendance & performance',
      outOf: `out of ${fmt(30 - (Number(t.assign.total) || 0))}`,
      entered: roster.filter((st) => t.assign.attn[st.roll] != null).length,
      ready: true,
      params: { sheet: 'attn' },
      setup: { sheet: 'assign' },
    });
    ['secA', 'secB'].forEach((sheet) => {
      const mapped = [0, 1, 2, 3].reduce((sum, g) => sum + groupTotal(t[sheet].alloc, sheet, g), 0) > 0;
      out.push({
        key: sheet,
        group: 'Term final',
        label: SHEETS[sheet].title.replace('Term final · ', ''),
        outOf: mapped ? `any ${QUESTIONS_TO_ANSWER} of 4 · ${QUESTIONS_TO_ANSWER * QUESTION_MARKS}` : 'questions not mapped yet',
        entered: groupEntered(t[sheet].marks, ALL16),
        ready: mapped,
        params: { sheet },
        setup: { sheet },
      });
    });
    return out.map((x) => ({ ...x, total: n }));
  }
  const l = book.lab;
  if (!l) return out;
  let any = false;
  for (let g = 0; g < SHEETS.lab.groups; g += 1) {
    const total = groupTotal(l.alloc, 'lab', g);
    if (!total) continue;
    any = true;
    out.push({
      key: `lab:${g}`,
      group: 'Lab activities',
      label: groupLabel(book, 'lab', g),
      outOf: `out of ${fmt(total)}`,
      entered: groupEntered(l.marks, groupCols('lab', g), (m) => (m ? m.act : null)),
      ready: true,
      params: { sheet: 'lab', g },
      setup: { sheet: 'lab' },
    });
  }
  if (!any) out.push({ key: 'lab:none', group: 'Lab activities', label: 'No activity set up yet', ready: false, setup: { sheet: 'lab' } });
  LAB_FIXED.forEach(([field, label, maxKey]) => {
    if (field === 'other' && !(l.coMapped < 50)) return; // same rule as the Assessment screen
    out.push({
      key: `labFixed:${field}`,
      group: 'Attendance, quiz and viva',
      label,
      outOf: `out of ${fmt(Number(l[maxKey]) || 0)}`,
      entered: roster.filter((st) => l.marks[st.roll] && l.marks[st.roll][field] != null).length,
      ready: true,
      params: { sheet: 'labFixed', field },
      setup: { sheet: 'lab' },
    });
  });
  return out.map((x) => ({ ...x, total: n }));
}

export function courseLine(o) {
  const batch = batchById(o.batchId);
  return [o.batchId, batch ? batch.yearLabel : null, o.session].filter(Boolean).join(' · ');
}

function CourseItem({ o, students, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ hovered }) => [s.course, active && s.courseActive, hovered && !active && s.courseHover]}>
      <View style={s.courseTop}>
        <Text style={[s.code, active && { color: C.blue }]}>{o.code}</Text>
        <TypeBadge type={o.type} />
      </View>
      <Text style={s.courseTitle} numberOfLines={2}>{o.title}</Text>
      <Text style={s.meta}>{courseLine(o)} · {students} students</Text>
    </Pressable>
  );
}

export default function DesktopMarksScreen({ route, navigation }) {
  const { myOfferings, pastOfferings } = useContext(TeacherContext);
  const { bookFor, rosterFor } = useDepartment();
  const all = [...myOfferings, ...pastOfferings];
  const selected = all.find((o) => o.id === (route.params && route.params.offeringId)) || all[0];

  const book = selected ? bookFor(selected) : null;
  const roster = selected ? rosterFor(selected) : [];
  const targets = useMemo(() => (selected ? marksTargets(book, selected, roster) : []), [book, selected, roster]);
  const groups = useMemo(() => {
    const list = [];
    targets.forEach((x) => {
      const last = list[list.length - 1];
      if (last && last.name === x.group) last.items.push(x);
      else list.push({ name: x.group, items: [x] });
    });
    return list;
  }, [targets]);

  if (!all.length) {
    return (
      <View style={s.page}>
        <Notice kind="info">No courses are assigned to you yet.</Notice>
      </View>
    );
  }

  const go = (name, params) => navigation.navigate(name, { offeringId: selected.id, ...params });
  const pick = (o) => navigation.setParams({ offeringId: o.id });

  return (
    <View style={s.split}>
      <ScrollView style={s.list} contentContainerStyle={s.listPad}>
        <Text style={s.listHead}>This term</Text>
        {myOfferings.map((o) => (
          <CourseItem key={o.id} o={o} students={rosterFor(o).length} active={o.id === selected.id} onPress={() => pick(o)} />
        ))}
        {pastOfferings.length > 0 && <Text style={[s.listHead, { marginTop: 18 }]}>Earlier terms</Text>}
        {pastOfferings.map((o) => (
          <CourseItem key={o.id} o={o} students={rosterFor(o).length} active={o.id === selected.id} onPress={() => pick(o)} />
        ))}
      </ScrollView>

      <ScrollView style={s.main} contentContainerStyle={s.mainPad}>
        <View style={s.head}>
          <View style={{ flex: 1 }}>
            <View style={s.courseTop}>
              <Text style={s.headCode}>{selected.code}</Text>
              <TypeBadge type={selected.type} />
              {selected.archived ? <Text style={s.archived}>Earlier term</Text> : null}
            </View>
            <Text style={s.headTitle}>{selected.title}</Text>
            <Text style={s.meta}>{courseLine(selected)} · {roster.length} students</Text>
          </View>
          <View style={s.headBtns}>
            <Button small kind="secondary" title="Course page" onPress={() => go('CourseHome')} style={s.headBtn} />
            <Button small kind="secondary" title="Attainment" onPress={() => go('Attainment')} style={s.headBtn} />
          </View>
        </View>

        {groups.length === 0 ? (
          <Notice kind="info">This course has no {selected.type === 'theory' ? 'theory' : 'sessional'} part in the curriculum.</Notice>
        ) : (
          <View style={s.table}>
            <View style={[s.tr, s.thRow]}>
              <Text style={[s.th, s.cSheet]}>Sheet</Text>
              <Text style={[s.th, s.cOut]}>Marks</Text>
              <Text style={[s.th, s.cEntered]}>Entered</Text>
              <Text style={[s.th, s.cAct]} />
            </View>
            {groups.map((grp) => (
              <View key={grp.name}>
                <Text style={s.groupRow}>{grp.name}</Text>
                {grp.items.map((x) => (
                  <View key={x.key} style={s.tr}>
                    <Text style={[s.td, s.cSheet, !x.ready && s.muted]}>{x.label}</Text>
                    <Text style={[s.tdSmall, s.cOut]}>{x.outOf || ''}</Text>
                    <View style={s.cEntered}>
                      {x.ready ? (
                        <>
                          <Text style={s.tdSmall}>
                            {x.entered} / {x.total}
                          </Text>
                          <View style={{ width: 120, marginTop: 4 }}>
                            <Bar pct={x.total ? (x.entered / x.total) * 100 : 0} color={x.entered >= x.total ? C.green : C.blue} />
                          </View>
                        </>
                      ) : (
                        <Text style={[s.tdSmall, s.muted]}>–</Text>
                      )}
                    </View>
                    <View style={[s.cAct, s.actRow]}>
                      <Button small kind="secondary" title="Set up" onPress={() => go('Assessment', x.setup)} style={s.actBtn} />
                      {x.ready ? <Button small title={x.entered ? 'Edit marks' : 'Enter marks'} onPress={() => go('MarksEntry', x.params)} style={s.actBtn} /> : null}
                    </View>
                  </View>
                ))}
              </View>
            ))}
          </View>
        )}
        <Text style={s.foot}>
          Marks open in the existing marks screen. Saving works as on the phone: only the students you changed are sent.
        </Text>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, padding: 28, backgroundColor: C.bg },
  split: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  list: { width: 300, flexGrow: 0, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: C.card },
  listPad: { padding: 16 },
  listHead: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 },
  course: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', marginBottom: 6 },
  courseHover: { backgroundColor: C.bg },
  courseActive: { backgroundColor: C.blueFaint, borderColor: C.blueLine },
  courseTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { fontSize: 15, fontWeight: '800', color: C.ink },
  courseTitle: { fontSize: 13, color: C.text, marginTop: 4 },
  meta: { fontSize: 12, color: C.muted, marginTop: 4 },
  main: { flex: 1 },
  mainPad: { padding: 28, maxWidth: 1100 },
  head: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 20 },
  headCode: { fontSize: 22, fontWeight: '800', color: C.ink },
  headTitle: { fontSize: 15, color: C.text, marginTop: 4 },
  archived: { fontSize: 12, color: C.amber, fontWeight: '700' },
  headBtns: { flexDirection: 'row' },
  headBtn: { marginLeft: 8 },
  table: { backgroundColor: C.card, borderRadius: 10, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  tr: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line },
  thRow: { borderTopWidth: 0, backgroundColor: C.bg },
  th: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.4 },
  groupRow: { fontSize: 13, fontWeight: '800', color: C.ink, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: '#F7F9F6' },
  td: { fontSize: 14, fontWeight: '600', color: C.ink },
  tdSmall: { fontSize: 13, color: C.text },
  muted: { color: C.faint, fontWeight: '400' },
  cSheet: { flex: 2.2 },
  cOut: { flex: 1.6 },
  cEntered: { flex: 1.4 },
  cAct: { flex: 1.8 },
  actRow: { flexDirection: 'row', justifyContent: 'flex-end' },
  actBtn: { marginLeft: 8 },
  foot: { fontSize: 12, color: C.muted, marginTop: 14 },
});
