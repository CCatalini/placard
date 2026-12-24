import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { OptionGroup } from '@/components/option-group';
import { TextField } from '@/components/text-field';
import { colors, fonts } from '@/lib/theme';

import type { MoreOutfits } from './ai';
import { type Direction, getDirections, MAX_PROMPT_LENGTH, toggleDirection } from './options';

type Props = {
  garments: readonly { lastWornOn: string | null }[];
  today: string;
  /** No requests left. */
  disabled: boolean;
  onSubmit: (more: MoreOutfits) => void;
};

/** Asks what to aim for before building more outfits. Choosing or writing something is required. */
export function DirectionForm({ garments, today, disabled, onSubmit }: Props) {
  const [directions, setDirections] = useState<Direction[]>([]);
  const [text, setText] = useState('');
  const directionText = text.trim() || null;
  const isEmpty = directions.length === 0 && !directionText;

  return (
    <View style={styles.form}>
      <Text role="heading" aria-level={2} style={styles.title}>
        ¿Querés 2 más?
      </Text>
      <OptionGroup
        label="Decime para dónde vamos"
        options={getDirections(garments, today)}
        selected={directions}
        onToggle={(direction) => setDirections(toggleDirection(directions, direction))}
        multiple
      />
      <TextField
        label="O contame con tus palabras"
        placeholder="Con la pollera negra, más colorido…"
        value={text}
        onChangeText={setText}
        maxLength={MAX_PROMPT_LENGTH}
        autoCorrect
        spellCheck
      />
      <Button
        label="Armar 2 más"
        disabled={disabled || isEmpty}
        onPress={() => onSubmit({ directions, directionText })}
      />
      {isEmpty && !disabled && (
        <Text style={styles.hint}>Elegí una opción o escribí algo para seguir.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, padding: 16, borderRadius: 20, backgroundColor: colors.pink },
  title: { fontFamily: fonts.title, fontSize: 20, color: colors.wine },
  hint: { fontFamily: fonts.body, fontSize: 14, textAlign: 'center', color: colors.wine },
});
