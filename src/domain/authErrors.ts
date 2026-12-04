export type AuthMode = 'signin' | 'signup';

export interface SupabaseConfigCheck {
  valid: boolean;
  error: string | null;
}

const SIMPLE_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateSupabaseConfig(
  url: string | undefined,
  anonKey: string | undefined,
): SupabaseConfigCheck {
  const cleanUrl = url?.trim() ?? '';
  const cleanKey = anonKey?.trim() ?? '';

  if (!cleanUrl || !cleanKey) {
    return {
      valid: false,
      error:
        'Falta configurar o arquivo .env com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.',
    };
  }

  if (/\/rest\/v1\/?$/i.test(cleanUrl)) {
    return {
      valid: false,
      error:
        'A variável VITE_SUPABASE_URL não deve terminar com /rest/v1/. Use apenas o endereço base do projeto.',
    };
  }

  try {
    const parsed = new URL(cleanUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        error: 'A variável VITE_SUPABASE_URL precisa começar com https://.',
      };
    }
  } catch {
    return {
      valid: false,
      error: 'A variável VITE_SUPABASE_URL não é um endereço válido.',
    };
  }

  return { valid: true, error: null };
}

export function validateAuthInput(
  email: string,
  password: string,
  mode: AuthMode,
): string | null {
  const trimmedEmail = email.trim();

  if (!trimmedEmail) {
    return 'Digite seu e-mail.';
  }

  if (!SIMPLE_EMAIL_PATTERN.test(trimmedEmail)) {
    return 'Digite um endereço de e-mail válido.';
  }

  if (!password) {
    return 'Digite sua senha.';
  }

  if (mode === 'signup' && password.length < 6) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }

  return null;
}

export function translateAuthError(message: string | undefined | null): string {
  if (!message) {
    return 'Não foi possível concluir a operação. Tente novamente.';
  }

  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'E-mail ou senha incorretos. Confira os dados e tente novamente.';
  }

  if (normalized.includes('email not confirmed')) {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada e o spam antes de entrar.';
  }

  if (
    normalized.includes('user already registered') ||
    normalized.includes('already been registered')
  ) {
    return 'Já existe uma conta cadastrada com este e-mail. Tente entrar.';
  }

  if (
    normalized.includes('password should be at least') ||
    normalized.includes('weak_password')
  ) {
    return 'A senha precisa ter pelo menos 6 caracteres.';
  }

  if (
    normalized.includes('unable to validate email address') ||
    normalized.includes('invalid format') ||
    normalized.includes('email address') && normalized.includes('invalid')
  ) {
    return 'Digite um endereço de e-mail válido.';
  }

  if (
    normalized.includes('rate limit') ||
    normalized.includes('over_email_send_rate_limit') ||
    normalized.includes('only request this after')
  ) {
    return 'Muitas tentativas em pouco tempo. Aguarde alguns instantes e tente novamente.';
  }

  if (normalized.includes('signups not allowed')) {
    return 'A criação de novas contas está desativada nas configurações do Supabase.';
  }

  if (
    normalized.includes('failed to fetch') ||
    normalized.includes('networkerror') ||
    normalized.includes('network request failed')
  ) {
    return 'Não foi possível conectar ao Supabase. Confira sua internet e o arquivo .env.';
  }

  return 'Não foi possível concluir a operação. Confira seus dados e tente novamente.';
}
