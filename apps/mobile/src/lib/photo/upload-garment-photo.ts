import type { SupabaseClient } from '@supabase/supabase-js';

import type { ProcessedPhoto } from './types';

const BUCKET = 'garment-photos';

/** Column values for the garments table. */
export type GarmentPhotoPaths = { photo_path: string; thumb_path: string };

/**
 * Uploads both versions to the user's private folder. Every photo gets its own
 * folder, so replacing one never shows the old version from a cache.
 */
export async function uploadGarmentPhoto(
  supabase: SupabaseClient,
  userId: string,
  { photo, thumb }: Pick<ProcessedPhoto, 'photo' | 'thumb'>,
): Promise<GarmentPhotoPaths> {
  // Not crypto.randomUUID: browsers hide it when testing on a phone over http.
  const photoId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const folder = `${userId}/${photoId}`;
  const paths = { photo_path: `${folder}/photo.jpg`, thumb_path: `${folder}/thumb.jpg` };
  const bucket = supabase.storage.from(BUCKET);
  const options = { contentType: 'image/jpeg', cacheControl: '31536000' };

  const results = await Promise.all([
    bucket.upload(paths.photo_path, photo, options),
    bucket.upload(paths.thumb_path, thumb, options),
  ]);
  const failed = results.find((result) => result.error);
  if (failed?.error) {
    // Best effort: don't leave half a photo using up space.
    await removeGarmentPhoto(supabase, paths);
    throw failed.error;
  }
  return paths;
}

export async function removeGarmentPhoto(
  supabase: SupabaseClient,
  { photo_path, thumb_path }: GarmentPhotoPaths,
): Promise<void> {
  await supabase.storage.from(BUCKET).remove([photo_path, thumb_path]);
}
