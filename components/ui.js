<<<<<<< HEAD
// ui.js
// Shared building blocks for the admin portal.
import React from 'react';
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
=======
// ui.js — the shared building blocks of every portal (admin, coordinator,
// teacher, student). Styled after the admin screens: see theme.js.
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Modal,
  FlatList,
  Platform,
} from 'react-native';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { C, RADIUS, SPACE, FONT } from '../theme';

export { C, RADIUS, SPACE, FONT };

export const MARK = {
  P: { label: 'Present', short: 'P', color: C.green, soft: C.greenSoft },
  A: { label: 'Absent', short: 'A', color: C.red, soft: C.redSoft },
  L: { label: 'Late', short: 'L', color: C.amber, soft: C.amberSoft },
};

export const STATUS_COLORS = {
  ok: { color: C.green, soft: C.greenSoft },
  warn: { color: C.amber, soft: C.amberSoft },
  risk: { color: C.red, soft: C.redSoft },
  none: { color: C.faint, soft: C.slateSoft },
};

// ─── Page scaffolding ──────────────────────────────────────────────────────

// A scrolling page with the standard padding. Use on every screen.
export function Screen({ children, style, scroll = true, ...rest }) {
  if (!scroll) return <View style={[s.page, s.pagePad, style]}>{children}</View>;
  return (
    <ScrollView style={s.page} contentContainerStyle={[s.pagePad, style]} keyboardShouldPersistTaps="handled" {...rest}>
      {children}
    </ScrollView>
  );
}

// The big title at the top of a tab ("Manage Teachers" on the admin portal).
export function PageHeader({ title, subtitle, right }) {
  return (
    <View style={s.headerRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.header}>{title}</Text>
        {!!subtitle && <Text style={s.headerSub}>{subtitle}</Text>}
>>>>>>> 0762fc6 (added backend portions)
      </View>
      {right}
    </View>
  );
}

<<<<<<< HEAD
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
=======
export function LogoutButton({ onPress, label = 'Log out' }) {
  return (
    <TouchableOpacity style={s.logout} onPress={onPress}>
      <Text style={s.logoutText}>{label}</Text>
>>>>>>> 0762fc6 (added backend portions)
    </TouchableOpacity>
  );
}

<<<<<<< HEAD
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
=======
// Same navigator options for every portal's bottom tabs and stack screens.
export function tabOptions(logout, logoutLabel) {
  return ({ route }) => ({
    tabBarActiveTintColor: C.blue,
    tabBarInactiveTintColor: C.faint,
    headerTitleStyle: { fontWeight: '700', color: C.ink },
    sceneStyle: { backgroundColor: C.bg },
    tabBarIcon: ({ color }) => <TabIcon name={route.name.toLowerCase()} color={color} />,
    headerRight: () => <LogoutButton onPress={logout} label={logoutLabel} />,
  });
}

export const stackOptions = {
  headerTintColor: C.ink,
  headerTitleStyle: { fontWeight: '700' },
  contentStyle: { backgroundColor: C.bg },
  headerBackTitle: 'Back',
};

// ─── Basics ────────────────────────────────────────────────────────────────

export function Card({ style, children, onPress }) {
  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={[s.card, style]}>
        {children}
      </TouchableOpacity>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function Pill({ label, color = C.text, soft = C.slateSoft, style }) {
  return (
    <View style={[s.pill, { backgroundColor: soft }, style]}>
      <Text style={[s.pillText, { color }]}>{label}</Text>
>>>>>>> 0762fc6 (added backend portions)
    </View>
  );
}

<<<<<<< HEAD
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
=======
const SESSION_PILL = {
  taken: { color: C.green, soft: C.greenSoft },
  draft: { color: C.amber, soft: C.amberSoft },
  pending: { color: C.red, soft: C.redSoft },
  scheduled: { color: C.muted, soft: C.slateSoft },
};

export function SessionPill({ status, label }) {
  const c = SESSION_PILL[status] || SESSION_PILL.scheduled;
  return <Pill label={label} color={c.color} soft={c.soft} />;
}

export function TypeBadge({ type }) {
  if (type === 'lab') return <Pill label="Lab" color={C.violet} soft={C.violetSoft} />;
  if (type === 'project') return <Pill label="Project" color={C.amber} soft={C.amberSoft} />;
  return <Pill label="Theory" color={C.blue} soft={C.blueSoft} />;
}

const BUTTON_KINDS = {
  primary: { bg: C.blue, fg: '#fff', border: C.blue },
  success: { bg: C.green, fg: '#fff', border: C.green },
  secondary: { bg: '#fff', fg: C.ink, border: C.line },
  danger: { bg: C.redSoft, fg: C.red, border: C.redSoft },
  ghost: { bg: 'transparent', fg: C.blue, border: 'transparent' },
};

export function Button({ title, onPress, kind = 'primary', disabled, style, small, loading }) {
  const k = BUTTON_KINDS[kind];
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      style={[s.btn, small && s.btnSmall, { backgroundColor: k.bg, borderColor: k.border }, disabled && s.btnDisabled, style]}
    >
      {loading ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <Text style={[s.btnText, small && s.btnTextSmall, { color: k.fg }]}>{title}</Text>
      )}
>>>>>>> 0762fc6 (added backend portions)
    </TouchableOpacity>
  );
}

<<<<<<< HEAD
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
=======
export function Segmented({ options, value, onChange, style }) {
  return (
    <View style={[s.seg, style]}>
>>>>>>> 0762fc6 (added backend portions)
      {options.map((o) => {
        const active = o.value === value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
<<<<<<< HEAD
            style={[styles.segmentItem, active && styles.segmentItemActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{o.label}</Text>
=======
            style={[s.segItem, active && s.segItemActive]}
            activeOpacity={0.8}
          >
            <Text style={[s.segText, active && s.segTextActive]} numberOfLines={1}>
              {o.label}
            </Text>
>>>>>>> 0762fc6 (added backend portions)
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

<<<<<<< HEAD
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
=======
export function Chip({ label, active, onPress, color = C.blue, style }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      style={[s.chip, active && { backgroundColor: color, borderColor: color }, style]}
    >
      <Text style={[s.chipText, active && { color: '#fff' }]}>{label}</Text>
>>>>>>> 0762fc6 (added backend portions)
    </TouchableOpacity>
  );
}

<<<<<<< HEAD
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
=======
export function Bar({ pct, color, height = 6 }) {
  return (
    <View style={[s.barTrack, { height }]}>
      <View style={[s.barFill, { width: `${Math.max(0, Math.min(100, pct || 0))}%`, backgroundColor: color, height }]} />
>>>>>>> 0762fc6 (added backend portions)
    </View>
  );
}

<<<<<<< HEAD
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
=======
export function Stat({ value, label, color = C.ink }) {
  return (
    <View style={s.stat}>
      <Text style={[s.statValue, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
>>>>>>> 0762fc6 (added backend portions)
    </View>
  );
}

<<<<<<< HEAD
export function initials(name = '') {
  const parts = name.replace(/^(Dr\.|Md\.)\s*/g, '').split(' ').filter(Boolean);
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
=======
export function SectionTitle({ children, right }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.sectionTitle}>{children}</Text>
      {right}
    </View>
  );
}

// A field label, as above the pickers on the admin Performance screen.
export function Label({ children, style }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Notice({ kind = 'info', children, style }) {
  const map = {
    info: { bg: C.blueSoft, fg: '#1E40AF' },
    warn: { bg: C.amberSoft, fg: '#92400E' },
    error: { bg: C.redSoft, fg: '#991B1B' },
    ok: { bg: C.greenSoft, fg: '#166534' },
  }[kind];
  return (
    <View style={[s.notice, { backgroundColor: map.bg }, style]}>
      <Text style={[s.noticeText, { color: map.fg }]}>{children}</Text>
    </View>
  );
}

export function Empty({ children }) {
  return <Text style={s.empty}>{children}</Text>;
}

// ─── Inputs ────────────────────────────────────────────────────────────────

export function Input({ style, ...props }) {
  return <TextInput style={[s.input, style]} placeholderTextColor={C.faint} {...props} />;
}

// A small numeric box for a mark. Shows red while the value is over `max`.
export function MarkInput({ value, onChange, max, width = 54, placeholder = '–', editable = true, style }) {
  const [text, setText] = useState(null); // text while the box is being edited
  const shown = text != null ? text : value == null ? '' : String(value);
  const num = shown.trim() === '' ? null : Number(shown.replace(',', '.'));
  const bad = num != null && (!Number.isFinite(num) || num < 0 || (max != null && num > max));
  return (
    <TextInput
      style={[s.mark, { width }, bad && s.markBad, !editable && s.markOff, style]}
      value={shown}
      editable={editable}
      placeholder={placeholder}
      placeholderTextColor={C.faint}
      keyboardType="decimal-pad"
      selectTextOnFocus
      maxLength={6}
      onChangeText={(t) => {
        const clean = t.replace(',', '.').replace(/[^0-9.]/g, '');
        setText(clean);
        if (clean.trim() === '') return onChange(null);
        const n = Number(clean);
        if (Number.isFinite(n) && n >= 0 && (max == null || n <= max)) onChange(n);
        return undefined;
      }}
      onBlur={() => setText(null)}
    />
  );
}

// A dropdown: shows the chosen option, opens a list to pick from.
// options: [{ value, label, sub? }]
export function Select({ value, options, onChange, placeholder = 'Select…', title, style, searchable, disabled }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = options.find((o) => o.value === value);
  const shown = searchable && q.trim() ? options.filter((o) => `${o.label} ${o.sub || ''}`.toLowerCase().includes(q.trim().toLowerCase())) : options;
  return (
    <>
      <TouchableOpacity
        style={[s.select, disabled && { opacity: 0.5 }, style]}
        activeOpacity={0.8}
        disabled={disabled}
        onPress={() => { setQ(''); setOpen(true); }}
      >
        <Text style={[s.selectText, !current && { color: C.faint }]} numberOfLines={1}>
          {current ? current.label : placeholder}
        </Text>
        <Text style={s.selectCaret}>▾</Text>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setOpen(false)}>
          <TouchableOpacity activeOpacity={1} style={s.sheet} onPress={() => {}}>
            <View style={s.sheetHead}>
              <Text style={s.sheetTitle}>{title || placeholder}</Text>
              <TouchableOpacity onPress={() => setOpen(false)} hitSlop={10}>
                <Text style={s.sheetClose}>Close</Text>
              </TouchableOpacity>
            </View>
            {searchable && <Input value={q} onChangeText={setQ} placeholder="Search" style={{ marginBottom: 8 }} autoCapitalize="none" />}
            <FlatList
              data={shown}
              keyExtractor={(o) => String(o.value)}
              keyboardShouldPersistTaps="handled"
              initialNumToRender={20}
              renderItem={({ item }) => {
                const active = item.value === value;
                return (
                  <TouchableOpacity
                    style={[s.option, active && { backgroundColor: C.blueSoft }]}
                    onPress={() => { setOpen(false); onChange(item.value); }}
                  >
                    <Text style={[s.optionText, active && { color: C.blue, fontWeight: '700' }]}>{item.label}</Text>
                    {!!item.sub && <Text style={s.optionSub}>{item.sub}</Text>}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={<Text style={s.empty}>Nothing matches.</Text>}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </>
  );
}

// A row in a menu list: title, one line of status, chevron.
export function MenuRow({ title, sub, onPress, right, tone, last }) {
  return (
    <TouchableOpacity style={[s.menuRow, last && { borderBottomWidth: 0 }]} activeOpacity={0.7} onPress={onPress} disabled={!onPress}>
      <View style={{ flex: 1 }}>
        <Text style={s.menuTitle}>{title}</Text>
        {!!sub && <Text style={[s.menuSub, tone && { color: tone }]}>{sub}</Text>}
      </View>
      {right}
      {onPress && <Text style={s.chev}>›</Text>}
>>>>>>> 0762fc6 (added backend portions)
    </TouchableOpacity>
  );
}

<<<<<<< HEAD
export function Field({ label, style, ...props }) {
  return (
    <View style={[{ marginBottom: space.md }, style]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput placeholderTextColor={colors.faint} style={[styles.input, props.multiline && { minHeight: 90, textAlignVertical: 'top' }]} {...props} />
=======
// A label / value line inside a card.
export function InfoRow({ label, value, valueColor, last }) {
  return (
    <View style={[s.info, last && { borderBottomWidth: 0 }]}>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={[s.infoValue, valueColor && { color: valueColor }]}>{value}</Text>
>>>>>>> 0762fc6 (added backend portions)
    </View>
  );
}

<<<<<<< HEAD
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

export function Stepper({ value, onChange, step = 1, min = 0, max = 100, suffix = '' }) {
  return (
    <View style={styles.stepper}>
      <TouchableOpacity onPress={() => onChange(Math.max(min, value - step))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Decrease">
        <Text style={styles.stepBtnText}>−</Text>
      </TouchableOpacity>
      <Text style={styles.stepValue}>{value}{suffix}</Text>
      <TouchableOpacity onPress={() => onChange(Math.min(max, value + step))} style={styles.stepBtn} accessibilityRole="button" accessibilityLabel="Increase">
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
=======
// An on/off switch drawn the same on every platform.
export function Toggle({ value, onChange, label, disabled }) {
  return (
    <TouchableOpacity style={s.toggleRow} activeOpacity={0.8} disabled={disabled} onPress={() => onChange(!value)}>
      <View style={[s.toggle, value && { backgroundColor: C.blue }, disabled && { opacity: 0.5 }]}>
        <View style={[s.knob, value && { marginLeft: 18 }]} />
      </View>
      {!!label && <Text style={s.toggleLabel}>{label}</Text>}
    </TouchableOpacity>
  );
}

// Minimal tab icons drawn with react-native-svg (already a dependency).
export function TabIcon({ name, color, size = 22 }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'today' && (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="2" {...p} />
          <Path d="M3 10h18M8 3v4M16 3v4" {...p} />
          <Path d="M9 15l2 2 4-4" {...p} />
        </>
      )}
      {(name === 'courses' || name === 'allocation') && (
        <>
          <Path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5z" {...p} />
          <Path d="M4 19a2 2 0 0 1 2-2h13M9 7h6" {...p} />
        </>
      )}
      {name === 'home' && (
        <>
          <Path d="M3 11l9-7 9 7" {...p} />
          <Path d="M5 10v10h14V10M10 20v-6h4v6" {...p} />
        </>
      )}
      {name === 'projects' && (
        <>
          <Path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" {...p} />
          <Path d="M10 13l-2 2 2 2M14 13l2 2-2 2" {...p} />
        </>
      )}
      {name === 'teachers' && (
        <>
          <Circle cx="9" cy="8" r="3.5" {...p} />
          <Path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5" {...p} />
          <Path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.7.8 2.9 2.6 3.5 5.2" {...p} />
        </>
      )}
      {name === 'profile' && (
        <>
          <Circle cx="12" cy="8" r="4" {...p} />
          <Path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" {...p} />
        </>
      )}
      {name === 'performance' && (
        <>
          <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...p} />
        </>
      )}
      {name === 'routine' && (
        <>
          <Rect x="3" y="5" width="18" height="16" rx="2" {...p} />
          <Path d="M3 10h18M8 3v4M16 3v4M8 14h3M13 14h3M8 17h3" {...p} />
        </>
      )}
      {name === 'feedback' && (
        <>
          <Path d="M4 5h16v11H9l-5 4V5z" {...p} />
          <Path d="M8 9h8M8 12h5" {...p} />
        </>
      )}
    </Svg>
  );
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  pagePad: { padding: SPACE.page, paddingBottom: 40 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14 },
  header: { fontSize: FONT.title, fontWeight: '700', color: C.ink },
  headerSub: { fontSize: FONT.label, color: C.muted, marginTop: 2, lineHeight: 18 },
  logout: { marginRight: 14 },
  logoutText: { color: C.red, fontWeight: '700' },
  card: {
    backgroundColor: C.card,
    borderRadius: RADIUS.card,
    padding: 14,
    borderWidth: 1,
    borderColor: C.line,
    marginBottom: SPACE.gap,
  },
  pill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-start' },
  pillText: { fontSize: 11, fontWeight: '700' },
  btn: {
    borderRadius: RADIUS.button,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12 },
  btnDisabled: { opacity: 0.45 },
  btnText: { fontWeight: '700', fontSize: 14 },
  btnTextSmall: { fontSize: 12 },
  seg: { flexDirection: 'row', backgroundColor: C.slateSoft, borderRadius: RADIUS.button, padding: 3 },
  segItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 6 },
  segItemActive: { backgroundColor: '#fff', shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, elevation: 1 },
  segText: { fontSize: 12, fontWeight: '600', color: C.muted },
  segTextActive: { color: C.ink },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: C.lineStrong,
    marginRight: 8,
    marginBottom: 8,
    backgroundColor: 'transparent',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: C.text },
  barTrack: { backgroundColor: C.slateSoft, borderRadius: 999, overflow: 'hidden', flex: 1 },
  barFill: { borderRadius: 999 },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { fontSize: 20, fontWeight: '700' },
  statLabel: { fontSize: 11, color: C.muted, marginTop: 2, textAlign: 'center' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  sectionTitle: { fontSize: FONT.section, fontWeight: '700', color: C.ink },
  label: { color: C.text, fontWeight: '600', fontSize: FONT.label, marginTop: 14, marginBottom: 6 },
  notice: { borderRadius: RADIUS.button, padding: 10, marginBottom: 8 },
  noticeText: { fontSize: 13, lineHeight: 18 },
  empty: { fontSize: 13, color: C.faint, lineHeight: 18, textAlign: 'center', paddingVertical: 14 },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: RADIUS.input,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: FONT.body,
    color: C.ink,
  },
  mark: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 6,
    paddingHorizontal: 4,
    paddingVertical: Platform.OS === 'ios' ? 8 : 5,
    fontSize: 14,
    fontWeight: '600',
    color: C.ink,
    textAlign: 'center',
  },
  markBad: { borderColor: C.red, backgroundColor: C.redSoft, color: C.red },
  markOff: { backgroundColor: C.bg, color: C.faint },
  select: {
    backgroundColor: '#fff',
    borderRadius: RADIUS.input,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 12,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectText: { flex: 1, fontSize: FONT.body, color: C.ink },
  selectCaret: { fontSize: 14, color: C.muted, marginLeft: 8 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#fff', borderRadius: 12, padding: 14, maxHeight: '80%' },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sheetTitle: { fontSize: 16, fontWeight: '700', color: C.ink, flex: 1 },
  sheetClose: { color: C.blue, fontWeight: '700' },
  option: { paddingVertical: 11, paddingHorizontal: 10, borderRadius: 8 },
  optionText: { fontSize: 14, color: C.ink },
  optionSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line },
  menuTitle: { fontSize: 15, fontWeight: '700', color: C.ink },
  menuSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  chev: { fontSize: 22, color: C.faint, marginLeft: 8 },
  info: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line },
  infoLabel: { fontSize: 13, color: C.muted, flex: 1 },
  infoValue: { fontSize: 13, fontWeight: '700', color: C.ink, flexShrink: 1, textAlign: 'right' },
  toggleRow: { flexDirection: 'row', alignItems: 'center' },
  toggle: { width: 42, height: 24, borderRadius: 12, backgroundColor: C.lineStrong, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9, backgroundColor: '#fff' },
  toggleLabel: { marginLeft: 10, fontSize: 13, color: C.text, flexShrink: 1 },
>>>>>>> 0762fc6 (added backend portions)
});
