import type { Tensor, Tensor2D, Tensor3D, Tensor4D } from '@tensorflow/tfjs-core';
import type { GraphModel } from '@tensorflow/tfjs-converter';

// Runs the models outside the main thread: cutting out a garment takes a couple
// of seconds, and the screen would freeze meanwhile. Nothing leaves the phone.

export type VisionTasks = {
  load: { input: null; output: null };
  segment: { input: ImageData; output: Float32Array };
  /** Skin or hair. */
  findSkin: { input: ImageData; output: Float32Array };
  findClothes: { input: ImageData; output: Float32Array };
  describe: { input: ImageData; output: { probabilities: Float32Array; features: Float32Array } };
};

export type VisionRequest = {
  [K in keyof VisionTasks]: { id: number; origin: string; task: K; input: VisionTasks[K]['input'] };
}[keyof VisionTasks];

export type VisionResponse = { id: number; output?: unknown; error?: string };

const DESCRIBE_SIZE = 224;
const PEOPLE_SIZE = 256;
const FEATURES_NODE = 'module_apply_default/MobilenetV2/Logits/AvgPool';
const LOGITS_NODE = 'module_apply_default/MobilenetV2/Logits/output';

type Tf = typeof import('@tensorflow/tfjs-core');
type Models = { tf: Tf; garmentCheck: GraphModel; background: GraphModel; people: GraphModel };

let loading: Promise<Models> | null = null;
let loadingClothes: Promise<GraphModel> | null = null;

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<VisionRequest>) => void) | null;
  postMessage: (message: VisionResponse) => void;
};

scope.onmessage = async ({ data: request }) => {
  const { id } = request;
  try {
    scope.postMessage({ id, output: await run(request) });
  } catch (error) {
    scope.postMessage({ id, error: String(error) });
  }
};

async function run(request: VisionRequest) {
  // A failed download can be retried.
  loading ??= load(request.origin).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  const models = await loading;
  if (request.task === 'segment') return segment(models, request.input);
  if (request.task === 'findSkin') return findSkin(models, request.input);
  if (request.task === 'findClothes') {
    loadingClothes ??= loadClothes(request.origin).catch((error: unknown) => {
      loadingClothes = null;
      throw error;
    });
    return findClothes(models.tf, await loadingClothes, request.input);
  }
  if (request.task === 'describe') return describe(models, request.input);
  return null;
}

async function load(origin: string): Promise<Models> {
  const [tf, { loadGraphModel }, { setWasmPaths }] = await Promise.all([
    import('@tensorflow/tfjs-core'),
    import('@tensorflow/tfjs-converter'),
    import('@tensorflow/tfjs-backend-wasm'),
  ]);
  setWasmPaths(`${origin}/models/tfjs/`);
  if (!(await tf.setBackend('wasm'))) throw new Error('WebAssembly is not available');
  const [garmentCheck, background, people] = await Promise.all([
    loadGraphModel(`${origin}/models/garment-check/model.json`),
    loadGraphModel(`${origin}/models/background/model.json`),
    loadGraphModel(`${origin}/models/people/model.json`),
  ]);
  return { tf, garmentCheck, background, people };
}

/** It weighs 29 MB, so it is downloaded only when someone is wearing the garment. */
async function loadClothes(origin: string): Promise<GraphModel> {
  const { loadGraphModel } = await import('@tensorflow/tfjs-converter');
  return loadGraphModel(`${origin}/models/clothes/model.json`);
}

/** For each pixel of a photo of SEGMENT_SIZE, how likely it is to be part of the main object. */
async function segment({ tf, background }: Models, pixels: ImageData): Promise<Float32Array> {
  const mask = tf.tidy(() => {
    const image = tf.cast(tf.browser.fromPixels(pixels), 'float32');
    // The normalization the model was trained with.
    const scaled = tf.div(image, tf.maximum(tf.max(image), 1));
    const input = tf.div(
      tf.sub(scaled, tf.tensor1d([0.485, 0.456, 0.406])),
      tf.tensor1d([0.229, 0.224, 0.225]),
    );
    return background.predict(tf.expandDims(input)) as Tensor4D;
  });
  return read(mask);
}

/** For each pixel, how likely it is to be the skin or the hair of a person. */
async function findSkin({ tf, people }: Models, pixels: ImageData): Promise<Float32Array> {
  const skin = tf.tidy(() => {
    const image = tf.div<Tensor3D>(tf.browser.fromPixels(pixels), 255);
    const input = tf.expandDims(tf.image.resizeBilinear(image, [PEOPLE_SIZE, PEOPLE_SIZE]));
    // Background, hair, body, face, clothes and other things.
    const kinds = people.predict(input) as Tensor4D;
    const bare = tf.sum<Tensor4D>(tf.slice(kinds, [0, 0, 0, 1], [1, -1, -1, 3]), 3, true);
    return tf.image.resizeBilinear(bare, [pixels.height, pixels.width]);
  });
  return read(skin);
}

/** For each pixel, the probability of each kind of clothes. See worn.ts. */
async function findClothes(tf: Tf, clothes: GraphModel, pixels: ImageData): Promise<Float32Array> {
  const kinds = tf.tidy(() => {
    const image = tf.sub(tf.div(tf.browser.fromPixels(pixels), 127.5), 1);
    return clothes.predict(tf.expandDims(image)) as Tensor4D;
  });
  return read(kinds);
}

/** The probability of each ImageNet class, and the features behind them. */
async function describe({ tf, garmentCheck }: Models, pixels: ImageData) {
  const [probabilities, features] = tf.tidy(() => {
    const image = tf.div<Tensor3D>(tf.browser.fromPixels(pixels), 255);
    const input = tf.expandDims(tf.image.resizeBilinear(image, [DESCRIBE_SIZE, DESCRIBE_SIZE]));
    const outputs = garmentCheck.execute(input, [LOGITS_NODE, FEATURES_NODE]) as Tensor[];
    // The first of its 1001 outputs is a "background" class that ImageNet lacks.
    return [tf.softmax(tf.slice(outputs[0] as Tensor2D, [0, 1], [1, 1000])), outputs[1]!];
  }) as [Tensor, Tensor];
  return { probabilities: await read(probabilities), features: await read(features) };
}

async function read(tensor: Tensor): Promise<Float32Array> {
  try {
    return (await tensor.data()) as Float32Array;
  } finally {
    tensor.dispose();
  }
}
