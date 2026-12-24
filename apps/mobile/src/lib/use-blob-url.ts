import { useEffect, useMemo } from 'react';

/** Address to show a file in an image. Its memory is freed when it is no longer on screen. */
export function useBlobUrl(blob: Blob | null): string | null {
  const url = useMemo(() => blob && URL.createObjectURL(blob), [blob]);
  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);
  return url;
}
