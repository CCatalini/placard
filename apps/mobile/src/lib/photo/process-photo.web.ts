import { type MeasuredColor, measureColor } from './color';
import { type CropRect, FRAME_ASPECT_RATIO, type Size } from './crop';
import {
  findGarmentBox,
  fitInside,
  getCenteredRect,
  type Mask,
  SEGMENT_SIZE,
  toOpacity,
} from './cutout';
import { isGarment } from './garment-classes';
import { findQualityIssues, type PhotoIssue } from './quality';
import { toEmbedding } from './similarity';
import type { Cutout, PreparedPhoto, ProcessedPhoto } from './types';
import { loadVision, runVision } from './vision.web';
import { findWornGarments, isWorn, keepMainObject } from './worn';

const PHOTO_SIZE = { width: 768, height: 1024 };
const THUMB_SIZE = { width: 300, height: 400 };
const PHOTO_QUALITY = 0.85;
const THUMB_QUALITY = 0.8;

/** Behind every cutout, so the wardrobe looks even. */
const BACKDROP = '#F7F2EF';

type Drawing = { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D };

/** Starts downloading what preparePhoto needs, while the user picks the photo. */
export function preloadPhotoChecks(): void {
  // If it fails, preparePhoto tries again.
  loadVision().catch(() => {});
}

/**
 * Checks the photo, cuts the garment out and measures it, all on the phone.
 * What can't run is left out: saving the garment doesn't depend on any of it.
 */
export async function preparePhoto(uri: string, size: Size): Promise<PreparedPhoto> {
  const image = await loadImage(uri);
  const { masks, isWorn } = await findGarments(image, size);
  const garments = masks.flatMap((mask) => {
    const box = findGarmentBox(mask, size);
    return box ? [{ mask, box }] : [];
  });

  const framed = draw(image, fitInside(getFrame(garments[0]?.box ?? null, size), size), PHOTO_SIZE);
  const framedThumb = shrink(framed);
  const pixels = getPixels(framedThumb);
  const issues: PhotoIssue[] = findQualityIssues(pixels);
  if (!(await looksLikeGarment(pixels))) issues.unshift('not-a-garment');

  const cutouts: Cutout[] = [];
  for (const { mask, box } of garments) {
    const cutout = cutOut(image, size, mask, getCenteredRect(box, PHOTO_SIZE));
    cutouts.push(await finishCutout(cutout));
  }
  return {
    framed: await encode(framed, framedThumb),
    issues,
    cutouts,
    isWorn: isWorn && cutouts.length > 0,
  };
}

/** The part of the photo that the user chose by hand. */
export async function framePhoto(uri: string, crop: CropRect): Promise<ProcessedPhoto> {
  const photo = draw(await loadImage(uri), crop, PHOTO_SIZE);
  return encode(photo, shrink(photo));
}

async function loadImage(uri: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = uri;
  await image.decode();
  return image;
}

type Garments = { masks: Mask[]; isWorn: boolean };

async function findGarments(image: HTMLImageElement, size: Size): Promise<Garments> {
  const input = { width: SEGMENT_SIZE, height: SEGMENT_SIZE };
  const pixels = getPixels(draw(image, { x: 0, y: 0, ...size }, input));
  try {
    const object: Mask = { data: await runVision('segment', pixels), ...input };
    const masks = await findClothesOnPerson(object, pixels);
    if (masks.length > 0) return { masks, isWorn: true };
    return { masks: [keepMainObject(object)], isWorn: false };
  } catch {
    return { masks: [], isWorn: false };
  }
}

/** Empty if nobody is wearing the garment, or if the models can't tell. */
async function findClothesOnPerson(object: Mask, pixels: ImageData): Promise<Mask[]> {
  try {
    if (!isWorn(object, await runVision('findSkin', pixels))) return [];
    return findWornGarments(await runVision('findClothes', pixels), object, pixels.data);
  } catch {
    return [];
  }
}

/** If the check can't run, it gives the photo the benefit of the doubt. */
async function looksLikeGarment(pixels: ImageData): Promise<boolean> {
  try {
    return isGarment((await runVision('describe', pixels)).probabilities);
  } catch {
    return true;
  }
}

/** Around the garment or, without one, as much of the photo as fits. */
function getFrame(box: CropRect | null, size: Size): CropRect {
  if (box) return getCenteredRect(box, PHOTO_SIZE);
  const width = Math.min(size.width, size.height * FRAME_ASPECT_RATIO);
  const height = width / FRAME_ASPECT_RATIO;
  return { x: (size.width - width) / 2, y: (size.height - height) / 2, width, height };
}

/** The garment on a transparent background. */
function cutOut(image: HTMLImageElement, size: Size, mask: Mask, rect: CropRect): Drawing {
  const opacity = createDrawing(mask);
  const pixels = opacity.context.createImageData(mask.width, mask.height);
  for (let i = 0; i < mask.data.length; i++) {
    pixels.data[i * 4 + 3] = Math.round(toOpacity(mask.data[i]!) * 255);
  }
  opacity.context.putImageData(pixels, 0, 0);

  const result = createDrawing(PHOTO_SIZE);
  const scale = PHOTO_SIZE.width / rect.width;
  // Drawing the whole photo, moved, keeps the mask aligned past the edges.
  const place = [
    -rect.x * scale,
    -rect.y * scale,
    size.width * scale,
    size.height * scale,
  ] as const;
  result.context.drawImage(image, ...place);
  result.context.globalCompositeOperation = 'destination-in';
  result.context.drawImage(opacity.canvas, ...place);
  return result;
}

async function finishCutout(cutout: Drawing): Promise<Cutout> {
  const color: MeasuredColor | null = measureColor(getPixels(shrink(cutout)));

  const photo = createDrawing(PHOTO_SIZE);
  photo.context.fillStyle = BACKDROP;
  photo.context.fillRect(0, 0, PHOTO_SIZE.width, PHOTO_SIZE.height);
  // Without a shadow, a white garment gets lost in the background.
  photo.context.shadowColor = 'rgba(74, 32, 42, 0.28)';
  photo.context.shadowBlur = 14;
  photo.context.shadowOffsetY = 4;
  photo.context.drawImage(cutout.canvas, 0, 0);
  const thumb = shrink(photo);

  const embedding = await runVision('describe', getPixels(thumb)).then(
    ({ features }) => toEmbedding(features),
    () => null,
  );
  return { ...(await encode(photo, thumb)), color, embedding };
}

function createDrawing({ width, height }: Size): Drawing {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

/** Drawn straight from the image: a canvas with the full photo can exceed the limit of Safari on iPhone. */
function draw(source: CanvasImageSource, crop: CropRect, size: Size): Drawing {
  const drawing = createDrawing(size);
  // JPEG has no transparency: without this, a transparent PNG turns black.
  drawing.context.fillStyle = '#FFFFFF';
  drawing.context.fillRect(0, 0, size.width, size.height);
  drawing.context.drawImage(
    source,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    0,
    0,
    size.width,
    size.height,
  );
  return drawing;
}

/** Keeps the transparency. */
function shrink({ canvas }: Drawing): Drawing {
  const thumb = createDrawing(THUMB_SIZE);
  thumb.context.drawImage(canvas, 0, 0, THUMB_SIZE.width, THUMB_SIZE.height);
  return thumb;
}

function getPixels({ canvas, context }: Drawing): ImageData {
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

/** Encoding again also drops the photo's metadata, such as where it was taken. */
async function encode(photo: Drawing, thumb: Drawing): Promise<ProcessedPhoto> {
  return {
    photo: await toJpeg(photo.canvas, PHOTO_QUALITY),
    thumb: await toJpeg(thumb.canvas, THUMB_QUALITY),
  };
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the photo'))),
      'image/jpeg',
      quality,
    );
  });
}
