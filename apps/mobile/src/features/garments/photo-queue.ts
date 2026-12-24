import { useCallback, useEffect, useRef, useState } from 'react';

import type { Size } from '@/lib/photo/crop';
import { preparePhoto } from '@/lib/photo/process-photo';
import type { PreparedPhoto } from '@/lib/photo/types';

import { analyzeGarment, type GarmentAnalysis } from './analysis';

export type SourcePhoto = { uri: string; size: Size };

export type QueuedPhoto = {
  id: number;
  source: SourcePhoto;
  /** undefined while it is being prepared, null if it couldn't be. */
  prepared: PreparedPhoto | null | undefined;
  /** undefined until the AI answers, null if it couldn't. */
  analysis: GarmentAnalysis | null | undefined;
};

/**
 * Photos waiting to become garments. They are prepared one at a time, in the
 * background, so the next ones are ready when the user gets to them.
 */
export function usePhotoQueue() {
  const [photos, setPhotos] = useState<QueuedPhoto[]>([]);
  const lastId = useRef(0);
  // The ones still in the queue. Preparing a photo that was skipped is a waste.
  const alive = useRef(new Map<number, SourcePhoto>());
  const work = useRef(Promise.resolve());

  const update = useCallback((id: number, changes: Partial<QueuedPhoto>) => {
    setPhotos((current) =>
      current.map((photo) => (photo.id === id ? { ...photo, ...changes } : photo)),
    );
  }, []);

  const analyze = useCallback(
    async (id: number, prepared: PreparedPhoto) => {
      // If someone is wearing the garment, only the garment is sent, not the person.
      const [cutout] = prepared.cutouts;
      const { photo } = prepared.isWorn && cutout ? cutout : prepared.framed;
      const analysis = await analyzeGarment(photo);
      update(id, { analysis });
    },
    [update],
  );

  const prepare = useCallback(
    async (id: number, { uri, size }: SourcePhoto) => {
      if (!alive.current.has(id)) return;
      const prepared = await preparePhoto(uri, size).catch(() => null);
      if (!alive.current.has(id)) return;
      update(id, { prepared });
      // A photo without a garment may show a person: it isn't sent to the AI
      // unless the user says it is fine.
      if (prepared && !prepared.issues.includes('not-a-garment')) void analyze(id, prepared);
    },
    [analyze, update],
  );

  const enqueue = useCallback(
    (sources: SourcePhoto[]): QueuedPhoto[] =>
      sources.map((source) => {
        const id = ++lastId.current;
        alive.current.set(id, source);
        work.current = work.current.then(() => prepare(id, source));
        return { id, source, prepared: undefined, analysis: undefined };
      }),
    [prepare],
  );

  const release = useCallback((id: number) => {
    const source = alive.current.get(id);
    alive.current.delete(id);
    if (source) URL.revokeObjectURL(source.uri);
  }, []);

  const add = useCallback(
    (sources: SourcePhoto[]) => {
      const added = enqueue(sources);
      setPhotos((current) => [...current, ...added]);
    },
    [enqueue],
  );

  /** Another photo of the same garment, in the same place of the queue. */
  const replace = useCallback(
    (id: number, source: SourcePhoto) => {
      release(id);
      const [added] = enqueue([source]);
      setPhotos((current) => current.map((photo) => (photo.id === id ? added! : photo)));
    },
    [enqueue, release],
  );

  const remove = useCallback(
    (id: number) => {
      release(id);
      setPhotos((current) => current.filter((photo) => photo.id !== id));
    },
    [release],
  );

  useEffect(() => {
    const queued = alive.current;
    return () => {
      for (const { uri } of queued.values()) URL.revokeObjectURL(uri);
      queued.clear();
    };
  }, []);

  return { photos, add, replace, remove, analyze };
}
