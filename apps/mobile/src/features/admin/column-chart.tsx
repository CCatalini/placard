import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { colors, fonts } from '@/lib/theme';

import { chartTop, formatDay, formatNumber } from './format';
import { panelText } from './panel';

const HEIGHT = 140;

type Props = {
  /** What the columns count, in plural: "cuentas activas". */
  unit: string;
  points: readonly { day: string; value: number }[];
  bucketDays: number;
};

/** Columns by day or by week. Pointing at one, or tapping it, says its number. */
export function ColumnChart({ unit, points, bucketDays }: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [isTable, setIsTable] = useState(false);
  const top = chartTop(points.map(({ value }) => value));
  const describe = (day: string) =>
    bucketDays === 1 ? formatDay(day) : `Semana del ${formatDay(day)}`;
  // Without a selection, the latest one.
  const shown = points.find(({ day }) => day === selected) ?? points.at(-1);

  return (
    <View style={styles.container}>
      {isTable ? (
        <View role="table" aria-label={unit}>
          {points.map(({ day, value }) => (
            <View key={day} role="row" style={styles.tableRow}>
              <Text role="cell" style={panelText.body}>
                {describe(day)}
              </Text>
              <Text role="cell" style={[panelText.strong, styles.number]}>
                {formatNumber(value)}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <>
          {shown && (
            <Text aria-live="polite" style={panelText.body}>
              <Text style={panelText.strong}>{formatNumber(shown.value)}</Text> {unit} ·{' '}
              {describe(shown.day)}
            </Text>
          )}
          <View style={styles.plot}>
            <View style={styles.axis}>
              {[top, top / 2, 0].map((tick) => (
                <Text key={tick} style={styles.tick}>
                  {formatNumber(tick)}
                </Text>
              ))}
            </View>
            <View style={styles.columns}>
              {[0, HEIGHT / 2, HEIGHT - 1].map((y) => (
                <View key={y} style={[styles.line, { top: y }]} />
              ))}
              {points.map(({ day, value }) => (
                <Pressable
                  key={day}
                  role="button"
                  aria-label={`${describe(day)}: ${formatNumber(value)} ${unit}`}
                  onPress={() => setSelected(day)}
                  onFocus={() => setSelected(day)}
                  onHoverIn={() => setSelected(day)}
                  style={styles.slot}
                >
                  <View
                    style={[
                      styles.column,
                      { height: (value / top) * HEIGHT },
                      day === selected && styles.selected,
                    ]}
                  />
                </Pressable>
              ))}
            </View>
          </View>
          {points.length > 0 && (
            <View aria-hidden style={styles.ends}>
              <Text style={styles.tick}>{formatDay(points[0]!.day)}</Text>
              <Text style={styles.tick}>{formatDay(points.at(-1)!.day)}</Text>
            </View>
          )}
        </>
      )}
      <Button
        label={isTable ? 'Ver gráfico' : 'Ver tabla'}
        aria-label={`${isTable ? 'Ver gráfico' : 'Ver tabla'}: ${unit}`}
        variant="link"
        onPress={() => setIsTable(!isTable)}
      />
    </View>
  );
}

const AXIS_WIDTH = 36;

const styles = StyleSheet.create({
  container: { gap: 8 },
  plot: { flexDirection: 'row', gap: 8, paddingVertical: 8 },
  // Each number is centered on its line.
  axis: {
    width: AXIS_WIDTH,
    height: HEIGHT + 16,
    marginVertical: -8,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  tick: { fontFamily: fonts.body, fontSize: 12, lineHeight: 16, color: colors.wine },
  columns: { flex: 1, height: HEIGHT, flexDirection: 'row' },
  line: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: colors.blush },
  slot: { flex: 1, height: HEIGHT, justifyContent: 'flex-end', paddingHorizontal: 1 },
  column: {
    width: '100%',
    maxWidth: 24,
    alignSelf: 'center',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    backgroundColor: colors.cherry,
  },
  selected: { backgroundColor: colors.wine },
  ends: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: AXIS_WIDTH + 8 },
  tableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderColor: colors.blush,
  },
  number: { fontVariant: ['tabular-nums'] },
});
