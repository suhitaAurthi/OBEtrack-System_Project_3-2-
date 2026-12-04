// Charts.js — the attainment bar chart used by every portal (CO / PO / PEO).
// One series, one axis (0–100 %), a dashed target line, value on each bar.
// Tap a bar to read its details under the chart. The tap targets are plain
// views over the drawing: an onPress on an SVG shape makes React on the web
// warn about responder props it doesn't know.
import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { C } from '../theme';

// On the web, SVG text falls back to a serif font; use the same font as the rest of the page.
const SVG_FONT = Platform.OS === 'web' ? '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' : undefined;

const fmt = (v) => (v == null ? '–' : `${Math.round(v * 10) / 10}`);

// A bar with a rounded top, square at the baseline.
function barPath(x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} L${x},${y + rr} Q${x},${y} ${x + rr},${y} L${x + w - rr},${y} Q${x + w},${y} ${x + w},${y + rr} L${x + w},${y + h} Z`;
}

// data: [{ label, value (0-100 or null), measured, detail? }]
export function AttainmentChart({ data, target, targetLabel, height = 190, unit = '%', emptyText = 'Nothing measured yet.' }) {
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState(null);
  const any = data.some((d) => d.measured !== false && d.value != null);

  const padL = 30;
  const padR = 8;
  const padT = 18;
  const padB = 24;
  const plotW = Math.max(0, width - padL - padR);
  const plotH = height - padT - padB;
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(6, Math.min(34, slot * 0.6));
  const y = (v) => padT + plotH * (1 - Math.max(0, Math.min(100, v)) / 100);
  const small = slot < 30;
  const sel = picked != null ? data[picked] : null;

  return (
    <View>
      <View style={s.frame} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && (
          <Svg width={width} height={height}>
            {[0, 25, 50, 75, 100].map((t) => (
              <React.Fragment key={t}>
                <Line x1={padL} x2={width - padR} y1={y(t)} y2={y(t)} stroke={t === 0 ? C.lineStrong : C.line} strokeWidth={1} />
                <SvgText fontFamily={SVG_FONT} x={padL - 6} y={y(t) + 3.5} fontSize={10} fill={C.faint} textAnchor="end">
                  {t}
                </SvgText>
              </React.Fragment>
            ))}
            {data.map((d, i) => {
              const cx = padL + slot * i + slot / 2;
              const on = d.measured !== false && d.value != null;
              const top = on ? y(d.value) : y(0);
              const h = y(0) - top;
              return (
                <React.Fragment key={d.label}>
                  {on && h > 0 && <Path d={barPath(cx - barW / 2, top, barW, h, 4)} fill={C.blue} opacity={picked == null || picked === i ? 1 : 0.45} />}
                  <SvgText fontFamily={SVG_FONT} x={cx} y={(on ? top : y(0)) - 5} fontSize={small ? 9 : 11} fontWeight="700" fill={on ? C.ink : C.faint} textAnchor="middle">
                    {on ? fmt(d.value) : '–'}
                  </SvgText>
                  <SvgText fontFamily={SVG_FONT} x={cx} y={height - 8} fontSize={small ? 8.5 : 10.5} fill={picked === i ? C.ink : C.muted} fontWeight={picked === i ? '700' : '400'} textAnchor="middle">
                    {small ? d.label.replace('PO(', '').replace(')', '') : d.label}
                  </SvgText>
                </React.Fragment>
              );
            })}
            {target != null && (
              <Line x1={padL} x2={width - padR} y1={y(target)} y2={y(target)} stroke={C.ink} strokeWidth={1} strokeDasharray="4 3" />
            )}
          </Svg>
        )}
        {/* tap targets, one per bar, wider than the bar */}
        {width > 0 &&
          data.map((d, i) => (
            <Pressable
              key={d.label}
              accessibilityRole="button"
              accessibilityLabel={`${d.label} ${d.measured !== false && d.value != null ? `${fmt(d.value)}${unit}` : 'not measured'}`}
              onPress={() => setPicked(picked === i ? null : i)}
              style={{ position: 'absolute', left: padL + slot * i, top: padT, width: slot, height: plotH + padB }}
            />
          ))}
      </View>
      {target != null && (
        <View style={s.legendRow}>
          <View style={s.dash} />
          <Text style={s.legend}>{targetLabel || `Target ${target}${unit}`}</Text>
        </View>
      )}
      {!any && <Text style={s.empty}>{emptyText}</Text>}
      {sel && (
        <View style={s.tip}>
          <Text style={s.tipTitle}>
            {sel.label}: {sel.measured !== false && sel.value != null ? `${fmt(sel.value)}${unit}` : 'not measured'}
          </Text>
          {!!sel.detail && <Text style={s.tipText}>{sel.detail}</Text>}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  frame: { backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: C.line, overflow: 'hidden' },
  legendRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  dash: { width: 16, height: 0, borderTopWidth: 1, borderColor: C.ink, borderStyle: 'dashed', marginRight: 6 },
  legend: { fontSize: 11, color: C.muted },
  empty: { fontSize: 12, color: C.faint, marginTop: 6 },
  tip: { backgroundColor: C.blueSoft, borderRadius: 8, padding: 10, marginTop: 8 },
  tipTitle: { fontSize: 13, fontWeight: '700', color: C.ink },
  tipText: { fontSize: 12, color: C.text, marginTop: 2, lineHeight: 17 },
});
