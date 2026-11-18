// Performance — the result sheets of the workbook for one course:
// COAttainment, POCalc / POCalcMax and the Charts sheet, plus PEO from the
// curriculum's PO→PEO table. The graph is chosen from a dropdown (CO / PO /
// PEO); every student has their own graph. The whole course can be
// downloaded as the department's Excel workbook, or read in from one.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { useTeacher } from '../../context/AttendanceContext';
import { useBook } from '../../context/DepartmentContext';
import { Button, Card, Chip, Input, Label, Notice, Pill, SectionTitle, Segmented, Select, C, SPACE } from '../../components/ui';
import { AttainmentChart } from '../../components/Charts';
import { offeringById } from '../../data/attendanceData';
import { POS, PEOS } from '../../data/curriculum';
import { attainmentSeries, computeBook, defaultVariant, hasUnmarkedWork, isComplete, markedBook, variantsOf } from '../../utils/obeBook';
import { LEVELS, MAX_STUDENTS } from '../../utils/obe';
import { exportWorkbook, importWorkbook } from '../../utils/workbook';
import { pickXlsx, saveAndShare } from '../../utils/files';

const GRAPHS = [
  { value: 'co', label: 'CO graph · course outcomes' },
  { value: 'po', label: 'PO graph · programme outcomes' },
  { value: 'peo', label: 'PEO graph · educational objectives' },
];
const r1 = (v) => (v == null ? '–' : (Math.round(v * 10) / 10).toString());

export default function AttainmentScreen({ route, navigation }) {
  const offering = offeringById(route.params.offeringId);
  const teacher = useTeacher()?.teacher;
  const readOnly = Boolean(route.params.readOnly);
  const { book, roster, update } = useBook(offering);
  const variants = variantsOf(book);
  const partial = useMemo(() => hasUnmarkedWork(book), [book]);
  const complete = useMemo(() => isComplete(book), [book]);
  const [variant, setVariant] = useState(offering.type === 'theory' && !book.lab ? 'theory' : defaultVariant(book));
  const [scope, setScope] = useState('marked');
  const [graph, setGraph] = useState('co');
  const [tab, setTab] = useState('course');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  const [pending, setPending] = useState(null); // an imported workbook waiting for confirmation

  useLayoutEffect(() => {
    navigation.setOptions({ title: `Performance · ${offering.code}` });
  }, [navigation, offering]);

  const view = useMemo(() => (partial && scope === 'marked' ? markedBook(book) : book), [book, partial, scope]);
  const result = useMemo(() => computeBook(view, roster), [view, roster]);
  // Sheet checks always come from the real sheets, not the trimmed view.
  const checks = useMemo(() => computeBook(book, roster).checks, [book, roster]);
  const series = useMemo(() => attainmentSeries(view, result, variant), [view, result, variant]);
  const kpi = LEVELS[1].min;

  const chartData = series[graph].map((d, i) => ({
    ...d,
    detail:
      graph === 'co'
        ? `${d.measured ? `${d.count} of ${result.n} students reached ${result.threshold}% · class average ${r1(d.avg)}% · ${d.level}` : 'No marks are mapped to this CO yet.'}\n${(book.cos[i] || {}).text || ''}`
        : graph === 'po'
        ? `${d.measured ? `${d.count} of ${result.n} students achieved it through a mapped CO · ${d.level}` : 'No measured CO is mapped to this PO.'}\n${POS[i].title}`
        : `${d.measured ? 'Mean of the measured POs that contribute to it.' : 'None of its POs is measured in this course.'}\n${PEOS[i].text}`,
  }));

  const doExport = async () => {
    setMsg(null);
    setBusy('export');
    try {
      await new Promise((r) => setTimeout(r, 30)); // let the button show "working"
      const bytes = exportWorkbook({ book, roster, heading: `${offering.code}: ${book.title} (${offering.batchId}, ${offering.session})` });
      const res = await saveAndShare(bytes, `CO-PO_Attainment_${offering.code}_${offering.batchId}.xlsx`);
      setMsg({ kind: 'ok', text: `${res.message} It is the department workbook with this course filled in; all results are calculated by its own formulas when opened.` });
    } catch (e) {
      setMsg({ kind: 'error', text: e.message || 'Could not create the workbook.' });
    }
    setBusy('');
  };

  const doImport = async () => {
    setMsg(null);
    setBusy('import');
    try {
      const file = await pickXlsx();
      if (file) {
        const data = importWorkbook(file.bytes);
        const known = new Set(roster.map((st) => st.roll));
        const unknown = data.rolls.filter((r) => !known.has(r));
        setPending({ name: file.name, data, unknown });
      }
    } catch (e) {
      setMsg({ kind: 'error', text: e.message || 'Could not read that file.' });
    }
    setBusy('');
  };

  const applyImport = () => {
    const { data } = pending;
    const known = new Set(roster.map((st) => st.roll));
    const keep = (obj) => {
      const out = {};
      Object.keys(obj || {}).forEach((roll) => { if (known.has(roll)) out[roll] = obj[roll]; });
      return out;
    };
    update((b) => {
      const next = { ...b, threshold: data.threshold, copo: data.copo };
      if (data.theory && b.theory) {
        next.theory = {
          ct: { ...data.theory.ct, marks: keep(data.theory.ct.marks) },
          assign: { ...data.theory.assign, marks: keep(data.theory.assign.marks), attn: keep(data.theory.assign.attn) },
          secA: { ...data.theory.secA, marks: keep(data.theory.secA.marks) },
          secB: { ...data.theory.secB, marks: keep(data.theory.secB.marks) },
        };
      }
      if (data.lab && b.lab) {
        const { kind, threshold, cos, copo, ...lab } = data.lab;
        next.lab = { ...lab, marks: keep(lab.marks) };
      }
      return next;
    }, teacher?.id);
    setMsg({ kind: 'ok', text: `Imported ${pending.name}. Nothing is published to students until you publish it.` });
    setPending(null);
  };

  const students = useMemo(() => {
    const q = query.trim().toLowerCase();
    return roster
      .map((st, i) => ({ ...st, i }))
      .filter((st) => !q || st.roll.includes(q) || st.name.toLowerCase().includes(q));
  }, [roster, query]);
  const nCo = book.cos.length;

  const top = (
    <View>
      {variants.length > 1 && (
        <>
          <Label style={{ marginTop: 0 }}>Calculated from</Label>
          <View style={s.chips}>
            {variants.map((v) => (
              <Chip key={v.value} label={v.label} active={variant === v.value} onPress={() => setVariant(v.value)} />
            ))}
          </View>
        </>
      )}
      {partial && (
        <>
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: 'marked', label: 'Marked so far' },
              { value: 'all', label: 'Whole course' },
            ]}
            style={{ marginBottom: 8 }}
          />
          <Text style={s.hint}>
            {scope === 'marked'
              ? 'Tests that are set but have no marks yet are left out.'
              : 'Exactly as the workbook: tests without marks count as zero for everyone.'}
          </Text>
        </>
      )}
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'course', label: 'Course' },
          { value: 'students', label: `Students (${roster.length})` },
        ]}
        style={{ marginTop: 10, marginBottom: 12 }}
      />
    </View>
  );

  if (tab === 'students') {
    return (
      <FlatList
        style={s.page}
        contentContainerStyle={s.pad}
        data={students}
        keyExtractor={(st) => st.roll}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        ListHeaderComponent={
          <View>
            {top}
            <Input value={query} onChangeText={setQuery} placeholder="Search roll or name" style={{ marginBottom: 10 }} />
            <Text style={s.hint}>Tap a student for their own CO / PO / PEO graph.</Text>
          </View>
        }
        renderItem={({ item: st }) => {
          const pct = result.co[variant].pct[st.i];
          const rec = result.students[st.i];
          const grade = !complete ? null : variant === 'lab' ? rec.lab && rec.lab.grade : rec.theory && rec.theory.grade;
          const total = variant === 'lab' ? rec.lab && rec.lab.total : rec.theory && rec.theory.total;
          return (
            <TouchableOpacity style={s.stRow} onPress={() => navigation.navigate('StudentOBE', { offeringId: offering.id, roll: st.roll, variant, scope })}>
              <View style={{ flex: 1 }}>
                <Text style={s.stRoll}>
                  {st.roll} <Text style={s.stName}>{st.name}</Text>
                </Text>
                <View style={s.coPills}>
                  {Array.from({ length: nCo }, (_, c) => {
                    const m = result.co[variant].per[c].measured;
                    const ok = m && pct[c] >= result.threshold;
                    return (
                      <View key={c} style={[s.coPill, { backgroundColor: !m ? C.slateSoft : ok ? C.greenSoft : C.redSoft }]}>
                        <Text style={[s.coPillText, { color: !m ? C.faint : ok ? C.green : C.red }]}>
                          CO{c + 1} {m ? `${Math.round(pct[c])}%` : '–'}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.stGrade}>{grade || '–'}</Text>
                <Text style={s.stName}>{total != null && grade ? Math.round(total * 10) / 10 : ''}</Text>
              </View>
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={<Text style={s.empty}>No student matches.</Text>}
      />
    );
  }

  return (
    <FlatList
      style={s.page}
      contentContainerStyle={s.pad}
      data={[]}
      renderItem={null}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View>
          {top}
          {checks.slice(0, 4).map((c, i) => (
            <Notice key={i} kind="warn">
              {c.message}
            </Notice>
          ))}

          <Label style={{ marginTop: 0 }}>Graph</Label>
          <Select value={graph} options={GRAPHS} onChange={setGraph} title="Select a graph" />
          <SectionTitle>
            {graph === 'co' ? 'CO attainment' : graph === 'po' ? 'PO attainment' : 'PEO attainment'} · % of students achieving
          </SectionTitle>
          <AttainmentChart data={chartData} target={kpi} targetLabel={`KPI: ${kpi}% of students (Level 1)`} emptyText="No marks entered yet." />

          <SectionTitle>{graph === 'co' ? 'Course outcomes' : graph === 'po' ? 'Programme outcomes' : 'Programme educational objectives'}</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            <View style={[s.tr, s.trHead]}>
              <Text style={[s.th, { flex: 1.1 }]}>{graph.toUpperCase()}</Text>
              {graph === 'co' && <Text style={[s.th, s.num]}>Class avg</Text>}
              {graph === 'po' && <Text style={[s.th, s.num]}>Weighted</Text>}
              <Text style={[s.th, s.num]}>Achieved</Text>
              <Text style={[s.th, s.num]}>Level</Text>
            </View>
            {series[graph].map((d, i, arr) => (
              <View key={d.label} style={[s.tr, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                <Text style={[s.td, { flex: 1.1, fontWeight: '700' }]}>{d.label}</Text>
                {graph === 'co' && <Text style={[s.td, s.num]}>{d.measured ? `${r1(d.avg)}%` : '–'}</Text>}
                {graph === 'po' && <Text style={[s.td, s.num]}>{d.measured ? `${r1(d.weighted)}%` : '–'}</Text>}
                <Text style={[s.td, s.num]}>{d.measured ? `${r1(d.value)}%` : '–'}</Text>
                <Text style={[s.td, s.num]}>{d.measured ? (d.level || levelOf(d.value)) : '–'}</Text>
              </View>
            ))}
          </Card>
          <Text style={s.hint}>
            {graph === 'co'
              ? `Achieved = share of the ${result.n} students who scored at least ${result.threshold}% of the marks mapped to the CO.`
              : graph === 'po'
              ? 'Achieved = students who achieved at least one measured CO mapped to the PO (workbook: POCalcMax, shown on its Charts sheet). Weighted = students whose average over the mapped COs reaches the threshold (POCalc).'
              : 'A PEO takes the mean of the POs mapped to it in the curriculum (Section 13) that this course measures.'}
          </Text>

          {!readOnly && (
            <>
              <SectionTitle>Excel workbook</SectionTitle>
              <Card>
                <Text style={s.body}>
                  Download this course as the department's CO-PO attainment workbook (all sheets, formulas and charts), or read in a workbook that was filled in by hand.
                </Text>
                {roster.length > MAX_STUDENTS && <Notice kind="warn" style={{ marginTop: 8 }}>The workbook has room for {MAX_STUDENTS} students; this course has {roster.length}.</Notice>}
                <View style={s.btnRow}>
                  <Button title="Download Excel" onPress={doExport} loading={busy === 'export'} disabled={Boolean(busy)} style={{ flex: 1, marginRight: 8 }} />
                  <Button title="Import Excel" kind="secondary" onPress={doImport} loading={busy === 'import'} disabled={Boolean(busy)} style={{ flex: 1 }} />
                </View>
                {msg && <Notice kind={msg.kind} style={{ marginTop: 10, marginBottom: 0 }}>{msg.text}</Notice>}
                {pending && (
                  <View style={s.pending}>
                    <Text style={s.pendingTitle}>{pending.name}</Text>
                    {!!pending.data.heading && <Text style={s.hint}>{pending.data.heading}</Text>}
                    <Text style={s.body}>
                      {pending.data.counts.students} students
                      {pending.data.theory ? ` · CT ${pending.data.counts.ct} · assignment ${pending.data.counts.assign} · Section A ${pending.data.counts.secA} · Section B ${pending.data.counts.secB}` : ''}
                      {pending.data.lab ? ` · lab ${pending.data.counts.lab}` : ''}
                    </Text>
                    {pending.unknown.length > 0 && (
                      <Notice kind="warn" style={{ marginTop: 8 }}>
                        {pending.unknown.length} roll{pending.unknown.length === 1 ? ' is' : 's are'} not on this course's list and will be skipped: {pending.unknown.slice(0, 6).join(', ')}
                        {pending.unknown.length > 6 ? ' …' : ''}
                      </Notice>
                    )}
                    <Text style={[s.hint, { marginTop: 8 }]}>
                      Importing replaces the CO mapping and marks of this course{pending.data.theory && pending.data.lab ? '' : pending.data.theory ? ' (theory sheets only)' : ' (lab sheet only)'} with the file's.
                    </Text>
                    <View style={s.btnRow}>
                      <Button small kind="secondary" title="Cancel" onPress={() => setPending(null)} style={{ flex: 1, marginRight: 8 }} />
                      <Button small kind="danger" title="Replace with this file" onPress={applyImport} style={{ flex: 1 }} />
                    </View>
                  </View>
                )}
              </Card>
            </>
          )}
        </View>
      }
    />
  );
}

function levelOf(pct) {
  let out = LEVELS[0].label;
  LEVELS.forEach((l) => { if (pct >= l.min) out = l.label; });
  return out;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  pad: { padding: SPACE.page, paddingBottom: 40 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  hint: { fontSize: 12, color: C.muted, lineHeight: 17, marginTop: 4 },
  body: { fontSize: 13, color: C.text, lineHeight: 19 },
  tr: { flexDirection: 'row', alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: C.line },
  trHead: { paddingVertical: 7 },
  th: { fontSize: 11, fontWeight: '700', color: C.muted },
  td: { fontSize: 13, color: C.ink },
  num: { flex: 1, textAlign: 'right' },
  btnRow: { flexDirection: 'row', marginTop: 12 },
  pending: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.line },
  pendingTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  stRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 8 },
  stRoll: { fontSize: 14, fontWeight: '700', color: C.ink },
  stName: { fontSize: 12, fontWeight: '400', color: C.muted },
  stGrade: { fontSize: 16, fontWeight: '700', color: C.ink },
  coPills: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  coPill: { borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginRight: 4, marginBottom: 2 },
  coPillText: { fontSize: 10, fontWeight: '700' },
  empty: { textAlign: 'center', color: C.faint, marginTop: 30 },
});
