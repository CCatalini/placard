import { useMutation, useQuery } from '@tanstack/react-query';

import { supabase } from '@/lib/supabase';

const FUNCTION = 'delete-account';

/** False until the function that deletes accounts is published. */
export function useCanDeleteAccount(): boolean {
  const { data } = useQuery({
    queryKey: ['can-delete-account'],
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke<{ available: boolean }>(FUNCTION, {
        method: 'GET',
      });
      return !error && data?.available === true;
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  return data ?? false;
}

/** Deletes the account with everything in it, and leaves the app signed out. */
export function useDeleteAccount() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.functions.invoke(FUNCTION, { method: 'POST' });
      if (error) throw error;
      await supabase.auth.signOut({ scope: 'local' });
    },
  });
}
