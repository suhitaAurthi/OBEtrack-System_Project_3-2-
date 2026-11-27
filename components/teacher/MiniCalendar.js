// MiniCalendar — month grid for picking a class date. No extra packages.
// Dots mark days that already have a class for this course; routine days
// are tinted; Friday/Saturday are greyed (still selectable for make-ups).
import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { C } from './ui';
import { monthTitle, toISO, todayISO, parseISO } from '../../utils/dates';
import { WEEKEND } from '../../data/attendanceData';

const HEAD = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function MiniCalendar({ value, onChange, markedDates = {}, routineDays = [], minDate, maxDate }) {
  const initial = parseISO(value || todayISO());
  const [cursor, setCursor] = useState({ y: initial.getFullYear(), m: initial.getMonth() });
  const today = todayISO();

  const first = new Date(cursor.y, cursor.m, 1, 12);
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0, 12).getDate();
  const cells = [];
  for (let i = 0; i < first.getDay(); i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(toISO(new Date(cursor.y, cursor.m, d, 12)));
  while (cells.length % 7) cells.push(null);

  const shift = (n) => {
    const d = new Date(cursor.y, cursor.m + n, 1, 12);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
  };

  return (
    <View style={s.wrap}>
      <View style={s.header}>
        <TouchableOpacity onPress={() => shift(-1)} style={s.nav} hitSlop={10}>
          <Text style={s.navText}>‹</Text>
        </TouchableOpacity>
        <Text style={s.title}>{monthTitle(cursor.y, cursor.m)}</Text>
        <TouchableOpacity onPress={() => shift(1)} style={s.nav} hitSlop={10}>
          <Text style={s.navText}>›</Text>
        </TouchableOpacity>
      </View>
      <View style={s.row}>
        {HEAD.map((h, i) => (
          <Text key={i} style={[s.head, WEEKEND.includes(i) && { color: C.faint }]}>
            {h}
          </Text>
        ))}
      </View>
      {Array.from({ length: cells.length / 7 }).map((_, r) => (
        <View key={r} style={s.row}>
          {cells.slice(r * 7, r * 7 + 7).map((iso, i) => {
            if (!iso) return <View key={i} style={s.cell} />;
            const disabled = (minDate && iso < minDate) || (maxDate && iso > maxDate);
            const selected = iso === value;
            const isToday = iso === today;
            const weekend = WEEKEND.includes(i);
            const routine = routineDays.includes(i);
            return (
              <TouchableOpacity
                key={i}
                style={s.cell}
                disabled={disabled}
                onPress={() => onChange(iso)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    s.day,
                    routine && !selected && s.routineDay,
                    isToday && !selected && s.todayDay,
                    selected && s.selectedDay,
                  ]}
                >
                  <Text
                    style={[
                      s.dayText,
                      weekend && { color: C.faint },
                      disabled && { color: C.lineStrong },
                      selected && { color: '#fff', fontWeight: '700' },
                    ]}
                  >
                    {Number(iso.slice(-2))}
                  </Text>
                </View>
                {markedDates[iso] ? (
                  <View style={[s.dot, { backgroundColor: selected ? C.blue : markedDates[iso] }]} />
                ) : (
                  <View style={s.dotSpace} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: C.line, padding: 10 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  nav: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: C.bg },
  navText: { fontSize: 22, color: C.ink, marginTop: -2 },
  title: { fontSize: 15, fontWeight: '700', color: C.ink },
  row: { flexDirection: 'row' },
  head: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: C.muted, paddingVertical: 4 },
  cell: { flex: 1, alignItems: 'center', paddingVertical: 2 },
  day: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  routineDay: { backgroundColor: C.blueFaint },
  todayDay: { borderWidth: 1.5, borderColor: C.blue },
  selectedDay: { backgroundColor: C.blue },
  dayText: { fontSize: 14, color: C.ink },
  dot: { width: 5, height: 5, borderRadius: 3, marginTop: 1 },
  dotSpace: { height: 6 },
});
