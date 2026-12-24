import { describe, expect, it } from 'vitest';

import type { Category, Formality } from '../garments/options';
import { describeOutfitUsage, getHabits, getHistory, sortWorn } from './history';
import type { Occasion } from './options';

const today = '2026-12-24';

const look = (
  id: string,
  garmentIds: string[],
  wornOn: string[],
  occasion: Occasion | null = 'uni',
) => ({ id, garmentIds, wornOn, occasion });

const garment = (
  id: string,
  color_name: string | null,
  formality: Formality | null = null,
  category: Category = 'top',
) => ({
  id,
  category,
  color_name,
  formality,
});

describe('getHistory', () => {
  it('adds the uses of the same garments in any order, once per day', () => {
    const worn = [
      look('a', ['remera', 'jean'], ['2026-12-20', '2026-12-24']),
      look('b', ['jean', 'remera'], ['2026-12-20', '2026-12-10']),
      look('c', ['remera', 'jean', 'zapas'], ['2026-12-22']),
    ];
    expect(getHistory(worn, ['jean', 'remera'], today)).toEqual({
      wearCount: 3,
      lastWornOn: '2026-12-24',
      wornTodayId: 'a',
    });
  });

  it('is empty for an outfit never worn', () => {
    expect(getHistory([], ['jean'], today)).toEqual({
      wearCount: 0,
      lastWornOn: null,
      wornTodayId: null,
    });
  });
});

describe('sortWorn', () => {
  const worn = [
    look('once', ['a'], ['2026-12-23']),
    look('twice', ['b'], ['2026-12-01', '2026-12-02']),
    look('old', ['c'], ['2026-11-01']),
    look('twice again', ['b'], ['2026-12-03']),
  ];
  const idsOf = (looks: { id: string }[]) => looks.map(({ id }) => id);

  it('puts the most worn first, without repeating outfits', () => {
    expect(idsOf(sortWorn(worn, 'most'))).toEqual(['twice', 'once', 'old']);
  });

  it('puts first the ones worn longest ago', () => {
    expect(idsOf(sortWorn(worn, 'longest-ago'))).toEqual(['old', 'twice', 'once']);
  });
});

describe('describeOutfitUsage', () => {
  it('says how many times and when', () => {
    expect(describeOutfitUsage({ wearCount: 0, lastWornOn: null }, today)).toBeNull();
    expect(describeOutfitUsage({ wearCount: 1, lastWornOn: today }, today)).toBe(
      'Lo usaste 1 vez. Último uso: hoy.',
    );
    expect(describeOutfitUsage({ wearCount: 4, lastWornOn: '2026-12-19' }, today)).toBe(
      'Lo usaste 4 veces. Último uso: hace 5 días.',
    );
  });
});

describe('getHabits', () => {
  const garments = [
    garment('zapas', 'Blanco', 1, 'shoes'),
    garment('remera', 'Blanco', 1),
    garment('camisa', 'Celeste', 2),
    garment('jean', 'Azul', 1),
  ];

  it('waits for enough uses', () => {
    const worn = [look('a', ['remera', 'jean'], ['2026-12-20', '2026-12-21'])];
    expect(getHabits(worn, garments)).toBeNull();
  });

  it('counts uses, not outfits, and leaves the shoes out', () => {
    const worn = [
      look('a', ['remera', 'jean', 'zapas'], ['2026-12-20', '2026-12-21', '2026-12-22']),
      look('b', ['camisa', 'jean', 'zapas'], ['2026-12-23'], 'work'),
    ];
    expect(getHabits(worn, garments)).toEqual({
      total: 4,
      garment: { value: garments[3], count: 4 },
      colors: { value: ['Azul', 'Blanco'], count: 4 },
      occasion: { value: 'uni', count: 3 },
      formality: { value: 1, count: 3 },
    });
  });

  it('leaves out what never repeats or is missing', () => {
    const worn = [
      look('a', ['x'], ['2026-12-20'], null),
      look('b', ['y'], ['2026-12-21'], null),
      look('c', ['z'], ['2026-12-22'], 'night'),
    ];
    const plain = [garment('x', null), garment('y', 'Rojo'), garment('z', null)];
    expect(getHabits(worn, plain)).toEqual({
      total: 3,
      garment: null,
      colors: null,
      occasion: null,
      formality: null,
    });
  });
});
