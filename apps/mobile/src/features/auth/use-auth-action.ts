import { useState } from 'react';

import { getAuthErrorMessage } from './auth-errors';

/** Runs one form action at a time and keeps its loading and error state. */
export function useAuthAction() {
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    if (isPending) return;
    setError(null);
    setIsPending(true);
    try {
      await action();
    } catch (caught) {
      setError(getAuthErrorMessage(caught));
    }
    setIsPending(false);
  }

  return { isPending, error, setError, run };
}
