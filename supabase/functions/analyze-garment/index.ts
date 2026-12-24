import { aiEndpoint } from '../_shared/ai-endpoint.ts';
import { generateJson } from '../_shared/gemini.ts';
import { ANALYSIS_SCHEMA, readAnalysis, readImage, SYSTEM_PROMPT } from './analysis.ts';

/** Describes the garment of a photo and says whether the photo is good. Nothing is stored. */
export default aiEndpoint({
  feature: 'garments',
  dailyLimit: 60,
  handle: async (body) =>
    readAnalysis(
      await generateJson({
        system: SYSTEM_PROMPT,
        input: [
          { type: 'image', mime_type: 'image/jpeg', data: readImage(body) },
          { type: 'text', text: 'Describí la prenda de la foto.' },
        ],
        schema: ANALYSIS_SCHEMA,
        timeoutMs: 20_000,
        // Several photos in a row go over the free limit of the other model.
        prefer: 'lite',
      }),
    ),
});
