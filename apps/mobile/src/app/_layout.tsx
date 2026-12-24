import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthScreen } from '@/components/auth-screen';
import { SessionProvider, useSession } from '@/features/auth/session';
import { getSupabaseEnv } from '@/lib/env';
import { queryClient } from '@/lib/query-client';
import { colors, fontAssets } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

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

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.blush } }}>
      {/* Screens that need a session go inside this guard. */}
      <Stack.Protected guard={session !== null}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="garments/new" />
        <Stack.Screen name="garments/[id]/index" />
        <Stack.Screen name="garments/[id]/edit" />
        <Stack.Screen name="garments/[id]/photo" />
      </Stack.Protected>
      <Stack.Protected guard={session === null}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
