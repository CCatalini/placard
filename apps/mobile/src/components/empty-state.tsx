import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/lib/theme';

type Props = { icon: ComponentProps<typeof Ionicons>['name']; title: string; text: string };

export function EmptyState({ icon, title, text }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.icon}>
        <Ionicons name={icon} size={36} color={colors.cherry} aria-hidden />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  icon: {
    width: 80,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 40,
    backgroundColor: colors.pink,
  },
  title: { fontFamily: fonts.title, fontSize: 22, textAlign: 'center', color: colors.wine },
  text: {
    maxWidth: 320,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight: 24,
    textAlign: 'center',
    color: colors.wine,
  },
});
