// SettingsScreen.js
// Department-wide thresholds used by the OBE calculations, attendance
// alerts and the teaching-load warnings. − / + change a value by 1; tap the
// value to type it.
import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { useAdmin } from '../../context/AdminContext';
import { DEFAULT_SETTINGS } from '../../data/mockData';
import { Section, Stepper, Button } from '../../components/headUi';
import { colors, space } from '../../theme';

const FIELDS = [
  {
    group: 'Outcome attainment',
    items: [
      { key: 'coPassMark', label: 'CO pass mark', help: 'A student achieves a CO by scoring at least this much in its questions.', suffix: '%', step: 1, min: 30, max: 90 },
      { key: 'attainmentTarget', label: 'CO attainment target', help: 'Share of students who should achieve each CO. Courses below it are flagged.', suffix: '%', step: 1, min: 30, max: 100 },
    ],
  },
  {
    group: 'Attendance',
    items: [
      { key: 'attendanceEligibility', label: 'Exam eligibility', help: 'Students below this cannot sit the term final.', suffix: '%', step: 1, min: 40, max: 90 },
      { key: 'attendanceWarning', label: 'Warning level', help: 'Students below this get a notification.', suffix: '%', step: 1, min: 40, max: 95 },
    ],
  },
  {
    group: 'Teaching load',
    items: [
      { key: 'maxTeacherLoad', label: 'Weekly limit per teacher', help: 'Contact hours in the running term. Teachers above it are flagged.', suffix: ' h', step: 1, min: 4, max: 30 },
    ],
  },
];

export default function SettingsScreen({ navigation }) {
  const { settings, updateSettings } = useAdmin();
  const [draft, setDraft] = useState(settings);
  const changed = Object.keys(draft).some((k) => draft[k] !== settings[k]);
  const invalid = draft.attendanceWarning < draft.attendanceEligibility;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.paper }} contentContainerStyle={{ paddingBottom: space.xxl }}>
      {FIELDS.map((g) => (
        <Section key={g.group} title={g.group} flush>
          {g.items.map((f, i) => (
            <View key={f.key} style={[styles.row, i < g.items.length - 1 && styles.divider]}>
              <View style={{ flex: 1, paddingRight: space.md }}>
                <Text style={styles.label}>{f.label}</Text>
                <Text style={styles.help}>{f.help}</Text>
              </View>
              <Stepper
                value={draft[f.key]}
                onChange={(v) => setDraft((prev) => ({ ...prev, [f.key]: v }))}
                step={f.step}
                min={f.min}
                max={f.max}
                suffix={f.suffix}
                label={f.label}
              />
            </View>
          ))}
        </Section>
      ))}
      {invalid && <Text style={styles.error}>The warning level should be at or above exam eligibility, so students are warned before they lose eligibility.</Text>}

      <View style={{ flexDirection: 'row', gap: space.sm, marginHorizontal: space.xl, marginTop: space.xl }}>
        <Button label="Reset to defaults" variant="secondary" onPress={() => setDraft(DEFAULT_SETTINGS)} style={{ flex: 1 }} />
        <Button
          label="Save targets"
          disabled={!changed || invalid}
          onPress={() => {
            updateSettings(draft);
            navigation.goBack();
          }}
          style={{ flex: 1 }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  divider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  help: { fontSize: 12.5, color: colors.muted, marginTop: 2, lineHeight: 17 },
  error: { color: colors.brick, fontSize: 13, marginHorizontal: space.xl, marginTop: space.md, lineHeight: 18 },
});
