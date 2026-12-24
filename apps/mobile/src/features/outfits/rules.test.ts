import { describe, expect, it } from 'vitest';

import type { OutfitRequest } from './options';
import { buildOutfits, canBuildOutfit, type Wearable } from './rules';

const today = '2026-12-23';
const uni: OutfitRequest = { occasion: 'uni', weather: 'mild', isRainy: false, prompt: null };

/** By default it has only what the app requires: the category. Worn yesterday. */
function garment(id: string, category: Wearable['category'], rest: Partial<Wearable> = {}) {
  return {
    id,
    title: id,
    category,
    color_name: null,
    seasons: null,
    formality: null,
    wearCount: 1,
    lastWornOn: '2026-12-22',
    ...rest,
  } satisfies Wearable;
}

const build = (
  garments: Wearable[],
  request: Partial<OutfitRequest> = {},
  options: Partial<Parameters<typeof buildOutfits>[2]> = {},
) => buildOutfits(garments, { ...uni, ...request }, { today, ...options });

const idsOf = (outfits: { garments: Wearable[] }[]) =>
  outfits.map(({ garments }) => garments.map(({ id }) => id));

describe('buildOutfits', () => {
  it('works with garments that only have a category', () => {
    const outfits = build([
      garment('remera', 'top'),
      garment('jean', 'bottom'),
      garment('zapas', 'shoes'),
    ]);
    expect(idsOf(outfits)).toEqual([['remera', 'jean', 'zapas']]);
  });

  it('returns nothing without a base', () => {
    expect(build([garment('remera', 'top'), garment('zapas', 'shoes')])).toEqual([]);
  });

  it('never mixes a dress with a top or a bottom', () => {
    const outfits = build([
      garment('vestido', 'dress'),
      garment('remera', 'top'),
      garment('jean', 'bottom'),
    ]);
    expect(idsOf(outfits)).toHaveLength(2);
    expect(idsOf(outfits)).toContainEqual(['vestido']);
    expect(idsOf(outfits)).toContainEqual(['remera', 'jean']);
  });

  it('puts the least worn first, and says why', () => {
    const [first] = build([
      garment('remera', 'top'),
      garment('camisa', 'top', { lastWornOn: '2026-10-01' }),
      garment('jean', 'bottom'),
    ]);
    expect(idsOf([first!])).toEqual([['camisa', 'jean']]);
    expect(first!.reason).toBe('Hace 83 días que no usás «camisa».');
  });

  it('leaves out what does not suit the weather or the occasion', () => {
    const outfits = build(
      [
        garment('musculosa', 'top', { seasons: ['summer'], lastWornOn: null }),
        garment('blusa de fiesta', 'top', { formality: 3, lastWornOn: null }),
        garment('sweater', 'top', { seasons: ['winter'], formality: 1 }),
        garment('jean', 'bottom'),
      ],
      { weather: 'cold' },
    );
    expect(idsOf(outfits)).toEqual([['sweater', 'jean']]);
  });

  it('uses a poor match when there is nothing better, and warns', () => {
    const [outfit] = build(
      [garment('musculosa', 'top', { seasons: ['summer'] }), garment('jean', 'bottom')],
      { weather: 'cold' },
    );
    expect(outfit!.notes[0]).toContain('«musculosa» no es lo ideal');
  });

  it('still gives several outfits when the only shoes do not suit', () => {
    const outfits = build([
      garment('a', 'top'),
      garment('b', 'top'),
      garment('jean', 'bottom'),
      garment('tacos', 'shoes', { formality: 3 }),
    ]);
    expect(outfits).toHaveLength(2);
  });

  it('adds a coat in the cold and in the rain, not in the heat', () => {
    const garments = [
      garment('remera', 'top'),
      garment('jean', 'bottom'),
      garment('tapado', 'outerwear', { seasons: ['winter'] }),
    ];
    expect(idsOf(build(garments, { weather: 'cold' }))[0]).toContain('tapado');
    expect(idsOf(build(garments, { isRainy: true }))[0]).toContain('tapado');
    expect(idsOf(build(garments))[0]).not.toContain('tapado');
    expect(idsOf(build(garments, { weather: 'hot' }))[0]).not.toContain('tapado');
  });

  it('avoids several bright colors together', () => {
    const [first] = build([
      garment('roja', 'top', { color_name: 'Rojo' }),
      garment('blanca', 'top', { color_name: 'Blanco' }),
      garment('verde', 'bottom', { color_name: 'Verde' }),
    ]);
    expect(idsOf([first!])).toEqual([['blanca', 'verde']]);
  });

  it('prefers a forgotten garment over matching colors', () => {
    const [first] = build([
      garment('roja', 'top', { color_name: 'Rojo', lastWornOn: '2026-10-01' }),
      garment('blanca', 'top', { color_name: 'Blanco' }),
      garment('verde', 'bottom', { color_name: 'Verde' }),
    ]);
    expect(idsOf([first!])).toEqual([['roja', 'verde']]);
  });

  it('puts the fixed garment in every outfit, even if it does not suit', () => {
    const garments = [
      garment('fiesta', 'top', { formality: 3, seasons: ['summer'] }),
      garment('remera', 'top'),
      garment('vestido', 'dress'),
      garment('jean', 'bottom'),
      garment('pollera', 'bottom'),
    ];
    const outfits = build(garments, { weather: 'cold' }, { fixedId: 'fiesta' });
    expect(outfits).toHaveLength(2);
    for (const ids of idsOf(outfits)) expect(ids).toContain('fiesta');
  });

  it('gives three different outfits, and then others until none is left', () => {
    const garments = [
      ...['a', 'b'].map((id) => garment(id, 'top')),
      ...['c', 'd'].map((id) => garment(id, 'bottom')),
      garment('collar', 'accessory'),
      garment('aros', 'accessory'),
    ];
    const first = build(garments);
    const second = build(garments, {}, { shown: first });
    expect(first).toHaveLength(3);
    expect(second).toHaveLength(1);
    expect(build(garments, {}, { shown: [...first, ...second] })).toEqual([]);
  });

  it('answers quickly with a large wardrobe', () => {
    const categories = ['top', 'bottom', 'dress', 'outerwear', 'shoes', 'accessory'] as const;
    const garments = Array.from({ length: 600 }, (_, i) => garment(`${i}`, categories[i % 6]!));
    const start = performance.now();
    expect(build(garments, { weather: 'cold' })).toHaveLength(3);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('canBuildOutfit', () => {
  const dress = garment('vestido', 'dress');
  const top = garment('remera', 'top');
  const bottom = garment('jean', 'bottom');

  it('needs a dress, or a top and a bottom', () => {
    expect(canBuildOutfit([top], null)).toBe(false);
    expect(canBuildOutfit([dress], null)).toBe(true);
    expect(canBuildOutfit([top, bottom], null)).toBe(true);
  });

  it('needs a pair for the fixed garment', () => {
    expect(canBuildOutfit([dress, top], 'remera')).toBe(false);
    expect(canBuildOutfit([dress, top], 'vestido')).toBe(true);
  });
});
