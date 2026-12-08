// Small building blocks used only by the student portal. Everything else
// (Card, Pill, Bar, Notice, InfoRow …) is the shared kit in components/ui.js.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { C, Pill, InfoRow } from '../ui';

export { InfoRow };
import { RATING_COLOR } from '../../data/studentData';
import { bandFor } from '../../utils/results';

// Same thresholds as the Good / Okay / Bad bands.
export function scoreColor(pct) {
  if (pct == null) return { color: C.faint, soft: C.slateSoft };
  return RATING_COLOR[bandFor(pct)];
}

export function initialsOf(name) {
  return name
    .replace(/^(?:(?:Mr|Mrs|Ms|Dr|Prof|Md|Engr)\.?\s+)+/i, '')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Avatar({ name, size = 56, color = C.blue }) {
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={[s.avatarText, { fontSize: size * 0.36 }]}>{initialsOf(name)}</Text>
    </View>
  );
}

export function RatingPill({ band, style }) {
  if (!band) return null;
  const c = RATING_COLOR[band];
  return <Pill label={band} color={c.color} soft={c.soft} style={style} />;
}

// A Best / Average / Worst tile.
export function ScoreTile({ label, pct, caption, tone }) {
  const c = tone || scoreColor(pct);
  return (
    <View style={[s.tile, { backgroundColor: c.soft }]}>
      <Text style={[s.tileLabel, { color: c.color }]}>{label}</Text>
      <Text style={[s.tileValue, { color: c.color }]}>{pct == null ? '—' : `${pct}%`}</Text>
      <Text style={s.tileCaption} numberOfLines={2}>
        {caption}
      </Text>
    </View>
  );
}

// Left-aligned empty-state line inside a card.
export function Empty({ children }) {
  return <Text style={s.empty}>{children}</Text>;
}

const s = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontWeight: '700' },
  tile: { flex: 1, borderRadius: 10, padding: 10, marginHorizontal: 3 },
  tileLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  tileValue: { fontSize: 22, fontWeight: '700', marginTop: 4 },
  tileCaption: { fontSize: 11, color: C.text, marginTop: 2 },
  empty: { fontSize: 13, color: C.muted, lineHeight: 18 },
});
