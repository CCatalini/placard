import type { GraphModel } from '@tensorflow/tfjs-converter';

import { isGarment } from './garment-classes';

const MODEL_URL = '/models/garment-check/model.json';
const WASM_PATH = '/models/tfjs/';
const INPUT_SIZE = 224;
// On a slow connection, saving the garment matters more than checking it.
const TIMEOUT_MS = 8000;

type GarmentCheck = { tf: typeof import('@tensorflow/tfjs-core'); model: GraphModel };

let loading: Promise<GarmentCheck> | null = null;

/** Downloads the model once, about 4 MB. A failed download can be retried. */
export function loadGarmentCheck(): Promise<GarmentCheck> {
  loading ??= load().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/**
 * Looks for a garment in the photo, on the phone: nothing is sent anywhere.
 * If the check can't run, it gives the photo the benefit of the doubt.
 */
export async function looksLikeGarment(pixels: ImageData): Promise<boolean> {
  try {
    const check = await Promise.race([loadGarmentCheck(), rejectAfter(TIMEOUT_MS)]);
    return isGarment(await classify(check, pixels));
  } catch {
    return true;
  }
}

// Imported on demand, so the rest of the app doesn't download it.
async function load(): Promise<GarmentCheck> {
  const [tf, { loadGraphModel }, { setWasmPaths }] = await Promise.all([
    import('@tensorflow/tfjs-core'),
    import('@tensorflow/tfjs-converter'),
    import('@tensorflow/tfjs-backend-wasm'),
  ]);
  setWasmPaths(WASM_PATH);
  if (!(await tf.setBackend('wasm'))) throw new Error('WebAssembly is not available');
  return { tf, model: await loadGraphModel(MODEL_URL) };
}

/** Probability of each ImageNet class. */
async function classify({ tf, model }: GarmentCheck, pixels: ImageData) {
  const probabilities = tf.tidy(() => {
    const image = tf.div<import('@tensorflow/tfjs-core').Tensor3D>(
      tf.browser.fromPixels(pixels),
      255,
    );
    const input = tf.expandDims(tf.image.resizeBilinear(image, [INPUT_SIZE, INPUT_SIZE]));
    const logits = model.predict(input) as import('@tensorflow/tfjs-core').Tensor2D;
    // The first of its 1001 outputs is a "background" class that ImageNet lacks.
    return tf.softmax(tf.slice(logits, [0, 1], [1, 1000]));
  });
  try {
    return await probabilities.data();
  } finally {
    probabilities.dispose();
  }
}

function rejectAfter(ms: number): Promise<never> {
  return new Promise((_resolve, reject) => {
    setTimeout(() => reject(new Error('Timed out')), ms);
  });
}
