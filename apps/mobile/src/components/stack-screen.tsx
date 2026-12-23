import Ionicons from '@expo/vector-icons/Ionicons';
import type { PropsWithChildren } from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '@/lib/theme';

/** Frame of the screens that open on top of the tabs. */
export function StackScreen({ onBack, children }: PropsWithChildren<{ onBack: () => void }>) {
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable role="button" onPress={onBack} style={styles.back}>
          <Ionicons name="chevron-back" size={22} color={colors.cherry} aria-hidden />
          <Text style={styles.backLabel}>Volver</Text>
        </Pressable>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.blush },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: 448,
    alignSelf: 'center',
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 8,
    paddingBottom: 24,
  },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' },
  backLabel: { fontFamily: fonts.bodyStrong, fontSize: 16, color: colors.cherry },
});
