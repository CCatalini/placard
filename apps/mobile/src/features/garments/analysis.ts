import { log } from '@/lib/logs';
import type { PhotoIssue } from '@/lib/photo/quality';
import { supabase } from '@/lib/supabase';

import type { GarmentDetails } from './garments';

export type GarmentSuggestion = Omit<GarmentDetails, 'color_hex'>;

export type GarmentAnalysis = {
  /** null when the AI sees no garment. */
  details: GarmentSuggestion | null;
  issues: PhotoIssue[];
};

const FUNCTION_NAME = 'analyze-garment';
// A little more than the function waits for the AI.
const TIMEOUT_MS = 25_000;

let availability: Promise<boolean> | null = null;

/** Whether the AI is on. It is asked once, unless there was no answer. */
export function isAnalysisAvailable(): Promise<boolean> {
  availability ??= checkAvailability().catch(() => {
    availability = null;
    return false;
  });
  return availability;
}

async function checkAvailability(): Promise<boolean> {
  const { data, error } = await supabase.functions.invoke<{ available: boolean }>(FUNCTION_NAME, {
    method: 'GET',
    timeout: TIMEOUT_MS,
  });
  if (error) throw error;
  return data?.available === true;
}

/** Sends the photo to the AI. Returns null if it can't answer: the user fills in the details. */
export async function analyzeGarment(photo: Blob): Promise<GarmentAnalysis | null> {
  try {
    if (!(await isAnalysisAvailable())) return null;
    const { data, error } = await supabase.functions.invoke<GarmentAnalysis>(FUNCTION_NAME, {
      body: { image: await toBase64(photo) },
      timeout: TIMEOUT_MS,
    });
    if (error) {
      log('warn', 'garment analysis failed', { error_name: error.name });
      return null;
    }
    log('info', 'garment analysis completed', { garment_found: data?.details != null });
    return data;
  } catch {
    return null;
  }
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    // The result is "data:image/jpeg;base64,...".
    reader.onload = () => resolve((reader.result as string).split(',')[1]!);
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the photo'));
    reader.readAsDataURL(blob);
  });
}
