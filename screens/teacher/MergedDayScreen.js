// MergedDay — Section A + Section B (or lab groups A1, A2, B1, B2) of one
// class day shown as a single whole-batch sheet. Read-only: each part is
// edited from its own section sheet.
import React, { useLayoutEffect, useMemo, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, TouchableOpacity, Share } from 'react-native';
import { useAttendance } from '../../context/AttendanceContext';
import { Card, Button, Notice, C, MARK } from '../../components/teacher/ui';
import { facultyById, groupsFor, OFFERINGS } from '../../data/attendanceData';
import { buildMergedDays, countRecords, getGroupRoster, groupLabel, periodLabel, shortGroup } from '../../utils/attendance';
import { formatShort } from '../../utils/dates';

export default function MergedDayScreen({ route, navigation }) {
  const { offeringId, key } = route.params;
  const offering = OFFERINGS.find((o) => o.id === offeringId);
  const isLab = offering.type === 'lab';
  const { sessionsFor, drafts } = useAttendance();
  const sessions = sessionsFor(offeringId);
  const day = useMemo(
    () => buildMergedDays(offering, sessions, drafts).find((d) => d.key === key),
    [offering, sessions, drafts, key]
  );
  const [width, setWidth] = useState(360);
  const [msg, setMsg] = useState('');

  useLayoutEffect(() => {
    navigation.setOptions({ title: `Merged · ${offering.code}` });
  }, [navigation, offering]);

  if (!day) {
    return (
      <View style={{ padding: 24 }}>
        <Notice kind="warn">This class day no longer exists.</Notice>
      </View>
    );
  }

  const cols = Math.max(6, Math.floor((width - 28) / 50));
  const size = Math.floor((width - 28) / cols) - 4;
  const notTaken = day.total - day.covered;

  const share = async () => {
    const lines = ['Roll,Name,Section,Lab group,Mark'];
    groupsFor(offering).forEach((g) =>
      getGroupRoster(offering, g).forEach((st) =>
        lines.push([st.roll, st.name, st.section, st.labGroup, day.merged[st.roll] || 'not taken'].join(','))
      )
    );
    try {
      await Share.share({ message: `${offering.code} ${day.label} (merged)\n${lines.join('\n')}` });
    } catch (e) {
      setMsg("Sharing isn't available on this device.");
    }
  };

  return (
    <ScrollView contentContainerStyle={s.container} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Text style={s.title}>
        {offering.title} · {day.label}
      </Text>
      <Text style={s.sub}>
        {offering.batchId} whole batch · {isLab ? 'lab groups A1, A2, B1, B2' : 'Section A + Section B'} merged
      </Text>

      <Card style={s.counts}>
        <Count n={day.present} label="Present" color={C.green} />
        <Count n={day.absent} label="Absent" color={C.red} />
        <Count n={notTaken} label="Not taken" color={notTaken ? C.amber : C.faint} />
        <Count n={day.total} label="Batch" color={C.ink} />
      </Card>
      {!day.complete && (
        <Notice kind="warn">
          {groupsFor(offering)
            .filter((g) => !day.takenGroups.includes(g))
            .map(groupLabel)
            .join(', ')}{' '}
          {day.takenGroups.length === groupsFor(offering).length - 1 ? "hasn't" : "haven't"} submitted yet. Their students
          are shown in grey and the day is counted only for the sections that were taken.
        </Notice>
      )}
      {!!msg && <Notice kind="warn">{msg}</Notice>}

      {groupsFor(offering).map((g) => {
        const roster = getGroupRoster(offering, g);
        const list = day.perGroup[g].filter((x) => x.records);
        const ses = list[list.length - 1];
        const c = ses ? countRecords(ses.records) : null;
        return (
          <View key={g} style={s.block}>
            <TouchableOpacity
              style={s.blockHead}
              disabled={!day.perGroup[g].length}
              onPress={() => navigation.navigate('TakeAttendance', { sessionId: (ses || day.perGroup[g][0]).id })}
            >
              <View style={{ flex: 1 }}>
                <Text style={s.blockTitle}>
                  {groupLabel(g)} · {roster.length} students
                </Text>
                <Text style={s.blockSub}>
                  {ses
                    ? `${isLab ? `${formatShort(ses.date)} · ` : ''}${periodLabel(ses.period, ses.length)} · by ${
                        facultyById(ses.takenBy)?.name || '—'
                      }`
                    : day.perGroup[g].length
                    ? 'Class day added, attendance not submitted'
                    : 'No class day added'}
                </Text>
              </View>
              <Text style={[s.blockCount, { color: ses ? C.green : C.amber }]}>
                {ses ? `${c.P + c.L}/${roster.length}` : '—'}
              </Text>
            </TouchableOpacity>
            <View style={s.grid}>
              {roster.map((st) => {
                const mk = ses ? MARK[ses.records[st.roll] || 'A'] : null;
                return (
                  <View
                    key={st.roll}
                    style={[
                      s.cell,
                      { width: size, height: size * 0.82 },
                      mk ? { backgroundColor: mk.soft, borderColor: mk.color } : s.cellEmpty,
                      st.retake && { borderStyle: 'dashed' },
                    ]}
                  >
                    <Text style={[s.cellText, { color: mk ? mk.color : C.faint }, st.retake && { fontSize: 9 }]}>
                      {st.label}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}

      <Button title="Share merged sheet" kind="secondary" onPress={share} style={{ marginTop: 8 }} />
      <Text style={s.legend}>
        Green = present · Amber = late · Red = absent · Grey = section not taken yet. Tap a section heading to open or edit
        its sheet.
      </Text>
    </ScrollView>
  );
}

function Count({ n, label, color }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <Text style={[s.countN, { color }]}>{n}</Text>
      <Text style={s.countLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  container: { padding: 14, paddingBottom: 40 },
  title: { fontSize: 16, fontWeight: '700', color: C.ink },
  sub: { fontSize: 12, color: C.muted, marginTop: 2, marginBottom: 10 },
  counts: { flexDirection: 'row', paddingVertical: 10 },
  countN: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  countLabel: { fontSize: 11, color: C.muted },
  block: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, marginBottom: 10, paddingBottom: 6 },
  blockHead: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  blockTitle: { fontSize: 14, fontWeight: '700', color: C.ink },
  blockSub: { fontSize: 11, color: C.muted, marginTop: 2 },
  blockCount: { fontSize: 16, fontWeight: '700', marginLeft: 8, fontVariant: ['tabular-nums'] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 4, paddingTop: 6 },
  cell: { margin: 2, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  cellEmpty: { backgroundColor: C.bg, borderColor: C.line },
  cellText: { fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'] },
  legend: { fontSize: 11, color: C.muted, marginTop: 10, lineHeight: 16 },
});
