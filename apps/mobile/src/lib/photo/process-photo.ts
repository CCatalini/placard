import type { CropRect, Size } from './crop';
import type { PreparedPhoto, ProcessedPhoto } from './types';

/** The web version is in process-photo.web.ts. The native one comes with the store apps. */
export function preloadPhotoChecks(): void {}

export async function preparePhoto(_uri: string, _size: Size): Promise<PreparedPhoto> {
  throw new Error('preparePhoto is only available on web');
}

export async function framePhoto(_uri: string, _crop: CropRect): Promise<ProcessedPhoto> {
  throw new Error('framePhoto is only available on web');
}
