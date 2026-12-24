import { describe, expect, it } from 'vitest';

import {
  filterMixable,
  getBases,
  getSlots,
  type Mixable,
  NO_MIX_FILTERS,
  pickAround,
} from './mixer';

const today = '2026-12-24';

/** By default it has only what the app requires: the category. Worn yesterday. */
function garment(id: string, category: Mixable['category'], rest: Partial<Mixable> = {}): Mixable {
  return {
    id,
    category,
    seasons: null,
    formality: null,
    wearCount: 1,
    lastWornOn: '2026-12-23',
    ...rest,
  };
}

describe('getBases', () => {
  it('offers what there are garments for', () => {
    const top = garment('remera', 'top');
    const bottom = garment('jean', 'bottom');
    const dress = garment('vestido', 'dress');
    expect(getBases([top, bottom, dress])).toEqual(['pair', 'dress']);
    expect(getBases([top, bottom])).toEqual(['pair']);
    expect(getBases([top, dress])).toEqual(['dress']);
    expect(getBases([top])).toEqual([]);
  });
});

describe('getSlots', () => {
  it('goes from head to toe, whatever the order the extras were added in', () => {
    expect(getSlots('pair', [])).toEqual(['top', 'bottom']);
    expect(getSlots('pair', ['shoes', 'outerwear'])).toEqual([
      'outerwear',
      'top',
      'bottom',
      'shoes',
    ]);
    expect(getSlots('dress', ['accessory', 'shoes'])).toEqual(['dress', 'shoes', 'accessory']);
  });
});

describe('filterMixable', () => {
  const garments = [
    garment('sin datos', 'top'),
    garment('lino', 'top', { seasons: ['summer', 'mid'], formality: 2 }),
    garment('polera', 'top', { seasons: ['winter'], formality: 2, lastWornOn: '2026-07-01' }),
  ];
  const idsWith = (filters: Partial<typeof NO_MIX_FILTERS>) =>
    filterMixable(garments, { ...NO_MIX_FILTERS, ...filters }, today).map(({ id }) => id);

  it('keeps everything without filters', () => {
    expect(idsWith({})).toEqual(['sin datos', 'lino', 'polera']);
  });

  it('combines the filters and leaves out garments without the data', () => {
    expect(idsWith({ formality: 2 })).toEqual(['lino', 'polera']);
    expect(idsWith({ formality: 2, season: 'summer' })).toEqual(['lino']);
    expect(idsWith({ onlyForgotten: true })).toEqual(['polera']);
  });
});

describe('pickAround', () => {
  it('goes around in both directions', () => {
    const items = ['a', 'b', 'c'];
    expect([-4, -1, 0, 2, 3].map((position) => pickAround(items, position))).toEqual([
      'c',
      'c',
      'a',
      'c',
      'a',
    ]);
    expect(pickAround([], 0)).toBeUndefined();
  });
});
