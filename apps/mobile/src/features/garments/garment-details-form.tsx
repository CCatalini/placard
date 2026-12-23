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
  onSubmit: (details: GarmentDetails) => void;
  isSaving: boolean;
  /** Error from the last attempt to save. */
  error: string | null;
};

export function GarmentDetailsForm({ onSubmit, isSaving, error }: Props) {
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category | null>(null);
  const [colorName, setColorName] = useState<string | null>(null);
  const [seasons, setSeasons] = useState<Season[]>([]);
  const [formality, setFormality] = useState<Formality | null>(null);
  const [invalid, setInvalid] = useState<string | null>(null);

  const toggleSeason = (season: Season) =>
    setSeasons((current) =>
      current.includes(season) ? current.filter((item) => item !== season) : [...current, season],
    );

  function submit() {
    const trimmedName = name.trim();
    if (!trimmedName) return setInvalid('Ponele un nombre a la prenda.');
    if (!category) return setInvalid('Elegí qué tipo de prenda es.');
    if (seasons.length === 0) return setInvalid('Elegí al menos una temporada.');
    if (!formality) return setInvalid('Elegí qué tan arreglada es.');
    setInvalid(null);
    onSubmit({
      name: trimmedName,
      category,
      color_name: colorName,
      color_hex: COLORS.find((color) => color.value === colorName)?.swatch ?? null,
      seasons,
      formality,
    });
  }

  return (
    <View style={styles.form}>
      <TextField
        label="Nombre"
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
        label="Temporada (podés elegir varias)"
        options={SEASONS}
        selected={seasons}
        onToggle={toggleSeason}
        multiple
      />
      <OptionGroup
        label="Estilo"
        options={FORMALITIES}
        selected={formality ? [formality] : []}
        onToggle={setFormality}
      />
      <FormMessage text={invalid ?? error} />
      <Button label="Guardar prenda" isLoading={isSaving} onPress={submit} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { width: '100%', maxWidth: 400, gap: 20 },
});
