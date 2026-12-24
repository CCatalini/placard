import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { TabScreen } from '@/components/tab-screen';
import { GarmentLoader } from '@/features/garments/garment-loader';
import type { Garment } from '@/features/garments/garments';
import { useSavedLooks } from '@/features/outfits/looks';
import { OutfitBuilder } from '@/features/outfits/outfit-builder';
import { SavedOutfits } from '@/features/outfits/saved-outfits';
import { WornOutfits } from '@/features/outfits/worn-outfits';
import { colors, fonts } from '@/lib/theme';
import { useToday } from '@/lib/use-today';

export default function OutfitsScreen() {
  // The garment page opens this tab with the garment to build around.
  const { garmentId } = useLocalSearchParams<{ garmentId?: string }>();
  return (
    <TabScreen title="Outfits">
      <GarmentLoader select={(garments) => garments}>
        {(garments) => (
          // The key starts over when the garment changes.
          <Outfits
            key={garmentId ?? ''}
            garments={garments}
            fixed={garments.find(({ id }) => id === garmentId)}
          />
        )}
      </GarmentLoader>
    </TabScreen>
  );
}

type Section = 'build' | 'saved' | 'worn';

function Outfits({ garments, fixed }: { garments: Garment[]; fixed: Garment | undefined }) {
  const today = useToday();
  const [view, setView] = useState<Section>('build');
  // Without saved outfits (still loading, or no connection) building still works.
  const { data: saved = null } = useSavedLooks();

  return (
    <>
      {saved && (
        <View role="tablist" style={styles.tabs}>
          <Tab label="Crear" isActive={view === 'build'} onPress={() => setView('build')} />
          <Tab label="Guardados" isActive={view === 'saved'} onPress={() => setView('saved')} />
          {saved.canWear && (
            <Tab label="Usados" isActive={view === 'worn'} onPress={() => setView('worn')} />
          )}
        </View>
      )}
      {/* Hidden instead of removed, to come back to the same outfits. */}
      <View style={[styles.view, view !== 'build' && styles.hidden]}>
        <OutfitBuilder
          garments={garments}
          today={today}
          fixed={fixed}
          onClearFixed={() => router.setParams({ garmentId: undefined })}
          saved={saved}
        />
      </View>
      {saved && view === 'saved' && <SavedOutfits {...saved} garments={garments} today={today} />}
      {saved?.canWear && view === 'worn' && (
        <WornOutfits
          {...saved}
          garments={garments}
          today={today}
          onBuildWith={(id) => {
            setView('build');
            router.setParams({ garmentId: id });
          }}
        />
      )}
    </>
  );
}

function Tab({
  label,
  isActive,
  onPress,
}: {
  label: string;
  isActive: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      role="tab"
      aria-selected={isActive}
      onPress={onPress}
      style={[styles.tab, isActive && styles.activeTab]}
    >
      <Text style={[styles.tabLabel, isActive && styles.activeTabLabel]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 26, backgroundColor: colors.white },
  tab: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  activeTab: { backgroundColor: colors.pink },
  tabLabel: { fontFamily: fonts.body, fontSize: 15, color: colors.wine },
  activeTabLabel: { fontFamily: fonts.bodyStrong },
  view: { flexGrow: 1, gap: 16 },
  hidden: { display: 'none' },
});
