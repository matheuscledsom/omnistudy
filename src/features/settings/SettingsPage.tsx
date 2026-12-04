import { useEffect, useState, type FormEvent } from 'react';
import type { ThemePreference } from '../../domain/theme';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconCheck } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from '../auth/AuthProvider';
import {
  ExamBasicFields,
  ExamOptionalFields,
  createInitialExamFormState,
  validateExamForm,
  type ExamFormState,
} from '../exam/ExamFormFields';
import { useMyExam, useSaveExam } from '../exam/useExam';
import { useTheme } from '../theme/ThemeProvider';

interface ThemeOption {
  value: ThemePreference;
  label: string;
  hint: string;
}

const THEME_OPTIONS: ThemeOption[] = [
  { value: 'auto', label: 'Automático', hint: 'Segue o aparelho' },
  { value: 'light', label: 'Claro', hint: 'Fundo claro' },
  { value: 'dark', label: 'Escuro', hint: 'Preto OLED' },
];

export function SettingsPage() {
  const { preference, setPreference } = useTheme();
  const { user, signOut } = useAuth();
  const examQuery = useMyExam();
  const saveExamMutation = useSaveExam();

  const [examForm, setExamForm] = useState<ExamFormState>(() =>
    createInitialExamFormState(examQuery.data),
  );
  const [examError, setExamError] = useState<string | null>(null);
  const [examSaved, setExamSaved] = useState(false);

  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (examQuery.data) {
      setExamForm(createInitialExamFormState(examQuery.data));
    }
  }, [examQuery.data]);

  async function handleSaveExam(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setExamError(null);
    setExamSaved(false);

    const check = validateExamForm(examForm);
    if (!check.data) {
      setExamError(check.error);
      return;
    }

    try {
      await saveExamMutation.mutateAsync({
        input: check.data,
        existingExamId: examQuery.data?.id,
      });
      setExamSaved(true);
    } catch (error) {
      setExamError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar as alterações da prova.',
      );
    }
  }

  async function handleSignOut() {
    setSignOutError(null);
    setSigningOut(true);
    const result = await signOut();
    setSigningOut(false);
    if (result.error) {
      setSignOutError(result.error);
    }
  }

  return (
    <div>
      <PageHeader title="Ajustes" />

      <section aria-labelledby="settings-exam-heading" className="mb-8">
        <h2
          id="settings-exam-heading"
          className="mb-3 px-1 text-[22px] font-light tracking-tight text-ink"
        >
          Minha prova
        </h2>

        {examQuery.isLoading ? (
          <LoadingState message="Carregando dados da prova..." />
        ) : examQuery.isError ? (
          <ErrorState
            message={examQuery.error.message}
            onRetry={() => void examQuery.refetch()}
          />
        ) : (
          <form onSubmit={handleSaveExam} noValidate>
            <ExamBasicFields
              state={examForm}
              onChange={(next) => {
                setExamSaved(false);
                setExamForm(next);
              }}
              disabled={saveExamMutation.isPending}
            />

            <ExamOptionalFields
              state={examForm}
              onChange={(next) => {
                setExamSaved(false);
                setExamForm(next);
              }}
              disabled={saveExamMutation.isPending}
            />

            {examError ? (
              <p
                role="alert"
                className="mb-4 px-1 text-[14px] font-normal text-signal-red"
              >
                {examError}
              </p>
            ) : null}

            {examSaved ? (
              <p
                role="status"
                className="mb-4 px-1 text-[14px] font-normal text-signal-green"
              >
                Alterações salvas.
              </p>
            ) : null}

            <div className="overflow-hidden rounded-group bg-surface">
              <TextButton
                type="submit"
                disabled={saveExamMutation.isPending}
                className="min-h-[48px] w-full font-medium"
              >
                {saveExamMutation.isPending
                  ? 'Salvando...'
                  : 'Salvar alterações'}
              </TextButton>
            </div>
          </form>
        )}
      </section>

      <GroupedCard
        title="Aparência"
        footer="A escolha do tema fica salva neste aparelho."
      >
        <div role="radiogroup" aria-label="Tema do aplicativo">
          {THEME_OPTIONS.map((option, index) => {
            const isSelected = preference === option.value;
            const isLast = index === THEME_OPTIONS.length - 1;

            return (
              <div key={option.value}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setPreference(option.value)}
                  className="flex min-h-[48px] w-full items-center justify-between px-4 py-2.5 text-left transition-colors active:bg-pressed"
                >
                  <span className="text-[16px] font-normal text-ink">
                    {option.label}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="text-[14px] font-normal text-secondary">
                      {option.hint}
                    </span>
                    <span className="flex h-5 w-5 items-center justify-center text-accent">
                      {isSelected ? <IconCheck className="h-5 w-5" /> : null}
                    </span>
                  </span>
                </button>
                {!isLast ? (
                  <div
                    aria-hidden="true"
                    className="ml-4 h-[0.5px] bg-hairline"
                  />
                ) : null}
              </div>
            );
          })}
        </div>
      </GroupedCard>

      <GroupedCard title="Conta">
        <GroupedRow showDivider>
          <span className="text-[16px] font-normal text-ink">E-mail</span>
          <span className="truncate pl-4 text-[15px] font-normal text-secondary">
            {user?.email ?? '—'}
          </span>
        </GroupedRow>

        <GroupedRow>
          <TextButton
            variant="destructive"
            disabled={signingOut}
            onClick={handleSignOut}
            className="w-full justify-start"
          >
            {signingOut ? 'Saindo...' : 'Sair da conta'}
          </TextButton>
        </GroupedRow>
      </GroupedCard>

      {signOutError ? (
        <p
          role="alert"
          className="px-4 text-[14px] font-normal text-signal-red"
        >
          {signOutError}
        </p>
      ) : null}
    </div>
  );
}
