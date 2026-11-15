// TeacherPortalScreen.js
// Placeholder for the teacher portal, which is being built separately.
// To plug it in: replace this screen's component in App.js (route name
// "TeacherPortal"). It receives route.params.teacherId and .name.
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from '../components/Icon';
import { Button } from '../components/ui';
import { colors, space } from '../theme';

export default function TeacherPortalScreen({ route, navigation }) {
  const name = route.params?.name;
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.body}>
        <Icon name="book" size={40} color={colors.primary} />
        <Text style={styles.title}>Teacher portal</Text>
        <Text style={styles.text}>
          {name ? `${name}'s classes, attendance and marks will open here.` : 'Classes, attendance and marks will open here.'} The teacher portal isn't connected to this build yet.
        </Text>
        <Button
          label={navigation.canGoBack() ? 'Back' : 'Back to sign in'}
          variant="secondary"
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Login'))}
          style={{ marginTop: space.xl, alignSelf: 'stretch' }}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xxl },
  title: { fontSize: 24, fontWeight: '800', color: colors.ink, marginTop: space.md },
  text: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: space.sm, lineHeight: 22 },
});
