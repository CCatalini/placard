import { describe, expect, it } from 'vitest';

import { chartTop, describeChange, formatAverage, formatDay, toShare } from './format';

describe('admin format', () => {
  it('writes days without moving them to another time zone', () => {
    expect(formatDay('2026-12-01')).toBe('1 dic');
  });

  it('compares with the period before', () => {
    expect(describeChange(5, 2, 7)).toBe('3 más que en los 7 días anteriores');
    expect(describeChange(2, 5, 84)).toBe('3 menos que en las 12 semanas anteriores');
    expect(describeChange(2, 2, 30)).toBe('Igual que en los 30 días anteriores');
  });

  it('has no share of nothing', () => {
    expect(toShare(0, 0)).toBeNull();
    expect(toShare(1, 3)).toBe(33);
  });

  it('writes averages with one decimal', () => {
    expect(formatAverage(17, 5)).toBe('3,4');
    expect(formatAverage(6, 3)).toBe('2');
    expect(formatAverage(0, 0)).toBeNull();
  });

  it('ends the axis in a round number', () => {
    expect([[], [3], [5], [11], [21], [101]].map(chartTop)).toEqual([4, 4, 10, 20, 50, 200]);
  });
});
