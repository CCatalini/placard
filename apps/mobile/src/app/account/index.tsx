import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { StackScreen } from '@/components/stack-screen';
import { useCanDeleteAccount } from '@/features/account/delete-account';
import { UsageChoice } from '@/features/account/usage-choice';
import { readPreferences, savePreferences } from '@/features/auth/preferences';
import { useSession } from '@/features/auth/session';
import { useIsAdmin } from '@/features/admin/dashboard';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { POLICY_VERSION } from '@/features/privacy/policy';
import { isUsageMeasured } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

export default function AccountScreen() {
  const { session } = useSession();
  const canDelete = useCanDeleteAccount();
  const { data: isAdmin } = useIsAdmin();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const usage = useAuthAction();

  if (!session) return null;
  const { user } = session;
  const name = user.user_metadata.full_name as string | undefined;

  const signOut = async () => {
    setIsSigningOut(true);
    // "local" signs out only this device. It clears the session even offline.
    await supabase.auth.signOut({ scope: 'local' });
    setIsSigningOut(false);
  };

  return (
    <StackScreen onBack={() => router.dismissTo('/summary')}>
      <Text role="heading" aria-level={1} style={styles.title}>
        Tu cuenta
      </Text>
      <View style={styles.card}>
        {name && <Text style={styles.name}>{name}</Text>}
        <Text style={styles.text}>{user.email}</Text>
      </View>
      {isUsageMeasured() && (
        <View style={styles.card}>
          <UsageChoice
            value={readPreferences(user).sharesUsage}
            onChange={(shares_usage) =>
              usage.run(() => savePreferences({ shares_usage, privacy_version: POLICY_VERSION }))
            }
          />
          <FormMessage text={usage.error} />
        </View>
      )}
      {isAdmin && (
        <Button
          label="Panel de administración"
          variant="secondary"
          onPress={() => router.push('/admins')}
        />
      )}
      <Button
        label="Política de privacidad"
        variant="secondary"
        onPress={() => router.push('/privacy')}
      />
      <Button
        label="Cerrar sesión"
        variant="secondary"
        isLoading={isSigningOut}
        onPress={signOut}
      />
      {canDelete && (
        <Button
          label="Borrar mi cuenta"
          variant="link"
          onPress={() => router.push('/account/delete')}
        />
      )}
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
  card: { gap: 8, padding: 16, borderRadius: 16, backgroundColor: colors.white },
  name: { fontFamily: fonts.bodyStrong, fontSize: 17, color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
});
