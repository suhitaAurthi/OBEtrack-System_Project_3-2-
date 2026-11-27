// TakeAttendance — the roll sheet for one class day. The grid is built from
// the course's actual roster, so a 121-student batch shows 121 cells and a
// 123-student batch shows 123.
//
// Three ways to fill it, all writing to the same sheet:
//   Grid        everyone starts Present; tap a roll to mark Absent, long-press for Late
//   Roll call   one student at a time with big buttons, auto-advances (for calling names)
//   Quick entry type absent rolls ("5, 12, 40-43") and apply in one go
// Every change is kept as a draft on the phone until it's submitted.
import React, { memo, useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { Button, Notice, Segmented, Pill, C, MARK } from '../../components/teacher/ui';
import { ATTENDANCE_RULES, OFFERINGS, facultyById, groupsFor } from '../../data/attendanceData';
import { getGroupRoster, groupLabel, isLocked, parseRollList, periodLabel, shortGroup } from '../../utils/attendance';
import { formatLong, formatShort, formatTime, todayISO, relativeDay } from '../../utils/dates';

const fill = (roster, mark) => Object.fromEntries(roster.map((st) => [st.roll, mark]));

export default function TakeAttendanceScreen({ route, navigation }) {
  const { sessions } = useAttendance();
  const session = sessions.find((s) => s.id === route.params.sessionId);
  if (!session) {
    return (
      <View style={{ padding: 24 }}>
        <Notice kind="warn">This class day has been removed.</Notice>
        <Button title="Go back" kind="secondary" onPress={() => navigation.goBack()} />
      </View>
    );
  }
  return <Sheet key={session.id} session={session} navigation={navigation} />;
}

function Sheet({ session, navigation }) {
  const { drafts, saveDraft, discardDraft, submitAttendance } = useAttendance();
  const { teacher } = useTeacher();
  const offering = OFFERINGS.find((o) => o.id === session.offeringId);
  // The sheet holds only this section's / lab group's students.
  const roster = getGroupRoster(offering, session.group);
  const otherGroups = groupsFor(offering).filter((g) => g !== session.group);
  const today = todayISO();
  const locked = !!session.records && isLocked(session);
  const future = session.date > today;
  const readOnly = locked || future;

  const [sheet, setSheet] = useState(() => drafts[session.id] || session.records || fill(roster, 'P'));
  const [dirty, setDirty] = useState(!!drafts[session.id]);
  const [mode, setMode] = useState('grid');
  const [absentOnly, setAbsentOnly] = useState(false);
  const [flash, setFlash] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${offering.code} · ${shortGroup(session.group)} · ${formatShort(session.date)}` });
  }, [navigation, offering, session.date, session.group]);

  // Keep a draft on the phone after every change.
  useEffect(() => {
    if (dirty && !readOnly) saveDraft(session.id, sheet);
  }, [sheet, dirty, readOnly, saveDraft, session.id]);

  const setMark = useCallback(
    (roll, mark) => {
      if (readOnly) return;
      setSheet((prev) => ({ ...prev, [roll]: mark }));
      setDirty(true);
    },
    [readOnly]
  );

  const toggle = useCallback(
    (roll) => {
      if (readOnly) return;
      setSheet((prev) => ({ ...prev, [roll]: prev[roll] === 'A' ? 'P' : 'A' }));
      setDirty(true);
    },
    [readOnly]
  );

  const setAll = (mark) => {
    if (readOnly) return;
    setSheet(fill(roster, mark));
    setDirty(true);
  };

  const counts = useMemo(() => {
    const c = { P: 0, A: 0, L: 0 };
    roster.forEach(({ roll }) => {
      c[sheet[roll] || 'P'] += 1;
    });
    return c;
  }, [sheet, roster]);

  const absentLabels = roster.filter((st) => sheet[st.roll] === 'A').map((st) => st.label);

  const submit = () => {
    // Make sure every enrolled student has a mark (new retakes, etc.).
    const complete = { ...fill(roster, 'P'), ...sheet };
    // Online, a failed save puts the sheet back as a draft and the banner says why.
    submitAttendance(session.id, complete, teacher.id).catch(() => {});
    setDirty(false);
    navigation.goBack();
  };

  const discard = () => {
    discardDraft(session.id);
    setSheet(session.records || fill(roster, 'P'));
    setDirty(false);
    setFlash('Changes discarded.');
  };

  const takenBy = session.takenBy ? facultyById(session.takenBy)?.name : null;
  const editedBy = session.editedBy ? facultyById(session.editedBy)?.name : null;

  return (
    <View style={s.screen}>
      {/* Session info */}
      <View style={s.top}>
        <Text style={s.course} numberOfLines={1}>
          {offering.title} · {groupLabel(session.group)}
        </Text>
        <Text style={s.sub}>
          {formatLong(session.date)} · {periodLabel(session.period, session.length)}
          {session.topic ? ` · ${session.topic}` : ''}
        </Text>
        <Text style={s.mergeNote}>
          Merges with {otherGroups.map(shortGroup).join(', ')}{' '}
          {offering.type === 'lab' ? "this week's lab" : 'on this date'} into the {offering.batchId} course record.
        </Text>

        {future && (
          <Notice kind="info">
            Scheduled class. Attendance opens on {formatLong(session.date)} ({relativeDay(session.date).toLowerCase()}).
          </Notice>
        )}
        {locked && (
          <Notice kind="warn">
            Locked — attendance can only be changed within {ATTENDANCE_RULES.editWindowDays} days. Ask the department
            office if a correction is needed.
          </Notice>
        )}
        {!readOnly && dirty && (
          <View style={s.draftRow}>
            <Text style={s.draftText}>Draft saved on this phone — not submitted yet.</Text>
            <TouchableOpacity onPress={discard} hitSlop={8}>
              <Text style={s.discard}>Discard</Text>
            </TouchableOpacity>
          </View>
        )}
        {!!flash && !dirty && <Text style={s.flash}>{flash}</Text>}
        {takenBy && !dirty && (
          <Text style={s.stamp}>
            Submitted by {takenBy}
            {session.takenAt ? ` at ${formatTime(session.takenAt)}` : ''}
            {editedBy ? ` · last edited by ${editedBy} ${formatShort(session.editedAt.slice(0, 10))}` : ''}
          </Text>
        )}

        <View style={s.counts}>
          <Count n={counts.P} label="Present" color={C.green} />
          <Count n={counts.L} label="Late" color={C.amber} />
          <Count n={counts.A} label="Absent" color={C.red} />
          <Count n={roster.length} label="Students" color={C.ink} />
        </View>

        {!readOnly && (
          <Segmented
            value={mode}
            onChange={(m) => {
              setMode(m);
              setFlash('');
            }}
            options={[
              { value: 'grid', label: 'Grid' },
              { value: 'call', label: 'Roll call' },
              { value: 'quick', label: 'Quick entry' },
            ]}
          />
        )}
      </View>

      {/* Body */}
      <View style={{ flex: 1 }}>
        {(mode === 'grid' || readOnly) && (
          <Grid
            roster={roster}
            sheet={sheet}
            toggle={toggle}
            setMark={setMark}
            readOnly={readOnly}
            absentOnly={absentOnly}
            setAbsentOnly={setAbsentOnly}
            setAll={setAll}
            absentCount={counts.A}
          />
        )}
        {mode === 'call' && !readOnly && <RollCall roster={roster} sheet={sheet} setMark={setMark} />}
        {mode === 'quick' && !readOnly && (
          <QuickEntry
            roster={roster}
            onApply={(next, msg) => {
              setSheet(next);
              setDirty(true);
              setMode('grid');
              setFlash(msg);
            }}
            currentSheet={sheet}
          />
        )}
      </View>

      {/* Submit bar */}
      {!readOnly && (
        <View style={s.bottom}>
          <Text style={[s.absentLine, !absentLabels.length && { color: C.green }]} numberOfLines={2}>
            {absentLabels.length ? `Absent: ${absentLabels.join(', ')}` : 'Everyone is marked present.'}
          </Text>
          <Button
            kind="success"
            title={
              session.records
                ? dirty
                  ? 'Save changes'
                  : 'No changes'
                : `Submit attendance · ${counts.P + counts.L}/${roster.length} present`
            }
            disabled={!!session.records && !dirty}
            onPress={submit}
          />
        </View>
      )}
    </View>
  );
}

function Count({ n, label, color }) {
  return (
    <View style={s.count}>
      <Text style={[s.countN, { color }]}>{n}</Text>
      <Text style={s.countLabel}>{label}</Text>
    </View>
  );
}

// ─── Grid ──────────────────────────────────────────────────────────────────

const Cell = memo(function Cell({ student, mark, size, onToggle, onLate, readOnly }) {
  const m = MARK[mark || 'P'];
  return (
    <TouchableOpacity
      activeOpacity={0.6}
      disabled={readOnly}
      onPress={() => onToggle(student.roll)}
      onLongPress={() => onLate(student.roll, mark === 'L' ? 'P' : 'L')}
      delayLongPress={350}
      style={[
        s.cell,
        { width: size, height: size, backgroundColor: m.soft, borderColor: m.color },
        student.retake && s.cellRetake,
      ]}
    >
      <Text style={[s.cellLabel, { color: m.color }, student.retake && { fontSize: 11 }]}>{student.label}</Text>
      <Text style={[s.cellMark, { color: m.color }]}>{m.short}</Text>
    </TouchableOpacity>
  );
});

function Grid({ roster, sheet, toggle, setMark, readOnly, absentOnly, setAbsentOnly, setAll, absentCount }) {
  // Size cells from the space this grid actually has (phone, tablet or split screen).
  const { width: windowWidth } = useWindowDimensions();
  const [boxWidth, setBoxWidth] = useState(null);
  const usable = Math.min(boxWidth || windowWidth, 700) - 24;
  const cols = Math.max(5, Math.floor(usable / 58));
  const size = Math.floor(usable / cols) - 6;
  const data = absentOnly ? roster.filter((st) => sheet[st.roll] === 'A') : roster;

  return (
    <View style={{ flex: 1 }} onLayout={(e) => setBoxWidth(e.nativeEvent.layout.width)}>
    <FlatList
      key={cols}
      data={data}
      numColumns={cols}
      keyExtractor={(st) => st.roll}
      extraData={sheet}
      initialNumToRender={130}
      contentContainerStyle={s.gridContent}
      ListHeaderComponent={
        <View style={s.gridHeader}>
          {!readOnly && (
            <Text style={s.hint}>
              Tap a roll to mark absent · long-press for late. Retake students are shown as year-serial (e.g. 21-088).
            </Text>
          )}
          <View style={s.bulkRow}>
            {!readOnly && <SmallBtn label="All present" onPress={() => setAll('P')} />}
            {!readOnly && <SmallBtn label="All absent" onPress={() => setAll('A')} />}
            <SmallBtn
              label={absentOnly ? 'Show everyone' : `Show absentees (${absentCount})`}
              onPress={() => setAbsentOnly(!absentOnly)}
              active={absentOnly}
            />
          </View>
        </View>
      }
      ListEmptyComponent={<Text style={s.emptyText}>No absentees.</Text>}
      renderItem={({ item }) => (
        <Cell
          student={item}
          mark={sheet[item.roll]}
          size={size}
          onToggle={toggle}
          onLate={setMark}
          readOnly={readOnly}
        />
      )}
    />
    </View>
  );
}

function SmallBtn({ label, onPress, active }) {
  return (
    <TouchableOpacity onPress={onPress} style={[s.smallBtn, active && s.smallBtnActive]} activeOpacity={0.75}>
      <Text style={[s.smallBtnText, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Roll call ─────────────────────────────────────────────────────────────

function RollCall({ roster, sheet, setMark }) {
  const [idx, setIdx] = useState(0);
  const st = roster[Math.min(idx, roster.length - 1)];
  const mark = sheet[st.roll] || 'P';
  const done = idx >= roster.length;

  const choose = (m) => {
    setMark(st.roll, m);
    setIdx((i) => Math.min(i + 1, roster.length));
  };

  return (
    <ScrollView contentContainerStyle={s.callWrap}>
      <View style={s.progressRow}>
        <View style={s.progressTrack}>
          <View style={[s.progressFill, { width: `${(Math.min(idx, roster.length) / roster.length) * 100}%` }]} />
        </View>
        <Text style={s.progressText}>
          {Math.min(idx + 1, roster.length)} / {roster.length}
        </Text>
      </View>

      {done ? (
        <View style={s.callCard}>
          <Text style={s.callDone}>Roll call finished</Text>
          <Text style={s.callName}>Check the absent list below, then submit.</Text>
          <Button title="Start again from the top" kind="secondary" onPress={() => setIdx(0)} style={{ marginTop: 16 }} />
        </View>
      ) : (
        <View style={s.callCard}>
          <Text style={s.callRoll}>{st.roll}</Text>
          <Text style={s.callName}>{st.name}</Text>
          {st.retake && <Pill label="Retake student" color={C.violet} soft={C.violetSoft} style={{ alignSelf: 'center', marginTop: 6 }} />}
          <View style={{ alignSelf: 'center', marginTop: 10 }}>
            <Pill label={`Currently: ${MARK[mark].label}`} color={MARK[mark].color} soft={MARK[mark].soft} />
          </View>
          <View style={s.callBtns}>
            <BigBtn label="Absent" color={C.red} onPress={() => choose('A')} />
            <BigBtn label="Late" color={C.amber} onPress={() => choose('L')} />
            <BigBtn label="Present" color={C.green} onPress={() => choose('P')} />
          </View>
        </View>
      )}

      <View style={s.callNav}>
        <Button small kind="secondary" title="‹ Previous" onPress={() => setIdx((i) => Math.max(0, i - 1))} style={{ flex: 1, marginRight: 8 }} />
        <Button
          small
          kind="secondary"
          title="Skip ›"
          disabled={done}
          onPress={() => setIdx((i) => Math.min(i + 1, roster.length))}
          style={{ flex: 1 }}
        />
      </View>
    </ScrollView>
  );
}

function BigBtn({ label, color, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={[s.bigBtn, { backgroundColor: color }]}>
      <Text style={s.bigBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Quick entry ───────────────────────────────────────────────────────────

function QuickEntry({ roster, onApply, currentSheet }) {
  const [text, setText] = useState('');
  const { matched, unknown } = useMemo(() => parseRollList(text, roster), [text, roster]);
  const matchedList = roster.filter((st) => matched.has(st.roll));
  const first = roster[0];
  const last = roster.filter((st) => !st.retake).slice(-1)[0];

  const apply = (markListed, markRest) => {
    const next = {};
    roster.forEach((st) => {
      next[st.roll] = matched.has(st.roll) ? markListed : markRest || currentSheet[st.roll] || 'P';
    });
    const n = matched.size;
    onApply(next, `${n} student${n === 1 ? '' : 's'} marked ${MARK[markListed].label.toLowerCase()}. Review below, then submit.`);
  };

  return (
    <ScrollView contentContainerStyle={s.quickWrap} keyboardShouldPersistTaps="handled">
      <Text style={s.quickLabel}>Type the roll numbers to mark</Text>
      <Text style={s.hint}>
        Use the last digits ({first.label} → {first.roll}, {last.label} → {last.roll}), ranges like 40-43, or a full
        7-digit roll for retake students. Separate with commas or spaces.
      </Text>
      <TextInput
        style={s.quickInput}
        value={text}
        onChangeText={setText}
        placeholder="e.g. 5, 12, 40-43, 2107088"
        placeholderTextColor={C.faint}
        multiline
        keyboardType="numbers-and-punctuation"
        autoFocus
      />
      {!!text && (
        <View style={{ marginTop: 10 }}>
          <Text style={s.quickMatch}>
            {matched.size} student{matched.size === 1 ? '' : 's'} matched
          </Text>
          <View style={s.tagWrap}>
            {matchedList.slice(0, 40).map((st) => (
              <View key={st.roll} style={s.tag}>
                <Text style={s.tagText}>{st.label}</Text>
              </View>
            ))}
            {matchedList.length > 40 && <Text style={s.hint}>+{matchedList.length - 40} more</Text>}
          </View>
          {unknown.length > 0 && (
            <Notice kind="warn">Not in this course's roster, ignored: {unknown.join(', ')}</Notice>
          )}
        </View>
      )}
      <Button
        title="Mark these absent, everyone else present"
        kind="danger"
        disabled={!matched.size}
        onPress={() => apply('A', 'P')}
        style={{ marginTop: 14 }}
      />
      <Button
        title="Mark these present, everyone else absent"
        kind="secondary"
        disabled={!matched.size}
        onPress={() => apply('P', 'A')}
        style={{ marginTop: 10 }}
      />
      <Button
        title="Mark these late (keep the rest)"
        kind="ghost"
        disabled={!matched.size}
        onPress={() => apply('L', null)}
        style={{ marginTop: 4 }}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  top: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10 },
  course: { fontSize: 15, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2 },
  mergeNote: { fontSize: 11, color: C.blue, marginTop: 2, marginBottom: 8, fontWeight: '600' },
  draftRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: C.amberSoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    marginBottom: 8,
  },
  draftText: { fontSize: 12, color: C.amber, flex: 1 },
  discard: { fontSize: 12, fontWeight: '700', color: C.red, marginLeft: 8 },
  flash: { fontSize: 12, color: C.green, fontWeight: '700', marginBottom: 6 },
  stamp: { fontSize: 11, color: C.muted, marginBottom: 6 },
  counts: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 8,
    marginBottom: 10,
  },
  count: { flex: 1, alignItems: 'center' },
  countN: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  countLabel: { fontSize: 11, color: C.muted },
  gridContent: { paddingHorizontal: 12, paddingBottom: 24 },
  gridHeader: { paddingHorizontal: 3 },
  hint: { fontSize: 12, color: C.muted, lineHeight: 17, marginBottom: 8 },
  bulkRow: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  smallBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    marginRight: 6,
    marginBottom: 6,
  },
  smallBtnActive: { backgroundColor: C.red, borderColor: C.red },
  smallBtnText: { fontSize: 12, fontWeight: '700', color: C.text },
  cell: {
    margin: 3,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellRetake: { borderStyle: 'dashed' },
  cellLabel: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  cellMark: { fontSize: 10, fontWeight: '700', marginTop: 1 },
  emptyText: { textAlign: 'center', color: C.faint, marginTop: 20 },
  bottom: {
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
  },
  absentLine: { fontSize: 12, color: C.red, marginBottom: 8, fontWeight: '600' },
  callWrap: { padding: 16 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  progressTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: C.slateSoft, overflow: 'hidden' },
  progressFill: { height: 6, backgroundColor: C.blue },
  progressText: { fontSize: 12, fontWeight: '700', color: C.text, marginLeft: 10, width: 64, textAlign: 'right' },
  callCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    padding: 20,
    alignItems: 'stretch',
  },
  callRoll: { fontSize: 40, fontWeight: '700', color: C.ink, textAlign: 'center', fontVariant: ['tabular-nums'] },
  callName: { fontSize: 16, color: C.text, textAlign: 'center', marginTop: 4 },
  callDone: { fontSize: 22, fontWeight: '700', color: C.green, textAlign: 'center' },
  callBtns: { flexDirection: 'row', marginTop: 20 },
  bigBtn: { flex: 1, marginHorizontal: 4, borderRadius: 14, paddingVertical: 22, alignItems: 'center' },
  bigBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  callNav: { flexDirection: 'row', marginTop: 14 },
  quickWrap: { padding: 16 },
  quickLabel: { fontSize: 14, fontWeight: '700', color: C.ink, marginBottom: 4 },
  quickInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    fontSize: 16,
    color: C.ink,
    textAlignVertical: 'top',
  },
  quickMatch: { fontSize: 13, fontWeight: '700', color: C.text, marginBottom: 6 },
  tagWrap: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  tag: { backgroundColor: C.slateSoft, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, marginRight: 5, marginBottom: 5 },
  tagText: { fontSize: 12, fontWeight: '700', color: C.text, fontVariant: ['tabular-nums'] },
});
