// DesktopMarksScreen — "Marks Entry" in the desktop teacher portal (web, wide
// window). Left: the teacher's courses. Right: the chosen course's
// marks-entry sheets as tabs and the chosen sheet as a spreadsheet
// (components/desktop/marks/MarksGrid.js).
//
// Route params are the phone marks screen's (MarksEntry):
//   { offeringId, sheet: 'ct' | 'assign' | 'lab', g }   one test / activity
//   { offeringId, sheet: 'attn' }                       attendance & performance
//   { offeringId, sheet: 'secA' | 'secB' }               term-final section
//   { offeringId, sheet: 'labFixed', field }             lab attendance / quiz / viva / other
// and on the desktop the MarksEntry route itself opens this screen.
//
// Same data and the same saving as the phone: the columns, reading and
// writing come from utils/marks/describe.js; edits are kept on the screen
// until Save (or leaving the sheet), then go into the course book with
// useBook().update → DepartmentContext.updateBook, which sends only what
// changed to the server (utils/bookSync.js). Nothing is calculated here
// except the counted term-final total, which comes from utils/obe.js.
//
// Excel: "Download Excel" fills the department's CO-PO workbook
// (utils/workbook.js exportWorkbook, as the phone does) and downloads it;
// "Import Excel" reads one back and shows ImportPreview (utils/marks/
// importPlan.js) before anything changes; Ctrl+V in the grid pastes a block
// copied from Excel (utils/marks/paste.js).
import React, { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, Platform } from 'react-native';
import { TeacherContext, useAttendance } from '../../../context/AttendanceContext';
import { useBook, useDepartment } from '../../../context/DepartmentContext';
import { Button, Chip, Notice, Toggle, TypeBadge } from '../../../components/ui';
import { examPartLock } from '../../../utils/marks/examPart';
import MarksGrid, { fmtMark } from '../../../components/desktop/marks/MarksGrid';
import { ATTENDANCE_RULES, batchById, groupsFor } from '../../../data/attendanceData';
import { inGroup, shortGroup, summarizeOffering } from '../../../utils/attendance';
import { QUESTIONS_TO_ANSWER, QUESTION_MARKS, sectionRow, sectionSheet } from '../../../utils/obe';
import { SHEETS, groupCols, groupEntered, groupLabel, groupTotal, sheetOf } from '../../../utils/obeBook';
import { describe } from '../../../utils/marks/describe';
import { parseTable, planPaste } from '../../../utils/marks/paste';
import { planImport } from '../../../utils/marks/importPlan';
import { exportWorkbook, importWorkbook } from '../../../utils/workbook';
import { pickXlsx, saveAndShare } from '../../../utils/files';
import ImportPreview from '../../../components/desktop/marks/ImportPreview';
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

const keyOf = (params) => [params.sheet, params.g == null ? '' : params.g, params.field || ''].join(':');
const cellKey = (roll, id) => `${roll}|${id}`;
const timeOf = (iso) => (iso ? String(iso).slice(11, 16) : '');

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

// ─── One sheet of one course ──────────────────────────────────────────────
const PASTE_CONFIRM_OVER = 40; // cells; a bigger paste asks first

function SheetEditor({ offering, params, teacherId, onSetup, onDirty, pendingRef }) {
  const { book, roster, update, status } = useBook(offering);
  const { online, registerEditor } = useDepartment();
  const { sessionsFor } = useAttendance();
  const d = useMemo(() => describe(book, params), [book, params]);

  const columns = useMemo(() => d.blocks.flatMap((b, bi) => b.cols.map((col) => ({ ...col, block: bi }))), [d]);
  const blocks = d.isSec ? d.blocks.map((b) => ({ title: `${b.title} · ${fmtMark(b.cols.reduce((x, col) => x + col.max, 0))}` })) : null;

  const [changes, setChanges] = useState({}); // roll → { colId: value }   typed, not saved yet
  const [savedCells, setSavedCells] = useState({}); // cellKey → true      saved in this visit
  const [failedCells, setFailedCells] = useState({}); // cellKey → true     refused by the server
  const [failure, setFailure] = useState(null);
  const [message, setMessage] = useState(null);
  const [group, setGroup] = useState('ALL');
  const [query, setQuery] = useState('');
  const [showBarred, setShowBarred] = useState(false);
  const [pasteAsk, setPasteAsk] = useState(null); // a big paste waiting for OK
  const sent = useRef(null); // the changes handed to the book, until the save is confirmed

  // ── values ─────────────────────────────────────────────────────────
  const valueOf = useCallback((roll, id) => {
    const ch = changes[roll];
    if (ch && Object.prototype.hasOwnProperty.call(ch, id)) return ch[id];
    const row = d.read(book, roll);
    return row[id] ?? null;
  }, [changes, d, book]);
  const stateOf = useCallback((roll, id) => {
    const ch = changes[roll];
    if (ch && Object.prototype.hasOwnProperty.call(ch, id)) return failedCells[cellKey(roll, id)] ? 'failed' : 'pending';
    return savedCells[cellKey(roll, id)] ? 'saved' : null;
  }, [changes, savedCells, failedCells]);

  const lock = examPartLock(offering, params.sheet, teacherId);
  const onCommit = useCallback((roll, id, v) => {
    if (lock) {
      setMessage(lock);
      return;
    }
    const stored = d.read(book, roll)[id] ?? null;
    setChanges((prev) => {
      const row = { ...(prev[roll] || {}) };
      if (v === stored) delete row[id]; // typed back to what is saved
      else row[id] = v;
      const next = { ...prev };
      if (Object.keys(row).length) next[roll] = row;
      else delete next[roll];
      return next;
    });
    setSavedCells((m) => (m[cellKey(roll, id)] ? { ...m, [cellKey(roll, id)]: false } : m));
  }, [d, book, lock]);

  // ── saving: the phone screen's commit, plus progress ─────────────────
  const latest = useRef({});
  latest.current = { changes, d, update, by: teacherId };
  const commit = useCallback(() => {
    const { changes: ch, d: desc, update: up, by } = latest.current;
    if (!Object.keys(ch).length) return false;
    up((b) => desc.write(b, ch), by);
    sent.current = ch;
    latest.current.changes = {};
    setChanges({});
    setFailure(null);
    return true;
  }, []);
  useEffect(() => () => { commit(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // Signing out hands the typed marks to the book first (useSignOut).
  useEffect(() => registerEditor(commit), [registerEditor, commit]);

  // When the book's save finishes: mark the cells saved, or give a refused
  // save back to the grid (red) so nothing is dropped silently.
  useEffect(() => {
    if (!sent.current || !status) return;
    const keys = {};
    Object.keys(sent.current).forEach((roll) => Object.keys(sent.current[roll]).forEach((id) => { keys[cellKey(roll, id)] = true; }));
    if (status.state === 'saved') {
      setSavedCells((m) => ({ ...m, ...keys }));
      setFailedCells({});
      sent.current = null;
    } else if (status.state === 'failed') {
      const back = sent.current;
      sent.current = null;
      setChanges((prev) => {
        const next = { ...back };
        Object.keys(prev).forEach((roll) => { next[roll] = { ...(next[roll] || {}), ...prev[roll] }; });
        return next;
      });
      setFailedCells(keys);
      setFailure(status.message || 'The server refused the change.');
    }
  }, [status]);

  // A browser refresh or tab close doesn't leave the screen: ask first.
  const dirty = Object.keys(changes).length;
  useEffect(() => { if (onDirty) onDirty(dirty); }, [dirty, onDirty]);
  // For the Excel download: the book with the marks typed but not saved yet.
  if (pendingRef) pendingRef.current = (b) => (Object.keys(latest.current.changes).length ? latest.current.d.write(b, latest.current.changes) : b);
  useEffect(() => () => { if (pendingRef) pendingRef.current = null; if (onDirty) onDirty(0); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !dirty) return undefined;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // ── students: the phone screen's roster, groups and eligibility ─────
  const stats = useMemo(() => (d.isSec && !offering.archived ? summarizeOffering(offering, sessionsFor(offering.id)).stats : {}), [d.isSec, offering, sessionsFor]);
  const barred = (roll) => Boolean(stats[roll] && stats[roll].total && stats[roll].pct < ATTENDANCE_RULES.eligiblePct);
  const barredCount = roster.filter((st) => barred(st.roll)).length;
  const q = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      roster
        .filter((st) => inGroup(st, group) && (showBarred || !barred(st.roll)) && (!q || st.roll.includes(q) || st.name.toLowerCase().includes(q) || st.label.includes(q)))
        .map((st) => ({
          roll: st.roll,
          label: st.retake ? st.roll : st.label,
          name: st.retake ? `${st.name} (retake)` : st.name,
          muted: barred(st.roll),
          note: barred(st.roll) ? `Attendance ${stats[st.roll].pct}% · not eligible` : null,
        })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [roster, group, showBarred, q, stats]
  );

  // ── paste from Excel ───────────────────────────────────────────────
  const applyCells = useCallback((cells) => {
    setChanges((prev) => {
      const next = { ...prev };
      cells.forEach(({ roll, id, value }) => {
        const stored = d.read(book, roll)[id] ?? null;
        const row = { ...(next[roll] || {}) };
        if (value === stored) delete row[id];
        else row[id] = value;
        if (Object.keys(row).length) next[roll] = row;
        else delete next[roll];
      });
      return next;
    });
    setSavedCells({});
  }, [d, book]);

  const onPaste = useCallback(({ r, c, text }) => {
    if (lock) {
      setMessage(lock);
      return;
    }
    setPasteAsk(null);
    const table = parseTable(text);
    if (!table.length) return;
    const p = planPaste({ table, startRow: r, startCol: c, rows, columns, valueOf });
    const where = `${rows[r].label} · ${columns[c].label}`;
    const hint = p.looksLikeRolls ? ' It looks like the roll or name column was copied too: copy only the marks.' : '';
    if (p.overflow) {
      setMessage(`The copied block is ${p.overflow.rows} row${p.overflow.rows === 1 ? '' : 's'} × ${p.overflow.cols} column${p.overflow.cols === 1 ? '' : 's'}, but from ${where} there is room for ${p.overflow.fitRows} × ${p.overflow.fitCols}. Nothing was pasted.${hint}`);
      return;
    }
    if (p.errors.length) {
      const list = p.errors.slice(0, 6).map((x) => `${x.who} · ${x.column}: "${x.text}" ${x.reason}`).join('\n');
      setMessage(`${p.errors.length} pasted cell${p.errors.length === 1 ? '' : 's'} can't be used, so nothing was pasted:\n${list}${p.errors.length > 6 ? `\n… and ${p.errors.length - 6} more` : ''}${hint}`);
      return;
    }
    setMessage(null);
    if (p.cells.length > PASTE_CONFIRM_OVER) setPasteAsk({ cells: p.cells, rows: table.length, cols: table[0].length, where, replaced: p.replaced });
    else applyCells(p.cells);
  }, [rows, columns, valueOf, applyCells, lock]);

  // ── totals ─────────────────────────────────────────────────────────
  const secSheet = useMemo(() => (d.isSec ? sectionSheet(sheetOf(book, params.sheet)) : null), [d.isSec, book, params.sheet]);
  const fullMarks = columns.reduce((x, col) => x + col.max, 0);
  const rowOf = (roll) => Array.from({ length: 16 }, (_, c) => valueOf(roll, c));
  let total = null;
  if (d.isSec) {
    total = {
      title: 'Counted',
      sub: `best ${QUESTIONS_TO_ANSWER} · /${QUESTIONS_TO_ANSWER * QUESTION_MARKS}`,
      of: (roll) => {
        const r = sectionRow(secSheet, rowOf(roll));
        if (!r.entered) return { text: '' };
        return { text: r.tooMany ? `${fmtMark(r.raw)} (4 ans.)` : fmtMark(r.raw), warn: r.tooMany };
      },
    };
  } else if (columns.length > 1) {
    total = {
      title: 'Total',
      sub: `/${fmtMark(fullMarks)}`,
      of: (roll) => {
        const vals = columns.map((col) => valueOf(roll, col.id));
        if (vals.every((v) => v == null)) return { text: '' };
        return { text: fmtMark(vals.reduce((x, v) => x + (Number(v) || 0), 0)) };
      },
    };
  }
  const entered = roster.filter((st) => columns.some((col) => valueOf(st.roll, col.id) != null)).length;

  // ── status line ────────────────────────────────────────────────────
  let statusText;
  let statusColor = C.muted;
  if (dirty) {
    statusText = `${dirty} student${dirty === 1 ? '' : 's'} changed · not saved yet`;
    statusColor = C.amber;
  } else if (failure) {
    statusText = 'Not saved';
    statusColor = C.red;
  } else if (status && (status.state === 'pending' || status.state === 'saving')) {
    statusText = 'Saving…';
  } else if (status && status.state === 'retrying') {
    statusText = `${/^Can't reach/.test(status.message || '') ? "Can't reach the server" : 'Server problem'} · trying again`;
    statusColor = C.amber;
  } else if (status && status.state === 'saved') {
    statusText = `${online ? 'All changes saved' : 'Saved on this device'} · ${timeOf(status.at)}`;
    statusColor = C.green;
  } else {
    statusText = 'No unsaved changes';
  }

  if (!columns.length) {
    return (
      <View style={s.pad}>
        <Notice kind="warn">{d.isSec ? 'Map the questions of this section to marks and COs first.' : 'Set the marks and CO of the questions first.'}</Notice>
        <Button title="Set up this sheet" onPress={onSetup} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      </View>
    );
  }

  const groups = groupsFor(offering);
  return (
    <View style={s.editor}>
      <View style={s.toolbar}>
        <View style={s.chips}>
          <Chip label={`All ${roster.length}`} active={group === 'ALL'} onPress={() => setGroup('ALL')} />
          {groups.map((g) => (
            <Chip key={g} label={shortGroup(g)} active={group === g} onPress={() => setGroup(g)} />
          ))}
        </View>
        <TextInput value={query} onChangeText={setQuery} placeholder="Find roll or name" placeholderTextColor={C.faint} style={s.search} />
        <View style={{ flex: 1 }} />
        <Button small kind="secondary" title="Undo changes" disabled={!dirty} onPress={() => { setChanges({}); setFailedCells({}); setFailure(null); setMessage(null); }} style={s.tbBtn} />
        <Button small title="Save marks" disabled={!dirty} onPress={commit} style={s.tbBtn} />
      </View>
      <View style={s.subbar}>
        <Text style={s.subText}>
          {d.isSec ? `Any ${QUESTIONS_TO_ANSWER} of 4 questions` : `Out of ${fmtMark(fullMarks)}`} · {entered} / {roster.length} entered · {rows.length} shown
        </Text>
        <Text style={[s.status, { color: statusColor }]} numberOfLines={1}>{statusText}</Text>
      </View>
      {d.isSec && barredCount > 0 ? (
        <View style={{ marginBottom: 8 }}>
          <Toggle value={showBarred} onChange={setShowBarred} label={`Show ${barredCount} student${barredCount === 1 ? '' : 's'} below ${ATTENDANCE_RULES.eligiblePct}% attendance (not eligible for the term final)`} />
        </View>
      ) : null}
      {failure ? (
        <Notice kind="error" style={{ marginBottom: 8 }}>
          {/session has ended/.test(failure)
            ? `The server didn't take the last save: ${failure} Your marks are kept in red here until you leave this page: use Download Excel to keep a copy before logging in again.`
            : `The server didn't take the last save: ${failure} Your marks are kept in red; check them and press Save marks again.`}
        </Notice>
      ) : null}
      {message ? <Notice kind="warn" style={{ marginBottom: 8 }}>{message}</Notice> : null}
      {pasteAsk ? (
        <View style={s.ask}>
          <Text style={s.askText}>
            Paste {pasteAsk.cells.length} values ({pasteAsk.rows} rows × {pasteAsk.cols} columns) starting at {pasteAsk.where}?
            {pasteAsk.replaced ? ` ${pasteAsk.replaced} existing mark${pasteAsk.replaced === 1 ? '' : 's'} will change.` : ''} They stay unsaved until you press Save marks.
          </Text>
          <Button small kind="secondary" title="Cancel" onPress={() => setPasteAsk(null)} style={s.tbBtn} />
          <Button small title="Paste" onPress={() => { applyCells(pasteAsk.cells); setPasteAsk(null); }} style={s.tbBtn} />
        </View>
      ) : null}
      {lock ? <Notice kind="info" style={{ marginBottom: 8 }}>{lock}</Notice> : null}
      <MarksGrid
        columns={columns}
        blocks={blocks}
        rows={rows}
        valueOf={valueOf}
        stateOf={stateOf}
        onCommit={onCommit}
        total={total}
        onSave={commit}
        onMessage={setMessage}
        onPaste={onPaste}
        emptyText={q ? `No student matches "${query.trim()}".` : 'No students in this group.'}
      />
      <Text style={s.keys}>
        Type a mark to fill the selected cell · Enter / Tab keep it and move · arrows move · Esc cancels · Delete clears · double-click or F2 edits · Ctrl+V pastes from Excel · Ctrl+S saves
      </Text>
    </View>
  );
}

export default function DesktopMarksScreen({ route, navigation }) {
  const { myOfferings, pastOfferings, teacher } = useContext(TeacherContext);
  const { bookFor, rosterFor, ready, updateBook } = useDepartment();
  const params = route.params || {};
  const all = [...myOfferings, ...pastOfferings];
  const selected = all.find((o) => o.id === params.offeringId) || all[0];

  // ── Excel ──────────────────────────────────────────────────────────
  const [dirty, setDirty] = useState(0); // unsaved marks in the open sheet
  const pendingRef = useRef(null);
  const [excel, setExcel] = useState(null); // { kind, text }
  const [busy, setBusy] = useState('');
  const [importing, setImporting] = useState(null); // { name, data } while previewing
  const [keepWhereEmpty, setKeepWhereEmpty] = useState(false);
  const [useFileCopo, setUseFileCopo] = useState(false);
  useEffect(() => { setImporting(null); setExcel(null); }, [selected && selected.id]);

  useLayoutEffect(() => {
    navigation.setOptions({ title: 'Marks Entry' });
  }, [navigation]);

  const book = selected ? bookFor(selected) : null;
  const roster = selected ? rosterFor(selected) : [];
  const targets = useMemo(() => (selected ? marksTargets(book, selected, roster) : []), [book, selected, roster]);
  const ready_ = targets.filter((x) => x.ready);
  const wanted = params.sheet ? keyOf(params) : null;
  const target = (wanted && targets.find((x) => x.ready && keyOf(x.params) === wanted)) || ready_[0] || null;
  const sheetParams = useMemo(() => (target ? { sheet: target.params.sheet, g: target.params.g, field: target.params.field } : null), [target && keyOf(target.params)]); // eslint-disable-line react-hooks/exhaustive-deps
  const part = selected && selected.type === 'theory' ? 'theory' : 'lab';
  const plan = useMemo(
    () => (importing && selected ? planImport({ book, data: importing.data, roster, part, keepWhereEmpty, useFileCopo }) : null),
    [importing, book, roster, part, keepWhereEmpty, useFileCopo, selected]
  );

  if (!ready) {
    return (
      <View style={s.page}>
        <Text style={s.muted}>Loading marks…</Text>
      </View>
    );
  }
  if (!all.length) {
    return (
      <View style={s.page}>
        <Notice kind="info">No courses are assigned to you yet.</Notice>
      </View>
    );
  }

  // Download: the course's whole book in the department workbook, with any
  // marks typed in the open sheet but not saved yet.
  const doExport = async () => {
    setExcel(null);
    setBusy('export');
    try {
      await new Promise((r) => setTimeout(r, 30)); // let the button show "working"
      const b = pendingRef.current ? pendingRef.current(book) : book;
      const bytes = exportWorkbook({ book: b, roster, heading: `${selected.code}: ${b.title} (${selected.batchId}, ${selected.session})` });
      const res = await saveAndShare(bytes, `CO-PO_Attainment_${selected.code}_${selected.batchId}.xlsx`);
      setExcel({ kind: 'ok', text: `${res.message} It is the department workbook with this course filled in (all ${roster.length} students${dirty ? ', including your unsaved marks' : ''}); its own formulas calculate the results when it is opened.` });
    } catch (e) {
      setExcel({ kind: 'error', text: `Couldn't create the workbook: ${e.message || e}` });
    }
    setBusy('');
  };

  const doImport = async () => {
    setExcel(null);
    if (dirty) {
      setExcel({ kind: 'warn', text: `Save or undo the ${dirty} unsaved change${dirty === 1 ? '' : 's'} in this sheet before importing a workbook.` });
      return;
    }
    setBusy('import');
    try {
      const file = await pickXlsx();
      if (file) {
        const data = importWorkbook(file.bytes);
        setKeepWhereEmpty(false);
        setUseFileCopo(false);
        setImporting({ name: file.name, data });
      }
    } catch (e) {
      setExcel({ kind: 'error', text: `Couldn't read that file: ${e.message || e}` });
    }
    setBusy('');
  };

  const applyImport = () => {
    const p = plan;
    const n = p.counts.added + p.counts.changed + p.counts.cleared;
    updateBook(selected, (b) => p.apply(b), teacher && teacher.id);
    setImporting(null);
    setExcel({
      kind: 'ok',
      text: `Imported ${importing.name}: ${n} mark${n === 1 ? '' : 's'} changed${p.setupChanges.length ? ', sheet setup updated' : ''}${p.takeCopo ? ', CO-PO map updated' : ''}. Nothing is published to students until you publish it.`,
    });
  };

  const pickCourse = (o) => navigation.setParams({ offeringId: o.id, sheet: undefined, g: undefined, field: undefined });
  const pickSheet = (x) => navigation.setParams({ offeringId: selected.id, sheet: x.params.sheet, g: x.params.g, field: x.params.field });
  const go = (name, p) => navigation.navigate(name, { offeringId: selected.id, ...p });
  const notSetUp = targets.filter((x) => !x.ready);

  return (
    <View style={s.split}>
      <ScrollView style={s.list} contentContainerStyle={s.listPad}>
        <Text style={s.listHead}>This term</Text>
        {myOfferings.map((o) => (
          <CourseItem key={o.id} o={o} students={rosterFor(o).length} active={o.id === selected.id} onPress={() => pickCourse(o)} />
        ))}
        {pastOfferings.length > 0 && <Text style={[s.listHead, { marginTop: 18 }]}>Earlier terms</Text>}
        {pastOfferings.map((o) => (
          <CourseItem key={o.id} o={o} students={rosterFor(o).length} active={o.id === selected.id} onPress={() => pickCourse(o)} />
        ))}
      </ScrollView>

      <View style={s.main}>
        <View style={s.head}>
          <View style={s.headInfo}>
            <View style={s.courseTop}>
              <Text style={s.headCode}>{selected.code}</Text>
              <TypeBadge type={selected.type} />
              {selected.archived ? <Text style={s.archived}>Earlier term</Text> : null}
            </View>
            <Text style={s.meta}>{selected.title} · {courseLine(selected)} · {roster.length} students</Text>
          </View>
          <Button small kind="secondary" title="Download Excel" loading={busy === 'export'} disabled={Boolean(busy) || Boolean(importing)} onPress={doExport} style={s.headBtn} />
          <Button small kind="secondary" title="Import Excel" loading={busy === 'import'} disabled={Boolean(busy) || Boolean(importing)} onPress={doImport} style={s.headBtn} />
          {target ? <Button small kind="secondary" title="Set up this sheet" onPress={() => go('Assessment', target.setup)} style={s.headBtn} /> : null}
          <Button small kind="secondary" title="Course page" onPress={() => go('CourseHome')} style={s.headBtn} />
          <Button small kind="secondary" title="Attainment" onPress={() => go('Attainment')} style={s.headBtn} />
        </View>

        {excel ? <Notice kind={excel.kind} style={{ marginBottom: 10 }}>{excel.text}</Notice> : null}

        {importing && plan ? (
          <ImportPreview
            fileName={importing.name}
            plan={plan}
            course={`${selected.code} (${selected.batchId})`}
            keepWhereEmpty={keepWhereEmpty}
            onKeepWhereEmpty={setKeepWhereEmpty}
            useFileCopo={useFileCopo}
            onUseFileCopo={setUseFileCopo}
            onCancel={() => { setImporting(null); setExcel({ kind: 'info', text: 'Import cancelled. Nothing was changed.' }); }}
            onApply={applyImport}
          />
        ) : (
        <>
        <View style={s.tabs}>
          {ready_.map((x) => {
            const on = target && keyOf(x.params) === keyOf(target.params);
            return (
              <Pressable key={x.key} onPress={() => pickSheet(x)} style={({ hovered }) => [s.tab, on && s.tabOn, hovered && !on && s.tabHover]}>
                <Text style={[s.tabText, on && s.tabTextOn]}>{x.label}</Text>
                <Text style={[s.tabSub, on && { color: C.blue }]}>{x.entered}/{x.total}</Text>
              </Pressable>
            );
          })}
          {notSetUp.map((x) => (
            <Pressable key={x.key} onPress={() => go('Assessment', x.setup)} style={({ hovered }) => [s.tab, s.tabSetup, hovered && s.tabHover]}>
              <Text style={s.tabSetupText}>+ {x.group}: set up</Text>
            </Pressable>
          ))}
        </View>

        {target && sheetParams ? (
          <SheetEditor
            key={`${selected.id}|${keyOf(sheetParams)}`}
            offering={selected}
            params={sheetParams}
            teacherId={teacher && teacher.id}
            onSetup={() => go('Assessment', target.setup)}
            onDirty={setDirty}
            pendingRef={pendingRef}
          />
        ) : (
          <View style={s.pad}>
            <Notice kind="info">
              {targets.length ? 'No marks-entry sheet of this course is set up yet.' : `This course has no ${selected.type === 'theory' ? 'theory' : 'sessional'} part in the curriculum.`}
            </Notice>
          </View>
        )}
        </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, padding: 28, backgroundColor: C.bg },
  pad: { padding: 4 },
  muted: { color: C.faint },
  split: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  list: { width: 280, flexGrow: 0, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: C.card },
  listPad: { padding: 14 },
  listHead: { fontSize: 12, fontWeight: '700', color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, marginLeft: 4 },
  course: { padding: 12, borderRadius: 10, borderWidth: 1, borderColor: 'transparent', marginBottom: 6 },
  courseHover: { backgroundColor: C.bg },
  courseActive: { backgroundColor: C.blueFaint, borderColor: C.blueLine },
  courseTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: { fontSize: 15, fontWeight: '800', color: C.ink },
  courseTitle: { fontSize: 13, color: C.text, marginTop: 4 },
  meta: { fontSize: 12, color: C.muted, marginTop: 4 },
  main: { flex: 1, padding: 20, paddingBottom: 12, minWidth: 0 },
  // The buttons wrap under the course name when the window is narrow (1024 px).
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginBottom: 8 },
  headInfo: { flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 240, marginBottom: 4 },
  headCode: { fontSize: 20, fontWeight: '800', color: C.ink },
  archived: { fontSize: 12, color: C.amber, fontWeight: '700' },
  headBtn: { marginLeft: 8, marginBottom: 4 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  tab: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  tabOn: { borderColor: C.blue, backgroundColor: C.blueFaint },
  tabHover: { borderColor: C.lineStrong },
  tabText: { fontSize: 13, fontWeight: '700', color: C.ink },
  tabTextOn: { color: C.blue },
  tabSub: { fontSize: 11, color: C.muted, marginLeft: 8 },
  tabSetup: { borderStyle: 'dashed', backgroundColor: 'transparent' },
  tabSetupText: { fontSize: 12, color: C.muted, fontWeight: '600' },
  editor: { flex: 1, minHeight: 0 },
  toolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 6, marginBottom: 6 },
  chips: { flexDirection: 'row', alignItems: 'center' },
  search: { height: 34, width: 200, borderWidth: 1, borderColor: C.line, borderRadius: 8, paddingHorizontal: 10, backgroundColor: C.card, color: C.ink, fontSize: 13, marginLeft: 6 },
  status: { fontSize: 13, fontWeight: '700', marginLeft: 12, flexShrink: 1, textAlign: 'right' },
  tbBtn: { marginLeft: 8 },
  subbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8, minHeight: 28 },
  subText: { fontSize: 12, color: C.muted },
  keys: { fontSize: 11, color: C.faint, marginTop: 6 },
  ask: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.amberFaint, borderWidth: 1, borderColor: C.amberSoft, borderRadius: 10, padding: 10, marginBottom: 8 },
  askText: { flex: 1, fontSize: 13, color: C.ink },
});
