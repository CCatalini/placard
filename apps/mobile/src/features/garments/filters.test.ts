import { describe, expect, it } from 'vitest';

import { filterGarments, NO_FILTERS } from './filters';

const today = '2026-12-23';
const trousers = {
  title: 'Pantalón de lino',
  category: 'bottom',
  color_name: 'Beige',
  wearCount: 1,
  lastWornOn: '2026-12-20',
} as const;
const jeans = {
  title: 'Jean recto',
  category: 'bottom',
  color_name: 'Azul',
  wearCount: 0,
  lastWornOn: null,
} as const;
const shirt = {
  title: 'Camisa',
  category: 'top',
  color_name: null,
  wearCount: 3,
  lastWornOn: '2026-10-01',
} as const;
const garments = [trousers, jeans, shirt];

describe('filterGarments', () => {
  it('shows everything without filters', () => {
    expect(filterGarments(garments, NO_FILTERS, today)).toEqual(garments);
  });

  it('searches the name and the color, ignoring case, accents and word order', () => {
    const search = (text: string) =>
      filterGarments(garments, { ...NO_FILTERS, search: text }, today);
    expect(search(' PANTALON ')).toEqual([trousers]);
    expect(search('beige pantalón')).toEqual([trousers]);
    expect(search('azul')).toEqual([jeans]);
    expect(search('campera')).toEqual([]);
  });

  it('keeps only the forgotten ones', () => {
    expect(filterGarments(garments, { ...NO_FILTERS, onlyForgotten: true }, today)).toEqual([
      jeans,
      shirt,
    ]);
  });

  it('combines filters', () => {
    expect(
      filterGarments(garments, { search: '', category: 'bottom', onlyForgotten: true }, today),
    ).toEqual([jeans]);
  });
});
