import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { ProcessedPhoto } from '@/lib/photo/types';
import { removeGarmentPhoto, uploadGarmentPhoto } from '@/lib/photo/upload-garment-photo';
import { supabase } from '@/lib/supabase';

import type { Category, Formality, Season } from './options';

export type GarmentDetails = {
  name: string;
  category: Category;
  color_name: string | null;
  color_hex: string | null;
  seasons: Season[];
  formality: Formality;
};

export type GarmentSummary = { id: string; name: string; thumbUrl: string | null };

const GARMENTS_KEY = ['garments'];
const THUMB_URL_SECONDS = 60 * 60;

export function useGarments() {
  return useQuery({
    queryKey: GARMENTS_KEY,
    queryFn: fetchGarments,
    // Every fetch signs new URLs, which downloads the thumbnails again. Half
    // the life of a URL keeps them cached and always renewed in time.
    staleTime: (THUMB_URL_SECONDS / 2) * 1000,
  });
}

export function useCreateGarment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (garment: { details: GarmentDetails; photo: ProcessedPhoto }) =>
      createGarment(userId, garment.details, garment.photo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GARMENTS_KEY }),
  });
}

async function fetchGarments(): Promise<GarmentSummary[]> {
  const { data: garments, error } = await supabase
    .from('garments')
    .select('id, name, thumb_path')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .overrideTypes<{ id: string; name: string; thumb_path: string | null }[], { merge: false }>();
  if (error) throw error;

  const paths = garments.flatMap(({ thumb_path }) => thumb_path ?? []);
  const urls = new Map<string | null, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage
      .from('garment-photos')
      .createSignedUrls(paths, THUMB_URL_SECONDS);
    if (signed.error) throw signed.error;
    for (const { path, signedUrl } of signed.data) if (signedUrl) urls.set(path, signedUrl);
  }
  return garments.map(({ id, name, thumb_path }) => ({
    id,
    name,
    thumbUrl: urls.get(thumb_path) ?? null,
  }));
}

async function createGarment(
  userId: string,
  details: GarmentDetails,
  photo: ProcessedPhoto,
): Promise<void> {
  const paths = await uploadGarmentPhoto(supabase, userId, photo);
  const { error } = await supabase.from('garments').insert({ ...details, ...paths });
  if (error) {
    await removeGarmentPhoto(supabase, paths);
    throw error;
  }
}
