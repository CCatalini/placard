import { describe, expect, it } from 'vitest';

import type { Category } from './options';
import { summarizeWardrobe, toPercent } from './summary';

const today = '2026-12-23';
const garment = (id: string, category: Category, lastWornOn: string | null) => ({
  id,
  category,
  wearCount: lastWornOn ? 1 : 0,
  lastWornOn,
});

describe('summarizeWardrobe', () => {
  it('counts 30 days of use, today included', () => {
    const { recent } = summarizeWardrobe(
      [
        garment('today', 'top', today),
        garment('day 30', 'top', '2026-11-24'),
        garment('day 31', 'top', '2026-11-23'),
        garment('never', 'top', null),
      ],
      today,
    );
    expect(recent).toEqual({ worn: 2, total: 4 });
  });

  it('separates the categories and leaves out the empty ones', () => {
    const { byCategory } = summarizeWardrobe(
      [garment('a', 'top', today), garment('b', 'top', null), garment('c', 'shoes', null)],
      today,
    );
    expect(Object.fromEntries(byCategory)).toEqual({
      top: { worn: 1, total: 2 },
      shoes: { worn: 0, total: 1 },
    });
  });

  it('lists the forgotten ones: worn longest ago first, then never worn, oldest first', () => {
    const { forgotten } = summarizeWardrobe(
      [
        garment('never, new', 'top', null),
        garment('september', 'top', '2026-09-01'),
        garment('in use', 'top', '2026-12-20'),
        garment('june', 'top', '2026-06-01'),
        garment('never, old', 'top', null),
      ],
      today,
    );
    expect(forgotten.map(({ id }) => id)).toEqual([
      'june',
      'september',
      'never, old',
      'never, new',
    ]);
  });
});

describe('toPercent', () => {
  it('rounds, and an empty group is 0', () => {
    expect(toPercent({ worn: 2, total: 3 })).toBe(67);
    expect(toPercent({ worn: 0, total: 0 })).toBe(0);
  });
});
