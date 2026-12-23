import { describe, expect, it } from 'vitest';

import { findQualityIssues, type Pixels } from './quality';

const WIDTH = 300;
const HEIGHT = 400;

/** A garment-like rectangle on a plain background, softened by `blurX` and `blurY` pixels. */
function garment(
  { background, fabric }: { background: number; fabric: number },
  { blurX = 0, blurY = 0 } = {},
): Pixels {
  const coverage = (position: number, from: number, to: number, blur: number) => {
    const ramp = (distance: number) => Math.min(1, Math.max(0, distance / (blur + 1)));
    return Math.min(ramp(position - from), ramp(to - position));
  };
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const inside = coverage(x, 60, 240, blurX) * coverage(y, 60, 340, blurY);
      const value = background + (fabric - background) * inside;
      data.set([value, value, value, 255], (y * WIDTH + x) * 4);
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
}

describe('findQualityIssues', () => {
  it('accepts a sharp, well lit photo', () => {
    expect(findQualityIssues(garment({ background: 220, fabric: 90 }))).toEqual([]);
  });

  it('accepts a black garment on a light background', () => {
    expect(findQualityIssues(garment({ background: 200, fabric: 10 }))).toEqual([]);
  });

  it('accepts a white garment on a mid background', () => {
    expect(findQualityIssues(garment({ background: 140, fabric: 250 }))).toEqual([]);
  });

  it('detects an out of focus photo', () => {
    const photo = garment({ background: 220, fabric: 90 }, { blurX: 20, blurY: 20 });
    expect(findQualityIssues(photo)).toEqual(['blurry']);
  });

  it('detects a photo that moved in only one direction', () => {
    const photo = garment({ background: 220, fabric: 90 }, { blurX: 20 });
    expect(findQualityIssues(photo)).toEqual(['blurry']);
  });

  it('detects a dark photo', () => {
    expect(findQualityIssues(garment({ background: 70, fabric: 20 }))).toEqual(['dark']);
  });

  it('detects an overexposed photo', () => {
    expect(findQualityIssues(garment({ background: 255, fabric: 215 }))).toEqual(['overexposed']);
  });
});
