// ui.js
// Shared building blocks for the admin portal.
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from './Icon';
import { colors, typeColors, radius, space } from '../theme';

export function Screen({ children, edges = ['top'], style }) {
  return (
    <SafeAreaView edges={edges} style={[{ flex: 1, backgroundColor: colors.paper }, style]}>
      {children}
    </SafeAreaView>
  );
}

// Light page header used at the top of each tab.
export function PageHeader({ title, subtitle, right }) {
  return (
    <View style={styles.pageHeader}>
      <View style={{ flex: 1 }}>
        <Text style={styles.pageTitle}>{title}</Text>
        {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

export function IconButton({ name, onPress, color = colors.ink, label, style }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.iconBtn, style]}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
    >
      <Icon name={name} size={20} color={color} />
    </TouchableOpacity>
  );
}

// A titled group of rows on a white sheet.
export function Section({ title, action, onAction, children, style, flush }) {
  return (
    <View style={[{ marginTop: space.xl }, style]}>
      {(title || action) && (
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {action ? (
            <TouchableOpacity onPress={onAction} hitSlop={8}>
              <Text style={styles.sectionAction}>{action}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}
      <View style={[styles.sheet, flush && { paddingVertical: 0 }]}>{children}</View>
    </View>
  );
}

export function Row({ left, title, subtitle, right, onPress, last, children, chevron = !!onPress }) {
  const Wrapper = onPress ? TouchableOpacity : View;
  return (
    <Wrapper onPress={onPress} style={[styles.row, !last && styles.rowDivider]} activeOpacity={0.6}>
      {left ? <View style={{ marginRight: space.md }}>{left}</View> : null}
      <View style={{ flex: 1 }}>
        {title ? <Text style={styles.rowTitle}>{title}</Text> : null}
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
        {children}
      </View>
      {right ? <View style={{ marginLeft: space.sm }}>{right}</View> : null}
      {chevron ? <Icon name="chevron" size={16} color={colors.faint} /> : null}
    </Wrapper>
  );
}

export function Chip({ label, active, onPress, tone = 'primary', small }) {
  const activeBg = tone === 'ink' ? colors.ink : colors.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[
        styles.chip,
        small && styles.chipSmall,
        active && { backgroundColor: activeBg, borderColor: activeBg },
      ]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
    >
      <Text style={[styles.chipText, small && { fontSize: 12 }, active && { color: '#fff' }]}>{label}</Text>
    </TouchableOpacity>
  );
}

export function ChipRow({ children, style }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={[{ gap: space.sm, paddingHorizontal: space.xl }, style]}
    >
      {children}
    </ScrollView>
  );
}

export function Segmented({ options, value, onChange, style }) {
  return (
    <View style={[styles.segment, style]}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.segmentItem, active && styles.segmentItemActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

export function Button({ label, onPress, variant = 'primary', icon, small, style, disabled }) {
  const v = buttonVariants[variant];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, small && styles.buttonSmall, { backgroundColor: v.bg, borderColor: v.border }, disabled && { opacity: 0.45 }, style]}
      accessibilityRole="button"
    >
      {icon ? (
        <View style={{ flexShrink: 0 }}>
          <Icon name={icon} size={small ? 16 : 18} color={v.fg} />
        </View>
      ) : null}
      <Text style={[styles.buttonText, small && { fontSize: 13 }, { color: v.fg }]} numberOfLines={1}>{label}</Text>
    </TouchableOpacity>
  );
}

const buttonVariants = {
  primary: { bg: colors.primary, fg: '#fff', border: colors.primary },
  secondary: { bg: colors.surface, fg: colors.ink, border: colors.line },
  soft: { bg: colors.primarySoft, fg: colors.primary, border: colors.primarySoft },
  danger: { bg: colors.brickSoft, fg: colors.brick, border: colors.brickSoft },
};

export function TypeBadge({ type: courseType }) {
  const t = typeColors[courseType] || typeColors.Theory;
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{courseType}</Text>
    </View>
  );
}

const tones = {
  neutral: { bg: colors.lineSoft, fg: colors.muted },
  good: { bg: colors.primarySoft, fg: colors.primary },
  warn: { bg: colors.amberSoft, fg: colors.amber },
  bad: { bg: colors.brickSoft, fg: colors.brick },
  ink: { bg: colors.ink, fg: '#fff' },
};

export function Badge({ label, tone = 'neutral' }) {
  const t = tones[tone];
  return (
    <View style={[styles.badge, { backgroundColor: t.bg }]}>
      <Text style={[styles.badgeText, { color: t.fg }]}>{label}</Text>
    </View>
  );
}

export function initials(name = '') {
  const parts = name.replace(/^(?:(?:Mr|Mrs|Ms|Dr|Prof|Md|Engr)\.?\s+)+/i, '').split(' ').filter(Boolean);
  return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase();
}

export function Avatar({ name, size = 36, muted }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: muted ? colors.lineSoft : colors.ink,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: muted ? colors.muted : '#fff', fontWeight: '700', fontSize: size * 0.36 }}>
        {initials(name)}
      </Text>
    </View>
  );
}

export function ProgressBar({ value, max = 100, tone = 'good', height = 6, marker }) {
  const pct = Math.max(0, Math.min(1, max ? value / max : 0));
  const fg = tone === 'bad' ? colors.brick : tone === 'warn' ? colors.amber : colors.primary;
  return (
    <View style={{ height, borderRadius: height, backgroundColor: colors.lineSoft, overflow: 'visible' }}>
      <View style={{ width: `${pct * 100}%`, height, borderRadius: height, backgroundColor: fg }} />
      {marker != null ? (
        <View
          style={{
            position: 'absolute',
            left: `${Math.min(1, marker / max) * 100}%`,
            top: -3,
            width: 2,
            height: height + 6,
            backgroundColor: colors.ink,
          }}
        />
      ) : null}
    </View>
  );
}

export function EmptyState({ title, body, action, onAction }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {body ? <Text style={styles.emptyBody}>{body}</Text> : null}
      {action ? <Button label={action} onPress={onAction} small variant="soft" style={{ marginTop: space.md }} /> : null}
    </View>
  );
}

// Bottom sheet modal with a title bar, scrollable body and a footer.
export function Sheet({ visible, title, subtitle, onClose, children, footer }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={styles.overlay}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
          <View style={[styles.sheetBox, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sheetTitle}>{title}</Text>
                {subtitle ? <Text style={styles.pageSubtitle}>{subtitle}</Text> : null}
              </View>
              <IconButton name="close" onPress={onClose} label="Close" />
            </View>
            <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ paddingBottom: space.md }} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
            {footer ? <View style={styles.sheetFooter}>{footer}</View> : null}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// Checkbox-style option used inside sheets.
export function OptionRow({ title, subtitle, selected, onPress, right, multi = true, last }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={[styles.optionRow, !last && styles.rowDivider]}
      accessibilityRole={multi ? 'checkbox' : 'radio'}
      accessibilityState={{ checked: !!selected }}
    >
      <View style={[multi ? styles.check : styles.radio, selected && styles.checkOn]}>
        {selected ? <Icon name="check" size={14} color="#fff" strokeWidth={2.6} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </TouchableOpacity>
  );
}

export function Field({ label, style, ...props }) {
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor={colors.faint} style={[styles.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' }]} {...props} />
    </View>
  );
}

export function SearchBox({ value, onChangeText, placeholder }) {
  return (
    <View style={styles.search}>
      <Icon name="search" size={18} color={colors.faint} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        style={{ flex: 1, marginLeft: space.sm, fontSize: 14, color: colors.text, paddingVertical: 10 }}
        autoCorrect={false}
      />
      {value ? <IconButton name="close" onPress={() => onChangeText('')} label="Clear search" style={{ padding: 2 }} /> : null}
    </View>
  );
}

// − / + change the value by `step`; tapping the value lets you type it.
export function Stepper({ value, onChange, step = 1, min = 0, max = 100, suffix = '', label }) {
  const [text, setText] = useState(null); // null = not typing
  const clamp = (v) => Math.max(min, Math.min(max, v));
  const commit = () => {
    const v = parseInt(String(text).replace(/[^0-9]/g, ''), 10);
    if (!Number.isNaN(v)) onChange(clamp(v));
    setText(null);
  };
  return (
    <View style={styles.stepper}>
      <TouchableOpacity onPress={() => onChange(clamp(value - step))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Decrease">
        <Text style={styles.stepBtnText}>−</Text>
      </TouchableOpacity>
      {text !== null ? (
        <TextInput
          value={text}
          onChangeText={setText}
          onBlur={commit}
          onSubmitEditing={commit}
          keyboardType="number-pad"
          returnKeyType="done"
          autoFocus
          selectTextOnFocus
          maxLength={3}
          style={[styles.stepValue, styles.stepInput]}
          accessibilityLabel={label ? `${label}, type a value from ${min} to ${max}` : `Type a value from ${min} to ${max}`}
        />
      ) : (
        <TouchableOpacity onPress={() => setText(String(value))} accessibilityRole="button" accessibilityLabel={`${label ? `${label} ` : ''}${value}${suffix}, tap to type a value`}>
          <Text style={[styles.stepValue, styles.stepTap]}>{value}{suffix}</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => onChange(clamp(value + step))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Increase">
        <Text style={styles.stepBtnText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

export const styles = StyleSheet.create({
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: space.xl,
    paddingTop: space.lg,
    paddingBottom: space.md,
  },
  pageTitle: { fontSize: 26, fontWeight: '800', color: colors.ink, letterSpacing: -0.3 },
  pageSubtitle: { fontSize: 13, color: colors.muted, marginTop: 2 },
  iconBtn: { padding: 8, borderRadius: radius.pill },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    marginBottom: space.sm,
  },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.ink },
  sectionAction: { fontSize: 13, fontWeight: '700', color: colors.primary },
  sheet: {
    backgroundColor: colors.surface,
    marginHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    paddingHorizontal: space.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: space.md },
  rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  rowTitle: { fontSize: 15, fontWeight: '600', color: colors.text },
  rowSubtitle: { fontSize: 12.5, color: colors.muted, marginTop: 2, lineHeight: 17 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  chipSmall: { paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.inkSoft },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.lineSoft,
    borderRadius: radius.md,
    padding: 3,
    marginHorizontal: space.xl,
  },
  segmentItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  segmentItemActive: { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  segmentText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  segmentTextActive: { color: colors.ink },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 13,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  buttonSmall: { paddingVertical: 8, paddingHorizontal: 12 },
  buttonText: { fontSize: 15, fontWeight: '700' },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11.5, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: space.xxl, paddingHorizontal: space.xl },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: colors.ink, textAlign: 'center' },
  emptyBody: { fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 4, lineHeight: 19 },
  overlay: { flex: 1, backgroundColor: 'rgba(20, 33, 61, 0.45)' },
  sheetBox: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.xl,
    maxHeight: '88%',
  },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line, marginTop: 8 },
  sheetHead: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: space.md, paddingBottom: space.sm },
  sheetTitle: { fontSize: 18, fontWeight: '800', color: colors.ink },
  sheetFooter: { flexDirection: 'row', gap: space.sm, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  optionRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: colors.line, marginRight: space.md, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line, marginRight: space.md, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  fieldLabel: { fontSize: 13, fontWeight: '600', color: colors.inkSoft, marginBottom: 6 },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.text,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    marginHorizontal: space.xl,
  },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: radius.md },
  stepBtn: { paddingHorizontal: 12, paddingVertical: 6 },
  stepBtnText: { fontSize: 18, fontWeight: '700', color: colors.primary },
  stepValue: { minWidth: 44, textAlign: 'center', fontWeight: '700', color: colors.ink, fontVariant: ['tabular-nums'] },
  stepTap: { textDecorationLine: 'underline', textDecorationStyle: 'dotted', paddingVertical: 6 },
  stepInput: { minWidth: 52, paddingVertical: 4, paddingHorizontal: 4, borderWidth: 1, borderColor: colors.primary, borderRadius: 6, backgroundColor: colors.surface, fontSize: 15 },
});
