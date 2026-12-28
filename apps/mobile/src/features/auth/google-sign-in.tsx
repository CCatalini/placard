import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { getSupabaseEnv } from '@/lib/env';
import { redirectError, supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

import { getRedirectErrorMessage } from './auth-errors';
import { useAuthAction } from './use-auth-action';

// The failure of a return belongs to the first form that shows it, not to every one.
let hasReadRedirect = false;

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
  const { isPending, error, setError, run } = useAuthAction();

  useEffect(() => {
    if (Platform.OS !== 'web' || hasReadRedirect) return;
    hasReadRedirect = true;
    void redirectError.then((failure) => {
      if (failure) setError(getRedirectErrorMessage(failure));
    });
  }, [setError]);

  if (!isEnabled) return null;

  const signIn = () =>
    run(async () => {
      // Leaves the page and comes back to it with the session.
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
          // Google keeps its own session, so without this it signs in with the last
          // account by itself, even after she signs out or deletes her account here.
          queryParams: { prompt: 'select_account' },
        },
      });
      if (signInError) throw signInError;
    });

  return (
    <View style={styles.container}>
      <Text style={styles.separator}>o</Text>
      <FormMessage text={error} />
      <Button
        label="Continuar con Google"
        variant="google"
        icon={
          <Image source={require('../../../assets/google-logo.png')} alt="" style={styles.logo} />
        }
        isLoading={isPending}
        onPress={signIn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 16 },
  logo: { width: 20, height: 20 },
  separator: { textAlign: 'center', fontFamily: fonts.body, fontSize: 15, color: colors.wine },
});
