// MarksEntry — type the marks of one test (or one term-final section).
// Two ways to work, same data:
//   List        every student in a row, like the workbook's rows
//   One by one  pick a roll (or step through), all questions of that script
// A mark above what the question carries is refused, as the workbook's data
// validation does. Changes are kept until "Save marks" (and saved when the
// screen is left), so a wrong tap never touches the saved sheet.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { useBook } from '../../context/DepartmentContext';
import { Button, Chip, MarkInput, Notice, Pill, Segmented, Select, Toggle, C, SPACE } from '../../components/ui';
import { ATTENDANCE_RULES, groupsFor, offeringById } from '../../data/attendanceData';
import { inGroup, shortGroup, summarizeOffering } from '../../utils/attendance';
import { QUESTIONS_TO_ANSWER } from '../../utils/obe';
import { SHEETS, colInfo, groupCols, groupLabel, sheetOf } from '../../utils/obeBook';

const fmt = (n) => (n == null ? '–' : Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString());

// What is being marked → blocks of columns + how to read / write a value.
function describe(book, params) {
  const { sheet, g, field } = params;
  if (sheet === 'attn') {
    const a = book.theory.assign;
    const max = 30 - (Number(a.total) || 0);
    return {
      title: 'Attendance & performance',
      blocks: [{ title: null, cols: [{ id: 0, label: 'Marks', max }] }],
      read: (b, roll) => [b.theory.assign.attn[roll] ?? null],
      write: (b, changes) => {
        const attn = { ...b.theory.assign.attn };
        Object.keys(changes).forEach((roll) => {
          if (changes[roll][0] == null) delete attn[roll];
          else attn[roll] = changes[roll][0];
        });
        return { ...b, theory: { ...b.theory, assign: { ...b.theory.assign, attn } } };
      },
    };
  }
  if (sheet === 'labFixed') {
    const names = { attn: 'Lab attendance', quiz: 'Lab quiz', viva: 'Central viva', other: 'Other activity' };
    const max = book.lab[`${field}Max`];
    return {
      title: names[field],
      blocks: [{ title: null, cols: [{ id: 0, label: 'Marks', max }] }],
      read: (b, roll) => [b.lab.marks[roll] ? b.lab.marks[roll][field] ?? null : null],
      write: (b, changes) => {
        const marks = { ...b.lab.marks };
        Object.keys(changes).forEach((roll) => { marks[roll] = { act: [], ...(marks[roll] || {}), [field]: changes[roll][0] }; });
        return { ...b, lab: { ...b.lab, marks } };
      },
    };
  }
  const def = SHEETS[sheet];
  const cfg = sheetOf(book, sheet);
  const isSec = sheet === 'secA' || sheet === 'secB';
  const groupList = isSec ? [0, 1, 2, 3] : [g];
  const blocks = groupList
    .map((gg) => ({
      title: isSec ? def.group(gg) : null,
      cols: groupCols(sheet, gg).map((c) => ({ id: c, label: def.col(c), ...colInfo(cfg.alloc, c) })).filter((c) => c.max > 0),
    }))
    .filter((b) => b.cols.length);
  const width = def.groups * def.per;
  return {
    title: isSec ? def.title : groupLabel(book, sheet, g),
    isSec,
    blocks,
    read: (b, roll) => {
      const m = sheetOf(b, sheet).marks[roll];
      return (sheet === 'lab' ? (m ? m.act : null) : m) || [];
    },
    write: (b, changes) => {
      const cur = sheetOf(b, sheet);
      const marks = { ...cur.marks };
      Object.keys(changes).forEach((roll) => {
        const old = sheet === 'lab' ? (marks[roll] ? marks[roll].act : null) : marks[roll];
        const row = Array.from({ length: width }, (_, c) => (old && old[c] != null ? old[c] : null));
        Object.keys(changes[roll]).forEach((c) => { row[Number(c)] = changes[roll][c]; });
        marks[roll] = sheet === 'lab' ? { ...(marks[roll] || {}), act: row } : row;
      });
      const next = { ...cur, marks };
      return sheet === 'lab' ? { ...b, lab: next } : { ...b, theory: { ...b.theory, [sheet]: next } };
    },
  };
}

export default function MarksEntryScreen({ route, navigation }) {
  const offering = offeringById(route.params.offeringId);
  const teacher = useTeacher()?.teacher;
  const { sessionsFor } = useAttendance();
  const { book, roster, update } = useBook(offering);
  const d = useMemo(() => describe(book, route.params), [book, route.params]);
  const allCols = useMemo(() => d.blocks.flatMap((b) => b.cols), [d]);
  const wide = allCols.length > 4;

  const [mode, setMode] = useState(wide ? 'single' : 'list');
  const [group, setGroup] = useState('ALL');
  const [changes, setChanges] = useState({}); // roll → { colId: value }
  const [index, setIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [saved, setSaved] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({ title: d.title });
  }, [navigation, d.title]);

  // Term final: students below the attendance limit can't sit the exam.
  const stats = useMemo(() => (d.isSec && !offering.archived ? summarizeOffering(offering, sessionsFor(offering.id)).stats : {}), [d.isSec, offering, sessionsFor]);
  const barred = (roll) => Boolean(stats[roll] && stats[roll].total && stats[roll].pct < ATTENDANCE_RULES.eligiblePct);
  const barredCount = roster.filter((st) => barred(st.roll)).length;

  const students = useMemo(
    () => roster.filter((st) => inGroup(st, group) && (showAll || !barred(st.roll))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roster, group, showAll, stats]
  );
  const current = students[Math.min(index, Math.max(0, students.length - 1))];

  const valueOf = (roll, id) => {
    const ch = changes[roll];
    if (ch && Object.prototype.hasOwnProperty.call(ch, id)) return ch[id];
    const row = d.read(book, roll);
    return row[id] ?? null;
  };
  const setValue = (roll, id, v) => {
    setSaved('');
    setChanges((prev) => ({ ...prev, [roll]: { ...(prev[roll] || {}), [id]: v } }));
  };
  const rowTotal = (roll) => allCols.reduce((sum, c) => sum + (Number(valueOf(roll, c.id)) || 0), 0);
  const rowHasAny = (roll) => allCols.some((c) => valueOf(roll, c.id) != null);
  const dirty = Object.keys(changes).length;

  // Latest values for the save-on-leave below.
  const latest = useRef({});
  latest.current = { changes, d, update, by: teacher?.id };
  const commit = () => {
    const { changes: ch, d: desc, update: up, by } = latest.current;
    if (!Object.keys(ch).length) return false;
    up((b) => desc.write(b, ch), by);
    return true;
  };
  useEffect(() => () => { commit(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Web: marks typed but not saved yet exist only on this screen, and a
  // browser refresh or tab close doesn't leave the screen. Ask the browser to
  // confirm first. (Phones keep saving when the screen is left, as before.)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const save = () => {
    const n = Object.keys(changes).length;
    if (commit()) {
      setChanges({});
      setSaved(`Saved marks of ${n} student${n === 1 ? '' : 's'}.`);
    }
  };

  const fullMarks = allCols.reduce((sum, c) => sum + c.max, 0);
  const enteredCount = roster.filter((st) => rowHasAny(st.roll)).length;
  const groups = groupsFor(offering);

  const header = (
    <View>
      <View style={s.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={s.sub}>
            {offering.code} · {d.isSec ? `any ${QUESTIONS_TO_ANSWER} of 4 questions` : `out of ${fmt(fullMarks)}`} · {enteredCount} / {roster.length} entered
          </Text>
        </View>
      </View>
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'list', label: 'List' },
          { value: 'single', label: 'One by one' },
        ]}
        style={{ marginVertical: 10 }}
      />
      <View style={s.chips}>
        <Chip label={`All ${roster.length}`} active={group === 'ALL'} onPress={() => { setGroup('ALL'); setIndex(0); }} />
        {groups.map((g) => (
          <Chip key={g} label={shortGroup(g)} active={group === g} onPress={() => { setGroup(g); setIndex(0); }} />
        ))}
      </View>
      {d.isSec && barredCount > 0 && (
        <View style={{ marginBottom: 10 }}>
          <Toggle
            value={showAll}
            onChange={setShowAll}
            label={`Include ${barredCount} student${barredCount === 1 ? '' : 's'} below ${ATTENDANCE_RULES.eligiblePct}% attendance (not eligible for the term final)`}
          />
        </View>
      )}
      {!!saved && <Notice kind="ok">{saved}</Notice>}
      {allCols.length === 0 && <Notice kind="warn">Set the marks and CO of the questions first.</Notice>}
      {mode === 'list' && !wide && allCols.length > 0 && (
        <View style={s.listHead}>
          <Text style={[s.th, { flex: 1 }]}>Roll</Text>
          {allCols.map((c) => (
            <Text key={c.id} style={[s.th, s.thCol]}>
              {allCols.length === 1 ? `/${fmt(c.max)}` : `${c.label}/${fmt(c.max)}`}
            </Text>
          ))}
          {allCols.length > 1 && <Text style={[s.th, s.thTotal]}>Total</Text>}
        </View>
      )}
    </View>
  );

  const footer = (
    <View style={s.footer}>
      <Text style={s.footText}>{dirty ? `${dirty} student${dirty === 1 ? '' : 's'} changed` : 'No unsaved changes'}</Text>
      <Button title="Save marks" kind="success" onPress={save} disabled={!dirty} small />
    </View>
  );

  if (mode === 'list') {
    return (
      <View style={s.page}>
        <FlatList
          data={students}
          keyExtractor={(st) => st.roll}
          extraData={changes}
          ListHeaderComponent={header}
          contentContainerStyle={s.pad}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          windowSize={7}
          renderItem={({ item: st, index: i }) => (
            <View style={[s.row, changes[st.roll] && s.rowDirty]}>
              <TouchableOpacity style={{ flex: 1 }} onPress={() => { setIndex(i); setMode('single'); }}>
                <Text style={s.roll}>{st.label}</Text>
                <Text style={s.name} numberOfLines={1}>
                  {st.name}
                  {barred(st.roll) ? ' · not eligible' : ''}
                </Text>
              </TouchableOpacity>
              {wide ? (
                <TouchableOpacity style={s.wideCell} onPress={() => { setIndex(i); setMode('single'); }}>
                  <Text style={s.total}>{rowHasAny(st.roll) ? fmt(rowTotal(st.roll)) : '–'}</Text>
                  <Text style={s.link}>Open</Text>
                </TouchableOpacity>
              ) : (
                <>
                  {allCols.map((c) => (
                    <View key={c.id} style={s.thCol}>
                      <MarkInput value={valueOf(st.roll, c.id)} max={c.max} onChange={(v) => setValue(st.roll, c.id, v)} width={52} />
                    </View>
                  ))}
                  {allCols.length > 1 && <Text style={[s.total, s.thTotal]}>{rowHasAny(st.roll) ? fmt(rowTotal(st.roll)) : '–'}</Text>}
                </>
              )}
            </View>
          )}
          ListEmptyComponent={<Text style={s.empty}>No students in this group.</Text>}
        />
        {footer}
      </View>
    );
  }

  // ── One by one ───────────────────────────────────────────────────────
  const at = Math.min(index, Math.max(0, students.length - 1));
  const answered = current && d.isSec ? d.blocks.filter((b) => b.cols.some((c) => (Number(valueOf(current.roll, c.id)) || 0) > 0)).length : 0;
  return (
    <View style={s.page}>
      <ScrollView contentContainerStyle={s.pad} keyboardShouldPersistTaps="handled">
        {header}
        {current ? (
          <>
            <Select
              value={current.roll}
              onChange={(roll) => setIndex(Math.max(0, students.findIndex((st) => st.roll === roll)))}
              options={students.map((st) => ({ value: st.roll, label: `${st.roll} · ${st.name}`, sub: rowHasAny(st.roll) ? `Entered: ${fmt(rowTotal(st.roll))}` : 'Not entered' }))}
              title="Select roll"
              searchable
            />
            <View style={s.stepRow}>
              <Button small kind="secondary" title="‹ Previous" onPress={() => setIndex(Math.max(0, at - 1))} disabled={at === 0} style={{ flex: 1, marginRight: 8 }} />
              <Text style={s.stepText}>
                {at + 1} / {students.length}
              </Text>
              <Button small kind="secondary" title="Next ›" onPress={() => setIndex(Math.min(students.length - 1, at + 1))} disabled={at >= students.length - 1} style={{ flex: 1, marginLeft: 8 }} />
            </View>
            {barred(current.roll) && <Notice kind="error">Attendance {stats[current.roll].pct}%: below {ATTENDANCE_RULES.eligiblePct}%, not eligible for the term final.</Notice>}
            {d.isSec && answered > QUESTIONS_TO_ANSWER && (
              <Notice kind="warn">Marks in all 4 questions. Only {QUESTIONS_TO_ANSWER} count: the best {QUESTIONS_TO_ANSWER} will be used.</Notice>
            )}
            {d.blocks.map((b, bi) => {
              const sub = b.cols.reduce((sum, c) => sum + (Number(valueOf(current.roll, c.id)) || 0), 0);
              return (
                <View key={bi} style={s.block}>
                  {!!b.title && (
                    <View style={s.blockHead}>
                      <Text style={s.blockTitle}>{b.title}</Text>
                      <Text style={s.sub}>{fmt(sub)} / {fmt(b.cols.reduce((x, c) => x + c.max, 0))}</Text>
                    </View>
                  )}
                  <View style={s.cells}>
                    {b.cols.map((c) => (
                      <View key={`${current.roll}-${c.id}`} style={s.cell}>
                        <Text style={s.cellLabel}>
                          {c.label}
                          {c.co != null && c.co >= 0 ? ` · CO${c.co + 1}` : ''}
                        </Text>
                        <MarkInput value={valueOf(current.roll, c.id)} max={c.max} onChange={(v) => setValue(current.roll, c.id, v)} width={64} />
                        <Text style={s.cellMax}>of {fmt(c.max)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              );
            })}
            <View style={s.totalRow}>
              <Text style={s.blockTitle}>Total</Text>
              <Pill label={rowHasAny(current.roll) ? `${fmt(rowTotal(current.roll))}${d.isSec ? ' / 105' : ` / ${fmt(fullMarks)}`}` : 'Not entered'} color={C.blue} soft={C.blueSoft} />
            </View>
            <Button
              title={at >= students.length - 1 ? 'Save marks' : 'Save & next'}
              onPress={() => { save(); if (at < students.length - 1) setIndex(at + 1); }}
              style={{ marginTop: 12 }}
            />
          </>
        ) : (
          <Text style={s.empty}>No students in this group.</Text>
        )}
      </ScrollView>
      {footer}
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  pad: { padding: SPACE.page, paddingBottom: 30 },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  title: { fontSize: 18, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  listHead: { flexDirection: 'row', alignItems: 'center', paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  th: { fontSize: 11, fontWeight: '700', color: C.muted },
  thCol: { width: 58, textAlign: 'center', alignItems: 'center' },
  thTotal: { width: 46, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  rowDirty: { backgroundColor: C.amberFaint },
  roll: { fontSize: 14, fontWeight: '700', color: C.ink },
  name: { fontSize: 11, color: C.muted },
  total: { fontSize: 14, fontWeight: '700', color: C.ink },
  wideCell: { alignItems: 'flex-end' },
  link: { fontSize: 12, color: C.blue, fontWeight: '700' },
  empty: { textAlign: 'center', color: C.faint, marginTop: 30 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACE.page,
    paddingVertical: 10,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  footText: { fontSize: 12, color: C.muted, flex: 1 },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 10 },
  stepText: { fontSize: 13, fontWeight: '700', color: C.text },
  block: { backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: C.line, padding: 12, marginBottom: 10 },
  blockHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  blockTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  cells: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { alignItems: 'center', marginRight: 14, marginBottom: 4 },
  cellLabel: { fontSize: 11, fontWeight: '700', color: C.muted, marginBottom: 4 },
  cellMax: { fontSize: 10, color: C.faint, marginTop: 2 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
});
