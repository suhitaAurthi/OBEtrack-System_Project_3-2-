// CourseProfile — the workbook's CourseProfile and COPOMap sheets.
// The CO statements, Bloom's taxonomy levels and CO→PO links are filled in
// from the approved curriculum for whichever course this is; the teacher
// can adjust the map (and put it back) and set the attainment threshold.
import React, { useLayoutEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useBook } from '../../context/DepartmentContext';
import { useTeacher } from '../../context/AttendanceContext';
import { Screen, Card, Button, Notice, Pill, SectionTitle, C } from '../../components/ui';
import { offeringById } from '../../data/attendanceData';
import { POS, PEOS, PO_KEYS, TAXONOMY, peosOfPo } from '../../data/curriculum';
import { curriculumProfile } from '../../utils/obeBook';
import { LEVELS } from '../../utils/obe';

function levelName(code) {
  const dom = TAXONOMY[code[0]];
  const n = Number(code.slice(1));
  return dom && dom.levels[n - 1] ? `${code} ${dom.levels[n - 1]}` : code;
}

export default function CourseProfileScreen({ route, navigation }) {
  const offering = offeringById(route.params.offeringId);
  const teacher = useTeacher()?.teacher;
  const { book, update } = useBook(offering);
  const readOnly = Boolean(route.params.readOnly);
  const fromCurriculum = curriculumProfile(offering.courseId);
  const changed = JSON.stringify(book.copo) !== JSON.stringify(fromCurriculum.copo);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Course profile' });
  }, [navigation]);

  const toggle = (co, po) => {
    if (readOnly) return;
    update((b) => ({ ...b, copo: b.copo.map((row, i) => (i === co ? row.map((v, j) => (j === po ? (v ? 0 : 1) : v)) : row)) }), teacher?.id);
  };
  const setThreshold = (d) => update((b) => ({ ...b, threshold: Math.max(40, Math.min(80, b.threshold + d)) }), teacher?.id);
  const usedPos = PO_KEYS.map((_, po) => po).filter((po) => book.copo.some((row) => row[po]));

  return (
    <Screen refresh={false}>
      <Text style={s.lead}>
        {offering.code} · {book.title}. Taken from the OBE curriculum (Section 21, Course Outcomes); the same profile is used for the theory course and its sessional.
      </Text>

      <SectionTitle>Course outcomes</SectionTitle>
      {book.cos.map((co, i) => (
        <Card key={co.no}>
          <View style={s.rowBetween}>
            <Text style={s.coNo}>CO{co.no}</Text>
            <View style={s.pills}>
              {PO_KEYS.map((k, po) => (book.copo[i][po] ? <Pill key={k} label={`PO(${k})`} color={C.blue} soft={C.blueSoft} style={s.pill} /> : null))}
            </View>
          </View>
          <Text style={s.coText}>{co.text}</Text>
          {!!(co.levels || []).length && <Text style={s.levels}>Taxonomy: {co.levels.map(levelName).join(' · ')}</Text>}
          {!!co.summaryPos && (
            <Text style={s.levels}>
              Note: the curriculum's summary table (Section 19) lists {co.summaryPos.map((k) => `PO(${k})`).join(', ')} for this CO; the course's own table is used here.
            </Text>
          )}
        </Card>
      ))}

      <SectionTitle
        right={!readOnly && changed ? <Button small kind="secondary" title="Reset to curriculum" onPress={() => update((b) => ({ ...b, copo: fromCurriculum.copo }), teacher?.id)} /> : null}
      >
        CO–PO map
      </SectionTitle>
      {changed && <Notice kind="warn">This map differs from the approved curriculum.</Notice>}
      <Card style={{ padding: 10 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={s.gridRow}>
              <Text style={[s.gridHead, s.gridFirst]} />
              {PO_KEYS.map((k) => (
                <Text key={k} style={s.gridHead}>
                  {k}
                </Text>
              ))}
            </View>
            {book.cos.map((co, i) => (
              <View key={co.no} style={s.gridRow}>
                <Text style={[s.gridCo, s.gridFirst]}>CO{co.no}</Text>
                {PO_KEYS.map((k, po) => {
                  const on = Boolean(book.copo[i][po]);
                  return (
                    <TouchableOpacity key={k} style={[s.cell, on && s.cellOn]} onPress={() => toggle(i, po)} activeOpacity={readOnly ? 1 : 0.7}>
                      <Text style={[s.cellText, on && { color: '#fff' }]}>{on ? '✓' : ''}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ))}
          </View>
        </ScrollView>
        <Text style={s.hint}>Columns are PO(a) … PO(l). {readOnly ? '' : 'Tap a cell to map or unmap a CO.'}</Text>
      </Card>

      <SectionTitle>Programme outcomes covered</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {usedPos.map((po, i) => (
          <View key={po} style={[s.poRow, i === usedPos.length - 1 && { borderBottomWidth: 0 }]}>
            <Text style={s.poTitle}>
              {POS[po].id} · {POS[po].title}
            </Text>
            <Text style={s.poSub}>Contributes to {peosOfPo(po).map((n) => `PEO${n}`).join(', ')}</Text>
          </View>
        ))}
        {usedPos.length === 0 && <Text style={s.hint}>No PO mapped yet.</Text>}
      </Card>
      <Text style={s.hint}>
        PO → PEO follows the curriculum (Section 13). {PEOS.length} PEOs: {PEOS.map((p) => p.id).join(', ')}.
      </Text>

      <SectionTitle>Attainment threshold</SectionTitle>
      <Card>
        <View style={s.rowBetween}>
          <View style={{ flex: 1 }}>
            <Text style={s.thValue}>{book.threshold}%</Text>
            <Text style={s.poSub}>A student achieves a CO at {book.threshold}% of the marks mapped to it (workbook: COAttainment!K3).</Text>
          </View>
          {!readOnly && (
            <View style={{ flexDirection: 'row' }}>
              <Button small kind="secondary" title="−5" onPress={() => setThreshold(-5)} style={{ marginRight: 6 }} />
              <Button small kind="secondary" title="+5" onPress={() => setThreshold(5)} />
            </View>
          )}
        </View>
        <Text style={[s.hint, { marginTop: 10 }]}>
          Course level: {LEVELS.slice(1).map((l) => `${l.label.replace('Lev:', 'Level ')} at ${l.min}%`).join(' · ')} of students achieving.
        </Text>
      </Card>
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: { fontSize: 13, color: C.muted, lineHeight: 18 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  coNo: { fontSize: 14, fontWeight: '700', color: C.blue },
  pills: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', flex: 1, marginLeft: 10 },
  pill: { marginLeft: 4, marginBottom: 2 },
  coText: { fontSize: 14, color: C.ink, marginTop: 6, lineHeight: 20 },
  levels: { fontSize: 12, color: C.muted, marginTop: 6, lineHeight: 17 },
  gridRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  gridFirst: { width: 44 },
  gridHead: { width: 32, marginRight: 4, textAlign: 'center', fontSize: 12, fontWeight: '700', color: C.muted },
  gridCo: { fontSize: 12, fontWeight: '700', color: C.ink },
  cell: { width: 32, height: 32, marginRight: 4, borderRadius: 6, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  cellOn: { backgroundColor: C.blue, borderColor: C.blue },
  cellText: { fontSize: 14, fontWeight: '700' },
  hint: { fontSize: 12, color: C.muted, marginTop: 6, lineHeight: 17 },
  poRow: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  poTitle: { fontSize: 13, fontWeight: '700', color: C.ink },
  poSub: { fontSize: 12, color: C.muted, marginTop: 2, lineHeight: 17 },
  thValue: { fontSize: 22, fontWeight: '700', color: C.ink },
});
