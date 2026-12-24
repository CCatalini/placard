import type { VisionRequest, VisionResponse, VisionTasks } from './vision.worker';

// On a slow connection, saving the garment matters more than improving its photo.
const TIMEOUT_MS = 20_000;
/** The clothes model takes longer to download. If it isn't enough, the next photo finds it ready. */
const CLOTHES_TIMEOUT_MS = 60_000;
/** The models take up a lot of memory: they are dropped when nobody is adding photos. */
const IDLE_MS = 60_000;

type Pending = { resolve: (output: unknown) => void; reject: (error: Error) => void };

const pending = new Map<number, Pending>();
let worker: Worker | null = null;
let lastId = 0;
let idleTimer: ReturnType<typeof setTimeout> | undefined;

/** Downloads the models once, about 10 MB. The one for worn clothes comes later, if needed. */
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
    const timeout = task === 'findClothes' ? CLOTHES_TIMEOUT_MS : TIMEOUT_MS;
    const timer = setTimeout(() => settle(id)?.reject(new Error('Timed out')), timeout);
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
  clearTimeout(idleTimer);
  if (worker) return worker;
  worker = new Worker(new URL('./vision.worker', import.meta.url));
  worker.onmessage = ({ data }: MessageEvent<VisionResponse>) => {
    const task = settle(data.id);
    if (data.error === undefined) task?.resolve(data.output);
    else task?.reject(new Error(data.error));
  };
  // The worker itself failed: the next photo starts a new one.
  worker.onerror = () => {
    stopWorker();
    for (const id of [...pending.keys()]) settle(id)?.reject(new Error('The worker failed'));
  };
  return worker;
}

/** Takes a task off the list, so it only finishes once. */
function settle(id: number): Pending | undefined {
  const task = pending.get(id);
  pending.delete(id);
  clearTimeout(idleTimer);
  if (pending.size === 0) idleTimer = setTimeout(stopWorker, IDLE_MS);
  return task;
}

function stopWorker(): void {
  worker?.terminate();
  worker = null;
}
