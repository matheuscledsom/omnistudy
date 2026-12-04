import type { ReactNode } from 'react';
import { ErrorState } from '../../components/ui/ErrorState';
import { LoadingState } from '../../components/ui/LoadingState';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from '../auth/AuthProvider';
import { useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';
import { OnboardingFlow } from './OnboardingFlow';

export function OnboardingGate({ children }: { children: ReactNode }) {
  const { signOut } = useAuth();
  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);

  if (examQuery.isLoading || (exam && subjectsQuery.isLoading)) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm">
          <LoadingState message="Carregando sua configuração..." />
        </div>
      </div>
    );
  }

  if (examQuery.isError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm">
          <ErrorState
            message={examQuery.error.message}
            onRetry={() => void examQuery.refetch()}
          />
          <div className="mt-4 text-center">
            <TextButton
              variant="secondary"
              className="text-[14px]"
              onClick={() => void signOut()}
            >
              Sair da conta
            </TextButton>
          </div>
        </div>
      </div>
    );
  }

  if (exam && subjectsQuery.isError) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
        <div className="w-full max-w-sm">
          <ErrorState
            message={subjectsQuery.error.message}
            onRetry={() => void subjectsQuery.refetch()}
          />
          <div className="mt-4 text-center">
            <TextButton
              variant="secondary"
              className="text-[14px]"
              onClick={() => void signOut()}
            >
              Sair da conta
            </TextButton>
          </div>
        </div>
      </div>
    );
  }

  const subjects = subjectsQuery.data ?? [];
  if (!exam || subjects.length === 0) {
    return <OnboardingFlow exam={exam} />;
  }

  return <>{children}</>;
}
