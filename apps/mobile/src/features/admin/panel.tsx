import type { PropsWithChildren } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '@/lib/theme';

import { formatNumber } from './format';

/** A block of the panel, always inside a Row. Two fit side by side on a computer. */
export function Card({
  title,
  hint,
  children,
}: PropsWithChildren<{ title: string; hint?: string }>) {
  return (
    <View style={[styles.surface, styles.card]}>
      <View style={styles.heading}>
        <Text role="heading" aria-level={2} style={styles.title}>
          {title}
        </Text>
        {hint && <Text style={panelText.hint}>{hint}</Text>}
      </View>
      {children}
    </View>
  );
}

export function Row({ children }: PropsWithChildren) {
  return <View style={styles.row}>{children}</View>;
}

export function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <View style={[styles.surface, styles.tile]}>
      <Text style={panelText.body}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
      <Text style={panelText.hint}>{hint}</Text>
    </View>
  );
}

/** A name and its number. share draws a bar, from 0 to 100. */
export function Figure({ label, value, share }: { label: string; value: number; share?: number }) {
  return (
    <View style={styles.figure}>
      <View style={styles.figureText}>
        <Text style={[panelText.body, styles.label]}>{label}</Text>
        <Text style={panelText.strong}>{formatNumber(value)}</Text>
      </View>
      {share !== undefined && (
        <View aria-hidden style={styles.track}>
          <View style={[styles.fill, { width: `${share}%` }]} />
        </View>
      )}
    </View>
  );
}

export const panelText = StyleSheet.create({
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22, color: colors.wine },
  strong: { fontFamily: fonts.bodyStrong, fontSize: 15, lineHeight: 22, color: colors.wine },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.wine },
});

const styles = StyleSheet.create({
  surface: { padding: 16, borderRadius: 16, backgroundColor: colors.white },
  // Wide enough for the charts; below two of these, one per line.
  card: { flexGrow: 1, flexShrink: 1, flexBasis: 400, minWidth: 0, gap: 16 },
  tile: { flexGrow: 1, flexShrink: 1, flexBasis: 150, gap: 4 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  heading: { gap: 4 },
  title: { fontFamily: fonts.title, fontSize: 20, color: colors.wine },
  value: { fontFamily: fonts.bodyStrong, fontSize: 32, lineHeight: 40, color: colors.wine },
  figure: { gap: 6 },
  figureText: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  label: { flexShrink: 1 },
  track: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: colors.pink },
  fill: { height: '100%', borderRadius: 4, backgroundColor: colors.cherry },
});
