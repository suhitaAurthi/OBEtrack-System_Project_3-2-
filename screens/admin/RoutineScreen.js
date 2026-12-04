// RoutineScreen.js
// Class routines for every year. Two views:
//  - Week: one year and section, the whole week at a glance
//  - Day: every year and section on one day, the department-wide view
// Coordinator: tap any cell to add, move or clear a class; changes go to
// the head for approval. Head: sees the approved routine, with proposed
// changes marked; tap a cell to approve, send back or suggest a change.
// Clashes are outlined in red.
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Alert, Share, StyleSheet } from 'react-native';
import { useAdmin } from '../../context/AdminContext';
import { ROOMS } from '../../data/mockData';
import {
  DAYS, DAY_NAMES, PERIODS, periodByKey, theoryRoom, clashesForCandidate, routineToText,
  slotCovers, slotTime, slotTeacherIds, slotLen, BY_LABEL,
} from '../../data/routineUtils';
import {
  Screen, PageHeader, Segmented, Chip, ChipRow, Section, Row, Button, Sheet, OptionRow, IconButton, TypeBadge, Badge,
} from '../../components/headUi';
import { ReviewSheet, ChangeBadge, HeadNotes, ChangeCard } from '../../components/Review';
import { changeTouchesCell, sameTarget } from '../../data/changes';
import { colors, typeColors, space, radius } from '../../theme';
import { usePullToRefresh } from '../../components/PullRefresh';

function todayKey() {
  const d = new Date().getDay(); // 0 = Sunday
  return d >= 0 && d <= 4 ? DAYS[d] : 'Sun';
}

const shortCode = (code = '') => code.replace(/^[A-Z]+\s*/, '');

export default function RoutineScreen({ route, navigation }) {
  const refreshControl = usePullToRefresh();
  const {
    years, routines, coursesById, teachersById, clashes, running, redraftRoutine,
    role, pending, changes, openSuggestions, coordinatorTeacher,
  } = useAdmin();
  const isHead = role === 'head';
  const [reviewing, setReviewing] = useState(null); // head: { year, section, day, period }
  const [mode, setMode] = useState('week');
  const [year, setYear] = useState(1);
  const [section, setSection] = useState('A');
  const [day, setDay] = useState(todayKey());
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    const p = route.params || {};
    if (p.year) {
      setYear(p.year);
      setMode('week');
    }
    if (p.section) setSection(p.section);
    if (p.day) setDay(p.day);
  }, [route.params]);

  const yearCfg = years.find((y) => y.year === year);
  const slots = routines[year]?.[section] || [];
  const clashIds = useMemo(() => new Set(clashes.flatMap((c) => c.slots.map((s) => s.id))), [clashes]);

  // The class running in that period (a lab from the 1st covers the 1st–3rd).
  const slotAt = (y, sec, d, p) => (routines[y]?.[sec] || []).find((s) => s.day === d && slotCovers(s, p));

  // Cells with a proposed change (head) or with your own edits / head notes (coordinator).
  const visibleChanges = isHead ? pending : changes;
  const marked = (y, sec, d, p) =>
    visibleChanges.some((c) => changeTouchesCell(c, y, sec, d, p)) ||
    openSuggestions.some((sg) => sameTarget(sg.target, { type: 'slot', year: y, section: sec, day: d, period: p }));

  const openCell = (y, sec, d, p) => {
    if (isHead) {
      setReviewing({ type: 'slot', year: y, section: sec, day: d, period: p });
      return;
    }
    const existing = slotAt(y, sec, d, p);
    setEditing(existing ? { ...existing, year: y, section: sec } : { year: y, section: sec, day: d, period: p, courseId: null, room: null });
  };

  const yearClashes = clashes.filter((c) => c.slots.some((s) => s.year === year && s.section === section));
  const dayClashes = clashes.filter((c) => c.day === day);

  const share = () => {
    Share.share({ message: routineToText(yearCfg, section, slots, coursesById, teachersById) }).catch(() => {});
  };

  const redraft = () =>
    Alert.alert(
      `Redraft ${yearCfg.label} routine?`,
      'Both sections are rebuilt automatically around the other years’ classes. Your hand edits for this year will be replaced.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Redraft',
          onPress: () => {
            const unplaced = redraftRoutine(year);
            if (unplaced.length) {
              Alert.alert(
                'Some classes did not fit',
                unplaced.map((u) => `${coursesById[u.courseId].code} Section ${u.section}: ${u.missing} slot${u.missing > 1 ? 's' : ''}`).join('\n') +
                  '\n\nAdd them by hand from the grid.'
              );
            }
          },
        },
      ]
    );

  const yearCourses = running.filter((co) => co.year === year);
  const missing = yearCourses.filter((co) => !slots.some((s) => s.courseId === co.id));

  return (
    <Screen>
      <PageHeader
        title="Class routine"
        subtitle={
          (isHead ? `Approved routine, set by ${coordinatorTeacher?.name || 'the coordinator'}. ` : 'Your working copy; changes go to the head. ') +
          (clashes.length ? `${clashes.length} clash${clashes.length > 1 ? 'es' : ''} to fix.` : 'No clashes.')
        }
        right={mode === 'week' ? <IconButton name="share" label="Share this routine" onPress={share} /> : null}
      />
      <Segmented
        value={mode}
        onChange={setMode}
        options={[
          { value: 'week', label: 'One year, full week' },
          { value: 'day', label: 'All years, one day' },
        ]}
      />

      <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} refreshControl={refreshControl}>
        <View style={{ marginTop: space.md }}>
          {mode === 'week' ? (
            <ChipRow>
              {years.map((y) => (
                <Chip key={y.year} label={`${y.label}, ${y.batch}`} active={year === y.year} onPress={() => setYear(y.year)} tone="ink" />
              ))}
            </ChipRow>
          ) : (
            <ChipRow>
              {DAYS.map((d) => (
                <Chip key={d} label={DAY_NAMES[d]} active={day === d} onPress={() => setDay(d)} tone="ink" />
              ))}
            </ChipRow>
          )}
        </View>

        {mode === 'week' && (
          <Segmented
            style={{ marginTop: space.md }}
            value={section}
            onChange={setSection}
            options={[
              { value: 'A', label: `Section A, ${yearCfg.students.A} students` },
              { value: 'B', label: `Section B, ${yearCfg.students.B} students` },
            ]}
          />
        )}

        <View style={styles.gridWrap}>
          <GridHeader />
          {mode === 'week'
            ? DAYS.map((d) => (
                <GridRow
                  key={d}
                  label={d}
                  highlight={d === day}
                  onLabelPress={() => setDay(d)}
                  cells={PERIODS.map((p) => slotAt(year, section, d, p.key))}
                  marks={PERIODS.map((p) => marked(year, section, d, p.key))}
                  onCell={(p) => openCell(year, section, d, p)}
                  coursesById={coursesById}
                  clashIds={clashIds}
                />
              ))
            : years.flatMap((y) =>
                ['A', 'B'].map((sec) => (
                  <GridRow
                    key={`${y.year}${sec}`}
                    label={`${y.year}${sec}`}
                    cells={PERIODS.map((p) => slotAt(y.year, sec, day, p.key))}
                    marks={PERIODS.map((p) => marked(y.year, sec, day, p.key))}
                    onCell={(p) => openCell(y.year, sec, day, p)}
                    coursesById={coursesById}
                    clashIds={clashIds}
                  />
                ))
              )}
          <View style={styles.legend}>
            {Object.keys(typeColors).map((t) => (
              <View key={t} style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: typeColors[t].bg, borderColor: typeColors[t].fg }]} />
                <Text style={styles.legendText}>{t}</Text>
              </View>
            ))}
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, { borderColor: colors.brick, borderWidth: 2 }]} />
              <Text style={styles.legendText}>Clash</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={styles.legendDot} />
              <Text style={styles.legendText}>{isHead ? 'Proposed change' : 'Changed or noted'}</Text>
            </View>
          </View>
        </View>

        {mode === 'week' ? (
          <>
            {isHead && (() => {
              const here = pending.filter((c) => c.type === 'slot' && c.year === year && c.section === section);
              if (!here.length) return null;
              return (
                <Section title={`${here.length} proposed change${here.length > 1 ? 's' : ''} here`} action="Review all" onAction={() => navigation.navigate('Approvals')}>
                  <View style={{ paddingVertical: space.md }}>
                    {here.map((c) => <ChangeCard key={c.key} change={c} />)}
                  </View>
                </Section>
              );
            })()}

            {yearClashes.length > 0 && (
              <ClashList clashes={yearClashes} teachersById={teachersById} years={years} onOpen={(s) => openCell(s.year, s.section, s.day, s.period)} />
            )}

            <View style={{ marginTop: space.lg }}>
              <ChipRow>
                {DAYS.map((d) => (
                  <Chip key={d} small label={DAY_NAMES[d]} active={day === d} onPress={() => setDay(d)} />
                ))}
              </ChipRow>
            </View>
            <Section
              title={`${DAY_NAMES[day]}, ${yearCfg.label} Section ${section}`}
              action={isHead ? undefined : 'Add class'}
              onAction={() => {
                const free = PERIODS.find((p) => !slotAt(year, section, day, p.key));
                openCell(year, section, day, free ? free.key : 'P1');
              }}
              flush
            >
              {(() => {
                const daySlots = PERIODS.map((p) => slotAt(year, section, day, p.key)).filter((x, i, all) => x && all.indexOf(x) === i);
                if (!daySlots.length) return <Row title="No classes on this day" subtitle={isHead ? 'Tap a cell in the grid to suggest a class.' : 'Tap a cell in the grid or Add class.'} last />;
                return daySlots.map((s, i) => {
                  const co = coursesById[s.courseId];
                  const names = slotTeacherIds(s, co, section).map((t) => teachersById[t]?.name).filter(Boolean);
                  const group = s.group && s.group !== section ? ` · ${s.group}${s.alt ? `/${s.alt} (alternate weeks)` : ''}` : '';
                  return (
                    <Row
                      key={s.id}
                      last={i === daySlots.length - 1}
                      onPress={() => openCell(year, section, s.day, s.period)}
                      left={<Text style={styles.timeCol}>{slotTime(s)}</Text>}
                      title={`${co?.code}  ${co?.title}${group}`}
                      subtitle={`${s.by ? `${BY_LABEL[s.by]}: ` : ''}${names.length ? names.join(s.by === 'both' ? ' / ' : ', ') : 'No teacher yet'}. ${s.room}`}
                      right={clashIds.has(s.id) ? <Badge label="Clash" tone="bad" /> : null}
                    >
                      <View style={{ flexDirection: 'row', marginTop: 4 }}>
                        <ChangeBadge target={{ type: 'slot', year, section, day: s.day, period: s.period }} />
                      </View>
                      <HeadNotes target={{ type: 'slot', year, section, day: s.day, period: s.period }} />
                    </Row>
                  );
                });
              })()}
            </Section>

            {missing.length > 0 && (
              <Text style={styles.note}>Not in this routine yet: {missing.map((co) => co.code).join(', ')}</Text>
            )}

            <View style={{ flexDirection: 'row', gap: space.sm, marginHorizontal: space.xl, marginTop: space.xl }}>
              {!isHead && <Button variant="secondary" label="Redraft automatically" onPress={redraft} style={{ flex: 1 }} />}
              <Button variant="soft" icon="share" label="Share" onPress={share} style={isHead ? { flex: 1 } : undefined} />
            </View>
          </>
        ) : dayClashes.length ? (
          <ClashList clashes={dayClashes} teachersById={teachersById} years={years} onOpen={(s) => openCell(s.year, s.section, s.day, s.period)} />
        ) : (
          <Text style={styles.note}>No clashes on {DAY_NAMES[day]}. Rows are year and section, so 3B is 3rd Year Section B.</Text>
        )}
      </ScrollView>

      {isHead ? (
        <SlotReview target={reviewing} onClose={() => setReviewing(null)} />
      ) : (
        <SlotEditor draft={editing} onClose={() => setEditing(null)} />
      )}
    </Screen>
  );
}

function SlotEditor({ draft, onClose }) {
  const { years, routines, coursesById, teachersById, running, saveSlot, removeSlot, online } = useAdmin();
  const [d, setD] = useState(draft);
  useEffect(() => setD(draft), [draft]);
  if (!d) return <Sheet visible={false} onClose={onClose} title="" />;

  const yCfg = years.find((y) => y.year === d.year);
  const options = running.filter((co) => co.year === d.year);
  const course = coursesById[d.courseId];
  const teachersHere = slotTeacherIds(d, course, d.section).map((t) => teachersById[t]?.name).filter(Boolean);
  const issues = d.courseId ? clashesForCandidate(d, routines, coursesById, d.id) : [];
  const hasParts = course?.type === 'Theory' && course?.parts && course.parts.p1 && course.parts.p2 && course.parts.p1 !== course.parts.p2;
  // rooms already in the routine (the real ones: B-306, CSE-103 …) plus the usual list
  const roomList = [...new Set([...Object.values(routines).flatMap((y) => [...(y.A || []), ...(y.B || [])]).map((x) => x.room), ...(online ? [] : ROOMS), d.room].filter(Boolean))];
  // online: only rooms the department's routines use (no sample room names)

  const pickCourse = (co) => {
    setD((prev) => ({
      ...prev,
      courseId: co.id,
      room: co.type === 'Theory' ? theoryRoom(prev.year, prev.section) : co.lab,
      len: co.type === 'Theory' ? undefined : 3,
      by: co.type === 'Theory' ? prev.by : undefined,
    }));
  };

  const save = () => {
    const { year, section, ...slot } = d; // keeps by / len / group / alt of the class
    Object.keys(slot).forEach((k) => slot[k] === undefined && delete slot[k]);
    saveSlot(year, section, slot);
    onClose();
  };

  const issueText = (it) => {
    const where = `${years.find((y) => y.year === it.slot.year)?.label} ${it.slot.section}, ${it.slot.course?.code}`;
    if (it.kind === 'section') return `This section already has ${it.slot.course?.code} at this time`;
    if (it.kind === 'teacher') return `${teachersById[it.teacherId]?.name} is teaching ${where}`;
    return `${it.room} is taken by ${where}`;
  };

  return (
    <Sheet
      visible={!!draft}
      onClose={onClose}
      title={d.id ? 'Edit class' : 'Add class'}
      subtitle={`${yCfg.label} Section ${d.section}`}
      footer={
        <>
          {d.id ? (
            <Button
              variant="danger"
              label="Clear slot"
              onPress={() => {
                removeSlot(d.year, d.section, d.id);
                onClose();
              }}
              style={{ flex: 1 }}
            />
          ) : (
            <Button variant="secondary" label="Cancel" onPress={onClose} style={{ flex: 1 }} />
          )}
          <Button label="Save class" onPress={save} disabled={!d.courseId || !d.room} style={{ flex: 1 }} />
        </>
      }
    >
      <Text style={styles.label}>Day</Text>
      <View style={styles.wrap}>
        {DAYS.map((x) => (
          <Chip key={x} small label={x} active={d.day === x} onPress={() => setD({ ...d, day: x })} tone="ink" />
        ))}
      </View>
      <Text style={styles.label}>Period</Text>
      <View style={styles.wrap}>
        {PERIODS.map((p) => (
          <Chip key={p.key} small label={`${p.label} ${p.time.split(' ')[0]}`} active={d.period === p.key} onPress={() => setD({ ...d, period: p.key })} tone="ink" />
        ))}
      </View>

      <Text style={styles.label}>Course</Text>
      {options.map((co, i) => (
        <OptionRow
          key={co.id}
          multi={false}
          last={i === options.length - 1}
          selected={d.courseId === co.id}
          onPress={() => pickCourse(co)}
          title={`${co.code}  ${co.title}`}
          subtitle={(co.assign[d.section] || []).map((t) => teachersById[t]?.name).join(', ') || 'No teacher yet'}
          right={<TypeBadge type={co.type} />}
        />
      ))}
      {course && (
        <>
          <Text style={styles.label}>Length</Text>
          <View style={styles.wrap}>
            {[1, 2, 3].map((n) => (
              <Chip key={n} small label={n === 1 ? '1 period' : `${n} periods`} active={slotLen(d) === n} onPress={() => setD({ ...d, len: n === 1 ? undefined : n })} tone="ink" />
            ))}
          </View>
        </>
      )}
      {course && course.type !== 'Theory' && slotLen(d) < 3 && (
        <Text style={styles.hint}>Labs usually take three periods.</Text>
      )}
      {hasParts && (
        <>
          <Text style={styles.label}>Who takes this class</Text>
          <View style={styles.wrap}>
            {['p1', 'p2', 'both'].map((k) => (
              <Chip
                key={k}
                small
                label={`${BY_LABEL[k]}${k === 'both' ? '' : `: ${teachersById[course.parts[k]]?.name || ''}`}`}
                active={d.by === k}
                onPress={() => setD({ ...d, by: d.by === k ? undefined : k })}
                tone="ink"
              />
            ))}
          </View>
        </>
      )}

      <Text style={styles.label}>Room</Text>
      <View style={styles.wrap}>
        {roomList.map((r) => (
          <Chip key={r} small label={r} active={d.room === r} onPress={() => setD({ ...d, room: r, autoRoom: undefined })} />
        ))}
      </View>

      {course && (
        <View style={[styles.summary, issues.length ? styles.summaryBad : null]}>
          <Text style={styles.summaryTitle}>
            {issues.length ? `${issues.length} clash${issues.length > 1 ? 'es' : ''} at this time` : 'No clashes at this time'}
          </Text>
          <Text style={styles.summaryText}>Taught by {teachersHere.length ? teachersHere.join(', ') : 'nobody yet'}</Text>
          {issues.map((it, i) => (
            <Text key={i} style={[styles.summaryText, { color: colors.brick }]}>{issueText(it)}</Text>
          ))}
        </View>
      )}
    </Sheet>
  );
}

// Head: what is approved in this cell now, plus the review controls.
function SlotReview({ target, onClose }) {
  const { years, routines, coursesById, teachersById } = useAdmin();
  if (!target) return <ReviewSheet visible={false} onClose={onClose} target={null} />;
  const slot = (routines[target.year]?.[target.section] || []).find((s) => s.day === target.day && slotCovers(s, target.period));
  const co = slot ? coursesById[slot.courseId] : null;
  const names = co ? slotTeacherIds(slot, co, target.section).map((t) => teachersById[t]?.name).filter(Boolean) : [];
  const yLabel = years.find((y) => y.year === target.year)?.label;
  return (
    <ReviewSheet
      visible
      onClose={onClose}
      title={`${DAY_NAMES[target.day]}, ${periodByKey[target.period].label} period`}
      subtitle={`${yLabel} Section ${target.section}, ${slot ? slotTime(slot) : periodByKey[target.period].time}`}
      target={target}
    >
      <View style={styles.summary}>
        <Text style={styles.summaryTitle}>{co ? `${co.code}  ${co.title}` : 'No class approved at this time'}</Text>
        {co ? <Text style={styles.summaryText}>{slot.by ? `${BY_LABEL[slot.by]}: ` : ''}{names.length ? names.join(', ') : 'No teacher yet'}. {slot.room}</Text> : null}
      </View>
    </ReviewSheet>
  );
}

function GridHeader() {
  return (
    <View style={styles.gridRow}>
      <View style={styles.labelCell} />
      {PERIODS.map((p) => (
        <View key={p.key} style={[styles.headCell, (p.key === 'P4' || p.key === 'P7') && styles.labCol]}>
          <Text style={styles.headText}>{p.label}</Text>
          <Text style={styles.headTime}>{p.time.split(' ')[0]}</Text>
        </View>
      ))}
    </View>
  );
}

function GridRow({ label, cells, marks = [], onCell, coursesById, clashIds, highlight, onLabelPress }) {
  return (
    <View style={styles.gridRow}>
      <TouchableOpacity style={styles.labelCell} onPress={onLabelPress} disabled={!onLabelPress}>
        <Text style={[styles.labelText, highlight && { color: colors.primary }]}>{label}</Text>
      </TouchableOpacity>
      {cells.map((slot, i) => {
        const p = PERIODS[i];
        const co = slot ? coursesById[slot.courseId] : null;
        const tc = co ? typeColors[co.type] : null;
        const clash = slot && clashIds.has(slot.id);
        const continued = slot && slot.period !== p.key; // 2nd / 3rd period of a lab
        return (
          <TouchableOpacity
            key={p.key}
            onPress={() => onCell(slot ? slot.period : p.key)}
            style={[
              styles.cell,
              (p.key === 'P4' || p.key === 'P7') && styles.labCol,
              tc && { backgroundColor: tc.bg, borderColor: tc.bg },
              clash && styles.clashCell,
            ]}
            accessibilityRole="button"
            accessibilityLabel={co ? `${co.code}${continued ? ' (continued)' : ''} at ${p.time}` : `Empty, ${p.time}`}
          >
            {co ? <Text style={[styles.cellText, { color: tc.fg }]}>{continued ? '›' : shortCode(co.code)}</Text> : <Text style={styles.plus}>+</Text>}
            {marks[i] ? <View style={styles.cellDot} /> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function ClashList({ clashes, teachersById, years, onOpen }) {
  return (
    <Section title="Clashes" flush>
      {clashes.map((c, i) => (
        <Row
          key={c.id}
          last={i === clashes.length - 1}
          left={<View style={styles.clashMark} />}
          title={`${c.kind === 'teacher' ? teachersById[c.teacherId]?.name : c.room} booked twice`}
          subtitle={`${DAY_NAMES[c.day]}, ${periodByKey[c.period].label} period: ${c.slots
            .map((s) => `${years.find((y) => y.year === s.year)?.label} ${s.section} ${s.course?.code}`)
            .join(' and ')}`}
          onPress={() => onOpen(c.slots[c.slots.length - 1])}
        />
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  gridWrap: {
    marginHorizontal: space.lg, marginTop: space.lg, padding: space.sm,
    backgroundColor: colors.surface, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
  },
  gridRow: { flexDirection: 'row', alignItems: 'stretch', marginBottom: 3 },
  labelCell: { width: 34, justifyContent: 'center' },
  labelText: { fontSize: 12, fontWeight: '800', color: colors.ink },
  headCell: { flex: 1, alignItems: 'center', paddingVertical: 4 },
  headText: { fontSize: 11, fontWeight: '700', color: colors.inkSoft },
  headTime: { fontSize: 9.5, color: colors.faint, fontVariant: ['tabular-nums'] },
  labCol: { flex: 1.35 },
  cell: {
    flex: 1, height: 40, marginHorizontal: 1.5, borderRadius: 5,
    borderWidth: 1, borderColor: colors.lineSoft, alignItems: 'center', justifyContent: 'center',
  },
  clashCell: { borderColor: colors.brick, borderWidth: 2 },
  cellText: { fontSize: 11.5, fontWeight: '800', fontVariant: ['tabular-nums'] },
  plus: { color: colors.line, fontSize: 14 },
  cellDot: { position: 'absolute', top: 3, right: 3, width: 7, height: 7, borderRadius: 4, backgroundColor: colors.amber },
  legendDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.amber },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingTop: space.sm, paddingLeft: 34 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendSwatch: { width: 12, height: 12, borderRadius: 3, borderWidth: 1, borderColor: colors.line },
  legendText: { fontSize: 11.5, color: colors.muted },
  timeCol: { width: 84, fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  note: { fontSize: 12.5, color: colors.muted, marginHorizontal: space.xl, marginTop: space.md, lineHeight: 18 },
  clashMark: { width: 4, height: 34, borderRadius: 2, backgroundColor: colors.brick },
  label: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginTop: space.lg, marginBottom: 6 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  hint: { fontSize: 12.5, color: colors.amber, marginTop: 6 },
  summary: { marginTop: space.lg, padding: space.md, borderRadius: radius.md, backgroundColor: colors.primarySoft },
  summaryBad: { backgroundColor: colors.brickSoft },
  summaryTitle: { fontSize: 14, fontWeight: '700', color: colors.ink, marginBottom: 2 },
  summaryText: { fontSize: 13, color: colors.inkSoft, marginTop: 2 },
});
