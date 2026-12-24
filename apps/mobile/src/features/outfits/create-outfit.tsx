import { type ComponentProps, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type Option, OptionGroup } from '@/components/option-group';

import { OutfitBuilder } from './outfit-builder';
import { OutfitMixer } from './outfit-mixer';

type Mode = 'ai' | 'manual';

const MODES: readonly Option<Mode>[] = [
  { value: 'ai', label: 'Con IA' },
  { value: 'manual', label: 'Armarlo yo' },
];

type Props = Omit<ComponentProps<typeof OutfitBuilder>, 'onBuildManually'>;

/** The two ways of making an outfit: the AI suggests some, or she mixes her clothes. */
export function CreateOutfit(props: Props) {
  const [mode, setMode] = useState<Mode>('ai');
  return (
    <>
      <OptionGroup label="¿Cómo lo armamos?" options={MODES} selected={[mode]} onToggle={setMode} />
      {/* Hidden instead of removed, to come back to the same outfits. */}
      <View style={[styles.mode, mode !== 'ai' && styles.hidden]}>
        <OutfitBuilder {...props} onBuildManually={() => setMode('manual')} />
      </View>
      <View style={[styles.mode, mode !== 'manual' && styles.hidden]}>
        <OutfitMixer {...props} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  mode: { flexGrow: 1, gap: 16 },
  hidden: { display: 'none' },
});
