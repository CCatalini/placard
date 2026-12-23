import { brandColors } from '@placard/shared';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import {
  GestureDetector,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';

import {
  clampFraming,
  type Framing,
  getDisplaySize,
  MAX_ZOOM,
  MIN_ZOOM,
  type Size,
  zoomBy,
} from '@/lib/photo/crop';

const ZOOM_STEP = 1.25;

type Props = {
  uri: string;
  image: Size;
  frame: Size;
  framing: Framing;
  onChange: (update: (current: Framing) => Framing) => void;
};

/** Drag and pinch the photo behind a fixed frame. The buttons do the same without gestures. */
export function PhotoFramer({ uri, image, frame, framing, onChange }: Props) {
  const zoom = (factor: number) => onChange((current) => zoomBy(current, factor, image, frame));

  const pan = usePanGesture({
    runOnJS: true,
    minDistance: 0,
    onUpdate: ({ changeX, changeY }) =>
      onChange((current) =>
        clampFraming(
          {
            zoom: current.zoom,
            offsetX: current.offsetX + changeX,
            offsetY: current.offsetY + changeY,
          },
          image,
          frame,
        ),
      ),
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    onUpdate: ({ scaleChange }) => zoom(scaleChange),
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  const display = getDisplaySize(image, frame, framing.zoom);

  return (
    <View style={styles.container}>
      <GestureDetector gesture={gesture}>
        <View style={[styles.frame, frame]} testID="photo-frame">
          <Image
            source={{ uri }}
            accessibilityLabel="Tu foto"
            style={{
              position: 'absolute',
              width: display.width,
              height: display.height,
              left: (frame.width - display.width) / 2 + framing.offsetX,
              top: (frame.height - display.height) / 2 + framing.offsetY,
            }}
          />
          <View style={styles.guide} />
        </View>
      </GestureDetector>
      <View style={styles.zoom}>
        <ZoomButton
          symbol="−"
          label="Alejar"
          disabled={framing.zoom <= MIN_ZOOM}
          onPress={() => zoom(1 / ZOOM_STEP)}
        />
        <ZoomButton
          symbol="+"
          label="Acercar"
          disabled={framing.zoom >= MAX_ZOOM}
          onPress={() => zoom(ZOOM_STEP)}
        />
      </View>
    </View>
  );
}

function ZoomButton(props: {
  symbol: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.label}
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.zoomButton, props.disabled && styles.zoomButtonDisabled]}
    >
      <Text style={styles.zoomSymbol}>{props.symbol}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', gap: 16 },
  frame: { overflow: 'hidden', borderRadius: 20, backgroundColor: brandColors.pink },
  guide: {
    position: 'absolute',
    top: '6%',
    bottom: '6%',
    left: '8%',
    right: '8%',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#FFFFFF',
    borderRadius: 12,
    pointerEvents: 'none',
  },
  zoom: { flexDirection: 'row', gap: 16 },
  zoomButton: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 24,
    backgroundColor: brandColors.pink,
  },
  zoomButtonDisabled: { opacity: 0.4 },
  zoomSymbol: { fontSize: 24, lineHeight: 28, color: brandColors.wine },
});
