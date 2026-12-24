import { describe, expect, it } from 'vitest';

import { type Bucket, deletePhotos } from './photos.ts';

/** A bucket in memory. Like the real one, it lists one level at a time. */
function createBucket(paths: string[], { canRemove = true } = {}) {
  const files = new Set(paths);
  const bucket: Bucket = {
    list: async (path, { limit }) => {
      const names = [...files]
        .filter((file) => file.startsWith(`${path}/`))
        .map((file) => file.slice(path.length + 1).split('/')[0]!);
      return { data: [...new Set(names)].slice(0, limit).map((name) => ({ name })), error: null };
    },
    remove: async (removed) => ({
      data: canRemove ? removed.filter((path) => files.delete(path)) : [],
      error: null,
    }),
  };
  return { bucket, files };
}

const photosOf = (userId: string, count: number) =>
  Array.from({ length: count }, (_, index) => [
    `${userId}/${index}/photo.jpg`,
    `${userId}/${index}/thumb.jpg`,
  ]).flat();

describe('deletePhotos', () => {
  it('deletes every photo of the user, in several rounds, and no one else’s', async () => {
    const { bucket, files } = createBucket([...photosOf('ana', 120), ...photosOf('bea', 2)]);
    await deletePhotos(bucket, 'ana');
    expect([...files]).toEqual(photosOf('bea', 2));
  });

  it('has nothing to do without photos', async () => {
    const { bucket } = createBucket([]);
    await expect(deletePhotos(bucket, 'ana')).resolves.toBeUndefined();
  });

  it('fails instead of trying forever when nothing gets deleted', async () => {
    const { bucket } = createBucket(photosOf('ana', 1), { canRemove: false });
    await expect(deletePhotos(bucket, 'ana')).rejects.toThrow();
  });
});
