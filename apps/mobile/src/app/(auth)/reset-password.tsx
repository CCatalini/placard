import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { TextField } from '@/components/text-field';
import { getAuthErrorCode, validateEmail, validateNewPassword } from '@/features/auth/auth-errors';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { recoveryClient, supabase } from '@/lib/supabase';
import { colors, fonts } from '@/lib/theme';

export default function ResetPasswordScreen() {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [isCodeVerified, setIsCodeVerified] = useState(false);
  const { isPending, error, setError, run } = useAuthAction();

  const address = email.trim();

  const sendCode = () => {
    const invalid = validateEmail(address);
    if (invalid) return setError(invalid);
    return run(async () => {
      const { error: sendError } = await recoveryClient.auth.resetPasswordForEmail(address);
      if (sendError) throw sendError;
      setStep('code');
    });
  };

  // The code signs her in. recoveryClient holds that session until the new
  // password is saved; with the main one, the app would leave this screen first.
  const savePassword = () => {
    const invalid =
      (code ? null : 'Escribí el código que te mandamos.') ?? validateNewPassword(password);
    if (invalid) return setError(invalid);
    return run(async () => {
      // A code works only once: a retry goes straight to saving the password.
      if (!isCodeVerified) {
        const { error: verifyError } = await recoveryClient.auth.verifyOtp({
          email: address,
          token: code,
          type: 'recovery',
        });
        if (verifyError) throw verifyError;
        setIsCodeVerified(true);
      }
      const { error: updateError } = await recoveryClient.auth.updateUser({ password });
      // Choosing the password she already had is fine.
      if (updateError && getAuthErrorCode(updateError) !== 'same_password') throw updateError;

      const { data } = await recoveryClient.auth.getSession();
      if (!data.session) throw new Error('No session after resetting the password');
      const { error: sessionError } = await supabase.auth.setSession(data.session);
      if (sessionError) throw sessionError;
    });
  };

  return (
    <AuthScreen title="Cambiá tu contraseña">
      {step === 'email' ? (
        <>
          <TextField
            label="Mail"
            value={email}
            onChangeText={setEmail}
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            onSubmitEditing={sendCode}
          />
          <FormMessage text={error} />
          <Button label="Mandame un código" isLoading={isPending} onPress={sendCode} />
        </>
      ) : (
        <>
          <Text style={styles.text}>
            Si {address} tiene cuenta, te llega un código. Si no lo ves, fijate en correo no
            deseado.
          </Text>
          <TextField
            label="Código"
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, ''))}
            inputMode="numeric"
            autoComplete="one-time-code"
          />
          <TextField
            label="Contraseña nueva"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            autoCapitalize="none"
            onSubmitEditing={savePassword}
          />
          <FormMessage text={error} />
          <Button label="Guardar y entrar" isLoading={isPending} onPress={savePassword} />
          <Button
            label="Mandame otro código"
            variant="link"
            disabled={isPending || isCodeVerified}
            onPress={sendCode}
          />
        </>
      )}
      <Button label="Volver" variant="link" onPress={() => router.dismissTo('/sign-in')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.wine },
});
