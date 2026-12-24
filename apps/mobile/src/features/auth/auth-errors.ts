import {
  isAuthError,
  isAuthImplicitGrantRedirectError,
  isAuthRetryableFetchError,
} from '@supabase/supabase-js';

export const MIN_PASSWORD_LENGTH = 8;

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'El mail o la contraseña no coinciden. Probá de nuevo.',
  email_address_invalid: 'Ese mail no parece válido. Revisalo.',
  validation_failed: 'Hay un dato que no parece válido. Revisalo.',
  email_exists: 'Ese mail ya tiene cuenta. Entrá con tu contraseña.',
  user_already_exists: 'Ese mail ya tiene cuenta. Entrá con tu contraseña.',
  otp_expired: 'El código no es correcto o ya venció. Pedí uno nuevo.',
  weak_password: 'Esa contraseña es fácil de adivinar. Probá con otra.',
  signup_disabled: 'Por ahora no se pueden crear cuentas nuevas.',
  over_email_send_rate_limit: 'Ya te mandamos un mail hace poco. Esperá un rato y probá de nuevo.',
  over_request_rate_limit: 'Fueron muchos intentos seguidos. Esperá unos minutos.',
};

export function getAuthErrorCode(error: unknown): string | undefined {
  return isAuthError(error) ? error.code : undefined;
}

/** Turns a Supabase Auth error into something the user can act on. */
export function getAuthErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) {
    return 'No pudimos conectarnos. Fijate si tenés internet y probá de nuevo.';
  }
  const message = MESSAGES[getAuthErrorCode(error) ?? ''];
  return message ?? 'Algo salió mal. Probá de nuevo en un rato.';
}

/** Explains why coming back from Google didn't sign her in. */
export function getRedirectErrorMessage(error: unknown): string {
  if (isAuthRetryableFetchError(error)) return getAuthErrorMessage(error);
  // supabase-js uses this class for every error that arrives in the address.
  const details = isAuthImplicitGrantRedirectError(error) ? error.details : null;
  if (details?.code === 'signup_disabled') return MESSAGES.signup_disabled!;
  if (details?.error === 'access_denied') {
    return 'No llegaste a entrar con Google. Probá de nuevo o usá tu mail.';
  }
  return 'No pudimos terminar de entrar con Google. Probá de nuevo.';
}

export function validateEmail(email: string): string | null {
  return /^\S+@\S+\.\S+$/.test(email) ? null : 'Escribí un mail válido.';
}

export function validateNewPassword(password: string): string | null {
  return password.length >= MIN_PASSWORD_LENGTH
    ? null
    : `La contraseña tiene que tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`;
}
