import type { SupabaseContext } from '@supabase/server';

import { aiEndpoint } from '../_shared/ai-endpoint.ts';
import { AiError } from '../_shared/errors.ts';
import { generateJson } from '../_shared/gemini.ts';
import {
  buildPrompt,
  type Garment,
  type LikedOutfit,
  OUTFIT_SCHEMA,
  readAnswer,
  readRequest,
  SYSTEM_PROMPT,
} from './outfits.ts';

/** Builds outfits with the user's garments. Only their details go to Gemini, never the photos. */
export default aiEndpoint({
  feature: 'outfits',
  // The app says this number too: DAILY_AI_OUTFITS in features/outfits/options.ts.
  dailyLimit: 10,
  handle: async (body, { supabase }) => {
    const request = readRequest(body);
    const [garments, liked] = await Promise.all([fetchGarments(supabase), fetchLiked(supabase)]);
    const { prompt, codes, required } = buildPrompt(request, garments, liked, new Date());
    const answer = await generateJson({
      system: SYSTEM_PROMPT,
      input: [{ type: 'text', text: prompt }],
      schema: OUTFIT_SCHEMA,
      timeoutMs: 40_000,
    });
    const outfits = readAnswer(answer, codes, request, required);
    if (outfits.length === 0) throw new AiError('no_result', JSON.stringify(answer).slice(0, 500));
    return { outfits };
  },
});

type Client = SupabaseContext['supabase'];

async function fetchGarments(supabase: Client): Promise<Garment[]> {
  const [garments, usage] = await Promise.all([
    supabase
      .from('garments')
      .select('id, name, category, color_name, seasons, formality')
      .eq('status', 'active'),
    supabase.from('garment_usage').select('garment_id, wear_count, last_worn_on'),
  ]);
  if (garments.error) throw garments.error;
  if (usage.error) throw usage.error;
  const usageById = new Map(usage.data.map((row) => [row.garment_id as string, row]));
  return garments.data.map((garment) => ({
    ...(garment as Omit<Garment, 'wear_count' | 'last_worn_on'>),
    wear_count: (usageById.get(garment.id)?.wear_count as number | undefined) ?? 0,
    last_worn_on: (usageById.get(garment.id)?.last_worn_on as string | undefined) ?? null,
  }));
}

/** The latest outfits she liked or saved, to learn her taste. */
async function fetchLiked(supabase: Client): Promise<LikedOutfit[]> {
  const { data, error } = await supabase
    .from('looks')
    .select('occasion, look_items(garment_id)')
    .or('liked.is.true,saved.is.true')
    .order('created_at', { ascending: false })
    .limit(10);
  if (error) throw error;
  return data.map(({ occasion, look_items }) => ({
    occasion: occasion as LikedOutfit['occasion'],
    garmentIds: look_items.map(({ garment_id }) => garment_id as string),
  }));
}
