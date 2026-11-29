// ImportPreview — what an Excel import would change, shown before anything is
// changed (desktop marks screen). The plan comes from utils/marks/importPlan.js;
// this only shows it and collects the teacher's choices.
import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Button, Notice, Toggle } from '../../ui';
import { PO_KEYS } from '../../../data/curriculum';
import { SHEET_TITLES } from '../../../utils/marks/importPlan';
import { fmtMark } from './MarksGrid';
import { C } from '../../../theme';

const show = (v) => (v == null ? '–' : fmtMark(v));
const LIST_LIMIT = 12;

function Section({ title, tone = C.ink, children }) {
  return (
    <View style={s.section}>
      <Text style={[s.sectionTitle, { color: tone }]}>{title}</Text>
      {children}
    </View>
  );
}

function Rolls({ list }) {
  const more = list.length - LIST_LIMIT;
  return <Text style={s.rolls}>{list.slice(0, LIST_LIMIT).join(', ')}{more > 0 ? ` and ${more} more` : ''}</Text>;
}

export default function ImportPreview({ fileName, plan, course, keepWhereEmpty, onKeepWhereEmpty, useFileCopo, onUseFileCopo, onCancel, onApply }) {
  const [showAll, setShowAll] = useState(false);
  const { counts } = plan;
  const total = counts.added + counts.changed + counts.cleared;
  const partName = plan.part === 'theory' ? 'theory sheets (class tests, assignments, attendance, term final)' : 'lab sheet (activities, attendance, quiz, viva)';
  const rows = showAll ? plan.changes : plan.changes.slice(0, 40);

  return (
    <View style={s.wrap}>
      <View style={s.head}>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>Import preview · {fileName}</Text>
          <Text style={s.sub}>
            Nothing has changed yet. Check what the file would do to {course}, then apply or cancel.
          </Text>
        </View>
        <Button small kind="secondary" title="Cancel" onPress={onCancel} style={s.btn} />
        <Button small title={plan.nothingToDo ? 'Nothing to apply' : `Apply ${total} change${total === 1 ? '' : 's'}${plan.setupChanges.length ? ' + setup' : ''}${plan.takeCopo ? ' + CO-PO' : ''}`} disabled={plan.nothingToDo} onPress={onApply} style={s.btn} />
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
        <View style={s.stats}>
          <View style={s.stat}><Text style={s.statV}>{plan.matched}</Text><Text style={s.statL}>course students in the file</Text></View>
          <View style={s.stat}><Text style={[s.statV, { color: C.green }]}>{counts.added}</Text><Text style={s.statL}>marks added</Text></View>
          <View style={s.stat}><Text style={[s.statV, { color: C.amber }]}>{counts.changed}</Text><Text style={s.statL}>marks changed</Text></View>
          <View style={s.stat}><Text style={[s.statV, { color: C.red }]}>{counts.cleared}</Text><Text style={s.statL}>marks cleared</Text></View>
          <View style={s.stat}><Text style={[s.statV, { color: plan.invalid.length ? C.red : C.ink }]}>{plan.invalid.length}</Text><Text style={s.statL}>marks not taken</Text></View>
        </View>

        {!plan.hasPart ? (
          <Notice kind="warn">The file has nothing on the {partName}, so no marks will change.</Notice>
        ) : (
          <Text style={s.note}>Only the {partName} are imported: those are the sheets you fill in for this course.{plan.otherPartInFile ? ' The other part of the file is left alone.' : ''}</Text>
        )}

        <View style={s.option}>
          <Toggle value={keepWhereEmpty} onChange={onKeepWhereEmpty} label="Keep current marks where the file has an empty cell (otherwise the file's sheets replace the current ones, empty cells included)" />
        </View>

        {plan.setupChanges.length ? (
          <Section title="Sheet setup taken from the file">
            <Text style={s.text}>The marks, COs and weights of the questions in the file replace the current setup of: {plan.setupChanges.join(', ')}.</Text>
          </Section>
        ) : null}

        {plan.invalid.length ? (
          <Section title={`Marks not taken (${plan.invalid.length}) · the current mark stays`} tone={C.red}>
            {plan.invalid.slice(0, LIST_LIMIT).map((x, i) => (
              <Text key={i} style={s.text}>
                {x.roll} · {SHEET_TITLES[x.sheet] || x.sheet} · {x.cell}: "{String(x.value)}" {x.reason}
              </Text>
            ))}
            {plan.invalid.length > LIST_LIMIT ? <Text style={s.more}>and {plan.invalid.length - LIST_LIMIT} more</Text> : null}
          </Section>
        ) : null}

        {plan.duplicateRolls.length ? (
          <Section title={`Rolls on more than one row (${plan.duplicateRolls.length}) · not imported, current marks stay`} tone={C.red}>
            <Rolls list={plan.duplicateRolls} />
          </Section>
        ) : null}

        {plan.unknownRolls.length ? (
          <Section title={`Rolls not on this course's list (${plan.unknownRolls.length}) · ignored`} tone={C.amber}>
            <Rolls list={plan.unknownRolls} />
          </Section>
        ) : null}

        {plan.hasPart && plan.missingRolls.length ? (
          <Section title={`Course students missing from the file (${plan.missingRolls.length})`} tone={C.amber}>
            <Text style={s.text}>{keepWhereEmpty ? 'Their current marks stay.' : 'Their marks on these sheets will be cleared.'}</Text>
            <Rolls list={plan.missingRolls} />
          </Section>
        ) : null}

        <Section title="CO-PO map and KPI threshold">
          {plan.copoIssues.length ? (
            <Notice kind="error">
              {`The file's COPOMap has cells other than 1 or empty (${plan.copoIssues.map((x) => `${x.cell}: "${x.value}"`).slice(0, 6).join(', ')}), so its map can't be used. The current map stays.`}
            </Notice>
          ) : plan.copoChanges.length || plan.thresholdChange ? (
            <>
              {plan.copoChanges.slice(0, LIST_LIMIT).map((x, i) => (
                <Text key={i} style={s.text}>
                  CO{x.co + 1} → PO({PO_KEYS[x.po]}): {x.from ? 'mapped' : 'not mapped'} → <Text style={{ fontWeight: '700' }}>{x.to ? 'mapped' : 'not mapped'}</Text>
                </Text>
              ))}
              {plan.copoChanges.length > LIST_LIMIT ? <Text style={s.more}>and {plan.copoChanges.length - LIST_LIMIT} more</Text> : null}
              {plan.thresholdChange ? <Text style={s.text}>KPI threshold: {plan.thresholdChange.from}% → {plan.thresholdChange.to}%</Text> : null}
              <View style={s.option}>
                <Toggle value={useFileCopo} onChange={onUseFileCopo} label="Use the file's CO-PO map and threshold (unticked: the current ones stay)" />
              </View>
            </>
          ) : (
            <Text style={s.text}>Same as the course's current map and threshold.</Text>
          )}
        </Section>

        {plan.changes.length ? (
          <Section title={`Marks that will change (${total})`}>
            <View style={s.table}>
              <View style={[s.tr, s.th]}>
                <Text style={[s.thText, { flex: 1.6 }]}>Student</Text>
                <Text style={[s.thText, { flex: 1.6 }]}>Sheet</Text>
                <Text style={[s.thText, { flex: 1.4 }]}>Question</Text>
                <Text style={[s.thText, s.num]}>Now</Text>
                <Text style={[s.thText, s.num]}>From file</Text>
              </View>
              {rows.map((x, i) => (
                <View key={i} style={s.tr}>
                  <Text style={[s.td, { flex: 1.6 }]}>{x.who}</Text>
                  <Text style={[s.td, { flex: 1.6 }]}>{SHEET_TITLES[x.sheet] || x.sheet}</Text>
                  <Text style={[s.td, { flex: 1.4 }]}>{x.column}</Text>
                  <Text style={[s.td, s.num]}>{show(x.from)}</Text>
                  <Text style={[s.td, s.num, { fontWeight: '700', color: x.to == null ? C.red : x.from == null ? C.green : C.amber }]}>{show(x.to)}</Text>
                </View>
              ))}
            </View>
            {plan.changes.length > rows.length ? (
              <Button small kind="secondary" title={`Show all ${plan.changes.length}`} onPress={() => setShowAll(true)} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
            ) : null}
            {total > plan.changes.length ? <Text style={s.more}>The first {plan.changes.length} of {total} are listed.</Text> : null}
          </Section>
        ) : null}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, minHeight: 0, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 18 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  title: { fontSize: 17, fontWeight: '800', color: C.ink },
  sub: { fontSize: 13, color: C.muted, marginTop: 2 },
  btn: { marginLeft: 8 },
  stats: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  stat: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, backgroundColor: C.bg },
  statV: { fontSize: 22, fontWeight: '800', color: C.ink },
  statL: { fontSize: 12, color: C.muted, marginTop: 2 },
  note: { fontSize: 13, color: C.text, marginBottom: 6 },
  option: { marginVertical: 8 },
  section: { marginTop: 14 },
  sectionTitle: { fontSize: 14, fontWeight: '800', marginBottom: 6 },
  text: { fontSize: 13, color: C.text, marginBottom: 2 },
  rolls: { fontSize: 13, color: C.text, lineHeight: 20 },
  more: { fontSize: 12, color: C.muted, marginTop: 4 },
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 8, overflow: 'hidden' },
  tr: { flexDirection: 'row', paddingHorizontal: 12, paddingVertical: 7, borderTopWidth: 1, borderTopColor: '#E8ECE6' },
  th: { backgroundColor: '#F4F6F2', borderTopWidth: 0 },
  thText: { fontSize: 12, fontWeight: '700', color: C.muted },
  td: { fontSize: 13, color: C.ink },
  num: { width: 80, textAlign: 'right' },
});
