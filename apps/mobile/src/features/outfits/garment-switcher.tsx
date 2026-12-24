import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import type { Garment } from '@/features/garments/garments';
import { FRAME_ASPECT_RATIO } from '@/lib/photo/crop';
import { colors, fonts } from '@/lib/theme';

import { pickAround } from './mixer';

const GAP = 8;
// Garments drawn at each side of the current one, so the next ones are ready.
const NEIGHBORS = 2;
/** Dragging less than this part of a garment goes back to it. */
const MIN_DRAG = 0.25;

type Props = {
  /** "Arriba" */
  label: string;
  /** At least one. */
  garments: Garment[];
  /** Where it starts. From then on, the switcher knows where it is. */
  initialId: string | undefined;
  onChange: (id: string) => void;
  /** Width of each photo. */
  width: number;
};

/** Goes through the garments of a category with the arrows or by swiping. It never ends. */
export function GarmentSwitcher({ label, garments, initialId, onChange, width }: Props) {
  // Grows or shrinks without limit as it goes around, so it always slides the right way.
  const [position, setPosition] = useState(() =>
    Math.max(
      0,
      garments.findIndex(({ id }) => id === initialId),
    ),
  );
  const slide = useSharedValue(position);
  const step = width + GAP;
  const height = width / FRAME_ASPECT_RATIO;
  const canSwitch = garments.length > 1;
  const current = pickAround(garments, position)!;
  const index = garments.indexOf(current);

  function moveTo(next: number) {
    slide.value = withTiming(next, { duration: 220 });
    if (next === position) return;
    setPosition(next);
    onChange(pickAround(garments, next)!.id);
  }

  const pan = usePanGesture({
    runOnJS: true,
    enabled: canSwitch,
    // Up and down is for scrolling the page.
    activeOffsetX: [-10, 10],
    failOffsetY: [-10, 10],
    // Lets the browser scroll the page from here. As a prop of the detector, the web
    // version of the library loses it.
    // @ts-expect-error It works here too, but the types don't list it.
    touchAction: 'pan-y',
    onUpdate: ({ translationX }) => {
      slide.value = position - translationX / step;
    },
    onDeactivate: ({ translationX }) => {
      const moved = -translationX / step;
      const garmentsMoved =
        Math.abs(moved) < MIN_DRAG
          ? 0
          : Math.sign(moved) * Math.max(1, Math.round(Math.abs(moved)));
      moveTo(position + garmentsMoved);
    },
  });

  const stripStyle = useAnimatedStyle(() => ({ transform: [{ translateX: -slide.value * step }] }));

  const offsets = canSwitch
    ? Array.from({ length: 2 * NEIGHBORS + 1 }, (_, offset) => offset - NEIGHBORS)
    : [0];

  return (
    <View role="group" aria-label={label} style={styles.switcher}>
      <GestureDetector gesture={pan}>
        <View style={[styles.window, { height }]}>
          <Animated.View style={[styles.strip, { width, marginLeft: -width / 2 }, stripStyle]}>
            {offsets.map((offset) => {
              const garment = pickAround(garments, position + offset)!;
              return (
                <View
                  key={position + offset}
                  aria-hidden={offset !== 0}
                  style={[
                    styles.photoFrame,
                    { width, height, left: (position + offset) * step },
                    offset !== 0 && styles.neighbor,
                  ]}
                >
                  {garment.thumbUrl ? (
                    <Image
                      source={{ uri: garment.thumbUrl }}
                      alt={offset === 0 ? garment.title : ''}
                      style={styles.photo}
                    />
                  ) : (
                    <Text style={styles.name}>{garment.title}</Text>
                  )}
                </View>
              );
            })}
          </Animated.View>
        </View>
      </GestureDetector>
      {canSwitch && (
        <>
          <Arrow
            icon="chevron-back"
            label={`${label}: anterior`}
            side="left"
            onPress={() => moveTo(position - 1)}
          />
          <Arrow
            icon="chevron-forward"
            label={`${label}: siguiente`}
            side="right"
            onPress={() => moveTo(position + 1)}
          />
        </>
      )}
      <Text role="status" numberOfLines={1} style={styles.name}>
        {current.title}
        {canSwitch && ` (${index + 1} de ${garments.length})`}
      </Text>
    </View>
  );
}

type ArrowProps = {
  icon: 'chevron-back' | 'chevron-forward';
  label: string;
  side: 'left' | 'right';
  onPress: () => void;
};

function Arrow({ icon, label, side, onPress }: ArrowProps) {
  return (
    <Pressable
      role="button"
      aria-label={label}
      onPress={onPress}
      style={({ pressed }) => [styles.arrow, { [side]: 8 }, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={24} color={colors.cherry} />
    </Pressable>
  );
}

const ARROW_SIZE = 48;

const styles = StyleSheet.create({
  switcher: { gap: 4, justifyContent: 'center' },
  window: { overflow: 'hidden' },
  strip: { position: 'absolute', top: 0, bottom: 0, left: '50%' },
  photoFrame: { position: 'absolute', top: 0, alignItems: 'center', justifyContent: 'center' },
  neighbor: { opacity: 0.35 },
  photo: { width: '100%', height: '100%' },
  name: {
    paddingHorizontal: 16,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    color: colors.wine,
  },
  arrow: {
    position: 'absolute',
    top: '50%',
    width: ARROW_SIZE,
    height: ARROW_SIZE,
    marginTop: -ARROW_SIZE / 2 - 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: ARROW_SIZE / 2,
    backgroundColor: colors.white,
  },
  pressed: { opacity: 0.6 },
});
