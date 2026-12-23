import { describe, expect, it } from 'vitest';

import { clampFraming, getCropRect, INITIAL_FRAMING, zoomBy } from './crop';

const frame = { width: 300, height: 400 };
const portrait = { width: 3024, height: 4032 };
const landscape = { width: 4000, height: 3000 };

describe('getCropRect', () => {
  it('keeps the whole photo when it has the shape of the frame', () => {
    expect(getCropRect(INITIAL_FRAMING, portrait, frame)).toEqual({
      x: 0,
      y: 0,
      width: 3024,
      height: 4032,
    });
  });

  it('takes the center of a landscape photo', () => {
    expect(getCropRect(INITIAL_FRAMING, landscape, frame)).toEqual({
      x: 875,
      y: 0,
      width: 2250,
      height: 3000,
    });
  });

  it('takes the left side when the photo is dragged to the right', () => {
    const crop = getCropRect({ zoom: 1, offsetX: 1000, offsetY: 0 }, landscape, frame);
    expect(crop.x).toBeCloseTo(0);
    expect(crop.width).toBeCloseTo(2250);
  });

  it('takes a smaller area when zoomed in', () => {
    const crop = getCropRect({ zoom: 2, offsetX: 0, offsetY: 0 }, portrait, frame);
    expect(crop).toEqual({ x: 756, y: 1008, width: 1512, height: 2016 });
  });
});

describe('clampFraming', () => {
  it('never leaves an empty gap in the frame', () => {
    expect(clampFraming({ zoom: 0.5, offsetX: 50, offsetY: -50 }, portrait, frame)).toEqual({
      zoom: 1,
      offsetX: 0,
      offsetY: -0,
    });
  });
});

describe('zoomBy', () => {
  it('keeps the same point in the center', () => {
    const before = { zoom: 2, offsetX: 60, offsetY: -40 };
    const after = zoomBy(before, 1.5, portrait, frame);
    const center = (crop: ReturnType<typeof getCropRect>) => crop.x + crop.width / 2;
    expect(after.zoom).toBe(3);
    expect(center(getCropRect(after, portrait, frame))).toBeCloseTo(
      center(getCropRect(before, portrait, frame)),
    );
  });

  it('stops at the maximum', () => {
    expect(zoomBy({ zoom: 3, offsetX: 0, offsetY: 0 }, 10, portrait, frame).zoom).toBe(4);
  });
});
