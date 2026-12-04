import { Link } from 'react-router-dom';
import {
  daysUntil,
  formatCountdownMessage,
  formatIsoDatePtBr,
} from '../../domain/countdown';
import { progressByStatus } from '../../domain/progress';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { useAllTopics } from '../content/useContent';
import { useMyExam } from '../exam/useExam';

export function HomePage() {
  const examQuery = useMyExam();
  const topicsQuery = useAllTopics();

  if (examQuery.isLoading || topicsQuery.isLoading) {
    return (
      <div>
        <PageHeader title="Início" />
        <LoadingState message="Carregando seu resumo..." />
      </div>
    );
  }

  const loadError = examQuery.error ?? topicsQuery.error;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Início" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void topicsQuery.refetch();
          }}
        />
      </div>
    );
  }

  const exam = examQuery.data ?? null;
  const topics = topicsQuery.data ?? [];

  const countdown = daysUntil(exam?.exam_date ?? null);
  const countdownText = formatCountdownMessage(countdown);
  const progress = progressByStatus(topics);

  const subtitle = exam
    ? exam.target_course
      ? `${exam.name} · ${exam.target_course}`
      : exam.name
    : undefined;

  return (
    <div>
      <PageHeader title="Início" subtitle={subtitle} />

      <GroupedCard title="Contagem regressiva">
        <div className="px-4 py-5">
          <p className="text-[28px] font-light leading-tight tracking-tight text-ink">
            {countdownText}
          </p>

          {exam?.exam_date &&
          (countdown.status === 'futura' || countdown.status === 'hoje') ? (
            <p className="mt-1.5 text-[14px] font-normal text-secondary">
              Prova marcada para {formatIsoDatePtBr(exam.exam_date)}
            </p>
          ) : null}

          {countdown.status === 'a_definir' ||
          countdown.status === 'passada' ? (
            <div className="mt-3">
              <Link
                to="/ajustes"
                className="text-[15px] font-normal text-accent transition-opacity hover:opacity-75"
              >
                {countdown.status === 'a_definir'
                  ? 'Definir data em Ajustes'
                  : 'Atualizar em Ajustes'}
              </Link>
            </div>
          ) : null}
        </div>
      </GroupedCard>

      <GroupedCard title="Conteúdo estudado">
        {progress === null ? (
          <div className="px-4 py-6">
            <p className="text-[16px] font-medium text-ink">Ainda sem dados</p>
            <p className="mt-1 text-[14px] font-normal leading-relaxed text-secondary">
              Cadastre tópicos em Conteúdo para acompanhar o percentual
              estudado.
            </p>
            <div className="mt-3">
              <Link
                to="/conteudo"
                className="text-[15px] font-normal text-accent transition-opacity hover:opacity-75"
              >
                Abrir Conteúdo
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="px-4 pt-5 pb-4">
              <div className="flex items-baseline justify-between">
                <p className="text-[36px] font-light leading-none tracking-tight text-ink">
                  {progress.estudado}%
                </p>
                <span className="text-[14px] font-normal text-secondary">
                  {progress.estudadoCount} de {progress.total} tópicos
                </span>
              </div>

              <div
                aria-hidden="true"
                className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-canvas"
              >
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${progress.estudado}%` }}
                />
              </div>
            </div>

            <div aria-hidden="true" className="ml-4 h-[0.5px] bg-hairline" />

            <GroupedRow showDivider>
              <span className="text-[15px] font-normal text-ink">Estudado</span>
              <span className="text-[15px] font-normal text-secondary">
                {progress.estudado}% ({progress.estudadoCount}/{progress.total})
              </span>
            </GroupedRow>

            <GroupedRow showDivider>
              <span className="text-[15px] font-normal text-ink">Revisado</span>
              <span className="text-[15px] font-normal text-secondary">
                {progress.revisado}% ({progress.revisadoCount}/{progress.total})
              </span>
            </GroupedRow>

            <GroupedRow>
              <span className="text-[15px] font-normal text-ink">Dominado</span>
              <span className="text-[15px] font-normal text-secondary">
                {progress.dominado}% ({progress.dominadoCount}/{progress.total})
              </span>
            </GroupedRow>
          </>
        )}
      </GroupedCard>

      <GroupedCard title="Desempenho">
        <GroupedRow showDivider>
          <span className="text-[15px] font-normal text-ink">
            Horas estudadas
          </span>
          <span className="text-[15px] font-normal text-secondary">
            Ainda sem dados
          </span>
        </GroupedRow>
        <GroupedRow>
          <span className="text-[15px] font-normal text-ink">
            Acertos em questões
          </span>
          <span className="text-[15px] font-normal text-secondary">
            Ainda sem dados
          </span>
        </GroupedRow>
      </GroupedCard>
    </div>
  );
}
