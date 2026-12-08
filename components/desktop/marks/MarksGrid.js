// MarksGrid — a spreadsheet-style marks table for the desktop (web) portal.
//
// It only draws and edits; what the columns are, where values come from and
// where they go is decided by the screen (DesktopMarksScreen, through
// utils/marks/describe.js). One student per row; roll and name stay on the
// left and the column headers stay on top while the table scrolls.
//
// Mouse:     click a cell to select it, double-click to edit.
// Keyboard (only while the grid has focus):
//   arrows        move                      Tab / Shift+Tab   next / previous cell
//   Enter         move down (Shift: up)     F2                edit the cell
//   0-9 . ,       start typing a new mark   Delete/Backspace  clear the cell
//   while editing: Enter / Tab / ↑ ↓ keep the mark and move, Esc cancels
//   Ctrl/Cmd+S    save (onSave)
//   Ctrl/Cmd+V    paste a block copied from Excel, starting at the selected
//                 cell (onPaste decides what happens; see utils/marks/paste.js)
// A typed mark follows MarkInput's rules (components/ui.js): empty = not
// entered (never 0), no negatives, nothing above the column's maximum.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { MARK_MAX_LENGTH, cleanMarkText, readMark } from '../../ui';
import { C } from '../../../theme';

const ROW_H = 36;
const ROLL_W = 92;
const NAME_W = 210;
const COL_W = 80;
const TOTAL_W = 104;

export const fmtMark = (n) => (n == null ? '' : Number.isInteger(n) ? String(n) : (Math.round(n * 100) / 100).toString());

/**
 * columns: [{ id, label, max, co, block }]   (co: CO index or -1; block: index into blocks)
 * blocks:  [{ title }] or null               (a header row above the columns, e.g. "Question 1")
 * rows:    [{ roll, label, name, note, muted }]
 * valueOf(roll, colId) → number | null
 * stateOf(roll, colId) → 'pending' | 'saved' | 'failed' | null
 * onCommit(roll, colId, value)                a cell's new value (null = cleared)
 * total:   { title, of(roll) → { text, warn } } or null
 * onSave(), onMessage(text|null)              Ctrl+S; validation messages
 * onPaste({ r, c, text })                     pasted text and the selected cell
 */
export default function MarksGrid({ columns, blocks, rows, valueOf, stateOf, onCommit, total, onSave, onMessage, onPaste, emptyText }) {
  const [active, setActive] = useState({ r: 0, c: 0 });
  const [edit, setEdit] = useState(null); // { text } while a cell is being edited
  const boxRef = useRef(null);
  const inputRef = useRef(null);
  const nRows = rows.length;
  const nCols = columns.length;

  // Keep the active cell inside the table when rows or columns change.
  const at = { r: Math.min(active.r, Math.max(0, nRows - 1)), c: Math.min(active.c, Math.max(0, nCols - 1)) };

  const latest = useRef({});
  latest.current = { at, edit, rows, columns, valueOf, onCommit, onSave, onMessage, onPaste };

  const focusGrid = () => {
    const el = boxRef.current;
    if (el && el.focus) el.focus({ preventScroll: true });
  };

  // ── editing ─────────────────────────────────────────────────────────
  const startEdit = useCallback((text) => {
    const L = latest.current;
    if (!L.rows.length || !L.columns.length) return;
    const cur = L.valueOf(L.rows[L.at.r].roll, L.columns[L.at.c].id);
    setEdit({ text: text != null ? text : fmtMark(cur) });
    L.onMessage && L.onMessage(null);
  }, []);

  // → true when the edit was kept (or there was none), false when refused.
  const commitEdit = useCallback(() => {
    const L = latest.current;
    if (!L.edit) return true;
    const row = L.rows[L.at.r];
    const col = L.columns[L.at.c];
    const m = readMark(L.edit.text, col.max);
    if (!m.ok) {
      L.onMessage && L.onMessage(`${row.label} · ${col.label}: enter a mark from 0 to ${fmtMark(col.max)}, or leave it empty.`);
      return false;
    }
    if (m.value !== L.valueOf(row.roll, col.id)) L.onCommit(row.roll, col.id, m.value);
    latest.current.edit = null;
    setEdit(null);
    L.onMessage && L.onMessage(null);
    return true;
  }, []);

  const cancelEdit = useCallback(() => {
    latest.current.edit = null;
    setEdit(null);
    latest.current.onMessage && latest.current.onMessage(null);
    focusGrid();
  }, []);

  // ── moving ──────────────────────────────────────────────────────────
  const moveTo = useCallback((r, c) => {
    const L = latest.current;
    setActive({ r: Math.max(0, Math.min(L.rows.length - 1, r)), c: Math.max(0, Math.min(L.columns.length - 1, c)) });
  }, []);

  // Tab order: left to right, then the next row. → false at either end.
  const tabMove = useCallback((dir) => {
    const L = latest.current;
    const i = L.at.r * L.columns.length + L.at.c + dir;
    if (i < 0 || i >= L.rows.length * L.columns.length) return false;
    setActive({ r: Math.floor(i / L.columns.length), c: i % L.columns.length });
    return true;
  }, []);

  // ── keyboard (DOM listener on the grid box; web only) ───────────────
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !el.addEventListener) return undefined;
    const onKey = (e) => {
      const L = latest.current;
      if (!L.rows.length || !L.columns.length) return;
      const { r, c } = L.at;
      if (e.ctrlKey || e.metaKey) {
        if (e.key === 's' || e.key === 'S') {
          e.preventDefault();
          if (commitEdit()) L.onSave && L.onSave();
        }
        return; // everything else (Ctrl+A, Ctrl+C …) stays the browser's
      }
      if (e.altKey) return;
      if (L.edit) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (commitEdit()) { moveTo(r + (e.shiftKey ? -1 : 1), c); focusGrid(); }
        } else if (e.key === 'Tab') {
          e.preventDefault();
          if (commitEdit()) { tabMove(e.shiftKey ? -1 : 1); focusGrid(); }
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          if (commitEdit()) { moveTo(r + (e.key === 'ArrowUp' ? -1 : 1), c); focusGrid(); }
        } else if (e.key === 'Escape') {
          e.preventDefault();
          cancelEdit();
        }
        return; // ← → and typing work inside the box as usual
      }
      switch (e.key) {
        case 'ArrowUp': e.preventDefault(); moveTo(r - 1, c); break;
        case 'ArrowDown': e.preventDefault(); moveTo(r + 1, c); break;
        case 'ArrowLeft': e.preventDefault(); moveTo(r, c - 1); break;
        case 'ArrowRight': e.preventDefault(); moveTo(r, c + 1); break;
        case 'Enter': e.preventDefault(); moveTo(r + (e.shiftKey ? -1 : 1), c); break;
        case 'Tab': if (tabMove(e.shiftKey ? -1 : 1)) e.preventDefault(); break; // at the ends Tab leaves the grid
        case 'F2': e.preventDefault(); startEdit(null); break;
        case 'Delete':
        case 'Backspace': {
          e.preventDefault();
          const row = L.rows[r];
          const col = L.columns[c];
          if (L.valueOf(row.roll, col.id) != null) L.onCommit(row.roll, col.id, null);
          break;
        }
        default:
          if (/^[0-9.,]$/.test(e.key)) {
            e.preventDefault();
            startEdit(cleanMarkText(e.key));
          }
      }
    };
    el.addEventListener('keydown', onKey);
    return () => el.removeEventListener('keydown', onKey);
  }, [commitEdit, cancelEdit, moveTo, tabMove, startEdit]);

  // ── paste (while a cell is being edited, the box takes it as usual) ──
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !el.addEventListener) return undefined;
    const onPasteEvt = (e) => {
      const L = latest.current;
      if (L.edit || !L.onPaste || !L.rows.length || !L.columns.length) return;
      const text = e.clipboardData ? e.clipboardData.getData('text/plain') : '';
      e.preventDefault();
      L.onPaste({ r: L.at.r, c: L.at.c, text });
    };
    el.addEventListener('paste', onPasteEvt);
    return () => el.removeEventListener('paste', onPasteEvt);
  }, []);

  // ── mouse (one listener for every cell, via data-cell) ──────────────
  useEffect(() => {
    const el = boxRef.current;
    if (!el || !el.addEventListener) return undefined;
    const cellOf = (e) => {
      const t = e.target && e.target.closest ? e.target.closest('[data-cell]') : null;
      if (!t) return null;
      const [r, c] = t.getAttribute('data-cell').split(':').map(Number);
      return { r, c };
    };
    const onDown = (e) => {
      const p = cellOf(e);
      if (!p) return;
      const L = latest.current;
      if (L.edit && (p.r !== L.at.r || p.c !== L.at.c)) {
        if (!commitEdit()) cancelEdit(); // a refused mark is dropped when you click away
      }
      if (!latest.current.edit) {
        e.preventDefault();
        setActive(p);
        focusGrid();
      }
    };
    const onDbl = (e) => {
      const p = cellOf(e);
      if (!p) return;
      setActive(p);
      latest.current.at = p;
      startEdit(null);
    };
    el.addEventListener('mousedown', onDown);
    el.addEventListener('dblclick', onDbl);
    return () => {
      el.removeEventListener('mousedown', onDown);
      el.removeEventListener('dblclick', onDbl);
    };
  }, [commitEdit, cancelEdit, startEdit]);

  // Bring the active cell into view (below the sticky header, right of the
  // sticky roll/name columns).
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || !box.querySelector) return;
    const cell = box.querySelector(`[data-cell="${at.r}:${at.c}"]`);
    if (!cell) return;
    const head = blocks ? ROW_H * 2 + 6 : ROW_H + 18;
    const top = cell.offsetTop;
    const left = cell.offsetLeft;
    if (top - head < box.scrollTop) box.scrollTop = top - head;
    else if (top + ROW_H > box.scrollTop + box.clientHeight) box.scrollTop = top + ROW_H - box.clientHeight;
    if (left - ROLL_W - NAME_W < box.scrollLeft) box.scrollLeft = left - ROLL_W - NAME_W;
    else if (left + COL_W > box.scrollLeft + box.clientWidth) box.scrollLeft = left + COL_W - box.clientWidth;
  }, [at.r, at.c, blocks]);

  // Put the caret in the editor when a cell starts being edited.
  useEffect(() => {
    if (edit && inputRef.current && inputRef.current.focus) inputRef.current.focus();
  }, [edit != null]); // eslint-disable-line react-hooks/exhaustive-deps

  const width = ROLL_W + NAME_W + nCols * COL_W + (total ? TOTAL_W : 0);

  // Header: optional block row ("Question 1") + the column row.
  const blockRow = blocks ? (
    <View style={[s.tr, s.headRow, { width }]}>
      <View style={[s.hCell, s.stickRoll, s.headBg, { width: ROLL_W + NAME_W }]} />
      {blocks.map((b, bi) => {
        const span = columns.filter((col) => col.block === bi).length;
        if (!span) return null;
        return (
          <View key={bi} style={[s.hCell, s.blockCell, { width: span * COL_W }]}>
            <Text style={s.blockText} numberOfLines={1}>{b.title}</Text>
          </View>
        );
      })}
      {total ? <View style={[s.hCell, { width: TOTAL_W }]} /> : null}
    </View>
  ) : null;

  const colRow = (
    <View style={[s.tr, s.headRow, { width }]}>
      <View style={[s.hCell, s.stickRoll, s.headBg, { width: ROLL_W }]}>
        <Text style={s.hText}>Roll</Text>
      </View>
      <View style={[s.hCell, s.stickName, s.headBg, { width: NAME_W }]}>
        <Text style={s.hText}>Student</Text>
      </View>
      {columns.map((col, ci) => (
        <View key={col.id} style={[s.hCell, s.colHead, at.c === ci && s.colHeadActive, { width: COL_W }]}>
          <Text style={s.hText} numberOfLines={1}>{col.label}</Text>
          <Text style={s.hSub} numberOfLines={1}>
            /{fmtMark(col.max)}
            {col.co != null && col.co >= 0 ? ` · CO${col.co + 1}` : ''}
          </Text>
        </View>
      ))}
      {total ? (
        <View style={[s.hCell, s.colHead, { width: TOTAL_W }]}>
          <Text style={s.hText} numberOfLines={1}>{total.title}</Text>
          {total.sub ? <Text style={s.hSub} numberOfLines={1}>{total.sub}</Text> : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View ref={boxRef} focusable accessibilityRole="grid" accessibilityLabel="Marks" style={s.box}>
      <View style={[s.head, { width }]}>
        {blockRow}
        {colRow}
      </View>
      {nRows === 0 ? (
        <View style={[s.empty, { width: Math.max(width, 400) }]}>
          <Text style={s.emptyText}>{emptyText || 'No students to show.'}</Text>
        </View>
      ) : (
        rows.map((row, ri) => {
          const activeRow = ri === at.r;
          const t = total ? total.of(row.roll) : null;
          return (
            <View key={row.roll} style={[s.tr, { width }, ri % 2 === 1 && s.zebra]}>
              <View style={[s.cell, s.stickRoll, s.idBg, ri % 2 === 1 && s.zebraId, activeRow && s.idActive, { width: ROLL_W }]}>
                <Text style={[s.roll, row.muted && s.muted]}>{row.label}</Text>
              </View>
              <View style={[s.cell, s.stickName, s.idBg, ri % 2 === 1 && s.zebraId, activeRow && s.idActive, { width: NAME_W }]}>
                <Text style={[s.name, row.muted && s.muted]} numberOfLines={1}>{row.name}</Text>
                {row.note ? <Text style={s.note} numberOfLines={1}>{row.note}</Text> : null}
              </View>
              {columns.map((col, ci) => {
                const isActive = activeRow && ci === at.c;
                const st = stateOf(row.roll, col.id);
                const v = valueOf(row.roll, col.id);
                return (
                  <View
                    key={col.id}
                    dataSet={{ cell: `${ri}:${ci}` }}
                    style={[s.cell, s.markCell, { width: COL_W }, st === 'pending' && s.pending, st === 'saved' && s.saved, st === 'failed' && s.failed, isActive && s.active]}
                  >
                    {isActive && edit ? (
                      <TextInput
                        ref={inputRef}
                        value={edit.text}
                        onChangeText={(x) => setEdit({ text: cleanMarkText(x) })}
                        maxLength={MARK_MAX_LENGTH}
                        inputMode="decimal"
                        onBlur={() => {
                          // Clicking outside the grid (e.g. Save) keeps a valid mark and drops a refused one.
                          if (latest.current.edit && !commitEdit()) {
                            latest.current.edit = null;
                            setEdit(null);
                          }
                        }}
                        style={[s.editor, !readMark(edit.text, col.max).ok && s.editorBad]}
                        accessibilityLabel={`${row.label} ${col.label}`}
                      />
                    ) : (
                      <Text style={[s.mark, v == null && s.blank, row.muted && s.muted]}>{v == null ? '–' : fmtMark(v)}</Text>
                    )}
                  </View>
                );
              })}
              {total ? (
                <View style={[s.cell, s.totalCell, { width: TOTAL_W }]}>
                  <Text style={[s.total, t && t.warn && { color: C.amber }]} numberOfLines={1}>{t ? t.text : ''}</Text>
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}

const HEAD_BG = '#F4F6F2';
const s = StyleSheet.create({
  box: { flex: 1, overflow: 'scroll', backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 10, outlineStyle: 'none' },
  head: { position: 'sticky', top: 0, zIndex: 3 },
  tr: { flexDirection: 'row', height: ROW_H },
  headRow: { backgroundColor: HEAD_BG },
  hCell: { justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: C.line, borderRightWidth: 1, borderRightColor: C.line, backgroundColor: HEAD_BG },
  headBg: { backgroundColor: HEAD_BG, zIndex: 4 },
  colHead: { alignItems: 'center' },
  colHeadActive: { backgroundColor: C.blueSoft },
  blockCell: { alignItems: 'center' },
  blockText: { fontSize: 12, fontWeight: '800', color: C.ink },
  hText: { fontSize: 12, fontWeight: '700', color: C.ink },
  hSub: { fontSize: 11, color: C.muted, marginTop: 1 },
  stickRoll: { position: 'sticky', left: 0, zIndex: 2 },
  stickName: { position: 'sticky', left: ROLL_W, zIndex: 2, borderRightWidth: 2, borderRightColor: C.lineStrong },
  cell: { justifyContent: 'center', paddingHorizontal: 8, borderBottomWidth: 1, borderBottomColor: '#E8ECE6', borderRightWidth: 1, borderRightColor: '#E8ECE6' },
  idBg: { backgroundColor: C.card },
  zebra: { backgroundColor: '#FAFBF9' },
  zebraId: { backgroundColor: '#FAFBF9' },
  idActive: { backgroundColor: C.blueFaint },
  roll: { fontSize: 13, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  name: { fontSize: 13, color: C.text },
  note: { fontSize: 11, color: C.red, fontWeight: '600' },
  muted: { color: C.faint },
  markCell: { alignItems: 'flex-end', cursor: 'cell' },
  mark: { fontSize: 14, color: C.ink, fontVariant: ['tabular-nums'] },
  blank: { color: '#C2C8C0' },
  pending: { backgroundColor: C.amberFaint },
  saved: { backgroundColor: C.blueFaint },
  failed: { backgroundColor: C.redSoft },
  active: { borderWidth: 2, borderColor: C.blue, paddingHorizontal: 7 },
  editor: { width: '100%', height: ROW_H - 6, textAlign: 'right', fontSize: 14, color: C.ink, outlineStyle: 'none', borderWidth: 0, padding: 0, fontVariant: ['tabular-nums'] },
  editorBad: { color: C.red },
  totalCell: { alignItems: 'flex-end', backgroundColor: HEAD_BG },
  total: { fontSize: 14, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  empty: { padding: 30, alignItems: 'center' },
  emptyText: { color: C.faint, fontSize: 14 },
});
