// NewClass — add a class day (regular, extra or make-up) for a course.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import MiniCalendar from '../../components/teacher/MiniCalendar';
import { Button, Notice, SectionTitle, Segmented, C } from '../../components/teacher/ui';
import { ATTENDANCE_RULES, OFFERINGS, PERIODS, WEEKDAY_NAMES, groupsFor } from '../../data/attendanceData';
import { checkNewSession, getGroupRoster, groupLabel, periodLabel, sessionStatus } from '../../utils/attendance';
import { addDays, formatLong, todayISO, weekdayOf } from '../../utils/dates';

const DOT = { taken: C.green, draft: C.amber, pending: C.red, scheduled: C.faint };

export default function NewClassScreen({ route, navigation }) {
  const offering = OFFERINGS.find((o) => o.id === route.params.offeringId);
  const { teacher } = useTeacher();
  const { sessions, drafts, createSession } = useAttendance();
  const isLab = offering.type === 'lab';
  const today = todayISO();

  const groups = groupsFor(offering);
  const routineFor = (iso, g) => offering.routine.find((r) => r.day === weekdayOf(iso) && (!g || r.group === g));
  const startDate = route.params.date || today;
  const startGroup = route.params.group || (routineFor(startDate) || {}).group || groups[0];
  const startSlot = routineFor(startDate, startGroup) || offering.routine.find((r) => r.group === startGroup) || { period: 1, length: 1 };
  const [date, setDate] = useState(startDate);
  const [group, setGroup] = useState(startGroup);
  const [groupTouched, setGroupTouched] = useState(!!route.params.group);
  const [period, setPeriod] = useState(startSlot.period);
  const [periodTouched, setPeriodTouched] = useState(false);
  const [length, setLength] = useState(isLab ? 3 : startSlot.length);
  const [topic, setTopic] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({ title: `New class · ${offering.code}` });
  }, [navigation, offering]);

  const mine = sessions.filter((s) => s.offeringId === offering.id && s.group === group);
  const marked = useMemo(() => {
    const m = {};
    mine.forEach((s) => {
      m[s.date] = DOT[sessionStatus(s, drafts)];
    });
    return m;
  }, [mine, drafts]);

  const applySlot = (r) => {
    if (r && !periodTouched) {
      setPeriod(r.period);
      if (!isLab) setLength(r.length);
    }
  };

  const pickDate = (iso) => {
    setDate(iso);
    let g = group;
    // Jump to the section that has a routine class that day, unless the teacher chose one.
    if (!groupTouched && !routineFor(iso, g) && routineFor(iso)) {
      g = routineFor(iso).group;
      setGroup(g);
    }
    applySlot(routineFor(iso, g));
  };

  const pickGroup = (g) => {
    setGroup(g);
    setGroupTouched(true);
    applySlot(routineFor(date, g));
  };

  const groupRoster = getGroupRoster(offering, group);
  const { errors, warnings } = checkNewSession({ offering, group, date, period, length }, sessions);
  const future = date > today;
  const maxPeriod = PERIODS.length - length + 1;
  const validPeriod = period <= maxPeriod;
  const canCreate = errors.length === 0 && validPeriod;
  const weight = isLab ? 1 : length;

  const create = (andTake) => {
    const id = createSession({
      offeringId: offering.id,
      group,
      date,
      period,
      length,
      weight,
      topic: topic.trim(),
      teacherId: teacher.id,
    });
    if (andTake) navigation.replace('TakeAttendance', { sessionId: id });
    else navigation.goBack();
  };

  const routineText =
    offering.routine
      .filter((r) => r.group === group)
      .map((r) => `${WEEKDAY_NAMES[r.day]} ${periodLabel(r.period, r.length)}`)
      .join('   ') || 'no routine slot';

  return (
    <ScrollView contentContainerStyle={s.container} keyboardShouldPersistTaps="handled">
      <Text style={s.course}>
        {offering.code} · {offering.title}
      </Text>
      <Text style={s.sub}>{offering.batchId} · each section's attendance is merged into the course record</Text>

      <SectionTitle>{isLab ? 'Lab group' : 'Section'}</SectionTitle>
      <View style={s.groupGrid}>
        {groups.map((g) => {
          const active = g === group;
          return (
            <TouchableOpacity
              key={g}
              onPress={() => pickGroup(g)}
              style={[s.groupBtn, isLab && s.groupBtnLab, active && s.periodActive]}
              activeOpacity={0.8}
            >
              <Text style={[s.groupName, active && { color: '#fff' }]}>{isLab ? g : `Section ${g}`}</Text>
              <Text style={[s.periodTime, active && { color: C.blueSoft }]}>
                {getGroupRoster(offering, g).length} students
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <Text style={s.hint}>
        {groupLabel(group)}: rolls {groupRoster.filter((x) => !x.retake)[0].label}–
        {groupRoster.filter((x) => !x.retake).slice(-1)[0].label}
        {groupRoster.some((x) => x.retake) ? ` + ${groupRoster.filter((x) => x.retake).length} retake` : ''} · Routine:{' '}
        {routineText}
      </Text>

      <SectionTitle>Date</SectionTitle>
      <MiniCalendar
        value={date}
        onChange={pickDate}
        markedDates={marked}
        routineDays={offering.routine.filter((r) => r.group === group).map((r) => r.day)}
        minDate={addDays(today, -ATTENDANCE_RULES.editWindowDays)}
        maxDate={addDays(today, 60)}
      />
      <View style={s.legend}>
        <Legend color={C.green} label="taken" />
        <Legend color={C.red} label="not taken" />
        <Legend color={C.faint} label="scheduled" />
        <View style={s.legendItem}>
          <View style={[s.legendSwatch, { backgroundColor: C.blueFaint }]} />
          <Text style={s.legendText}>routine day</Text>
        </View>
      </View>
      <Text style={s.selected}>{formatLong(date)}</Text>

      <SectionTitle>Period</SectionTitle>
      <View style={s.periodGrid}>
        {PERIODS.map((p) => {
          const inRange = p.no >= period && p.no < period + length;
          const disabled = p.no > maxPeriod;
          return (
            <TouchableOpacity
              key={p.no}
              disabled={disabled}
              onPress={() => {
                setPeriod(p.no);
                setPeriodTouched(true);
              }}
              style={[s.period, inRange && s.periodActive, disabled && { opacity: 0.35 }]}
            >
              <Text style={[s.periodNo, inRange && { color: '#fff' }]}>P{p.no}</Text>
              <Text style={[s.periodTime, inRange && { color: C.blueSoft }]}>{p.start}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isLab ? (
        <Text style={s.hint}>Lab sessions take 3 periods and count as 1 class.</Text>
      ) : (
        <>
          <Text style={s.label}>Length</Text>
          <Segmented
            value={length}
            onChange={(v) => {
              setLength(v);
              setPeriod((p) => Math.min(p, PERIODS.length - v + 1));
            }}
            options={[
              { value: 1, label: '1 period (counts as 1)' },
              { value: 2, label: '2 periods (counts as 2)' },
            ]}
          />
        </>
      )}

      <Text style={s.label}>Topic (optional)</Text>
      <TextInput
        style={s.input}
        value={topic}
        onChangeText={setTopic}
        placeholder={isLab ? 'e.g. Socket programming' : 'e.g. Routing algorithms'}
        placeholderTextColor={C.faint}
      />

      <View style={{ marginTop: 16 }}>
        {errors.map((e) => (
          <Notice key={e} kind="error">
            {e}
          </Notice>
        ))}
        {warnings.map((w) => (
          <Notice key={w} kind="warn">
            Heads-up: {w} Students can't be in two classes at once — double-check the time.
          </Notice>
        ))}
        {future && canCreate && (
          <Notice kind="info">
            This class is in the future. It will show as scheduled, and attendance opens on {formatLong(date)}.
          </Notice>
        )}
      </View>

      {!future && (
        <Button
          title={`Create & take ${isLab ? group : `Sec ${group}`} attendance (${groupRoster.length})`}
          disabled={!canCreate}
          onPress={() => create(true)}
          style={{ marginTop: 8 }}
        />
      )}
      <Button
        title={future ? 'Schedule class day' : 'Create only, take attendance later'}
        kind={future ? 'primary' : 'secondary'}
        disabled={!canCreate}
        onPress={() => create(false)}
        style={{ marginTop: 10 }}
      />
    </ScrollView>
  );
}

function Legend({ color, label }) {
  return (
    <View style={s.legendItem}>
      <View style={[s.legendDot, { backgroundColor: color }]} />
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, paddingBottom: 48 },
  course: { fontSize: 16, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', marginRight: 14, marginBottom: 4 },
  legendDot: { width: 7, height: 7, borderRadius: 4, marginRight: 5 },
  legendSwatch: { width: 12, height: 12, borderRadius: 6, marginRight: 5, borderWidth: 1, borderColor: C.blueLine },
  legendText: { fontSize: 11, color: C.muted },
  selected: { fontSize: 14, fontWeight: '700', color: C.blue, marginTop: 6 },
  groupGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  groupBtn: {
    width: '48%',
    margin: '1%',
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  groupBtnLab: { width: '23%' },
  groupName: { fontSize: 15, fontWeight: '700', color: C.ink },
  periodGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -3 },
  period: {
    width: '31.3%',
    margin: '1%',
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  periodActive: { backgroundColor: C.blue, borderColor: C.blue },
  periodNo: { fontSize: 14, fontWeight: '700', color: C.ink },
  periodTime: { fontSize: 11, color: C.muted, marginTop: 1 },
  hint: { fontSize: 12, color: C.muted, marginTop: 6 },
  label: { fontSize: 13, fontWeight: '700', color: C.text, marginTop: 16, marginBottom: 6 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
    color: C.ink,
  },
});
