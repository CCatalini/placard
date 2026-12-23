import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { TextField } from '@/components/text-field';
import { supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

import { useAuthAction } from './use-auth-action';

type Props = { email: string; onBack: () => void };

/**
 * Confirms a new account with the code from the email. A code, not a link: on
 * iPhone a link opens Safari, which doesn't share its session with the installed app.
 */
export function EmailCodeForm({ email, onBack }: Props) {
  const [code, setCode] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const { isPending, error, setError, run } = useAuthAction();

  const confirm = () => {
    setNotice(null);
    if (!code) return setError('Escribí el código que te mandamos.');
    return run(async () => {
      const { error: verifyError } = await supabase.auth.verifyOtp({
        email,
        token: code,
        type: 'email',
      });
      if (verifyError) throw verifyError;
    });
  };

  const resend = () => {
    setNotice(null);
    return run(async () => {
      const { error: resendError } = await supabase.auth.resend({ type: 'signup', email });
      if (resendError) throw resendError;
      setNotice('Listo, te mandamos un código nuevo.');
    });
  };

  return (
    <View style={styles.form}>
      <Text style={styles.text}>
        Te mandamos un código a {email}. Si no lo ves, fijate en correo no deseado.
      </Text>
      <TextField
        label="Código"
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
        inputMode="numeric"
        autoComplete="one-time-code"
        onSubmitEditing={confirm}
      />
      <FormMessage text={error ?? notice} />
      <Button label="Confirmar" isLoading={isPending} onPress={confirm} />
      <Button label="Mandame otro código" variant="link" disabled={isPending} onPress={resend} />
      <Button label="Volver" variant="link" onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
});
