import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { toBuenosAiresDate } from './calendar';

/** Today in Buenos Aires. Updates when the user comes back to an app left open overnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => toBuenosAiresDate(new Date()));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setToday(toBuenosAiresDate(new Date()));
    });
    return () => subscription.remove();
  }, []);

  return today;
}
