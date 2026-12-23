import { useQuery } from '@tanstack/react-query';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { getSupabaseEnv } from '@/lib/env';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

import { useAuthAction } from './use-auth-action';

/** Asks Supabase whether Google is set up, so the button never leads to an error page. */
async function fetchIsGoogleEnabled(): Promise<boolean> {
  const env = getSupabaseEnv();
  if (!env) return false;
  const response = await fetch(`${env.url}/auth/v1/settings`, {
    headers: { apikey: env.publishableKey },
  });
  if (!response.ok) throw new Error(`Auth settings answered ${response.status}`);
  const settings = (await response.json()) as { external?: { google?: boolean } };
  return settings.external?.google === true;
}

/** Shows up by itself once Google is enabled in Supabase. Web only for now. */
export function GoogleSignIn() {
  const { data: isEnabled } = useQuery({
    queryKey: ['auth-settings', 'google'],
    queryFn: fetchIsGoogleEnabled,
    enabled: Platform.OS === 'web',
    staleTime: Infinity,
  });
  const { isPending, error, run } = useAuthAction();

  if (!isEnabled) return null;

  const signIn = () =>
    run(async () => {
      // Leaves the page and comes back to it with the session.
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
      });
      if (signInError) throw signInError;
    });

  return (
    <View style={styles.container}>
      <Text style={styles.separator}>o</Text>
      <Button
        label="Continuar con Google"
        variant="secondary"
        isLoading={isPending}
        onPress={signIn}
      />
      <FormMessage text={error} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  separator: { textAlign: 'center', fontFamily: fonts.body, fontSize: 15, color: colors.wine },
});
