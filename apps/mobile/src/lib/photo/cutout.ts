import type { CropRect, Size } from './crop';

/** How likely each pixel is to belong to the garment, from 0 to 1, row by row. */
export type Mask = { data: ArrayLike<number>; width: number; height: number };

/** Side of the square photo that the model in public/models/background expects. */
export const SEGMENT_SIZE = 320;

// A garment smaller than this is probably something else on the floor, and one
// that fills the photo leaves no background to tell it apart from.
const MIN_COVERAGE = 0.03;
const MAX_COVERAGE = 0.95;
/** Share of undecided pixels, compared with the garment, that makes a cutout look ragged. */
const MAX_DOUBT = 0.3;
/** Empty border around the garment in the final photo. */
const MARGIN = 0.07;

/**
 * The smallest rectangle with the whole garment, in photo pixels. Returns null
 * when the mask isn't good enough to cut the garment out.
 */
export function findGarmentBox(mask: Mask, image: Size): CropRect | null {
  const { data, width, height } = mask;
  const columns = new Uint32Array(width);
  const rows = new Uint32Array(height);
  let inside = 0;
  let doubtful = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const value = data[y * width + x]!;
      if (value > 0.2 && value < 0.8) doubtful++;
      if (value < 0.5) continue;
      inside++;
      columns[x]!++;
      rows[y]!++;
    }
  }
  const coverage = inside / (width * height);
  if (coverage < MIN_COVERAGE || coverage > MAX_COVERAGE) return null;
  if (doubtful / inside > MAX_DOUBT) return null;

  const [left, right] = findExtent(columns);
  const [top, bottom] = findExtent(rows);
  const scaleX = image.width / width;
  const scaleY = image.height / height;
  return {
    x: left * scaleX,
    y: top * scaleY,
    width: (right - left) * scaleX,
    height: (bottom - top) * scaleY,
  };
}

/** Ignores rows or columns with a couple of loose pixels. */
function findExtent(counts: Uint32Array): [start: number, end: number] {
  const isFilled = (count: number) => count > 1;
  return [counts.findIndex(isFilled), counts.findLastIndex(isFilled) + 1];
}

/**
 * The part of the photo to draw so the garment ends up centered and as large as
 * in every other photo. It can go past the edges of the photo.
 */
export function getCenteredRect(box: CropRect, target: Size): CropRect {
  const room = 1 - 2 * MARGIN;
  const scale = Math.min((target.width * room) / box.width, (target.height * room) / box.height);
  const width = target.width / scale;
  const height = target.height / scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/** Moves and shrinks a rectangle until it fits in the photo, without changing its shape. */
export function fitInside(rect: CropRect, image: Size): CropRect {
  const scale = Math.min(1, image.width / rect.width, image.height / rect.height);
  const width = rect.width * scale;
  const height = rect.height * scale;
  const place = (center: number, size: number, limit: number) =>
    Math.min(limit - size, Math.max(0, center - size / 2));
  return {
    x: place(rect.x + rect.width / 2, width, image.width),
    y: place(rect.y + rect.height / 2, height, image.height),
    width,
    height,
  };
}

/** Opacity of the cutout. Trims the faint halo that the background leaves on the edges. */
export function toOpacity(value: number): number {
  const t = Math.min(1, Math.max(0, (value - 0.4) / 0.45));
  return t * t * (3 - 2 * t);
}
