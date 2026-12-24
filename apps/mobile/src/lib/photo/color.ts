import type { Pixels } from './quality';

type Lab = [lightness: number, a: number, b: number];
type Cluster = { center: Lab; count: number };

export type MeasuredColor = {
  /** "#rrggbb" */
  hex: string;
  /** One of the names in COLORS. */
  name: string;
};

const CLUSTERS = 5;
const ROUNDS = 8;
const MAX_SAMPLES = 3000;
// Folds change how light a fabric looks much more than its hue.
const LIGHTNESS_WEIGHT = 0.5;
/** Clusters closer than this are the same fabric with more or less light. */
const SAME_FABRIC = 14;

/** The color that covers most of the garment. Expects a transparent background. */
export function measureColor(pixels: Pixels): MeasuredColor | null {
  const samples = takeSamples(pixels);
  if (samples.length < CLUSTERS) return null;
  const clusters = mergeClusters(findClusters(samples));
  const { center } = clusters.reduce((best, item) => (item.count > best.count ? item : best));
  return { hex: labToHex(center), name: nameColor(center) };
}

function takeSamples({ data, width, height }: Pixels): Lab[] {
  const opaque: number[] = [];
  for (let i = 0; i < width * height; i++) if (data[i * 4 + 3]! > 250) opaque.push(i * 4);
  const step = Math.max(1, Math.ceil(opaque.length / MAX_SAMPLES));
  return opaque
    .filter((_, index) => index % step === 0)
    .map((i) => rgbToLab(data[i]!, data[i + 1]!, data[i + 2]!));
}

/** k-means. It starts from evenly spread lightness, so the result never changes. */
function findClusters(samples: Lab[]): Cluster[] {
  const byLightness = [...samples].sort((one, other) => one[0] - other[0]);
  let centers = Array.from(
    { length: CLUSTERS },
    (_, i) => byLightness[Math.floor(((i + 0.5) / CLUSTERS) * samples.length)]!,
  );
  let counts: number[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const sums = centers.map((): Lab => [0, 0, 0]);
    counts = centers.map(() => 0);
    for (const sample of samples) {
      let nearest = 0;
      for (let i = 1; i < centers.length; i++) {
        if (getDistance(sample, centers[i]!) < getDistance(sample, centers[nearest]!)) nearest = i;
      }
      counts[nearest]!++;
      sample.forEach((value, axis) => (sums[nearest]![axis]! += value));
    }
    centers = centers.map((center, i) =>
      counts[i] ? (sums[i]!.map((sum) => sum / counts[i]!) as Lab) : center,
    );
  }
  return centers.map((center, i) => ({ center, count: counts[i]! }));
}

function mergeClusters(clusters: Cluster[]): Cluster[] {
  const merged: Cluster[] = [];
  for (const cluster of [...clusters].sort((one, other) => other.count - one.count)) {
    const match = merged.find(({ center }) => getDistance(center, cluster.center) < SAME_FABRIC);
    if (!match) {
      merged.push({ ...cluster });
      continue;
    }
    const count = match.count + cluster.count;
    match.center = match.center.map(
      (value, axis) => (value * match.count + cluster.center[axis]! * cluster.count) / count,
    ) as Lab;
    match.count = count;
  }
  return merged;
}

function getDistance(one: Lab, other: Lab): number {
  return Math.hypot((one[0] - other[0]) * LIGHTNESS_WEIGHT, one[1] - other[1], one[2] - other[2]);
}

/** How different two "#rrggbb" colors look. Under 10 is close; over 25, clearly different. */
export function compareColors(one: string, other: string): number {
  return getDistance(hexToLab(one), hexToLab(other));
}

function nameColor([lightness, a, b]: Lab): string {
  const chroma = Math.hypot(a, b);
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const isWarm = hue > 45 && hue < 110;

  if (lightness < 18 || (lightness < 30 && chroma < 8)) return 'Negro';
  if (chroma < (isWarm ? 9 : 6)) return lightness > 74 ? 'Blanco' : 'Gris';
  if (hue >= 45 && hue < 95) {
    if (lightness > 60 && chroma < 35) return 'Beige';
    if (lightness < 58 && chroma < 50) return 'Marrón';
  }

  // Around the color wheel, from pinkish reds to purples.
  if (hue < 45) return lightness > 68 || (lightness > 48 && chroma < 32) ? 'Rosa' : 'Rojo';
  if (hue < 72) return 'Naranja';
  if (hue < 100) return 'Amarillo';
  if (hue < 215) return 'Verde';
  if (hue < 292) return lightness > 60 ? 'Celeste' : 'Azul';
  return hue >= 325 && lightness > 38 ? 'Rosa' : 'Violeta';
}

function hexToLab(hex: string): Lab {
  const value = parseInt(hex.slice(1), 16);
  return rgbToLab(value >> 16, (value >> 8) & 255, value & 255);
}

function rgbToLab(red: number, green: number, blue: number): Lab {
  const [r, g, b] = [red, green, blue].map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const curve = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = curve((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = curve(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = curve((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

function labToHex([lightness, a, b]: Lab): string {
  const curve = (t: number) => (t > 0.206893 ? t ** 3 : (t - 16 / 116) / 7.787);
  const fy = (lightness + 16) / 116;
  const x = 0.95047 * curve(fy + a / 500);
  const y = curve(fy);
  const z = 1.08883 * curve(fy - b / 200);
  const channels = [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ].map((value) => {
    const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
    return Math.round(Math.min(1, Math.max(0, encoded)) * 255);
  });
  return `#${channels.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}
