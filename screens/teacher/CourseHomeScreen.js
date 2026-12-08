// CourseHome — one assigned course. Everything the teacher does for it is
// listed here: attendance, the course's CO–PO profile, each kind of
// assessment (the sheets of the department workbook) and performance.
import React, { useLayoutEffect, useMemo } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { useBook, useDepartment } from '../../context/DepartmentContext';
import { Button, Screen, Card, MenuRow, Notice, Pill, SectionTitle, Toggle, TypeBadge, C } from '../../components/ui';
import { facultyById, offeringById } from '../../data/attendanceData';
import { OBE_CHECKLIST } from '../../data/mockData';
import { findCourse } from '../../data/curriculum';
import { offeringSubtitle, summarizeOffering } from '../../utils/attendance';
import { SHEETS, bookIdFor, computeBook, groupCols, groupEntered, groupTotal, isPublished } from '../../utils/obeBook';

// "CT 1 marked · CT 2 marked · CT 3 not held" style status of a sheet.
function sheetStatus(book, sheet, cfg, pick) {
  const parts = [];
  let set = 0;
  let marked = 0;
  for (let g = 0; g < SHEETS[sheet].groups; g += 1) {
    if (!groupTotal(cfg.alloc, sheet, g)) continue;
    set += 1;
    if (groupEntered(cfg.marks, groupCols(sheet, g), pick) > 0) marked += 1;
  }
  if (!set) return { text: 'Not set up yet', tone: C.faint };
  parts.push(`${set} set`, `${marked} marked`);
  const pub = Array.from({ length: SHEETS[sheet].groups }, (_, g) => g).filter((g) => groupTotal(cfg.alloc, sheet, g) && isPublished(book, `${sheet}:${g}`)).length;
  if (sheet !== 'secA' && sheet !== 'secB') parts.push(`${pub} published`);
  return { text: parts.join(' · ') };
}

export default function CourseHomeScreen({ route, navigation }) {
  const offering = offeringById(route.params.offeringId);
  const { sessionsFor } = useAttendance();
  const { offerings, setOfferingParts, setChecklistItem } = useDepartment();
  const me = useTeacher()?.teacher;
  // KUET: the two teachers of a theory course decide who takes Part 1
  // (term-final Section A) and Part 2 (Section B).
  const ids = offering.teacherIds || [];
  const parts = offering.type === 'theory' && ids.length >= 2 ? offering.parts || { p1: ids[0], p2: ids[1] } : null;
  const canSwap = parts && !offering.archived && me && ids.includes(me.id);
  const swapParts = () => setOfferingParts(offering.id, { p1: parts.p2, p2: parts.p1 }).catch(() => {});
  // OBE checklist the head follows: the course's teachers tick their items,
  // the head approves the CO-PO mapping.
  const checklist = (offerings.find((o) => o.id === offering.id) || offering).checklist || {};
  const canTick = !offering.archived && offering.status === 'approved' && me && ids.includes(me.id);
  const tick = (key, done) => setChecklistItem(offering.id, key, done).catch(() => {});
  const { book, roster } = useBook(offering);
  const isLab = offering.type !== 'theory';
  const course = findCourse(offering.courseId);
  const partner = offerings.find((o) => o.id !== offering.id && bookIdFor(o) === bookIdFor(offering) && o.status === 'approved');

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${offering.code} · ${offering.batchId}` });
  }, [navigation, offering]);

  const att = useMemo(() => summarizeOffering(offering, sessionsFor(offering.id)), [offering, sessionsFor]);
  const result = useMemo(() => computeBook(book, roster), [book, roster]);
  const go = (name, params) => navigation.navigate(name, { offeringId: offering.id, ...params });

  const t = book.theory;
  const l = book.lab;
  const finalMarked = t ? groupEntered(t.secA.marks, groupCols('secA', 0).concat(groupCols('secA', 1), groupCols('secA', 2), groupCols('secA', 3))) : 0;
  const mapped = book.copo.slice(0, book.cos.length).filter((row) => row.some(Boolean)).length;
  const myChecks = result.checks.filter((c) => (isLab ? c.sheet === 'lab' : c.sheet !== 'lab'));

  return (
    <Screen>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.code}>{offering.code}</Text>
          <TypeBadge type={offering.type} />
        </View>
        <Text style={s.title}>{offering.title}</Text>
        <Text style={s.sub}>{offeringSubtitle(offering)}</Text>
        <Text style={s.sub}>
          Year-{offering.year} Term-{offering.term} · Session {offering.session}
          {course ? ` · ${course.parts.find((p) => p.code === offering.code)?.credit ?? ''} credit` : ''}
        </Text>
        <Text style={s.sub}>Teachers: {offering.teacherIds.map((id) => facultyById(id)?.name).filter(Boolean).join(', ')}</Text>
        {parts && (
          <View style={{ marginTop: 6 }}>
            <Text style={s.sub}>Part 1 · term-final Section A: {facultyById(parts.p1)?.name || '—'}</Text>
            <Text style={s.sub}>Part 2 · term-final Section B: {facultyById(parts.p2)?.name || '—'}</Text>
            {canSwap && (
              <Button small kind="secondary" title="Swap Part 1 and Part 2" onPress={swapParts} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
            )}
          </View>
        )}
        {partner && (
          <Text style={s.note}>
            Shares one CO-PO workbook with {partner.code} ({partner.type === 'theory' ? 'theory' : 'sessional'}), as in the department's Excel sheet.
          </Text>
        )}
        {offering.archived && <Pill label="Earlier term" style={{ marginTop: 8 }} />}
      </Card>

      {myChecks.slice(0, 3).map((c, i) => (
        <Notice key={i} kind="warn">
          {c.message}
        </Notice>
      ))}

      <SectionTitle>Class</SectionTitle>
      <Card style={s.menu}>
        {!offering.archived && (
          <MenuRow
            title="Attendance"
            sub={`${att.held} ${isLab ? 'lab weeks' : 'class days'} · average ${att.avg}% · ${att.risk} below 60%`}
            onPress={() => go('CourseAttendance')}
          />
        )}
        <MenuRow
          title="Course profile & CO–PO map"
          sub={`${book.cos.length} course outcomes · ${mapped} mapped to POs · from the curriculum`}
          onPress={() => go('CourseProfile')}
          last
        />
      </Card>

      <SectionTitle>Assessment</SectionTitle>
      <Card style={s.menu}>
        {!isLab && t && (
          <>
            <MenuRow title="Class tests" {...rowOf(sheetStatus(book, 'ct', t.ct))} onPress={() => go('Assessment', { sheet: 'ct' })} />
            <MenuRow
              title="Assignments & attendance marks"
              sub={t.assign.total > 0 ? `Assignments out of ${t.assign.total} · attendance & performance out of ${30 - t.assign.total}` : 'No assignment · attendance & performance out of 30'}
              onPress={() => go('Assessment', { sheet: 'assign' })}
            />
            <MenuRow title="Term final · Section A" {...rowOf(sheetStatus(book, 'secA', t.secA))} onPress={() => go('Assessment', { sheet: 'secA' })} />
            <MenuRow
              title="Term final · Section B"
              {...rowOf(sheetStatus(book, 'secB', t.secB))}
              right={finalMarked ? <Pill label={isPublished(book, 'final') ? 'Published' : 'Not published'} color={isPublished(book, 'final') ? C.green : C.muted} soft={isPublished(book, 'final') ? C.greenSoft : C.slateSoft} /> : null}
              onPress={() => go('Assessment', { sheet: 'secB' })}
              last
            />
          </>
        )}
        {isLab && l && (
          <MenuRow
            title="Lab activities, quiz & viva"
            {...rowOf(sheetStatus(book, 'lab', l, (m) => (m ? m.act : null)))}
            onPress={() => go('Assessment', { sheet: 'lab' })}
            last
          />
        )}
      </Card>

      <SectionTitle>Outcome</SectionTitle>
      <Card style={s.menu}>
        <MenuRow title="Performance" sub="CO / PO / PEO attainment, each student's graph, Excel workbook" onPress={() => go('Attainment')} last />
      </Card>

      {!offering.archived && (
        <>
          <SectionTitle>OBE checklist</SectionTitle>
          <Card style={s.menu}>
            {OBE_CHECKLIST.map((item, i) => {
              const entry = checklist[item.key];
              const done = !!entry?.done;
              const by = done && entry.by ? ` · ${entry.by}` : '';
              if (item.adminAction) {
                return (
                  <MenuRow
                    key={item.key}
                    title={item.label}
                    sub={done ? `Approved by the head${entry.at ? ` · ${entry.at.slice(0, 10)}` : ''}` : 'The head approves this'}
                    right={<Pill label={done ? 'Approved' : 'Waiting'} color={done ? C.green : C.amber} soft={done ? C.greenSoft : C.amberSoft} />}
                    last={i === OBE_CHECKLIST.length - 1}
                  />
                );
              }
              return (
                <View key={item.key} style={[s.check, i === OBE_CHECKLIST.length - 1 && { borderBottomWidth: 0 }]}>
                  <Toggle value={done} onChange={(v) => tick(item.key, v)} label={item.label} disabled={!canTick} />
                  <Text style={s.checkSub}>{done ? `Done${by}${entry.at ? ` · ${entry.at.slice(0, 10)}` : ''}` : 'Not done yet'}</Text>
                </View>
              );
            })}
          </Card>
          <Text style={s.footnote}>The department head sees this list for every course. Either teacher of the course can tick an item.</Text>
        </>
      )}
    </Screen>
  );
}

const rowOf = (st) => ({ sub: st.text, tone: st.tone });

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  code: { fontSize: 13, fontWeight: '700', color: C.blue },
  title: { fontSize: 18, fontWeight: '700', color: C.ink, marginTop: 4 },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  note: { fontSize: 12, color: C.text, marginTop: 8, lineHeight: 17 },
  menu: { paddingVertical: 2 },
  check: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  checkSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  footnote: { fontSize: 12, color: C.muted, marginTop: 6, marginHorizontal: 4, lineHeight: 17 },
});
