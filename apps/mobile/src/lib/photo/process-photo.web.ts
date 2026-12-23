import type { CropRect } from './crop';
import { loadGarmentCheck, looksLikeGarment } from './garment-check.web';
import { findQualityIssues, type PhotoIssue } from './quality';
import type { ProcessedPhoto } from './types';

const PHOTO_SIZE = { width: 768, height: 1024 };
const THUMB_SIZE = { width: 300, height: 400 };
const PHOTO_QUALITY = 0.85;
const THUMB_QUALITY = 0.8;

/** Starts downloading what processPhoto needs, while the user picks the photo. */
export function preloadPhotoChecks(): void {
  // If it fails, processPhoto tries again.
  loadGarmentCheck().catch(() => {});
}

/**
 * Crops and shrinks the photo on the phone, before uploading anything.
 * Re-encoding also drops the photo's metadata, such as where it was taken.
 */
export async function processPhoto(uri: string, crop: CropRect): Promise<ProcessedPhoto> {
  const image = new Image();
  image.src = uri;
  await image.decode();

  // Drawn straight from the image: a canvas with the full photo can exceed
  // the limit of Safari on iPhone.
  const photo = draw(image, crop, PHOTO_SIZE);
  const thumb = draw(photo.canvas, { x: 0, y: 0, ...PHOTO_SIZE }, THUMB_SIZE);
  const pixels = thumb.context.getImageData(0, 0, THUMB_SIZE.width, THUMB_SIZE.height);
  const issues: PhotoIssue[] = findQualityIssues(pixels);
  if (!(await looksLikeGarment(pixels))) issues.unshift('not-a-garment');

  return {
    photo: await toJpeg(photo.canvas, PHOTO_QUALITY),
    thumb: await toJpeg(thumb.canvas, THUMB_QUALITY),
    issues,
  };
}

function draw(
  source: CanvasImageSource,
  crop: CropRect,
  size: { width: number; height: number },
): { canvas: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas is not available');
  // JPEG has no transparency: without this, a transparent PNG turns black.
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, size.width, size.height);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, crop.x, crop.y, crop.width, crop.height, 0, 0, size.width, size.height);
  return { canvas, context };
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
