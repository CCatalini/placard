import { describe, expect, it } from 'vitest';

import { COLORS } from '../../features/garments/options';
import { compareColors, measureColor } from './color';

type Rgb = [red: number, green: number, blue: number];

const toRgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;

/** 100x100 pixels: the first ones take the first color, and so on. The rest is transparent. */
function photo(...parts: [color: Rgb, count: number][]) {
  const data = new Uint8ClampedArray(100 * 100 * 4);
  let i = 0;
  for (const [color, count] of parts)
    for (let n = 0; n < count; n++) data.set([...color, 255], 4 * i++);
  return { data, width: 100, height: 100 };
}

describe('measureColor', () => {
  it.each(COLORS.map(({ value, swatch }) => [value, swatch]))('names %s', (name, swatch) => {
    expect(measureColor(photo([toRgb(swatch), 5000]))).toEqual({
      hex: swatch.toLowerCase(),
      name,
    });
  });

  it('names common fabrics', () => {
    const fabrics: [string, Rgb][] = [
      ['Azul', [43, 58, 92]],
      ['Blanco', [205, 203, 206]],
      ['Negro', [38, 38, 40]],
      ['Verde', [84, 86, 50]],
      ['Rosa', [184, 58, 122]],
    ];
    for (const [name, color] of fabrics)
      expect(measureColor(photo([color, 5000]))?.name).toBe(name);
  });

  it('takes the color that covers the most, with its folds', () => {
    const red = photo([[190, 40, 45], 3000], [[150, 28, 34], 2000], [[250, 250, 250], 4000]);
    expect(measureColor(red)?.name).toBe('Rojo');
  });

  it('needs a garment', () => {
    expect(measureColor(photo())).toBeNull();
  });
});

describe('compareColors', () => {
  it('tells apart different colors, but not the same one with less light', () => {
    expect(compareColors('#2b3a5c', '#35466b')).toBeLessThan(10);
    expect(compareColors('#2b3a5c', '#c5282f')).toBeGreaterThan(25);
  });
});
