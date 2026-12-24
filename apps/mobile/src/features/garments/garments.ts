import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { track } from '@/lib/analytics';
import type { PhotoIssue } from '@/lib/photo/quality';
import type { ProcessedPhoto } from '@/lib/photo/types';
import { removeGarmentPhoto, uploadGarmentPhoto } from '@/lib/photo/upload-garment-photo';
import { supabase } from '@/lib/supabase';

import type { GarmentSuggestion } from './analysis';
import type { Category, Formality, Season } from './options';
import { getGarmentTitle } from './title';
import type { Usage } from './usage';

export type GarmentDetails = {
  /** null when the user left it blank, like the seasons and the formality. */
  name: string | null;
  category: Category;
  color_name: string | null;
  color_hex: string | null;
  seasons: Season[] | null;
  formality: Formality | null;
};

/** What comes with a new garment, apart from what the user fills in. */
export type GarmentExtras = {
  embedding: number[] | null;
  /** What the AI suggested. */
  ai_details: GarmentSuggestion | null;
  /** Warnings that the user dismissed. */
  photo_warnings: PhotoIssue[];
};

export type NewGarment = { details: GarmentDetails; photo: ProcessedPhoto; extras: GarmentExtras };

type GarmentRow = GarmentDetails & {
  id: string;
  photo_path: string | null;
  thumb_path: string | null;
};

type GarmentWithThumb = GarmentRow & {
  /** What the app shows: the name, or a description of the garment without one. */
  title: string;
  thumbUrl: string | null;
};

export type Garment = GarmentWithThumb & Usage;

const GARMENTS_KEY = ['garments'];
// Apart from the garments, so logging a use doesn't download the photos again.
const USAGE_KEY = ['garment-usage'];
// Apart too: only needed when adding garments.
const EMBEDDINGS_KEY = ['garment-embeddings'];
// The app is published before the migrations: until add_smart_upload is applied,
// garments are saved without the extras.
const MISSING_COLUMN = 'PGRST204';
const PHOTO_URL_SECONDS = 60 * 60;
// Every fetch signs new URLs, which downloads the photos again. Half the life
// of a URL keeps them cached and always renewed in time.
const PHOTO_STALE_TIME = (PHOTO_URL_SECONDS / 2) * 1000;

/** Every active garment with its usage, newest first. */
export function useGarments() {
  const garments = useQuery({
    queryKey: GARMENTS_KEY,
    queryFn: fetchGarments,
    staleTime: PHOTO_STALE_TIME,
  });
  const usage = useQuery({ queryKey: USAGE_KEY, queryFn: fetchUsage });

  const data: Garment[] | undefined =
    garments.data &&
    usage.data &&
    garments.data.map((garment) => ({
      ...garment,
      ...(usage.data[garment.id] ?? { wearCount: 0, lastWornOn: null }),
    }));

  return {
    data,
    // With data on screen, a failed refresh is not worth an error.
    isError: !data && (garments.isError || usage.isError),
    refetch: () => Promise.all([garments.refetch(), usage.refetch()]),
  };
}

/** URL of the large photo, for the garment page. */
export function useGarmentPhoto(path: string | null) {
  return useQuery({
    queryKey: ['garment-photo', path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from('garment-photos')
        .createSignedUrl(path!, PHOTO_URL_SECONDS);
      if (error) throw error;
      return data.signedUrl;
    },
    enabled: path !== null,
    staleTime: PHOTO_STALE_TIME,
  });
}

export function useCreateGarment(userId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (garment: NewGarment) => createGarment(userId, garment),
    onSuccess: (_data, { extras }) => {
      track('garment_added', { with_ai: extras.ai_details !== null });
      return refreshGarments(queryClient);
    },
  });
}

/** Whether a garment couldn't be saved because the user already has all that the free version allows. */
export function isGarmentLimitError(error: unknown): boolean {
  return (error as { message?: unknown } | null)?.message === 'garment_limit';
}

/** What each garment looks like, by its id. Garments without a cutout aren't there. */
export function useGarmentEmbeddings() {
  return useQuery({ queryKey: EMBEDDINGS_KEY, queryFn: fetchEmbeddings, staleTime: Infinity });
}

/** Replaces the photo of a garment with its cutout. */
export function useReplacePhoto(userId: string, garment: Garment) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (photo: { cutout: ProcessedPhoto; embedding: number[] | null }) => {
      const paths = await uploadGarmentPhoto(supabase, userId, photo.cutout);
      const { error } = await supabase
        .from('garments')
        .update({ ...paths, embedding: photo.embedding })
        .eq('id', garment.id)
        .select('id')
        .single();
      if (error) {
        await removeGarmentPhoto(supabase, paths);
        throw error;
      }
      const { photo_path, thumb_path } = garment;
      if (photo_path && thumb_path) await removeGarmentPhoto(supabase, { photo_path, thumb_path });
    },
    onSuccess: () => refreshGarments(queryClient),
  });
}

function refreshGarments(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: GARMENTS_KEY }),
    queryClient.invalidateQueries({ queryKey: EMBEDDINGS_KEY }),
  ]);
}

export function useUpdateGarment(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (details: GarmentDetails) => {
      // single() fails if the garment no longer exists, instead of saving nothing.
      const { error } = await supabase
        .from('garments')
        .update(details)
        .eq('id', id)
        .select('id')
        .single();
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: GARMENTS_KEY }),
  });
}

export function useDeleteGarment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteGarment,
    onSuccess: (_data, { id }) => {
      queryClient.setQueryData<GarmentWithThumb[]>(GARMENTS_KEY, (garments) =>
        garments?.filter((garment) => garment.id !== id),
      );
    },
  });
}

/** Adds or removes the use of a day. There is at most one per garment and day. */
export function useSetWorn(garmentId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ day, isWorn }: { day: string; isWorn: boolean }) => {
      const logs = supabase.from('wear_logs');
      const { error } = isWorn
        ? await logs.upsert(
            { garment_id: garmentId, worn_on: day },
            { onConflict: 'garment_id,worn_on', ignoreDuplicates: true },
          )
        : await logs.delete().eq('garment_id', garmentId).eq('worn_on', day);
      if (error) throw error;
    },
    onSuccess: (_data, { isWorn }) => {
      if (isWorn) track('worn_today', { from: 'garment' });
      return queryClient.invalidateQueries({ queryKey: USAGE_KEY });
    },
  });
}

/**
 * Logs a use today of every garment of an outfit. Returns the ones that weren't
 * logged yet, so undoing it doesn't take away a use logged before.
 */
export function useWearOutfit(garmentIds: string[]) {
  const queryClient = useQueryClient();
  const refreshUsage = () => queryClient.invalidateQueries({ queryKey: USAGE_KEY });
  const wear = useMutation({
    mutationFn: async (day: string) => {
      const { data, error } = await supabase
        .from('wear_logs')
        .upsert(
          garmentIds.map((garment_id) => ({ garment_id, worn_on: day })),
          { onConflict: 'garment_id,worn_on', ignoreDuplicates: true },
        )
        .select('id')
        .overrideTypes<{ id: string }[], { merge: false }>();
      if (error) throw error;
      return data.map(({ id }) => id);
    },
    onSuccess: () => {
      track('worn_today', { from: 'outfit' });
      return refreshUsage();
    },
  });
  const undo = useMutation({
    mutationFn: async (logIds: string[]) => {
      const { error } = await supabase.from('wear_logs').delete().in('id', logIds);
      if (error) throw error;
    },
    onSuccess: async () => {
      await refreshUsage();
      wear.reset();
    },
  });
  return { wear, undo };
}

async function fetchGarments(): Promise<GarmentWithThumb[]> {
  const { data: garments, error } = await supabase
    .from('garments')
    .select('id, name, category, color_name, color_hex, seasons, formality, photo_path, thumb_path')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .overrideTypes<GarmentRow[], { merge: false }>();
  if (error) throw error;

  const paths = garments.flatMap(({ thumb_path }) => thumb_path ?? []);
  const urls = new Map<string | null, string>();
  if (paths.length > 0) {
    const signed = await supabase.storage
      .from('garment-photos')
      .createSignedUrls(paths, PHOTO_URL_SECONDS);
    if (signed.error) throw signed.error;
    for (const { path, signedUrl } of signed.data) if (signedUrl) urls.set(path, signedUrl);
  }
  return garments.map((garment) => ({
    ...garment,
    title: getGarmentTitle(garment),
    thumbUrl: urls.get(garment.thumb_path) ?? null,
  }));
}

async function fetchUsage(): Promise<Record<string, Usage>> {
  const { data, error } = await supabase
    .from('garment_usage')
    .select('garment_id, wear_count, last_worn_on')
    .overrideTypes<
      { garment_id: string; wear_count: number; last_worn_on: string | null }[],
      { merge: false }
    >();
  if (error) throw error;
  return Object.fromEntries(
    data.map(({ garment_id, wear_count, last_worn_on }) => [
      garment_id,
      { wearCount: wear_count, lastWornOn: last_worn_on },
    ]),
  );
}

async function fetchEmbeddings(): Promise<Record<string, number[]>> {
  const { data, error } = await supabase
    .from('garments')
    .select('id, embedding')
    .eq('status', 'active')
    .not('embedding', 'is', null)
    .overrideTypes<{ id: string; embedding: number[] }[], { merge: false }>();
  if (error) throw error;
  return Object.fromEntries(data.map(({ id, embedding }) => [id, embedding]));
}

async function createGarment(
  userId: string,
  { details, photo, extras }: NewGarment,
): Promise<void> {
  const paths = await uploadGarmentPhoto(supabase, userId, photo);
  let { error } = await supabase.from('garments').insert({ ...details, ...extras, ...paths });
  if (error?.code === MISSING_COLUMN) {
    ({ error } = await supabase.from('garments').insert({ ...details, ...paths }));
  }
  if (error) {
    await removeGarmentPhoto(supabase, paths);
    throw error;
  }
}

async function deleteGarment({
  id,
  photo_path,
  thumb_path,
}: Pick<GarmentRow, 'id' | 'photo_path' | 'thumb_path'>): Promise<void> {
  // The database deletes its wear logs too.
  const { error } = await supabase.from('garments').delete().eq('id', id);
  if (error) throw error;
  // After the row: if this fails, a stray file is better than a garment without photo.
  if (photo_path && thumb_path) await removeGarmentPhoto(supabase, { photo_path, thumb_path });
}
