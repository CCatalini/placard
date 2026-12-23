import { brandColors } from '@placard/shared';
import { Pressable, StyleSheet, Text } from 'react-native';

type Props = {
  label: string;
  onPress: () => void;
  variant?: 'filled' | 'outlined';
  disabled?: boolean;
};

export function PrimaryButton({ label, onPress, variant = 'filled', disabled = false }: Props) {
  const isFilled = variant === 'filled';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isFilled ? styles.filled : styles.outlined,
        (pressed || disabled) && styles.dimmed,
      ]}
    >
      <Text style={[styles.label, isFilled ? styles.filledLabel : styles.outlinedLabel]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: brandColors.cherry,
  },
  filled: { backgroundColor: brandColors.cherry },
  outlined: { backgroundColor: 'transparent' },
  dimmed: { opacity: 0.6 },
  label: { fontSize: 17, fontWeight: '600' },
  filledLabel: { color: '#FFFFFF' },
  outlinedLabel: { color: brandColors.cherry },
});
