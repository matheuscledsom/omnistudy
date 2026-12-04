import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, type Location } from 'react-router-dom';
import { validateAuthInput, type AuthMode } from '../../domain/authErrors';
import { isSupabaseConfigured, supabaseConfigError } from '../../lib/supabase';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from './AuthProvider';

interface LocationState {
  from?: Location;
}

export function LoginPage() {
  const { user, loading, signIn, signUp } = useAuth();
  const location = useLocation();
  const state = location.state as LocationState | null;
  const redirectTo = state?.from?.pathname ?? '/';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <p className="text-[15px] font-normal text-secondary">Carregando...</p>
      </div>
    );
  }

  if (user) {
    return <Navigate to={redirectTo} replace />;
  }

  function handleSwitchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setErrorMessage(null);
    setInfoMessage(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setInfoMessage(null);

    const validationError = validateAuthInput(email, password, mode);
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSubmitting(true);
    const result =
      mode === 'signin'
        ? await signIn(email, password)
        : await signUp(email, password);
    setSubmitting(false);

    if (result.error) {
      setErrorMessage(result.error);
      return;
    }

    if (mode === 'signup' && result.needsEmailConfirmation) {
      setInfoMessage(
        'Conta criada. Verifique seu e-mail para confirmar o cadastro e depois entre por aqui.',
      );
      setPassword('');
      setMode('signin');
    }
  }

  return (
    <main className="flex min-h-dvh flex-col justify-center bg-canvas px-4 py-12">
      <div className="mx-auto w-full max-w-sm">
        <header className="mb-8 text-center">
          <h1 className="text-[36px] font-light tracking-tight text-ink">
            OmniStudy
          </h1>
          <p className="mt-1 text-[15px] font-normal text-secondary">
            Guia ENEM 2027
          </p>
        </header>

        {!isSupabaseConfigured ? (
          <GroupedCard title="Configuração pendente">
            <div className="px-4 py-4">
              <p className="text-[15px] font-normal leading-relaxed text-ink">
                {supabaseConfigError}
              </p>
              <p className="mt-2 text-[14px] font-normal leading-relaxed text-secondary">
                Copie o arquivo <code className="text-ink">.env.example</code>{' '}
                para <code className="text-ink">.env</code>, preencha os dados
                do Supabase e reinicie o servidor.
              </p>
            </div>
          </GroupedCard>
        ) : null}

        <div
          role="tablist"
          aria-label="Modo de acesso"
          className="mb-6 grid grid-cols-2 rounded-group border-[0.5px] border-accent bg-surface p-0.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signin'}
            onClick={() => handleSwitchMode('signin')}
            className={`min-h-[36px] rounded-[8px] text-[15px] font-normal transition-colors ${
              mode === 'signin'
                ? 'bg-accent text-white'
                : 'text-accent hover:opacity-80'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => handleSwitchMode('signup')}
            className={`min-h-[36px] rounded-[8px] text-[15px] font-normal transition-colors ${
              mode === 'signup'
                ? 'bg-accent text-white'
                : 'text-accent hover:opacity-80'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <GroupedCard>
            <GroupedRow showDivider>
              <label
                htmlFor="auth-email"
                className="w-20 shrink-0 text-[15px] font-normal text-ink"
              >
                E-mail
              </label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                inputMode="email"
                placeholder="voce@exemplo.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                disabled={submitting || !isSupabaseConfigured}
                className="w-full bg-transparent text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
              />
            </GroupedRow>
            <GroupedRow>
              <label
                htmlFor="auth-password"
                className="w-20 shrink-0 text-[15px] font-normal text-ink"
              >
                Senha
              </label>
              <input
                id="auth-password"
                type="password"
                autoComplete={
                  mode === 'signin' ? 'current-password' : 'new-password'
                }
                placeholder={
                  mode === 'signup' ? 'Mínimo 6 caracteres' : 'Sua senha'
                }
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                disabled={submitting || !isSupabaseConfigured}
                className="w-full bg-transparent text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
              />
            </GroupedRow>
          </GroupedCard>

          {errorMessage ? (
            <p
              role="alert"
              className="mb-4 px-1 text-[14px] font-normal leading-relaxed text-signal-red"
            >
              {errorMessage}
            </p>
          ) : null}

          {infoMessage ? (
            <p
              role="status"
              className="mb-4 px-1 text-[14px] font-normal leading-relaxed text-signal-green"
            >
              {infoMessage}
            </p>
          ) : null}

          <div className="overflow-hidden rounded-group bg-surface">
            <TextButton
              type="submit"
              disabled={submitting || !isSupabaseConfigured}
              className="min-h-[48px] w-full font-medium"
            >
              {submitting
                ? mode === 'signin'
                  ? 'Entrando...'
                  : 'Criando conta...'
                : mode === 'signin'
                  ? 'Entrar'
                  : 'Criar conta'}
            </TextButton>
          </div>
        </form>

        <div className="mt-6 text-center">
          {mode === 'signin' ? (
            <TextButton
              variant="secondary"
              className="text-[14px]"
              onClick={() => handleSwitchMode('signup')}
            >
              Ainda não tem conta? Criar conta
            </TextButton>
          ) : (
            <TextButton
              variant="secondary"
              className="text-[14px]"
              onClick={() => handleSwitchMode('signin')}
            >
              Já tem conta? Entrar
            </TextButton>
          )}
        </div>
      </div>
    </main>
  );
}
