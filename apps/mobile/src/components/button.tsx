import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/lib/theme';

type Props = {
  label: string;
  /** For screen readers, when the label alone isn't enough. */
  'aria-label'?: string;
  onPress: () => unknown;
  /** "google" follows Google's rules for its sign-in button. */
  variant?: 'primary' | 'secondary' | 'google' | 'link';
  icon?: ReactNode;
  isLoading?: boolean;
  disabled?: boolean;
};

const TEXT_COLORS = {
  primary: colors.white,
  secondary: colors.cherry,
  google: '#1F1F1F',
  link: colors.cherry,
} as const;

export function Button({
  label,
  'aria-label': ariaLabel = label,
  onPress,
  variant = 'primary',
  icon,
  isLoading = false,
  disabled = false,
}: Props) {
  const isDisabled = disabled || isLoading;
  const textColor = TEXT_COLORS[variant];
  return (
    <Pressable
      role="button"
      aria-label={ariaLabel}
      aria-busy={isLoading}
      disabled={isDisabled}
      onPress={() => void onPress()}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        (pressed || isDisabled) && styles.dimmed,
      ]}
    >
      {isLoading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <>
          {icon}
          <Text style={[styles.label, { color: textColor }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 24,
  },
  primary: { backgroundColor: colors.cherry },
  secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.cherry },
  google: { backgroundColor: colors.white, borderWidth: 1, borderColor: '#747775' },
  link: { minHeight: 44 },
  dimmed: { opacity: 0.6 },
  label: { flexShrink: 1, fontFamily: fonts.bodyStrong, fontSize: 16, textAlign: 'center' },
});
