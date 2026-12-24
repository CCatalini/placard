import type { VisionRequest, VisionResponse, VisionTasks } from './vision.worker';

// On a slow connection, saving the garment matters more than improving its photo.
const TIMEOUT_MS = 20_000;

type Pending = { resolve: (output: unknown) => void; reject: (error: Error) => void };

const pending = new Map<number, Pending>();
let worker: Worker | null = null;
let lastId = 0;

/** Downloads the models once, about 6 MB. */
export function loadVision(): Promise<unknown> {
  return runVision('load', null);
}

/** Runs a model on the phone: the photo isn't sent anywhere. */
export function runVision<K extends keyof VisionTasks>(
  task: K,
  input: VisionTasks[K]['input'],
): Promise<VisionTasks[K]['output']> {
  const id = ++lastId;
  return new Promise<VisionTasks[K]['output']>((resolve, reject) => {
    const timer = setTimeout(() => settle(id)?.reject(new Error('Timed out')), TIMEOUT_MS);
    pending.set(id, {
      resolve: (output) => {
        clearTimeout(timer);
        resolve(output as VisionTasks[K]['output']);
      },
      reject: (error) => {
        clearTimeout(timer);
        reject(error);
      },
    });
    try {
      const request = { id, origin: window.location.origin, task, input } as VisionRequest;
      getWorker().postMessage(request);
    } catch (error) {
      settle(id)?.reject(error as Error);
    }
  });
}

function getWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./vision.worker', import.meta.url));
  worker.onmessage = ({ data }: MessageEvent<VisionResponse>) => {
    const task = settle(data.id);
    if (data.error === undefined) task?.resolve(data.output);
    else task?.reject(new Error(data.error));
  };
  // The worker itself failed: the next photo starts a new one.
  worker.onerror = () => {
    worker?.terminate();
    worker = null;
    for (const id of [...pending.keys()]) settle(id)?.reject(new Error('The worker failed'));
  };
  return worker;
}

/** Takes a task off the list, so it only finishes once. */
function settle(id: number): Pending | undefined {
  const task = pending.get(id);
  pending.delete(id);
  return task;
}
