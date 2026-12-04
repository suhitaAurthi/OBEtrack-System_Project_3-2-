// CourseAttendance — one course: class days (each section's sheet, merged
// per day for theory / per week for labs) and every student's merged %.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { FlatList, View, Text, StyleSheet, TouchableOpacity, Share } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import {
  Card,
  Segmented,
  Chip,
  Bar,
  Button,
  SessionPill,
  TypeBadge,
  Notice,
  Pill,
  C,
  STATUS_COLORS,
} from '../../components/teacher/ui';
import {
  buildCsv,
  buildMergedDays,
  countRecords,
  groupSizes,
  isLocked,
  offeringSubtitle,
  periodLabel,
  sessionStatus,
  shortGroup,
  summarizeOffering,
} from '../../utils/attendance';
import { addDays, daysBetween, formatShort, formatTime, relativeDay, todayISO } from '../../utils/dates';
import { ATTENDANCE_RULES, facultyById, groupsFor, OFFERINGS } from '../../data/attendanceData';
import { usePullToRefresh } from '../../components/PullRefresh';

export default function CourseAttendanceScreen({ route, navigation }) {
  const refreshControl = usePullToRefresh();
  const { offeringId } = route.params;
  const offering = OFFERINGS.find((o) => o.id === offeringId);
  const isLab = offering.type === 'lab';
  const groups = groupsFor(offering);
  const { teacher } = useTeacher();
  const { sessionsFor, drafts, deleteSession, warnings, sendWarnings } = useAttendance();
  const [tab, setTab] = useState(route.params.tab || 'days');
  const [filter, setFilter] = useState(route.params.filter || 'all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [sort, setSort] = useState('roll');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [shareMsg, setShareMsg] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({ title: `${offering.code} · ${offering.batchId}` });
  }, [navigation, offering]);

  const sessions = sessionsFor(offeringId);
  const sum = useMemo(() => summarizeOffering(offering, sessions), [offering, sessions]);
  const days = useMemo(() => buildMergedDays(offering, sessions, drafts), [offering, sessions, drafts]);

  const lowRolls = sum.roster.filter((st) => sum.stats[st.roll].total && sum.stats[st.roll].pct < ATTENDANCE_RULES.warnPct);
  const lastWarning = [...warnings].reverse().find((w) => w.offeringId === offeringId && !w.auto);
  const autoAlerts = warnings.filter((w) => w.offeringId === offeringId && w.auto);
  const autoCount = new Set(autoAlerts.flatMap((w) => w.rolls)).size;

  const students = useMemo(() => {
    let list = sum.roster.map((st) => ({ ...st, ...sum.stats[st.roll] }));
    if (groupFilter !== 'all') list = list.filter((st) => st.section === groupFilter || st.labGroup === groupFilter);
    if (filter === 'low') list = list.filter((st) => st.status === 'risk' || st.status === 'warn');
    if (filter === 'risk') list = list.filter((st) => st.status === 'risk');
    if (sort === 'pct') list.sort((a, b) => a.pct - b.pct);
    return list;
  }, [sum, filter, groupFilter, sort]);

  const share = async () => {
    try {
      await Share.share({ title: `${offering.code} attendance`, message: buildCsv(offering, sum.roster, sessions) });
    } catch (e) {
      setShareMsg("Sharing isn't available on this device.");
    }
  };

  // Date to pre-fill when adding a missing section/group to a merged day.
  const addDateFor = (day, g) => {
    if (!isLab) return day.key;
    const slot = offering.routine.find((r) => r.group === g);
    return slot ? addDays(day.key, slot.day) : day.key;
  };

  const header = (
    <View>
      <Card>
        <View style={s.rowBetween}>
          <Text style={s.title} numberOfLines={2}>
            {offering.title}
          </Text>
          <TypeBadge type={offering.type} />
        </View>
        <Text style={s.sub}>{offeringSubtitle(offering)}</Text>
        <Text style={s.sub}>Teachers: {offering.teacherIds.map((id) => facultyById(id)?.name).join(', ')}</Text>
        <View style={s.groupRow}>
          {groupSizes(offering).map(({ group, count }) => (
            <View key={group} style={s.groupChip}>
              <Text style={s.groupChipText}>
                {shortGroup(group)} · {count}
              </Text>
            </View>
          ))}
        </View>
        <View style={s.numbers}>
          <Num value={sum.roster.length} label="students" />
          <Num value={sum.held} label={isLab ? 'lab weeks' : 'class days'} />
          <Num value={`${sum.avg}%`} label="average" />
          <Num value={sum.risk} label="below 60%" color={sum.risk ? C.red : C.ink} />
        </View>
      </Card>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'days', label: `Class days (${days.length})` },
          { value: 'students', label: `Students (${sum.roster.length})` },
        ]}
        style={{ marginBottom: 12 }}
      />
      {tab === 'days' ? (
        <View>
          <Button
            title="+ New class day"
            onPress={() => navigation.navigate('NewClass', { offeringId })}
            style={{ marginBottom: 10 }}
          />
          <Text style={s.hint}>
            {isLab
              ? 'Each lab group takes its own sheet. A1, A2, B1 and B2 in the same week merge into one lab for the whole batch.'
              : 'Each section takes its own sheet. Section A and Section B on the same date merge into one class day for the whole batch.'}
          </Text>
        </View>
      ) : (
        <View>
          <View style={s.chipRow}>
            <Chip label={`All ${sum.roster.length}`} active={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip
              label={`Below 65%  ${sum.risk + sum.warn}`}
              active={filter === 'low'}
              onPress={() => setFilter('low')}
              color={C.amber}
            />
            <Chip label={`Below 60%  ${sum.risk}`} active={filter === 'risk'} onPress={() => setFilter('risk')} color={C.red} />
          </View>
          <View style={s.chipRow}>
            <Text style={s.sortLabel}>{isLab ? 'Group:' : 'Section:'}</Text>
            <Chip label="All" active={groupFilter === 'all'} onPress={() => setGroupFilter('all')} color={C.ink} />
            {groups.map((g) => (
              <Chip key={g} label={shortGroup(g)} active={groupFilter === g} onPress={() => setGroupFilter(g)} color={C.ink} />
            ))}
          </View>
          <View style={s.chipRow}>
            <Text style={s.sortLabel}>Sort:</Text>
            <Chip label="Roll" active={sort === 'roll'} onPress={() => setSort('roll')} color={C.ink} />
            <Chip label="Lowest % first" active={sort === 'pct'} onPress={() => setSort('pct')} color={C.ink} />
          </View>
          {autoCount > 0 && (
            <Notice kind="info">
              Automatic alerts: {autoCount} student{autoCount === 1 ? ' was' : 's were'} told as soon as their attendance fell below{' '}
              {ATTENDANCE_RULES.warnPct}% or {ATTENDANCE_RULES.eligiblePct}% (once per level, after 3 classes).
            </Notice>
          )}
          {lastWarning && (
            <Notice kind="ok">
              Warning sent to {lastWarning.rolls.length} student{lastWarning.rolls.length === 1 ? '' : 's'}{' '}
              {relativeDay(lastWarning.sentAt.slice(0, 10)).toLowerCase()} at {formatTime(lastWarning.sentAt)} by{' '}
              {facultyById(lastWarning.sentBy)?.name}.
            </Notice>
          )}
          {!!shareMsg && <Notice kind="warn">{shareMsg}</Notice>}
          <View style={s.actions}>
            <Button
              small
              kind="danger"
              title={
                lastWarning
                  ? `Send warning again (${lowRolls.length})`
                  : `Warn ${lowRolls.length} below ${ATTENDANCE_RULES.warnPct}%`
              }
              disabled={!lowRolls.length}
              onPress={() => sendWarnings(offeringId, lowRolls.map((r) => r.roll), teacher.id).catch(() => {})}
              style={{ flex: 1, marginRight: 8 }}
            />
            <Button small kind="secondary" title="Share merged sheet" onPress={share} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </View>
  );

  const renderDay = ({ item: day }) => {
    let pill = { status: 'scheduled', label: 'Scheduled' };
    if (day.complete) pill = { status: 'taken', label: `Merged · ${day.present}/${day.total} present` };
    else if (day.takenGroups.length) {
      const waiting = groups.filter((g) => !day.takenGroups.includes(g)).map(shortGroup);
      pill = { status: 'draft', label: `Waiting for ${waiting.join(', ')}` };
    } else if (day.hasPending) pill = { status: 'pending', label: 'Not taken' };

    const canAdd = !day.future && daysBetween(day.key, todayISO()) <= ATTENDANCE_RULES.editWindowDays + (isLab ? 6 : 0);

    return (
      <Card style={s.dayCard}>
        <TouchableOpacity
          activeOpacity={0.7}
          disabled={!day.takenGroups.length}
          onPress={() => navigation.navigate('MergedDay', { offeringId, key: day.key })}
        >
          <View style={s.rowBetween}>
            <Text style={s.dayTitle}>{day.label}</Text>
            <SessionPill status={pill.status} label={pill.label} />
          </View>
          {day.takenGroups.length > 0 && (
            <Text style={s.mergedLink}>
              View merged sheet · {day.covered} of {day.total} students covered ›
            </Text>
          )}
        </TouchableOpacity>

        {groups.map((g) => {
          const list = day.perGroup[g];
          if (!list.length) {
            return (
              <View key={g} style={s.groupLine}>
                <Text style={s.groupTag}>{shortGroup(g)}</Text>
                <Text style={s.groupMissing}>Not added</Text>
                {canAdd && (
                  <TouchableOpacity
                    onPress={() => navigation.navigate('NewClass', { offeringId, group: g, date: addDateFor(day, g) })}
                    hitSlop={8}
                  >
                    <Text style={s.addLink}>+ Add</Text>
                  </TouchableOpacity>
                )}
              </View>
            );
          }
          return list.map((ses) => {
            const st = sessionStatus(ses, drafts);
            const c = countRecords(ses.records);
            const by = ses.takenBy ? facultyById(ses.takenBy)?.name : null;
            const removable = !ses.records && !isLocked(ses);
            return (
              <TouchableOpacity
                key={ses.id}
                style={s.groupLine}
                activeOpacity={0.7}
                onPress={() => navigation.navigate('TakeAttendance', { sessionId: ses.id })}
              >
                <Text style={s.groupTag}>{shortGroup(g)}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.groupMain}>
                    {isLab ? `${formatShort(ses.date).split(',')[0]} · ` : ''}
                    {periodLabel(ses.period, ses.length)}
                    {ses.topic ? ` · ${ses.topic}` : ''}
                  </Text>
                  <Text style={s.by}>
                    {by ? `By ${by}` : relativeDay(ses.date)}
                    {ses.editedBy ? ' · edited' : ''}
                    {ses.weight > 1 ? ` · counts as ${ses.weight}` : ''}
                    {ses.records && isLocked(ses) ? ' · locked' : ''}
                  </Text>
                  {removable && (
                    <TouchableOpacity
                      onPress={() => {
                        if (confirmDelete === ses.id) {
                          deleteSession(ses.id).catch(() => {});
                          setConfirmDelete(null);
                        } else setConfirmDelete(ses.id);
                      }}
                      hitSlop={8}
                    >
                      <Text style={s.remove}>{confirmDelete === ses.id ? 'Tap again to remove' : 'Remove'}</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <SessionPill
                  status={st}
                  label={st === 'taken' ? `${c.P + c.L} P · ${c.A} A` : { draft: 'Draft', pending: 'Not taken', scheduled: 'Scheduled' }[st]}
                />
              </TouchableOpacity>
            );
          });
        })}
      </Card>
    );
  };

  const renderStudent = ({ item: st }) => {
    const col = STATUS_COLORS[st.status];
    return (
      <TouchableOpacity
        activeOpacity={0.7}
        style={s.stuRow}
        onPress={() => navigation.navigate('StudentAttendance', { offeringId, roll: st.roll })}
      >
        <View style={{ width: 78 }}>
          <Text style={s.roll}>{st.roll}</Text>
          <View style={{ flexDirection: 'row', marginTop: 2 }}>
            <Text style={s.secTag}>{isLab ? st.labGroup : `Sec ${st.section}`}</Text>
            {st.retake && <Text style={[s.secTag, { color: C.violet }]}> · Retake</Text>}
          </View>
        </View>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={s.name} numberOfLines={1}>
            {st.name}
          </Text>
          <View style={s.stuBar}>
            <Bar pct={st.pct} color={col.color} height={5} />
            <Text style={s.frac}>
              {st.attended}/{st.total}
            </Text>
          </View>
        </View>
        <Text style={[s.pct, { color: col.color }]}>{st.total ? `${Math.round(st.pct)}%` : '—'}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <FlatList refreshControl={refreshControl}
      data={tab === 'days' ? days : students}
      keyExtractor={(item) => item.key || item.roll}
      renderItem={tab === 'days' ? renderDay : renderStudent}
      ListHeaderComponent={header}
      contentContainerStyle={s.container}
      initialNumToRender={20}
      ListEmptyComponent={
        <Text style={s.empty}>
          {tab === 'days' ? 'No class days yet. Add the first one above.' : 'No students match this filter.'}
        </Text>
      }
    />
  );
}

function Num({ value, label, color = C.ink }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={[s.numValue, { color }]}>{value}</Text>
      <Text style={s.numLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 17, fontWeight: '700', color: C.ink, flex: 1, marginRight: 8 },
  sub: { fontSize: 12, color: C.muted, marginTop: 3 },
  groupRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  groupChip: { backgroundColor: C.bg, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginRight: 6, marginBottom: 4 },
  groupChipText: { fontSize: 11, fontWeight: '700', color: C.text },
  numbers: { flexDirection: 'row', marginTop: 10, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 12 },
  numValue: { fontSize: 18, fontWeight: '700' },
  numLabel: { fontSize: 11, color: C.muted },
  hint: { fontSize: 12, color: C.muted, lineHeight: 17, marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  sortLabel: { fontSize: 12, color: C.muted, marginRight: 8, marginBottom: 8 },
  actions: { flexDirection: 'row', marginBottom: 12, marginTop: 4 },
  dayCard: { paddingBottom: 6 },
  dayTitle: { fontSize: 15, fontWeight: '700', color: C.ink, flexShrink: 1, marginRight: 6 },
  mergedLink: { fontSize: 12, color: C.blue, fontWeight: '700', marginTop: 6 },
  groupLine: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingVertical: 9,
    marginTop: 8,
  },
  groupTag: {
    width: 52,
    fontSize: 12,
    fontWeight: '700',
    color: C.ink,
  },
  groupMain: { fontSize: 12, color: C.text, flexShrink: 1 },
  groupMissing: { flex: 1, fontSize: 12, color: C.faint },
  addLink: { fontSize: 12, fontWeight: '700', color: C.blue },
  by: { fontSize: 11, color: C.muted, marginTop: 2 },
  remove: { fontSize: 12, color: C.red, fontWeight: '700', marginTop: 6 },
  stuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  roll: { fontSize: 13, fontWeight: '700', color: C.ink, fontVariant: ['tabular-nums'] },
  secTag: { fontSize: 10, fontWeight: '700', color: C.muted },
  name: { fontSize: 13, color: C.text },
  stuBar: { flexDirection: 'row', alignItems: 'center', marginTop: 5 },
  frac: { fontSize: 11, color: C.muted, marginLeft: 8, width: 40, fontVariant: ['tabular-nums'] },
  pct: { fontSize: 15, fontWeight: '700', width: 44, textAlign: 'right' },
  empty: { textAlign: 'center', color: C.faint, marginTop: 24 },
});
