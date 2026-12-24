import { StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '@/components/empty-state';
import type { Garment } from '@/features/garments/garments';
import { colors, fonts } from '@/lib/theme';

import { getHistory } from './history';
import type { Look, SavedLooks } from './looks';
import { getLookGarments, StoredOutfit } from './stored-outfit';

type Props = SavedLooks & { garments: Garment[]; today: string };

/** Apart, the ones she already wore and the ideas she never tried. */
export function SavedOutfits({ looks, worn, canLike, canWear, garments, today }: Props) {
  const visible = looks.filter((look) => getLookGarments(look, garments).length > 0);
  if (visible.length === 0) {
    return (
      <EmptyState
        icon="bookmark-outline"
        title="Todavía no guardaste ninguno"
        text="Cuando un outfit te guste, tocá «Guardar» y lo vas a encontrar acá."
      />
    );
  }

  const renderLook = (look: Look) => (
    <StoredOutfit key={look.id} look={look} canLike={canLike} garments={garments} today={today} />
  );
  if (!canWear) return visible.map(renderLook);

  const isWorn = (look: Look) => getHistory(worn, look.garmentIds, today).wearCount > 0;
  const groups = [
    { title: 'Ya los usaste', looks: visible.filter(isWorn) },
    { title: 'Ideas sin estrenar', looks: visible.filter((look) => !isWorn(look)) },
  ];
  return groups
    .filter((group) => group.looks.length > 0)
    .map((group) => (
      <View key={group.title} style={styles.group}>
        <Text role="heading" aria-level={2} style={styles.title}>
          {group.title} ({group.looks.length})
        </Text>
        {group.looks.map(renderLook)}
      </View>
    ));
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  title: { fontFamily: fonts.bodyStrong, fontSize: 16, color: colors.wine },
});
