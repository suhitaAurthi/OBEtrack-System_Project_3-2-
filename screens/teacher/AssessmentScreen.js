// Assessment — set up one sheet of the workbook and open its marks:
//   ct      Class tests        (CT sheet: CT1–CT3, Q1–Q3 each)
//   assign  Assignments + attendance & performance (Attn_Assign sheet)
//   secA/B  Term final          (SectionA / SectionB: 4 questions × (a)–(d))
//   lab     Lab activities, quiz, viva (LabActivity sheet)
// For every question the teacher gives the marks and the CO it measures —
// that is the whole "CO mapping" the workbook needs.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { useBook } from '../../context/DepartmentContext';
import { Screen, Card, Button, Input, MarkInput, Notice, Pill, SectionTitle, Toggle, C } from '../../components/ui';
import MiniCalendar from '../../components/teacher/MiniCalendar';
import { offeringById } from '../../data/attendanceData';
import { summarizeOffering } from '../../utils/attendance';
import { formatShort } from '../../utils/dates';
import { QUESTION_MARKS } from '../../utils/obe';
import {
  SHEETS,
  attendanceMark,
  colInfo,
  computeBook,
  groupCols,
  groupEntered,
  groupLabel,
  isPublished,
  pubKey,
  sheetOf,
  withColumn,
} from '../../utils/obeBook';

const fmt = (n) => (Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString());

export default function AssessmentScreen({ route, navigation }) {
  const { sheet } = route.params;
  const offering = offeringById(route.params.offeringId);
  const teacher = useTeacher()?.teacher;
  const { sessionsFor } = useAttendance();
  const { book, roster, update } = useBook(offering);
  const def = SHEETS[sheet];
  const cfg = sheetOf(book, sheet);
  const isSec = sheet === 'secA' || sheet === 'secB';
  const [pendingCo, setPendingCo] = useState({}); // CO picked before marks are typed
  const [extraParts, setExtraParts] = useState({}); // sub-questions added to a question
  const [calendarFor, setCalendarFor] = useState(null);

  useLayoutEffect(() => {
    navigation.setOptions({ title: sheet === 'assign' ? 'Assignments & attendance' : sheet === 'lab' ? 'Lab activities' : def.title });
  }, [navigation, def, sheet]);

  const result = useMemo(() => computeBook(book, roster), [book, roster]);
  const calc = result.sheets[sheet];
  const by = teacher?.id;
  const nCo = book.cos.length;

  const setCfg = (fn) =>
    update((b) => (sheet === 'lab' ? { ...b, lab: fn(b.lab) } : { ...b, theory: { ...b.theory, [sheet]: fn(b.theory[sheet]) } }), by);
  const setBook = (fn) => update(fn, by);
  const setColumn = (c, marks, co) => setCfg((x) => ({ ...x, alloc: withColumn(x.alloc, c, marks || 0, co) }));
  const setInfo = (key, patch) => setBook((b) => ({ ...b, info: { ...b.info, [key]: { ...(b.info[key] || {}), ...patch } } }));
  const setPublished = (key, on) => setBook((b) => ({ ...b, published: { ...b.published, [key]: on } }));
  const setLabel = (g, text) =>
    setBook((b) => {
      const list = [...((b.labels && b.labels[sheet]) || [])];
      list[g] = text;
      return { ...b, labels: { ...b.labels, [sheet]: list } };
    });
  const openMarks = (params) => navigation.navigate('MarksEntry', { offeringId: offering.id, sheet, ...params });
  const pickMarks = (m) => (sheet === 'lab' ? (m ? m.act : null) : m);

  const fillFromRegister = (isLabAttn) => {
    const stats = summarizeOffering(offering, sessionsFor(offering.id)).stats;
    if (isLabAttn) {
      setCfg((x) => {
        const marks = { ...x.marks };
        roster.forEach((st) => {
          if (!stats[st.roll] || !stats[st.roll].total) return;
          marks[st.roll] = { act: [], ...(marks[st.roll] || {}), attn: attendanceMark(stats[st.roll].pct, x.attnMax) };
        });
        return { ...x, marks };
      });
    } else {
      setCfg((x) => {
        const max = 30 - (Number(x.total) || 0);
        const attn = { ...x.attn };
        roster.forEach((st) => {
          if (stats[st.roll] && stats[st.roll].total) attn[st.roll] = attendanceMark(stats[st.roll].pct, max);
        });
        return { ...x, attn };
      });
    }
  };

  if (!cfg) {
    return (
      <Screen refresh={false}>
        <Notice kind="info">This course has no {isSec || sheet === 'ct' || sheet === 'assign' ? 'theory' : 'sessional'} part in the curriculum.</Notice>
      </Screen>
    );
  }

  const groups = Array.from({ length: def.groups }, (_, g) => g);
  const secMarked = isSec ? groupEntered(cfg.marks, Array.from({ length: 16 }, (_, c) => c)) : 0;
  const attnMax = sheet === 'assign' ? 30 - (Number(cfg.total) || 0) : 0;
  const attnEntered = sheet === 'assign' ? roster.filter((st) => cfg.attn[st.roll] != null).length : 0;
  const fixedEntered = (k) => roster.filter((st) => cfg.marks[st.roll] && cfg.marks[st.roll][k] != null).length;

  return (
    <Screen refresh={false}>
      {/* ── sheet settings ───────────────────────────────────────────── */}
      {sheet === 'ct' && (
        <Card>
          <View style={s.setRow}>
            <Text style={s.setLabel}>Class-test marks of the course</Text>
            <MarkInput value={cfg.total} max={100} onChange={(v) => setCfg((x) => ({ ...x, total: v || 0 }))} />
          </View>
          <Toggle value={cfg.eqWt} onChange={(v) => setCfg((x) => ({ ...x, eqWt: v }))} label="Equal weight for every class test taken" />
          <Text style={s.hint}>
            {calc.taken} class test{calc.taken === 1 ? '' : 's'} set. Whatever a test is marked out of, it is scaled to its weight, as on the CT sheet.
          </Text>
        </Card>
      )}
      {sheet === 'assign' && (
        <Card>
          <View style={s.setRow}>
            <Text style={s.setLabel}>Assignment marks out of 30 (0 = no assignment)</Text>
            <MarkInput value={cfg.total} max={30} onChange={(v) => setCfg((x) => ({ ...x, total: v || 0 }))} />
          </View>
          <Toggle value={cfg.eqWt} onChange={(v) => setCfg((x) => ({ ...x, eqWt: v }))} label="Equal weight for every assignment" />
          <Text style={s.hint}>Attendance & performance takes the rest: {attnMax} marks.</Text>
        </Card>
      )}
      {sheet === 'lab' && (
        <Card>
          <View style={s.setRow}>
            <Text style={s.setLabel}>CO-mapped activity marks (out of 50)</Text>
            <MarkInput value={cfg.coMapped} max={50} onChange={(v) => setCfg((x) => ({ ...x, coMapped: v || 0 }))} />
          </View>
          {cfg.coMapped < 50 && (
            <View style={s.setRow}>
              <Text style={s.setLabel}>Other activity ({fmt(50 - cfg.coMapped)} marks) is marked out of</Text>
              <MarkInput value={cfg.otherMax} max={200} onChange={(v) => setCfg((x) => ({ ...x, otherMax: v || 0 }))} />
            </View>
          )}
          <Toggle value={cfg.eqWt} onChange={(v) => setCfg((x) => ({ ...x, eqWt: v }))} label="Equal weight for every activity" />
          <Text style={s.hint}>
            Sessional total {fmt(cfg.attnMax + cfg.quizMax + cfg.vivaMax + 50)}: attendance {cfg.attnMax}, quiz {cfg.quizMax}, central viva {cfg.vivaMax}, activities 50.
          </Text>
        </Card>
      )}
      {isSec && (
        <Card>
          <Text style={s.setLabel}>
            {def.title}: four questions of {QUESTION_MARKS} marks, each with up to four parts (a)–(d). Students answer any three.
          </Text>
          <Text style={s.hint}>
            {secMarked} of {roster.length} scripts entered.
          </Text>
          <Button title={`Enter ${sheet === 'secA' ? 'Section A' : 'Section B'} marks`} onPress={() => openMarks({})} style={{ marginTop: 10 }} disabled={!calc.hasAlloc} />
          <View style={{ marginTop: 12 }}>
            <Toggle value={isPublished(book, 'final')} onChange={(v) => setPublished('final', v)} label="Publish term-final marks (both sections) to students" />
          </View>
        </Card>
      )}

      {calc.checks.map((m, i) => (
        <Notice key={i} kind="warn">
          {m}
        </Notice>
      ))}

      {/* ── attendance & performance (Attn_Assign column B) ──────────── */}
      {sheet === 'assign' && (
        <>
          <SectionTitle>Attendance & performance</SectionTitle>
          <Card>
            <View style={s.rowBetween}>
              <Text style={s.groupTitle}>Out of {attnMax}</Text>
              <Pill label={`${attnEntered} / ${roster.length} entered`} />
            </View>
            <Text style={s.hint}>
              "Fill from register" turns each student's attendance % into marks on the department scale (90%+ full … below 60% nothing). You can still change any mark for class performance.
            </Text>
            <View style={s.btnRow}>
              {!offering.archived && <Button small kind="secondary" title="Fill from register" onPress={() => fillFromRegister(false)} style={s.btnL} />}
              <Button small title="Enter marks" onPress={() => navigation.navigate('MarksEntry', { offeringId: offering.id, sheet: 'attn' })} style={{ flex: 1 }} />
            </View>
            <View style={{ marginTop: 12 }}>
              <Toggle value={isPublished(book, 'attn')} onChange={(v) => setPublished('attn', v)} label="Publish to students" />
            </View>
          </Card>
          <SectionTitle>Assignments</SectionTitle>
        </>
      )}

      {/* ── fixed lab components ─────────────────────────────────────── */}
      {sheet === 'lab' && (
        <>
          <SectionTitle>Attendance, quiz and viva</SectionTitle>
          <Card style={{ paddingVertical: 4 }}>
            {[
              ['attn', 'Attendance', 'attnMax'],
              ['quiz', 'Lab quiz', 'quizMax'],
              ['viva', 'Central viva', 'vivaMax'],
              ...(cfg.coMapped < 50 ? [['other', 'Other activity', 'otherMax']] : []),
            ].map(([k, label, maxKey], i, arr) => (
              <View key={k} style={[s.fixedRow, i === arr.length - 1 && { borderBottomWidth: 0 }]}>
                <View style={s.rowBetween}>
                  <Text style={s.groupTitle}>{label}</Text>
                  <View style={s.rowCenter}>
                    <Text style={s.small}>out of </Text>
                    <MarkInput value={cfg[maxKey]} max={200} onChange={(v) => setCfg((x) => ({ ...x, [maxKey]: v || 0 }))} width={48} />
                  </View>
                </View>
                <Text style={s.hint}>
                  {fixedEntered(k)} / {roster.length} entered
                </Text>
                <View style={s.btnRow}>
                  {k === 'attn' && !offering.archived && <Button small kind="secondary" title="Fill from register" onPress={() => fillFromRegister(true)} style={s.btnL} />}
                  <Button small title="Enter marks" onPress={() => navigation.navigate('MarksEntry', { offeringId: offering.id, sheet: 'labFixed', field: k })} style={{ flex: 1 }} />
                </View>
                <View style={{ marginTop: 10 }}>
                  <Toggle value={isPublished(book, `lab:${k}`)} onChange={(v) => setPublished(`lab:${k}`, v)} label="Publish to students" />
                </View>
              </View>
            ))}
          </Card>
          <SectionTitle>Activities mapped to COs</SectionTitle>
        </>
      )}

      {/* ── groups: CT 1-3 / Assignment 1-3 / Question 1-4 / Activity 1-5 ─ */}
      {groups.map((g) => {
        const cols = groupCols(sheet, g);
        const used = cols.filter((c) => colInfo(cfg.alloc, c).max > 0);
        const lastUsed = cols.reduce((mx, c, i) => (colInfo(cfg.alloc, c).max > 0 ? i : mx), -1);
        const shown = isSec ? cols.slice(0, Math.max(1, lastUsed + 1, extraParts[g] || 0)) : cols;
        const total = used.reduce((sum, c) => sum + colInfo(cfg.alloc, c).max, 0);
        const entered = groupEntered(cfg.marks, cols, pickMarks);
        const key = pubKey(sheet, g);
        const info = (book.info && book.info[key]) || {};
        const weight = !isSec ? calc.weight[g] : null;
        return (
          <Card key={g}>
            <View style={s.rowBetween}>
              {sheet === 'lab' ? (
                <Input value={groupLabel(book, sheet, g)} onChangeText={(t) => setLabel(g, t)} style={s.nameInput} placeholder={def.group(g)} />
              ) : (
                <Text style={s.groupTitle}>{groupLabel(book, sheet, g)}</Text>
              )}
              {total > 0 ? (
                <Pill
                  label={isSec ? `${fmt(total)} / ${QUESTION_MARKS}` : entered ? `${entered} / ${roster.length} marked` : 'Not marked yet'}
                  color={isSec ? (total === QUESTION_MARKS ? C.green : C.red) : entered ? C.green : C.muted}
                  soft={isSec ? (total === QUESTION_MARKS ? C.greenSoft : C.redSoft) : entered ? C.greenSoft : C.slateSoft}
                />
              ) : (
                <Pill label="Not set" />
              )}
            </View>

            {!isSec && sheet !== 'lab' && (
              <>
                <Input value={info.topic || ''} onChangeText={(t) => setInfo(key, { topic: t })} placeholder="Topic / syllabus (shown to students)" style={{ marginTop: 10 }} />
                <TouchableOpacity style={s.dateRow} onPress={() => setCalendarFor(calendarFor === g ? null : g)}>
                  <Text style={s.small}>Date: </Text>
                  <Text style={s.dateText}>{info.date ? formatShort(info.date) : 'not set'}</Text>
                  <Text style={s.link}>{calendarFor === g ? 'Done' : 'Change'}</Text>
                </TouchableOpacity>
                {calendarFor === g && <MiniCalendar value={info.date} onChange={(d) => { setInfo(key, { date: d }); setCalendarFor(null); }} />}
              </>
            )}

            <View style={s.qHead}>
              <Text style={[s.qHeadText, { width: 46 }]}>{isSec ? 'Part' : 'Q.'}</Text>
              <Text style={[s.qHeadText, { width: 62 }]}>Marks</Text>
              <Text style={s.qHeadText}>Course outcome</Text>
            </View>
            {shown.map((c) => {
              const { max, co } = colInfo(cfg.alloc, c);
              const picked = max > 0 ? co : pendingCo[c] ?? -1;
              return (
                <View key={c} style={s.qRow}>
                  <Text style={s.qLabel}>{def.col(c)}</Text>
                  <View style={{ width: 62 }}>
                    <MarkInput value={max || null} max={isSec ? QUESTION_MARKS : 100} onChange={(v) => setColumn(c, v, picked >= 0 ? picked : 0)} />
                  </View>
                  <View style={s.coRow}>
                    {Array.from({ length: nCo }, (_, i) => (
                      <TouchableOpacity
                        key={i}
                        style={[s.co, picked === i && s.coOn]}
                        onPress={() => (max > 0 ? setColumn(c, max, i) : setPendingCo((p) => ({ ...p, [c]: i })))}
                      >
                        <Text style={[s.coText, picked === i && { color: '#fff' }]}>CO{i + 1}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              );
            })}
            {isSec && shown.length < def.per && (
              <TouchableOpacity onPress={() => setExtraParts((p) => ({ ...p, [g]: shown.length + 1 }))} style={{ paddingVertical: 6 }}>
                <Text style={s.link}>+ Add sub-question</Text>
              </TouchableOpacity>
            )}

            {!isSec && (
              <>
                <View style={s.footRow}>
                  <Text style={s.small}>
                    Marked out of {fmt(total)}
                    {total > 0 ? ` · counts ${fmt(weight)} of ${fmt(sheet === 'lab' ? cfg.coMapped : cfg.total)}` : ''}
                  </Text>
                  {!cfg.eqWt && (
                    <View style={s.rowCenter}>
                      <Text style={s.small}>weight </Text>
                      <MarkInput
                        value={cfg.manualWt[g]}
                        max={100}
                        width={48}
                        onChange={(v) => setCfg((x) => ({ ...x, manualWt: x.manualWt.map((w, i) => (i === g ? v || 0 : w)) }))}
                      />
                    </View>
                  )}
                </View>
                <View style={s.btnRow}>
                  <Button small title={entered ? 'Edit marks' : 'Enter marks'} onPress={() => openMarks({ g })} disabled={!total} style={{ flex: 1 }} />
                </View>
                {total > 0 && (
                  <View style={{ marginTop: 10 }}>
                    <Toggle value={isPublished(book, key)} onChange={(v) => setPublished(key, v)} label="Publish to students" />
                  </View>
                )}
              </>
            )}
          </Card>
        );
      })}
    </Screen>
  );
}

const s = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowCenter: { flexDirection: 'row', alignItems: 'center' },
  setRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  setLabel: { fontSize: 14, color: C.ink, flex: 1, marginRight: 10, lineHeight: 20 },
  hint: { fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 17 },
  small: { fontSize: 12, color: C.muted },
  groupTitle: { fontSize: 15, fontWeight: '700', color: C.ink },
  nameInput: { flex: 1, marginRight: 10, paddingVertical: 6, fontWeight: '700' },
  dateRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  dateText: { fontSize: 13, color: C.ink, fontWeight: '600', flex: 1 },
  link: { fontSize: 13, color: C.blue, fontWeight: '700' },
  qHead: { flexDirection: 'row', marginTop: 10, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: C.line },
  qHeadText: { fontSize: 11, fontWeight: '700', color: C.muted },
  qRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.line },
  qLabel: { width: 46, fontSize: 13, fontWeight: '700', color: C.ink },
  coRow: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  co: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 6, borderWidth: 1, borderColor: C.lineStrong, marginRight: 4, marginVertical: 2 },
  coOn: { backgroundColor: C.blue, borderColor: C.blue },
  coText: { fontSize: 11, fontWeight: '700', color: C.text },
  footRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10 },
  btnRow: { flexDirection: 'row', marginTop: 10 },
  btnL: { flex: 1, marginRight: 8 },
  fixedRow: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
});
