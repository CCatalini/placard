import { describe, expect, it } from 'vitest';

import type { Mask } from './cutout';
import { findWornGarments, isWorn, keepMainObject } from './worn';

const SIZE = 40;
const UPPER = 1;
const LOWER = 2;
const FULL = 3;

type Area = { kind?: number; box: [left: number, top: number, right: number, bottom: number] };

/** A photo with the given areas, each painted with its own color. */
function scene(areas: (Area & { gray?: number })[]) {
  const clothes = new Float32Array(SIZE * SIZE * 4);
  const pixels = new Uint8ClampedArray(SIZE * SIZE * 4).fill(255);
  const object = new Float32Array(SIZE * SIZE);
  for (let i = 0; i < SIZE * SIZE; i++) clothes[i * 4] = 1;
  for (const { kind = 0, gray = 100, box } of areas) {
    forEachPixel(box, (i) => {
      object[i] = 1;
      clothes.fill(0, i * 4, i * 4 + 4);
      clothes[i * 4 + kind] = 1;
      pixels.fill(gray, i * 4, i * 4 + 3);
    });
  }
  return { clothes, pixels, object: { data: object, width: SIZE, height: SIZE } };
}

function forEachPixel([left, top, right, bottom]: Area['box'], paint: (index: number) => void) {
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) paint(y * SIZE + x);
}

function find(areas: Parameters<typeof scene>[0]): Mask[] {
  const { clothes, object, pixels } = scene(areas);
  return findWornGarments(clothes, object, pixels);
}

const areaOf = ({ data }: Mask) => Array.from(data).filter((value) => value >= 0.5).length;

describe('isWorn', () => {
  const { object } = scene([{ box: [0, 0, 20, 40] }]);
  const skin = (box: Area['box']) => {
    const data = new Float32Array(SIZE * SIZE);
    forEachPixel(box, (i) => (data[i] = 1));
    return data;
  };

  it('needs skin on the object, not around it', () => {
    expect(isWorn(object, skin([0, 0, 20, 4]))).toBe(true);
    expect(isWorn(object, skin([20, 0, 40, 40]))).toBe(false);
    expect(isWorn(object, skin([0, 0, 0, 0]))).toBe(false);
  });
});

describe('findWornGarments', () => {
  it('leaves out the person', () => {
    const garments = find([
      { box: [10, 0, 30, 10] },
      { kind: UPPER, box: [10, 10, 30, 30] },
      { box: [10, 30, 30, 35] },
    ]);
    expect(garments.map(areaOf)).toEqual([400]);
  });

  it('puts the most visible garment first', () => {
    const garments = find([
      { kind: UPPER, box: [10, 0, 30, 10] },
      { kind: LOWER, box: [10, 10, 30, 40] },
    ]);
    expect(garments.map(areaOf)).toEqual([600, 200]);
  });

  it('ignores a garment that barely shows', () => {
    const garments = find([
      { kind: UPPER, box: [0, 0, 30, 30] },
      { kind: LOWER, box: [30, 30, 40, 40] },
    ]);
    expect(garments.map(areaOf)).toEqual([900]);
  });

  it('fills a patch that the model took for something else', () => {
    const garments = find([
      { kind: UPPER, box: [10, 0, 30, 30] },
      { kind: FULL, gray: 200, box: [15, 20, 20, 25] },
    ]);
    expect(garments.map(areaOf)).toEqual([600]);
  });

  it('joins the halves of a dress, but not a top and a skirt', () => {
    const halves = (skirt: number) =>
      find([
        { kind: UPPER, gray: 100, box: [10, 0, 30, 15] },
        { kind: FULL, gray: skirt, box: [10, 15, 30, 40] },
      ]).map(areaOf);
    expect(halves(110)).toEqual([800]);
    expect(halves(200)).toEqual([500, 300]);
  });

  it('finds nothing when there are no clothes', () => {
    expect(find([{ box: [0, 0, 40, 40] }])).toEqual([]);
  });
});

describe('keepMainObject', () => {
  it('drops the loose bits and keeps both shoes', () => {
    const { object } = scene([
      { box: [0, 0, 15, 30] },
      { box: [20, 0, 35, 30] },
      { box: [38, 38, 40, 40] },
    ]);
    expect(areaOf(keepMainObject(object))).toBe(900);
  });
});
