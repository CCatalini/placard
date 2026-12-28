import { StyleSheet, Text, View } from 'react-native';

import { OptionGroup } from '@/components/option-group';
import { colors, fonts } from '@/lib/theme';

const OPTIONS = [
  { value: 'yes', label: 'Sí, dale' },
  { value: 'no', label: 'No, gracias' },
] as const;

type Props = { value: boolean | null; onChange: (sharesUsage: boolean) => void };

/** Asks for permission to measure how the app is used. */
export function UsageChoice({ value, onChange }: Props) {
  return (
    <View style={styles.container}>
      <OptionGroup
        label="¿Compartís cómo usás la app?"
        options={OPTIONS}
        selected={value === null ? [] : [value ? 'yes' : 'no']}
        onToggle={(option) => onChange(option === 'yes')}
      />
      <Text style={styles.hint}>
        Nos cuenta qué partes de Placard sirven, por ejemplo si guardaste un outfit, y si algo
        falla. Nunca tus fotos, tu nombre ni lo que escribís.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.wine },
});
