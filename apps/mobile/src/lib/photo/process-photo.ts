import type { CropRect } from './crop';
import type { ProcessedPhoto } from './types';

/** The web version is in process-photo.web.ts. The native one comes with the store apps. */
export function preloadPhotoChecks(): void {}

export async function processPhoto(_uri: string, _crop: CropRect): Promise<ProcessedPhoto> {
  throw new Error('processPhoto is only available on web');
}
