import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { type ErrorBoundaryProps, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { readPreferences } from '@/features/auth/preferences';
import { SessionProvider, useSession } from '@/features/auth/session';
import { trackCrash } from '@/lib/analytics';
import { getSupabaseEnv } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { colors, fontAssets } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

/** Expo Router shows it when a screen breaks. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => trackCrash(error, true), [error]);
  return (
    <AuthScreen title="Algo falló de nuestro lado. Probá de nuevo.">
      <Button label="Reintentar" onPress={retry} />
    </AuthScreen>
  );
}

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </SessionProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  const [areFontsLoaded, fontError] = useFonts(fontAssets);
  // If the fonts fail, the app still works with the system ones.
  const isReady = !isLoading && (areFontsLoaded || fontError !== null);

  useEffect(() => {
    if (isReady) SplashScreen.hide();
  }, [isReady]);

  if (!isReady) return null;

  if (!getSupabaseEnv()) {
    // The published web app has no backend until Supabase is in the cloud.
    return <AuthScreen title={__DEV__ ? 'Te falta completar apps/mobile/.env' : 'Muy pronto'} />;
  }

  const isWelcomed = session !== null && readPreferences(session.user).isWelcomed;
  // Where the other screens lead. Without this, the app would open "privacy" after
  // signing in or out, because it is the only screen that is always there.
  const home = isWelcomed ? '(tabs)' : session ? 'welcome' : '(auth)';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.blush } }}>
      {/* Screens that need a session go inside this guard. */}
      <Stack.Protected guard={isWelcomed} redirectTo={home}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="garments/new" />
        <Stack.Screen name="garments/[id]/index" />
        <Stack.Screen name="garments/[id]/edit" />
        <Stack.Screen name="garments/[id]/photo" />
        <Stack.Screen name="account/index" />
        <Stack.Screen name="account/delete" />
        <Stack.Screen name="admins" />
      </Stack.Protected>
      <Stack.Protected guard={session !== null && !isWelcomed} redirectTo={home}>
        <Stack.Screen name="welcome" />
      </Stack.Protected>
      <Stack.Protected guard={session === null} redirectTo={home}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      {/* Anyone can read it, with or without an account. */}
      <Stack.Screen name="privacy" />
    </Stack>
  );
}
