import { describe, expect, it } from 'vitest';

import { findGarmentBox, fitInside, getCenteredRect, toOpacity } from './cutout';

const SIZE = 100;
const image = { width: 1000, height: 2000 };

/** A rectangle of the mask, with the given certainty. */
function mask(left: number, top: number, right: number, bottom: number, value = 1) {
  const data = new Float32Array(SIZE * SIZE);
  for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) data[y * SIZE + x] = value;
  return { data, width: SIZE, height: SIZE };
}

describe('findGarmentBox', () => {
  it('finds the garment, in photo pixels', () => {
    expect(findGarmentBox(mask(20, 10, 60, 90), image)).toEqual({
      x: 200,
      y: 200,
      width: 400,
      height: 1600,
    });
  });

  it('ignores a loose pixel', () => {
    const photo = mask(20, 10, 60, 90);
    photo.data[99 * SIZE + 99] = 1;
    expect(findGarmentBox(photo, image)?.width).toBe(400);
  });

  it('gives up when there is no garment, or nothing but garment', () => {
    expect(findGarmentBox(mask(0, 0, 0, 0), image)).toBeNull();
    expect(findGarmentBox(mask(50, 50, 55, 55), image)).toBeNull();
    expect(findGarmentBox(mask(0, 0, 100, 100), image)).toBeNull();
  });

  it('gives up when the model hesitates', () => {
    expect(findGarmentBox(mask(20, 10, 60, 90, 0.6), image)).toBeNull();
  });
});

describe('getCenteredRect', () => {
  const target = { width: 300, height: 400 };

  it('leaves the same margin around garments of any size', () => {
    for (const box of [
      { x: 0, y: 0, width: 100, height: 200 },
      { x: 500, y: 300, width: 900, height: 400 },
    ]) {
      const rect = getCenteredRect(box, target);
      expect(rect.width / rect.height).toBeCloseTo(0.75);
      expect(rect.x + rect.width / 2).toBeCloseTo(box.x + box.width / 2);
      expect(rect.y + rect.height / 2).toBeCloseTo(box.y + box.height / 2);
      expect(Math.max(box.width / rect.width, box.height / rect.height)).toBeCloseTo(0.86);
    }
  });
});

describe('fitInside', () => {
  it('moves the rectangle back into the photo', () => {
    const rect = { x: -100, y: 1500, width: 600, height: 800 };
    expect(fitInside(rect, image)).toEqual({ x: 0, y: 1200, width: 600, height: 800 });
  });

  it('shrinks one that does not fit, keeping its shape', () => {
    const rect = { x: -500, y: 0, width: 2000, height: 1000 };
    expect(fitInside(rect, image)).toEqual({ x: 0, y: 250, width: 1000, height: 500 });
  });
});

describe('toOpacity', () => {
  it('drops the halo and keeps the garment solid', () => {
    expect(toOpacity(0.35)).toBe(0);
    expect(toOpacity(0.625)).toBeCloseTo(0.5);
    expect(toOpacity(0.9)).toBe(1);
  });
});
