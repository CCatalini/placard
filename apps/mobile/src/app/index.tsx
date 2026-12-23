import { brandColors } from '@placard/shared';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { checkSupabase, type SupabaseStatus } from '@/lib/check-supabase';

const STATUS_MESSAGES: Record<SupabaseStatus | 'checking', string> = {
  checking: 'Buscando Supabase…',
  connected: 'Supabase conectado',
  // The published web app has no backend until Supabase is in the cloud.
  'missing-env': __DEV__ ? 'Te falta completar apps/mobile/.env' : 'Muy pronto',
  unreachable: 'No llego a Supabase. Revisá la IP, la clave y que esté corriendo.',
};

// Temporary screen to verify the setup. Login and tabs replace it.
export default function SetupCheckScreen() {
  const [status, setStatus] = useState<SupabaseStatus | 'checking'>('checking');

  useEffect(() => {
    let isActive = true;
    void checkSupabase().then((result) => {
      if (isActive) setStatus(result);
    });
    return () => {
      isActive = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.title}>Placard</Text>
      <Text style={styles.tagline}>Ya tenés con qué</Text>
      <View style={styles.status}>
        <Text style={styles.statusText}>{STATUS_MESSAGES[status]}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: brandColors.blush,
  },
  title: {
    fontSize: 48,
    fontWeight: '700',
    color: brandColors.wine,
  },
  tagline: {
    marginTop: 8,
    fontSize: 18,
    color: brandColors.wine,
  },
  status: {
    marginTop: 32,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: brandColors.pink,
  },
  statusText: {
    fontSize: 15,
    textAlign: 'center',
    color: brandColors.wine,
  },
});
