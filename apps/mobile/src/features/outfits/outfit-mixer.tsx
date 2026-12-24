import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { EmptyState } from '@/components/empty-state';
import { OptionGroup } from '@/components/option-group';
import type { Garment } from '@/features/garments/garments';
import { type Category, CATEGORIES, FORMALITIES, SEASONS } from '@/features/garments/options';
import { BACKDROP } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import { GarmentSwitcher } from './garment-switcher';
import type { SavedLooks } from './looks';
import { MixedOutfitActions } from './mixed-outfit-actions';
import {
  type Base,
  EXTRAS,
  type Extra,
  filterMixable,
  getBases,
  getSlots,
  type MixFilters,
  NO_MIX_FILTERS,
} from './mixer';

type Props = {
  garments: Garment[];
  today: string;
  /** Garment to start with. */
  fixed: Garment | undefined;
  /** null when outfits can't be saved. */
  saved: SavedLooks | null;
};

const BASE_LABELS: Record<Base, string> = { pair: 'Arriba y abajo', dress: 'Vestido' };

// The clothes are what matters: the rest goes smaller, to fit on the screen.
const WIDTHS: Record<Category, number> = {
  top: 150,
  bottom: 150,
  dress: 220,
  outerwear: 136,
  shoes: 104,
  accessory: 104,
};

const labelOf = (category: Category) =>
  CATEGORIES.find(({ value }) => value === category)?.label ?? '';

const toggle = <T,>(current: T | null, value: T) => (current === value ? null : value);

/** Outfits without AI: she dresses the outfit herself, changing one garment at a time. */
export function OutfitMixer({ garments, today, fixed, saved }: Props) {
  const bases = getBases(garments);
  const [chosenBase, setChosenBase] = useState<Base>(
    fixed?.category === 'dress' ? 'dress' : 'pair',
  );
  const [extras, setExtras] = useState<Extra[]>(() =>
    EXTRAS.filter((extra) => extra === fixed?.category),
  );
  const [selectedIds, setSelectedIds] = useState<Partial<Record<Category, string>>>(
    fixed ? { [fixed.category]: fixed.id } : {},
  );
  const [filters, setFilters] = useState(NO_MIX_FILTERS);
  const [areFiltersOpen, setAreFiltersOpen] = useState(false);

  const base = bases.includes(chosenBase) ? chosenBase : bases[0];
  if (!base) {
    return (
      <EmptyState
        icon="shirt-outline"
        title="Faltan prendas"
        text="Para armar un outfit necesitás al menos un vestido, o una prenda de arriba y una de abajo."
      />
    );
  }

  const available = filterMixable(garments, filters, today);
  const slots = getSlots(base, extras).map((category) => {
    const options = available.filter((garment) => garment.category === category);
    const selected = options.find(({ id }) => id === selectedIds[category]) ?? options[0];
    return { category, options, selected };
  });
  const outfit = slots.flatMap(({ selected }) => selected ?? []);
  const isComplete = outfit.length === slots.length;
  const availableExtras = CATEGORIES.filter(
    (option): option is { value: Extra; label: string } =>
      EXTRAS.some((extra) => extra === option.value) &&
      garments.some(({ category }) => category === option.value),
  );
  const filterCount = Object.values(filters).filter(Boolean).length;
  const changeFilters = (change: Partial<MixFilters>) => setFilters({ ...filters, ...change });

  return (
    <View style={styles.mixer}>
      {bases.length > 1 && (
        <OptionGroup
          label="¿Qué te ponés?"
          options={bases.map((value) => ({ value, label: BASE_LABELS[value] }))}
          selected={[base]}
          onToggle={setChosenBase}
        />
      )}
      <View style={styles.filterBar}>
        <Button
          label={`${areFiltersOpen ? 'Cerrar filtros' : 'Filtrar prendas'}${filterCount > 0 ? ` (${filterCount})` : ''}`}
          variant="link"
          onPress={() => setAreFiltersOpen(!areFiltersOpen)}
        />
        {filterCount > 0 && (
          <Button label="Quitar" variant="link" onPress={() => setFilters(NO_MIX_FILTERS)} />
        )}
      </View>
      {areFiltersOpen && (
        <View style={styles.filters}>
          <OptionGroup
            label="Temporada"
            options={SEASONS}
            selected={filters.season ? [filters.season] : []}
            onToggle={(season) => changeFilters({ season: toggle(filters.season, season) })}
            multiple
          />
          <OptionGroup
            label="Estilo"
            options={FORMALITIES}
            selected={filters.formality ? [filters.formality] : []}
            onToggle={(formality) =>
              changeFilters({ formality: toggle(filters.formality, formality) })
            }
            multiple
          />
          <OptionGroup
            label="Uso"
            options={[{ value: 'forgotten', label: 'Olvidadas' }]}
            selected={filters.onlyForgotten ? ['forgotten'] : []}
            onToggle={() => changeFilters({ onlyForgotten: !filters.onlyForgotten })}
            multiple
          />
        </View>
      )}

      <View role="group" aria-label="Tu outfit" style={styles.stage}>
        {slots.map(({ category, options, selected }) =>
          selected ? (
            <GarmentSwitcher
              // Starts over when the filters leave other garments.
              key={`${category} ${options.map(({ id }) => id).join()}`}
              label={labelOf(category)}
              garments={options}
              initialId={selected.id}
              onChange={(id) => setSelectedIds((current) => ({ ...current, [category]: id }))}
              width={WIDTHS[category]}
            />
          ) : (
            <Text key={category} role="status" style={styles.empty}>
              {`${labelOf(category)}: ninguna prenda con esos filtros.`}
            </Text>
          ),
        )}
      </View>

      {availableExtras.length > 0 && (
        <OptionGroup
          label="Sumale"
          options={availableExtras}
          selected={extras}
          onToggle={(extra) =>
            setExtras(
              extras.includes(extra) ? extras.filter((one) => one !== extra) : [...extras, extra],
            )
          }
          multiple
        />
      )}

      {isComplete && (
        <MixedOutfitActions
          // Each combination is worn and saved on its own.
          key={outfit.map(({ id }) => id).join()}
          garments={outfit}
          today={today}
          saved={saved}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mixer: { gap: 16 },
  filterBar: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginVertical: -12,
    marginRight: -12,
  },
  filters: { gap: 16, padding: 16, borderRadius: 20, backgroundColor: colors.pink },
  stage: { gap: 8, paddingVertical: 12, borderRadius: 20, backgroundColor: BACKDROP },
  empty: {
    padding: 24,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    color: colors.wine,
  },
});
