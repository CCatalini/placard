import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { colors, fonts } from '@/lib/theme';

type Props = {
  label: string;
  /** For screen readers, when the label alone isn't enough. */
  'aria-label'?: string;
  onPress: () => unknown;
  variant?: 'primary' | 'secondary' | 'link';
  isLoading?: boolean;
  disabled?: boolean;
};

export function Button({
  label,
  'aria-label': ariaLabel = label,
  onPress,
  variant = 'primary',
  isLoading = false,
  disabled = false,
}: Props) {
  const isDisabled = disabled || isLoading;
  const textColor = variant === 'primary' ? colors.white : colors.cherry;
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
        <Text style={[styles.label, { color: textColor }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    borderRadius: 24,
  },
  primary: { backgroundColor: colors.cherry },
  secondary: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.cherry },
  link: { minHeight: 44 },
  dimmed: { opacity: 0.6 },
  label: { fontFamily: fonts.bodyStrong, fontSize: 16, textAlign: 'center' },
});
