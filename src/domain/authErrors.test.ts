import { describe, expect, it } from 'vitest';
import {
  translateAuthError,
  validateAuthInput,
  validateSupabaseConfig,
} from './authErrors';

describe('validateSupabaseConfig', () => {
  it('aceita URL base e anon key válidas', () => {
    expect(
      validateSupabaseConfig('https://exemplo.supabase.co', 'chave-anon-publica'),
    ).toEqual({ valid: true, error: null });
  });

  it('avisa quando falta URL ou chave', () => {
    expect(validateSupabaseConfig('', 'chave')).toMatchObject({ valid: false });
    expect(
      validateSupabaseConfig('https://exemplo.supabase.co', ''),
    ).toMatchObject({ valid: false });
  });

  it('recusa URL com /rest/v1/ no final', () => {
    const result = validateSupabaseConfig(
      'https://exemplo.supabase.co/rest/v1/',
      'chave',
    );
    expect(result.valid).toBe(false);
    expect(result.error).toContain('/rest/v1/');
  });
});

describe('validateAuthInput', () => {
  it('valida e-mail e senha antes de enviar', () => {
    expect(validateAuthInput('', '123456', 'signin')).toBe('Digite seu e-mail.');
    expect(validateAuthInput('invalido', '123456', 'signin')).toBe(
      'Digite um endereço de e-mail válido.',
    );
    expect(validateAuthInput('aluno@exemplo.com', '', 'signin')).toBe(
      'Digite sua senha.',
    );
    expect(validateAuthInput('aluno@exemplo.com', '12345', 'signup')).toBe(
      'A senha precisa ter pelo menos 6 caracteres.',
    );
    expect(validateAuthInput('aluno@exemplo.com', '123456', 'signup')).toBeNull();
  });
});

describe('translateAuthError', () => {
  it('traduz mensagens comuns do Supabase Auth para português simples', () => {
    expect(translateAuthError('Invalid login credentials')).toContain(
      'E-mail ou senha incorretos',
    );
    expect(translateAuthError('Email not confirmed')).toContain(
      'ainda não foi confirmado',
    );
    expect(translateAuthError('User already registered')).toContain(
      'Já existe uma conta',
    );
    expect(
      translateAuthError('Password should be at least 6 characters'),
    ).toContain('pelo menos 6 caracteres');
    expect(translateAuthError('Failed to fetch')).toContain(
      'Não foi possível conectar',
    );
  });
});
