import { router } from 'expo-router';
import { useState } from 'react';

import { AuthScreen } from '@/components/auth-screen';
import { Button } from '@/components/button';
import { FormMessage } from '@/components/form-message';
import { TextField } from '@/components/text-field';
import { validateEmail, validateNewPassword } from '@/features/auth/auth-errors';
import { EmailCodeForm } from '@/features/auth/email-code-form';
import { GoogleSignIn } from '@/features/auth/google-sign-in';
import { useAuthAction } from '@/features/auth/use-auth-action';
import { PrivacyNote } from '@/features/privacy/privacy-note';
import { supabase } from '@/lib/supabase';

export default function SignUpScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailToConfirm, setEmailToConfirm] = useState<string | null>(null);
  const { isPending, error, setError, run } = useAuthAction();

  const signUp = () => {
    const address = email.trim();
    const invalid =
      (name.trim() ? null : 'Decinos cómo te llamás.') ??
      validateEmail(address) ??
      validateNewPassword(password);
    if (invalid) return setError(invalid);
    return run(async () => {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: address,
        password,
        // A database trigger copies full_name to the profile.
        options: { data: { full_name: name.trim() } },
      });
      if (signUpError) throw signUpError;
      if (data.session) return;
      // For an address that already has an account, Supabase answers as if all
      // went well but with no identities, and sends no code.
      if (data.user?.identities?.length === 0) {
        setError('Ese mail ya tiene cuenta. Entrá con tu contraseña.');
        return;
      }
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
    <AuthScreen title="Creá tu cuenta">
      <TextField
        label="Tu nombre"
        value={name}
        onChangeText={setName}
        autoComplete="given-name"
        maxLength={60}
      />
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
        autoComplete="new-password"
        autoCapitalize="none"
        onSubmitEditing={signUp}
      />
      <PrivacyNote />
      <FormMessage text={error} />
      <Button label="Crear cuenta" isLoading={isPending} onPress={signUp} />
      <GoogleSignIn />
      <Button label="Ya tengo cuenta" variant="link" onPress={() => router.dismissTo('/sign-in')} />
    </AuthScreen>
  );
}
