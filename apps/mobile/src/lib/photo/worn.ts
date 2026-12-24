import type { Mask } from './cutout';

/** What the model in public/models/clothes tells apart, in the order of its output. */
const CLASSES = 4; // background, upper body, lower body, full body
const FULL_BODY = 3;

/** Share of the cutout that has to be skin or hair to say that someone is wearing the garment. */
const MIN_SKIN = 0.03;
/** Clothes smaller than this, compared with the cutout, are probably a mistake of the model. */
const MIN_CLOTHES = 0.15;
/** A second garment smaller than this, compared with the first, just happens to be in the photo. */
const MIN_SECOND = 0.25;
/** Pieces smaller than this, compared with the largest of their kind, are specks. */
const MIN_PIECE = 0.1;
/** A patch of another kind, no bigger than this, belongs to the garment that it touches. */
const MAX_PATCH = 0.15;
/** Largest difference in average color (0 to 255) between two halves of the same dress. */
const MAX_COLOR_GAP = 24;
/** Pixels around a garment where its soft edge can be. */
const EDGE = 2;

/** Whether the main object of the photo is a person, or part of one. */
export function isWorn(object: Mask, skin: ArrayLike<number>): boolean {
  let inside = 0;
  let bare = 0;
  for (let i = 0; i < object.data.length; i++) {
    if (object.data[i]! < 0.5) continue;
    inside++;
    if (skin[i]! >= 0.5) bare++;
  }
  return inside > 0 && bare / inside > MIN_SKIN;
}

/**
 * The garments someone is wearing, without the person: at most two, the most
 * visible first. `clothes` has CLASSES probabilities for each pixel, and
 * `pixels` is the photo in the size of the mask.
 */
export function findWornGarments(
  clothes: ArrayLike<number>,
  object: Mask,
  pixels: ArrayLike<number>,
): Mask[] {
  const { width, height } = object;
  const labels = new Uint8Array(width * height);
  let objectArea = 0;
  for (let i = 0; i < labels.length; i++) {
    if (object.data[i]! >= 0.5) objectArea++;
    for (let kind = 1; kind < CLASSES; kind++) {
      if (clothes[i * CLASSES + kind]! > clothes[i * CLASSES + labels[i]!]!) labels[i] = kind;
    }
  }
  dropSpecks(labels, width);

  const garments = mergePatches(labels, width, pixels)
    .filter(({ area }) => area > objectArea * MIN_CLOTHES)
    .sort((a, b) => b.area - a.area);
  return garments
    .filter(({ area }) => area >= garments[0]!.area * MIN_SECOND)
    .slice(0, 2)
    .map(({ kinds }) => ({ data: toMask(clothes, labels, kinds, width), width, height }));
}

/** Leaves only the main object of the photo: no bits of clothesline, hanger or phone. */
export function keepMainObject(mask: Mask): Mask {
  const labels = Uint8Array.from(mask.data, (value) => (value >= 0.5 ? 1 : 0));
  dropSpecks(labels, mask.width);
  return {
    ...mask,
    data: Float32Array.from(mask.data, (value, i) =>
      isNear(labels, mask.width, i, (label) => label === 1) ? value : 0,
    ),
  };
}

/** Erases the small loose pieces of each kind. */
function dropSpecks(labels: Uint8Array, width: number): void {
  const pieces: { kind: number; pixels: number[] }[] = [];
  const seen = new Uint8Array(labels.length);
  for (let start = 0; start < labels.length; start++) {
    const kind = labels[start]!;
    if (kind === 0 || seen[start]) continue;
    const pixels = [start];
    seen[start] = 1;
    // It grows while it is being walked.
    for (const pixel of pixels) {
      for (const next of getNeighbors(pixel, width, labels.length)) {
        if (seen[next] || labels[next] !== kind) continue;
        seen[next] = 1;
        pixels.push(next);
      }
    }
    pieces.push({ kind, pixels });
  }
  const largest = new Array<number>(CLASSES).fill(0);
  for (const { kind, pixels } of pieces) largest[kind] = Math.max(largest[kind]!, pixels.length);
  for (const { kind, pixels } of pieces) {
    if (pixels.length >= largest[kind]! * MIN_PIECE) continue;
    for (const pixel of pixels) labels[pixel] = 0;
  }
}

type Garment = { kinds: number[]; area: number; color: number[] };

/** The model sometimes sees one garment as two kinds: a dress that is also a skirt, for example. */
function mergePatches(labels: Uint8Array, width: number, pixels: ArrayLike<number>): Garment[] {
  const garments: Garment[] = [];
  for (let kind = 1; kind < CLASSES; kind++) {
    const color = [0, 0, 0];
    let area = 0;
    for (let i = 0; i < labels.length; i++) {
      if (labels[i] !== kind) continue;
      area++;
      for (let c = 0; c < 3; c++) color[c]! += pixels[i * 4 + c]!;
    }
    if (area > 0) garments.push({ kinds: [kind], area, color: color.map((sum) => sum / area) });
  }
  garments.sort((a, b) => b.area - a.area);

  const merged: Garment[] = [];
  for (const garment of garments) {
    const host = merged.find(
      (other) =>
        isSameGarment(other, garment) && isTouching(labels, width, other.kinds, garment.kinds[0]!),
    );
    if (!host) {
      merged.push(garment);
      continue;
    }
    host.kinds.push(...garment.kinds);
    host.area += garment.area;
  }
  return merged;
}

function isSameGarment(large: Garment, small: Garment): boolean {
  if (small.area <= large.area * MAX_PATCH) return true;
  const hasFullBody = large.kinds.includes(FULL_BODY) || small.kinds.includes(FULL_BODY);
  const gap = Math.max(...large.color.map((value, c) => Math.abs(value - small.color[c]!)));
  return hasFullBody && gap <= MAX_COLOR_GAP;
}

function isTouching(labels: Uint8Array, width: number, kinds: number[], other: number): boolean {
  return labels.some(
    (label, i) =>
      label === other &&
      getNeighbors(i, width, labels.length).some((next) => kinds.includes(labels[next]!)),
  );
}

function toMask(
  clothes: ArrayLike<number>,
  labels: Uint8Array,
  kinds: number[],
  width: number,
): Float32Array {
  return Float32Array.from(labels, (label, i) => {
    // Next to another garment, the edge is sharp.
    if (label !== 0 && !kinds.includes(label)) return 0;
    if (!isNear(labels, width, i, (near) => kinds.includes(near))) return 0;
    return kinds.reduce((sum, kind) => sum + clothes[i * CLASSES + kind]!, 0);
  });
}

/** Whether there is a matching label in the square of EDGE pixels around this one. */
function isNear(
  labels: Uint8Array,
  width: number,
  index: number,
  matches: (label: number) => boolean,
): boolean {
  if (matches(labels[index]!)) return true;
  const x = index % width;
  for (let dy = -EDGE; dy <= EDGE; dy++) {
    for (let dx = -EDGE; dx <= EDGE; dx++) {
      if (x + dx < 0 || x + dx >= width) continue;
      const label = labels[index + dy * width + dx];
      if (label !== undefined && matches(label)) return true;
    }
  }
  return false;
}

function getNeighbors(index: number, width: number, length: number): number[] {
  const x = index % width;
  const neighbors: number[] = [];
  if (x > 0) neighbors.push(index - 1);
  if (x < width - 1) neighbors.push(index + 1);
  if (index >= width) neighbors.push(index - width);
  if (index + width < length) neighbors.push(index + width);
  return neighbors;
}
