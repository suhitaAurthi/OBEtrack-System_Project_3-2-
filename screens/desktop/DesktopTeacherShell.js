// DesktopTeacherShell — the desktop frame of the teacher portal: a sidebar on
// the left, the teacher stack on the right (each page draws its own
// DesktopHeader as its stack header).
//
// It is the `layout` of the teacher stack in TeacherPortal, used only on the
// web. The stack itself, its routes and its screens are the same ones the
// phone uses. In a narrow window (below DESKTOP_MIN_WIDTH) the frame draws
// nothing but the stack, so the page looks exactly like the phone app, and
// resizing the window switches between the two without a reload: the stack
// keeps its place because it never moves in the component tree.
import React, { useContext, useEffect } from 'react';
import { View, StyleSheet, Platform, useWindowDimensions } from 'react-native';
import { TeacherContext } from '../../context/AttendanceContext';
import Sidebar, { openSection, sectionOf } from '../../components/desktop/Sidebar';
import { C } from '../../theme';

export const DESKTOP_MIN_WIDTH = 1024;

// Pages that exist only in the desktop layout.
export const DESKTOP_ONLY_ROUTES = ['DesktopDashboard', 'DesktopMarks'];

// True in a web browser window at least DESKTOP_MIN_WIDTH wide. Follows
// window resizes. Always false in the phone app.
export function useIsDesktop() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= DESKTOP_MIN_WIDTH;
}

// The course the teacher is working on: the nearest page in the stack that
// was opened for a course, else their first course this term.
export function currentOfferingId(state, myOfferings) {
  const routes = state ? state.routes : [];
  for (let i = routes.length - 1; i >= 0; i -= 1) {
    const p = routes[i].params;
    if (p && p.offeringId) return p.offeringId;
  }
  return myOfferings && myOfferings.length ? myOfferings[0].id : null;
}

export default function DesktopTeacherShell({ desktop, state, navigation, children }) {
  const { myOfferings, logout, fromAdmin } = useContext(TeacherContext);

  // Narrowing the window on a desktop-only page: put the phone home page
  // under whatever is open, so the phone layout always has its tabs.
  const root = state.routes[0];
  useEffect(() => {
    if (desktop || !DESKTOP_ONLY_ROUTES.includes(root.name)) return;
    const rest = state.routes.slice(1);
    navigation.reset({ index: rest.length, routes: [{ name: 'TeacherTabs' }, ...rest] });
  }, [desktop, root.name]); // eslint-disable-line react-hooks/exhaustive-deps

  const offeringId = currentOfferingId(state, myOfferings);
  return (
    <View style={desktop ? s.row : s.fill}>
      {desktop ? (
        <Sidebar
          active={sectionOf(state)}
          onSelect={(key) => openSection(navigation, key, offeringId)}
          onLogout={logout}
          logoutLabel={fromAdmin ? 'Back to admin' : 'Log out'}
          attainmentAvailable={Boolean(offeringId)}
        />
      ) : null}
      <View style={s.fill}>{children}</View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row', backgroundColor: C.bg },
  fill: { flex: 1 },
});
