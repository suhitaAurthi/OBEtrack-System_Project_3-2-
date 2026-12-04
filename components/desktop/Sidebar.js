// Sidebar — the desktop teacher portal's navigation (web, wide windows only).
// Each entry opens a section of the teacher stack as its root page, so the
// browser never builds up a long history of sidebar clicks. Course pages
// opened from a section are pushed on top of it and the header shows Back.
import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Icon from '../Icon';
import { C } from '../../theme';

export const SIDEBAR_WIDTH = 232;

// key → label, icon, and the root page it opens.
export const SECTIONS = [
  { key: 'dashboard', label: 'Dashboard', icon: 'home' },
  { key: 'courses', label: 'My Courses', icon: 'book' },
  { key: 'marks', label: 'Marks Entry', icon: 'edit' },
  { key: 'attainment', label: 'Attainment', icon: 'chart' },
  { key: 'profile', label: 'Profile', icon: 'badge' },
];

// The route a section starts from. Attainment needs a course: the one the
// teacher is working on, else their first course.
export function sectionRoute(key, offeringId) {
  switch (key) {
    case 'dashboard':
      return { name: 'DesktopDashboard' };
    case 'courses':
      return { name: 'TeacherTabs', params: { screen: 'Courses' } };
    case 'marks':
      return { name: 'DesktopMarks', params: offeringId ? { offeringId } : undefined };
    case 'attainment':
      return offeringId ? { name: 'Attainment', params: { offeringId } } : null;
    case 'profile':
      return { name: 'TeacherTabs', params: { screen: 'Profile' } };
    default:
      return null;
  }
}

// navigation: the teacher stack's navigation (navigator or screen helpers).
export function openSection(navigation, key, offeringId) {
  const route = sectionRoute(key, offeringId);
  if (route) navigation.reset({ index: 0, routes: [route] });
}

// Which section a stack state belongs to (for the highlight).
export function sectionOf(state) {
  const root = state && state.routes[0];
  if (!root) return null;
  if (root.name === 'DesktopDashboard') return 'dashboard';
  if (root.name === 'DesktopMarks') return 'marks';
  if (root.name === 'Attainment') return 'attainment';
  if (root.name === 'TeacherTabs') {
    const tab = root.state ? root.state.routes[root.state.index || 0].name : root.params && root.params.screen;
    if (tab === 'Courses') return 'courses';
    if (tab === 'Profile') return 'profile';
    return null; // Today (the phone home page)
  }
  return 'courses';
}

function Item({ label, icon, active, disabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="link"
      accessibilityState={{ selected: active, disabled }}
      style={({ hovered }) => [s.item, active && s.itemActive, hovered && !active && !disabled && s.itemHover, disabled && s.itemDisabled]}
    >
      <Icon name={icon} size={19} color={active ? C.blue : C.muted} />
      <Text style={[s.itemText, active && s.itemTextActive]}>{label}</Text>
    </Pressable>
  );
}

export default function Sidebar({ active, onSelect, onLogout, logoutLabel = 'Log out', attainmentAvailable = true }) {
  return (
    <View style={s.side}>
      <View style={s.brand}>
        <Text style={s.kicker}>Department of Computer Science and Engineering, KUET</Text>
        <Text style={s.logo}>OBEtrack</Text>
        <Text style={s.portal}>Teacher portal</Text>
      </View>
      <View style={s.nav}>
        {SECTIONS.map((x) => (
          <Item
            key={x.key}
            label={x.label}
            icon={x.icon}
            active={active === x.key}
            disabled={x.key === 'attainment' && !attainmentAvailable}
            onPress={() => onSelect(x.key)}
          />
        ))}
      </View>
      <View style={s.foot}>
        <Item label={logoutLabel} icon="logout" onPress={onLogout} />
      </View>
    </View>
  );
}

// Same look as the phone: white panel, hairline border, green when active.
const s = StyleSheet.create({
  side: { width: SIDEBAR_WIDTH, backgroundColor: C.card, borderRightWidth: 1, borderRightColor: C.line, paddingVertical: 20 },
  brand: { paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: C.line },
  kicker: { color: C.muted, fontSize: 12, lineHeight: 16 },
  logo: { color: C.ink, fontSize: 22, fontWeight: '800', marginTop: 8 },
  portal: { color: C.muted, fontSize: 13, marginTop: 2 },
  nav: { flex: 1, paddingTop: 12, paddingHorizontal: 10 },
  foot: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, paddingHorizontal: 10 },
  item: { flexDirection: 'row', alignItems: 'center', height: 42, paddingHorizontal: 12, borderRadius: 10, marginVertical: 2 },
  itemHover: { backgroundColor: C.bg },
  itemActive: { backgroundColor: C.blueSoft },
  itemDisabled: { opacity: 0.4 },
  itemText: { color: C.text, fontSize: 14, fontWeight: '600', marginLeft: 12 },
  itemTextActive: { color: C.blue, fontWeight: '700' },
});
