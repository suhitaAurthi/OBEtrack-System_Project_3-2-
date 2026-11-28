// DesktopHeader — the header of every page of the desktop teacher portal.
// Used as the teacher stack's `header` (native-stack custom header) when the
// window is wide, so it gets the page's own title (including titles a screen
// sets itself, e.g. "CT 1") and knows whether there is a page to go back to.
//
// Left: Back (when there is a page under this one) and the page title.
// Right: the academic session of the teacher's courses, the teacher's name,
// and a menu with Profile and Log out.
import React, { useContext, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { TeacherContext } from '../../context/AttendanceContext';
import { openSection } from './Sidebar';
import Icon from '../Icon';
import { C } from '../../theme';

export const HEADER_HEIGHT = 64;

const initials = (name) =>
  String(name || '')
    .replace(/^(Prof\.|Dr\.|Md\.|Mr\.|Ms\.|Mrs\.)\s*/gi, '')
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !/^(Dr|Prof|Md)\.?$/i.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

// The session most of the teacher's current courses belong to.
function sessionOf(offerings) {
  const count = {};
  (offerings || []).forEach((o) => { if (o.session) count[o.session] = (count[o.session] || 0) + 1; });
  return Object.keys(count).sort((a, b) => count[b] - count[a])[0] || null;
}

export default function DesktopHeader({ navigation, route, options, back }) {
  const { teacher, myOfferings, logout, fromAdmin } = useContext(TeacherContext);
  const [menu, setMenu] = useState(false);
  const session = useMemo(() => sessionOf(myOfferings), [myOfferings]);
  const title = typeof options.title === 'string' ? options.title : route.name;

  return (
    <View style={s.bar}>
      <View style={s.left}>
        {back ? (
          <Pressable onPress={navigation.goBack} accessibilityRole="button" accessibilityLabel="Back" style={({ hovered }) => [s.back, hovered && s.backHover]}>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Icon name="chevron" size={18} color={C.ink} />
            </View>
            <Text style={s.backText}>Back</Text>
          </Pressable>
        ) : null}
        <Text style={s.title} numberOfLines={1}>
          {title}
        </Text>
      </View>

      <View style={s.right}>
        {session ? (
          <View style={s.session}>
            <Text style={s.sessionLabel}>Session</Text>
            <Text style={s.sessionValue}>{session}</Text>
          </View>
        ) : null}
        <Pressable onPress={() => setMenu((m) => !m)} accessibilityRole="button" accessibilityLabel="Account menu" style={({ hovered }) => [s.who, hovered && s.whoHover]}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials(teacher && teacher.name) || '·'}</Text>
          </View>
          <View>
            <Text style={s.name} numberOfLines={1}>{teacher ? teacher.name : ''}</Text>
            <Text style={s.role} numberOfLines={1}>{teacher ? teacher.designation : ''}</Text>
          </View>
        </Pressable>
        {menu ? (
          <View style={s.menu}>
            <Pressable
              onPress={() => { setMenu(false); openSection(navigation, 'profile'); }}
              style={({ hovered }) => [s.menuItem, hovered && s.menuHover]}
            >
              <Icon name="badge" size={17} color={C.text} />
              <Text style={s.menuText}>Profile</Text>
            </Pressable>
            <Pressable
              onPress={() => { setMenu(false); logout(); }}
              style={({ hovered }) => [s.menuItem, hovered && s.menuHover]}
            >
              <Icon name="logout" size={17} color={C.red} />
              <Text style={[s.menuText, { color: C.red }]}>{fromAdmin ? 'Back to admin' : 'Log out'}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    backgroundColor: C.card,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    zIndex: 10,
  },
  left: { flexDirection: 'row', alignItems: 'center', flex: 1, minWidth: 0 },
  back: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 8, marginRight: 12, marginLeft: -8 },
  backHover: { backgroundColor: C.bg },
  backText: { fontSize: 14, fontWeight: '600', color: C.ink, marginLeft: 2 },
  title: { fontSize: 20, fontWeight: '800', color: C.ink, letterSpacing: -0.2, flexShrink: 1 },
  right: { flexDirection: 'row', alignItems: 'center' },
  session: { alignItems: 'flex-end', paddingRight: 18, marginRight: 14, borderRightWidth: 1, borderRightColor: C.line },
  sessionLabel: { fontSize: 11, color: C.muted, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.4 },
  sessionValue: { fontSize: 14, color: C.ink, fontWeight: '700' },
  who: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, paddingHorizontal: 8, borderRadius: 10, maxWidth: 280 },
  whoHover: { backgroundColor: C.bg },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.navy, alignItems: 'center', justifyContent: 'center', marginRight: 10 },
  avatarText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  name: { fontSize: 14, fontWeight: '700', color: C.ink },
  role: { fontSize: 12, color: C.muted },
  menu: {
    position: 'absolute',
    top: HEADER_HEIGHT - 8,
    right: 0,
    width: 200,
    backgroundColor: C.card,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: C.line,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
  },
  menuItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 14 },
  menuHover: { backgroundColor: C.bg },
  menuText: { fontSize: 14, fontWeight: '600', color: C.text, marginLeft: 10 },
});
