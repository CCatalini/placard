import { describe, expect, it } from 'vitest';

import {
  buildPrompt,
  type Garment,
  type OutfitRequest,
  readAnswer,
  readRequest,
} from './outfits.ts';

const now = new Date('2026-12-24T12:00:00Z');
const request: OutfitRequest = {
  occasion: 'uni',
  weather: 'hot',
  isRainy: false,
  prompt: null,
  fixedId: null,
  shown: [],
  directions: [],
  directionText: null,
};

function garment(id: string, category: Garment['category'], rest: Partial<Garment> = {}): Garment {
  return {
    id,
    name: id,
    category,
    color_name: null,
    seasons: null,
    formality: null,
    wear_count: 0,
    last_worn_on: null,
    ...rest,
  };
}

// The codes are p1 to p7, in this order.
const wardrobe = [
  garment('remera', 'top'),
  garment('jean', 'bottom'),
  garment('vestido', 'dress'),
  garment('zapas', 'shoes'),
  garment('tacos', 'shoes'),
  garment('campera', 'outerwear'),
  garment('pollera', 'bottom'),
];
const { codes } = buildPrompt(request, wardrobe, [], now);

const read = (outfits: unknown[], rest: Partial<OutfitRequest> = {}) =>
  readAnswer({ outfits }, codes, { ...request, ...rest });
const idsOf = (...garments: string[][]) =>
  read(garments.map((codesOfOutfit) => ({ garments: codesOfOutfit, reason: 'Va.' }))).map(
    ({ garmentIds }) => garmentIds,
  );

describe('readAnswer', () => {
  it('turns codes into garments, in the order of the card', () => {
    expect(read([{ garments: ['p4', 'p2', 'p1'], reason: ' Combina bien. ' }])).toEqual([
      { garmentIds: ['remera', 'jean', 'zapas'], reason: 'Combina bien.' },
    ]);
  });

  it('drops outfits that make no sense', () => {
    expect(idsOf(['p1'])).toEqual([]);
    expect(idsOf(['p3', 'p1'])).toEqual([]);
    expect(idsOf(['p1', 'p2', 'p7'])).toEqual([]);
    expect(idsOf(['p3', 'p4', 'p5'])).toEqual([]);
  });

  it('drops invented garments', () => {
    expect(idsOf(['p1', 'p2', 'p99'])).toEqual([]);
  });

  it('drops repeated outfits, also with another coat', () => {
    expect(idsOf(['p1', 'p2'], ['p2', 'p1', 'p6'])).toEqual([['remera', 'jean']]);
    expect(
      read([{ garments: ['p1', 'p2'], reason: '' }], { shown: [['jean', 'remera', 'campera']] }),
    ).toEqual([]);
  });

  it('requires the fixed garment', () => {
    const outfits = read(
      [
        { garments: ['p3'], reason: '' },
        { garments: ['p1', 'p7'], reason: '' },
      ],
      { fixedId: 'pollera' },
    );
    expect(outfits.map(({ garmentIds }) => garmentIds)).toEqual([['remera', 'pollera']]);
  });

  it('drops a reason that shows the codes, but keeps the outfit', () => {
    expect(read([{ garments: ['p3'], reason: 'p3 va solo' }])).toEqual([
      { garmentIds: ['vestido'], reason: null },
    ]);
  });

  it('survives an answer with another shape', () => {
    for (const answer of [null, [], {}, { outfits: 'no' }, { outfits: [null, { garments: [1] }] }])
      expect(readAnswer(answer, codes, request)).toEqual([]);
  });
});

describe('directions', () => {
  const worn = [
    garment('remera', 'top', { last_worn_on: '2026-12-22' }),
    garment('camisa', 'top', { last_worn_on: '2026-10-01' }),
    garment('jean', 'bottom', { last_worn_on: '2026-12-10' }),
    garment('pollera', 'bottom', { last_worn_on: '2026-12-10' }),
  ];
  const more = (rest: Partial<OutfitRequest>) =>
    buildPrompt({ ...request, shown: [['remera', 'jean']], ...rest }, worn, [], now);

  it('asks for three outfits first, and two more with a direction', () => {
    expect(buildPrompt(request, worn, [], now).prompt).toContain('Armá 3 outfits');
    const { prompt } = more({ directions: ['dressier'], directionText: 'con pollera' });
    expect(prompt).toContain('Algo más arreglado');
    expect(prompt).toContain('Con sus palabras: "con pollera"');
    expect(prompt).toContain('Armá 2 outfits');
  });

  it('requires a garment of each direction', () => {
    const { required, prompt } = more({ directions: ['reuse', 'recent', 'unused', 'different'] });
    expect(required.map((group) => group.map(({ id }) => id))).toEqual([
      ['remera', 'jean'],
      ['remera'],
      ['camisa'],
    ]);
    expect(prompt).toContain('al menos una de estas prendas: p1, p3.');
  });

  it('drops outfits that ignore it', () => {
    const { codes: all, required } = more({ directions: ['unused'] });
    const outfits = [
      { garments: ['p1', 'p4'], reason: '' },
      { garments: ['p2', 'p4'], reason: '' },
    ];
    expect(readAnswer({ outfits }, all, request, required)).toEqual([
      { garmentIds: ['camisa', 'pollera'], reason: null },
    ]);
  });

  it('requires nothing when no garment suits', () => {
    const { required } = buildPrompt({ ...request, directions: ['recent'] }, wardrobe, [], now);
    expect(required).toEqual([]);
  });
});

describe('buildPrompt', () => {
  it('describes what is known of each garment', () => {
    const { prompt } = buildPrompt(
      { ...request, prompt: 'algo cómodo' },
      [
        garment('a', 'top', {
          name: 'Camisa',
          color_name: 'Celeste',
          seasons: ['summer', 'mid'],
          formality: 2,
          wear_count: 3,
          last_worn_on: '2026-12-20',
        }),
        garment('b', 'bottom', { name: null }),
      ],
      [{ occasion: 'work', garmentIds: ['a', 'b', 'deleted'] }],
      now,
    );
    expect(prompt).toContain(
      'p1: parte de arriba, "Camisa", color celeste, para verano y media estación, ropa casual arreglada, usada 3 veces, la última hace 4 días',
    );
    expect(prompt).toContain('p2: parte de abajo, sin usar');
    expect(prompt).toContain('Pedido de la usuaria: "algo cómodo"');
    expect(prompt).toContain('p1 + p2 (para ir a trabajar)');
  });

  it('always sends the fixed garment of a large wardrobe', () => {
    const many = Array.from({ length: 300 }, (_, i) => garment(`${i}`, 'top'));
    const fixed = garment('fija', 'top', { last_worn_on: '2026-12-23' });
    const result = buildPrompt({ ...request, fixedId: 'fija' }, [...many, fixed], [], now);
    expect(result.codes.size).toBe(150);
    expect([...result.codes.values()]).toContain(fixed);
  });
});

describe('readRequest', () => {
  const body = { occasion: 'uni', weather: 'hot', isRainy: false };

  it('fills in what is optional', () => {
    expect(readRequest({ ...body, prompt: '  ' })).toEqual(request);
  });

  it('rejects what the app never sends', () => {
    for (const wrong of [
      null,
      { ...body, occasion: 'toString' },
      { ...body, isRainy: 'no' },
      { ...body, prompt: 'a'.repeat(201) },
      { ...body, shown: [[1]] },
      { ...body, directions: ['toString'] },
    ])
      expect(() => readRequest(wrong)).toThrow();
  });
});
