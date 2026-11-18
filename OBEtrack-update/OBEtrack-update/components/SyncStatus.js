// SyncStatus — a small bar at the bottom of the app (online mode) when a
// change could not be saved on the server. Tap to dismiss; "Reload" fetches
// everything from the server again.
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDepartment } from '../context/DepartmentContext';
import { C } from '../theme';

export default function SyncStatus() {
  const { online, syncError, clearSyncError, reload, session } = useDepartment();
  const insets = useSafeAreaInsets();
  if (!online || !syncError) return null;
  return (
    <View style={[s.bar, { paddingBottom: 10 + insets.bottom }]} pointerEvents="box-none">
      <TouchableOpacity style={{ flex: 1 }} onPress={clearSyncError}>
        <Text style={s.text}>{syncError}</Text>
        <Text style={s.sub}>Tap to dismiss</Text>
      </TouchableOpacity>
      {session && (
        <TouchableOpacity style={s.btn} onPress={() => { clearSyncError(); reload().catch(() => {}); }}>
          <Text style={s.btnText}>Reload</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#7F1D1D', paddingHorizontal: 16, paddingTop: 10, flexDirection: 'row', alignItems: 'center' },
  text: { color: '#fff', fontSize: 13, fontWeight: '600' },
  sub: { color: '#FECACA', fontSize: 11, marginTop: 2 },
  btn: { marginLeft: 12, borderWidth: 1, borderColor: '#FECACA', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
  btnText: { color: '#fff', fontWeight: '700', fontSize: 12 },
});
