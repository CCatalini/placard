import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { OptionGroup } from '@/components/option-group';
import { TextField } from '@/components/text-field';

import type { GarmentDetails } from './garments';
import {
  CATEGORIES,
  type Category,
  COLORS,
  FORMALITIES,
  type Formality,
  type Season,
  SEASONS,
} from './options';

type Props = {
  /** Starting values: a garment that already exists, or what the app saw in the photo. */
  initialDetails?: Partial<GarmentDetails>;
  submitLabel?: string;
  onSubmit: (details: GarmentDetails) => void;
  isSaving: boolean;
  /** Error from the last attempt to save. */
  error: string | null;
};

export function GarmentDetailsForm({
  initialDetails,
  submitLabel = 'Guardar prenda',
  onSubmit,
  isSaving,
  error,
}: Props) {
  const [name, setName] = useState(initialDetails?.name ?? '');
  const [category, setCategory] = useState<Category | null>(initialDetails?.category ?? null);
  const [colorName, setColorName] = useState<string | null>(initialDetails?.color_name ?? null);
  const [seasons, setSeasons] = useState<Season[]>(initialDetails?.seasons ?? []);
  const [formality, setFormality] = useState<Formality | null>(initialDetails?.formality ?? null);
  const [invalid, setInvalid] = useState<string | null>(null);

  const toggleSeason = (season: Season) =>
    setSeasons((current) =>
      current.includes(season) ? current.filter((item) => item !== season) : [...current, season],
    );

  function submit() {
    if (!category) return setInvalid('Elegí qué tipo de prenda es.');
    setInvalid(null);
    onSubmit({
      name: name.trim() || null,
      category,
      color_name: colorName,
      // A measured color is more precise than the one in the list.
      color_hex:
        (colorName !== null && colorName === initialDetails?.color_name
          ? initialDetails.color_hex
          : null) ??
        COLORS.find((color) => color.value === colorName)?.swatch ??
        null,
      seasons: seasons.length > 0 ? seasons : null,
      formality,
    });
  }

  return (
    <View style={styles.form}>
      <TextField
        label="Nombre (opcional)"
        placeholder="Remera blanca"
        value={name}
        onChangeText={setName}
        maxLength={60}
      />
      <OptionGroup
        label="Tipo"
        options={CATEGORIES}
        selected={category ? [category] : []}
        onToggle={setCategory}
      />
      <OptionGroup
        label="Color (opcional)"
        options={COLORS}
        selected={colorName ? [colorName] : []}
        onToggle={(color) => setColorName((current) => (current === color ? null : color))}
      />
      <OptionGroup
        label="Temporada (opcional, podés elegir varias)"
        options={SEASONS}
        selected={seasons}
        onToggle={toggleSeason}
        multiple
      />
      <OptionGroup
        label="Estilo (opcional)"
        options={FORMALITIES}
        selected={formality ? [formality] : []}
        onToggle={(value) => setFormality((current) => (current === value ? null : value))}
      />
      <FormMessage text={invalid ?? error} />
      <Button label={submitLabel} isLoading={isSaving} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 400, gap: 20 },
});
