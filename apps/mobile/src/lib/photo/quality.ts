export type QualityIssue = 'blurry' | 'dark' | 'overexposed';

/** Only the AI finds the last two. */
export type PhotoIssue = QualityIssue | 'not-a-garment' | 'several-garments' | 'cut-off';

/** RGBA pixels, as returned by a canvas. */
export type Pixels = { data: ArrayLike<number>; width: number; height: number };

// Tuned at 300x400 (the thumbnail size) with 800 phone photos of clothes from
// https://github.com/alexeygrigorev/clothing-dataset-small: about 2% of the
// good ones get a warning. Measuring at another size needs new thresholds.
const MIN_SHARPNESS = 0.08;
const DARK_BELOW = 110;
const OVEREXPOSED_ABOVE = 170;

// Avoids dividing by almost nothing when the whole photo is one flat color.
const MIN_CONTRAST = 20;

/**
 * Looks for a blurry, dark or overexposed photo. Brightness is read from the
 * extremes, not the average: a black dress on a light wall is not a dark photo,
 * and a white shirt with visible shadows is not an overexposed one.
 */
export function findQualityIssues(pixels: Pixels): QualityIssue[] {
  const luma = toLuma(pixels);
  const sorted = Float32Array.from(luma).sort();
  const darkest = percentile(sorted, 0.05);
  const lightest = percentile(sorted, 0.95);

  const issues: QualityIssue[] = [];
  const contrast = Math.max(lightest - darkest, MIN_CONTRAST);
  if (measureEdges(luma, pixels.width, pixels.height) / contrast < MIN_SHARPNESS) {
    issues.push('blurry');
  }
  if (lightest < DARK_BELOW) issues.push('dark');
  if (darkest > OVEREXPOSED_ABOVE) issues.push('overexposed');
  return issues;
}

function toLuma({ data, width, height }: Pixels): Float32Array {
  const luma = new Float32Array(width * height);
  for (let i = 0; i < luma.length; i++) {
    luma[i] = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!;
  }
  return luma;
}

/**
 * Strength of the crispest edges in the photo's weakest direction. A moving
 * hand only smears one direction, so averaging both would hide it.
 */
function measureEdges(luma: Float32Array, width: number, height: number): number {
  // A 2x2 average first, so sensor noise doesn't pass for detail.
  const w = width - 1;
  const h = height - 1;
  const smooth = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * width + x;
      smooth[y * w + x] = (luma[i]! + luma[i + 1]! + luma[i + width]! + luma[i + width + 1]!) / 4;
    }
  }

  const horizontal = new Float32Array((w - 2) * (h - 2));
  const vertical = new Float32Array(horizontal.length);
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const center = 2 * smooth[i]!;
      horizontal[n] = Math.abs(center - smooth[i - 1]! - smooth[i + 1]!);
      vertical[n] = Math.abs(center - smooth[i - w]! - smooth[i + w]!);
      n++;
    }
  }
  return Math.min(percentile(horizontal.sort(), 0.995), percentile(vertical.sort(), 0.995));
}

function percentile(sorted: Float32Array, fraction: number): number {
  return sorted[Math.floor(fraction * (sorted.length - 1))] ?? 0;
}
