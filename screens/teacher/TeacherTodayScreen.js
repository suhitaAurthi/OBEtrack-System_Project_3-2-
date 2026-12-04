// Today — the screen a teacher lands on. Today's routine classes with a
// one-tap "Take attendance", anything left pending, and students at risk.
import React, { useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, RefreshControl } from 'react-native';
import { useDepartment } from '../../context/DepartmentContext';
import { useAttendance, useTeacher } from '../../context/AttendanceContext';
import { Card, Button, SessionPill, Stat, SectionTitle, TypeBadge, C, Notice, InkStatusArea, PortalBand } from '../../components/teacher/ui';
import { formatLong, formatShort, relativeDay, todayISO, weekdayOf } from '../../utils/dates';
import {
  countRecords,
  getGroupRoster,
  groupLabel,
  isLocked,
  periodLabel,
  periodsOverlap,
  sessionStatus,
  summarizeOffering,
} from '../../utils/attendance';
import { WEEKDAY_NAMES } from '../../data/attendanceData';
import DeptNotices from '../../components/DeptNotices';

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function TeacherTodayScreen({ navigation }) {
  const { teacher, myOfferings, logout, fromAdmin } = useTeacher();
  const { sessions, drafts, createSession } = useAttendance();
  const { online, reload } = useDepartment();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await reload().catch(() => {});
    setRefreshing(false);
  };
  const today = todayISO();
  const wd = weekdayOf(today);
  const myIds = useMemo(() => new Set(myOfferings.map((o) => o.id)), [myOfferings]);
  const mine = useMemo(() => sessions.filter((s) => myIds.has(s.offeringId)), [sessions, myIds]);

  // Today's classes = routine slots for today + any extra class days created for today.
  const todayItems = useMemo(() => {
    const items = [];
    myOfferings.forEach((o) =>
      o.routine
        .filter((r) => r.day === wd)
        .forEach((r) => {
          const session = mine.find(
            (s) => s.offeringId === o.id && s.group === r.group && s.date === today && periodsOverlap(s, r)
          );
          items.push({ key: `${o.id}-${r.group}-${r.period}`, offering: o, group: r.group, period: r.period, length: r.length, session });
        })
    );
    mine
      .filter((s) => s.date === today && !items.some((i) => i.session && i.session.id === s.id))
      .forEach((s) =>
        items.push({
          key: s.id,
          offering: myOfferings.find((o) => o.id === s.offeringId),
          group: s.group,
          period: s.period,
          length: s.length,
          session: s,
          extra: true,
        })
      );
    return items.sort((a, b) => a.period - b.period);
  }, [myOfferings, mine, today, wd]);

  const pending = useMemo(
    () =>
      mine
        .filter((s) => s.date < today && !isLocked(s))
        .filter((s) => ['pending', 'draft'].includes(sessionStatus(s, drafts)))
        .sort((a, b) => (a.date < b.date ? 1 : -1)),
    [mine, drafts, today]
  );

  const risk = useMemo(
    () =>
      myOfferings
        .map((o) => ({ offering: o, ...summarizeOffering(o, mine.filter((s) => s.offeringId === o.id)) }))
        .filter((r) => r.risk + r.warn > 0),
    [myOfferings, mine]
  );
  const riskTotal = risk.reduce((n, r) => n + r.risk, 0);

  const open = (item) => {
    if (item.session) {
      navigation.navigate('TakeAttendance', { sessionId: item.session.id });
      return;
    }
    const id = createSession({
      offeringId: item.offering.id,
      group: item.group,
      date: today,
      period: item.period,
      length: item.length,
      weight: item.offering.type === 'lab' ? 1 : item.length,
      topic: '',
      teacherId: teacher.id,
    });
    navigation.navigate('TakeAttendance', { sessionId: id });
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
    <InkStatusArea />
    <ScrollView contentContainerStyle={s.container} refreshControl={online ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined}>
      <PortalBand
        kicker={[teacher.name, teacher.designation].filter(Boolean).join(', ')}
        title={greeting()}
        subtitle={formatLong(today)}
        onLogout={logout}
        logoutLabel={fromAdmin ? 'Back to admin' : 'Log out'}
      />

      <Card style={s.statsCard}>
        <Stat value={todayItems.length} label="classes today" />
        <Stat value={pending.length} label="pending sheets" color={pending.length ? C.red : C.ink} />
        <Stat value={riskTotal} label="students below 60%" color={riskTotal ? C.red : C.ink} />
      </Card>

      <DeptNotices />

      <SectionTitle>Today's classes</SectionTitle>
      {todayItems.length === 0 && (
        <Card>
          <Text style={s.emptyTitle}>No classes in your routine on {WEEKDAY_NAMES[wd]}.</Text>
          <Text style={s.emptySub}>Taking a make-up or extra class? Add a class day for the course.</Text>
          <View style={s.chipRow}>
            {myOfferings.map((o) => (
              <Button
                key={o.id}
                small
                kind="secondary"
                title={`+ ${o.code}`}
                onPress={() => navigation.navigate('NewClass', { offeringId: o.id })}
                style={s.addBtn}
              />
            ))}
          </View>
        </Card>
      )}
      {todayItems.map((item) => {
        const status = item.session ? sessionStatus(item.session, drafts) : 'pending';
        const roster = getGroupRoster(item.offering, item.group);
        const c = item.session && item.session.records ? countRecords(item.session.records) : null;
        let action = 'Take attendance';
        let label = 'Not taken';
        if (status === 'draft') {
          action = 'Continue';
          label = 'Draft — not submitted';
        } else if (status === 'taken') {
          action = 'View / edit';
          label = `Taken · ${c.P + c.L} present · ${c.A} absent`;
        }
        return (
          <Card key={item.key}>
            <View style={s.rowBetween}>
              <Text style={s.time}>{periodLabel(item.period, item.length)}</Text>
              <SessionPill status={status === 'pending' ? 'scheduled' : status} label={label} />
            </View>
            <Text style={s.course}>
              {item.offering.code} · {item.offering.title}
            </Text>
            <Text style={s.section}>{groupLabel(item.group)}</Text>
            <View style={s.metaRow}>
              <TypeBadge type={item.offering.type} />
              <Text style={[s.meta, s.metaInline]}>
                {item.offering.batchId} · {roster.length} students in this {item.group.length === 1 ? 'section' : 'group'}
                {item.extra ? ' · extra class' : ''}
              </Text>
            </View>
            <Button
              title={action}
              kind={status === 'taken' ? 'secondary' : 'primary'}
              onPress={() => open(item)}
              style={{ marginTop: 12 }}
            />
          </Card>
        );
      })}

      {pending.length > 0 && (
        <>
          <SectionTitle>Pending attendance</SectionTitle>
          <Notice kind="warn">
            These class days were created but their attendance hasn't been submitted. They don't count
            toward anyone's percentage until you submit them.
          </Notice>
          {pending.map((ses) => {
            const o = myOfferings.find((x) => x.id === ses.offeringId);
            const st = sessionStatus(ses, drafts);
            return (
              <Card key={ses.id} onPress={() => navigation.navigate('TakeAttendance', { sessionId: ses.id })}>
                <View style={s.rowBetween}>
                  <Text style={s.course}>
                    {o.code} · {groupLabel(ses.group)}
                  </Text>
                  <SessionPill status={st} label={st === 'draft' ? 'Draft' : 'Not taken'} />
                </View>
                <Text style={s.meta}>
                  {formatShort(ses.date)} ({relativeDay(ses.date)}) · {periodLabel(ses.period, ses.length)}
                  {ses.topic ? ` · ${ses.topic}` : ''}
                </Text>
              </Card>
            );
          })}
        </>
      )}

      <SectionTitle>Students needing attention</SectionTitle>
      {risk.length === 0 ? (
        <Card>
          <Text style={s.emptySub}>Everyone in your courses is at or above 65%.</Text>
        </Card>
      ) : (
        risk.map((r) => (
          <Card
            key={r.offering.id}
            onPress={() =>
              navigation.navigate('CourseAttendance', { offeringId: r.offering.id, tab: 'students', filter: 'low' })
            }
          >
            <Text style={s.course}>
              {r.offering.code} · {r.offering.title}
            </Text>
            <Text style={s.meta}>
              <Text style={{ color: C.red, fontWeight: '700' }}>{r.risk} below 60%</Text>
              {'  ·  '}
              <Text style={{ color: C.amber, fontWeight: '700' }}>{r.warn} between 60–65%</Text>
              {'  ·  '}average {r.avg}%
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 20, paddingBottom: 40 },
  hello: { fontSize: 20, fontWeight: '700', color: C.ink },
  date: { fontSize: 13, color: C.muted, marginTop: 2, marginBottom: 12 },
  statsCard: { flexDirection: 'row', paddingVertical: 16 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  time: { fontSize: 13, fontWeight: '700', color: C.blue },
  section: { fontSize: 13, fontWeight: '700', color: C.text, marginTop: 2 },
  course: { fontSize: 15, fontWeight: '700', color: C.ink, marginTop: 6, flexShrink: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  meta: { fontSize: 12, color: C.muted, marginTop: 4, flexShrink: 1 },
  metaInline: { marginTop: 0, marginLeft: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: C.ink },
  emptySub: { fontSize: 13, color: C.muted, marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 },
  addBtn: { marginRight: 8, marginBottom: 8 },
});
