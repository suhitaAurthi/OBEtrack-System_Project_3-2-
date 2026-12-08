// WebFrame — on a wide browser window, keeps a portal in a centred column
// instead of stretching it across the whole screen. On phones (and narrow
// windows) it does nothing.
import React from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { C } from '../theme';

export const FRAME_WIDTH = 960;

export default function WebFrame({ children, maxWidth = FRAME_WIDTH, full = false }) {
  if (Platform.OS !== 'web') return children;
  // The same views every time (only the style changes), so resizing the
  // window never resets the page the user is on.
  return (
    <View style={s.outer}>
      <View style={[s.column, !full && { maxWidth }, !full && s.edges]}>{children}</View>
    </View>
  );
}

// Wraps a screen component in a WebFrame.
export function framed(Screen, maxWidth) {
  function Framed(props) {
    return (
      <WebFrame maxWidth={maxWidth}>
        <Screen {...props} />
      </WebFrame>
    );
  }
  Framed.displayName = `Framed(${Screen.displayName || Screen.name || 'Screen'})`;
  return Framed;
}

const s = StyleSheet.create({
  outer: { flex: 1, backgroundColor: C.bg },
  column: { flex: 1, width: '100%', alignSelf: 'center', backgroundColor: C.bg },
  edges: { borderLeftWidth: 1, borderRightWidth: 1, borderColor: C.line },
});
