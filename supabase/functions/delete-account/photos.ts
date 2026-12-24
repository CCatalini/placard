type Result<T> = Promise<{ data: T | null; error: Error | null }>;

/** The part of a Storage bucket that this needs. */
export type Bucket = {
  list(path: string, options: { limit: number }): Result<{ name: string }[]>;
  remove(paths: string[]): Result<unknown[]>;
};

const FOLDERS_PER_ROUND = 50;

/**
 * Deletes every photo of a user. They live in {user_id}/{photo_id}/, and Storage
 * only lists one level at a time. A folder disappears with its last file, so
 * each round starts again from the first one.
 */
export async function deletePhotos(bucket: Bucket, userId: string): Promise<void> {
  for (;;) {
    const folders = await list(bucket, userId, FOLDERS_PER_ROUND);
    if (folders.length === 0) return;
    const paths = await Promise.all(
      folders.map(async (folder) => {
        const files = await list(bucket, `${userId}/${folder}`, 100);
        return files.map((file) => `${userId}/${folder}/${file}`);
      }),
    );
    const { data, error } = await bucket.remove(paths.flat());
    if (error) throw error;
    // Otherwise it would try the same ones forever.
    if (!data?.length) throw new Error('Storage did not delete the photos');
  }
}

async function list(bucket: Bucket, path: string, limit: number): Promise<string[]> {
  const { data, error } = await bucket.list(path, { limit });
  if (error) throw error;
  return (data ?? []).map(({ name }) => name);
}
