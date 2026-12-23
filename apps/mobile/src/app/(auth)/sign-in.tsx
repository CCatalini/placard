import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { TextField } from '@/components/text-field';
import { getAuthErrorCode, validateEmail } from '@/features/auth/auth-errors';
import { EmailCodeForm } from '@/features/auth/email-code-form';
import { GoogleSignIn } from '@/features/auth/google-sign-in';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);
  const { isPending, error, setError, run } = useAuthAction();

  const signIn = () => {
    const address = email.trim();
    const invalid = validateEmail(address) ?? (password ? null : 'Escribí tu contraseña.');
    if (invalid) return setError(invalid);
    return run(async () => {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: address,
        password,
      });
      if (!signInError) return;
      if (getAuthErrorCode(signInError) !== 'email_not_confirmed') throw signInError;
      // She left before typing the code: send another one and pick up from there.
      const { error: resendError } = await supabase.auth.resend({ type: 'signup', email: address });
      if (resendError) throw resendError;
      setEmailToConfirm(address);
    });
  };

  if (emailToConfirm) {
    return (
      <AuthScreen title="Confirmá tu mail">
        <EmailCodeForm email={emailToConfirm} onBack={() => setEmailToConfirm(null)} />
      </AuthScreen>
    );
  }

  return (
    <AuthScreen title="Ya tenés con qué">
      <TextField
        label="Mail"
        value={email}
        onChangeText={setEmail}
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
      />
      <TextField
        label="Contraseña"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        autoCapitalize="none"
        onSubmitEditing={signIn}
      />
      <FormMessage text={error} />
      <Button label="Entrar" isLoading={isPending} onPress={signIn} />
      <Button
        label="Me olvidé la contraseña"
        variant="link"
        onPress={() => router.push('/reset-password')}
      />
      <GoogleSignIn />
      <Button
        label="Crear una cuenta"
        variant="secondary"
        onPress={() => router.push('/sign-up')}
      />
    </AuthScreen>
  );
}
