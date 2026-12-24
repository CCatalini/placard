import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { StackScreen } from '@/components/stack-screen';
import { TextField } from '@/components/text-field';
import { useDeleteAccount } from '@/features/account/delete-account';
import { useSession } from '@/features/auth/session';
import { colors, fonts } from '@/lib/theme';

const CONFIRMATION = 'BORRAR';

export default function DeleteAccountScreen() {
  const { session } = useSession();
  const [typed, setTyped] = useState('');
  const deleteAccount = useDeleteAccount();
  const goBack = () => router.dismissTo('/account');

  return (
    <StackScreen onBack={goBack}>
      <Text role="heading" aria-level={1} style={styles.title}>
        ¿Borramos tu cuenta?
      </Text>
      <Text style={styles.text}>
        {`Se borran la cuenta de ${session?.user.email ?? 'este mail'}, tus prendas con sus fotos, tus outfits y tu historial de usos.`}
      </Text>
      <Text style={styles.strong}>No se puede deshacer ni recuperar.</Text>
      <TextField
        label={`Para confirmar, escribí ${CONFIRMATION}`}
        value={typed}
        onChangeText={setTyped}
        autoCapitalize="characters"
        autoComplete="off"
      />
      {deleteAccount.isError && (
        <FormMessage text="No pude terminar de borrar tu cuenta. Puede que ya falten algunas fotos. Fijate la conexión y probá de nuevo." />
      )}
      <Button
        label="Borrar mi cuenta"
        disabled={typed.trim().toUpperCase() !== CONFIRMATION}
        isLoading={deleteAccount.isPending}
        onPress={() => deleteAccount.mutate()}
      />
      <Button
        label="No, dejarla"
        variant="secondary"
        disabled={deleteAccount.isPending}
        onPress={goBack}
      />
    </StackScreen>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fonts.title, fontSize: 28, color: colors.wine },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
  strong: { fontFamily: fonts.bodyStrong, fontSize: 16, lineHeight: 24, color: colors.wine },
});
