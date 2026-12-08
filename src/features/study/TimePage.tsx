import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatIsoDatePtBr } from '../../domain/countdown';
import {
  STUDY_PERIOD_LABELS,
  filterLogsByPeriod,
  formatAccuracyPercent,
  formatDurationHoursMinutes,
  groupLogsBySubject,
  summarizeStudyLogs,
  trafficLightForAccuracy,
  type StudyPeriod,
  type TrafficLight,
} from '../../domain/studyMetrics';
import { getTodayLocalIso } from '../../domain/weekDates';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard } from '../../components/ui/GroupedCard';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import { useAllTopics, useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';
import type { StudyLogRecord } from './api';
import { useDeleteStudyLog, useStudyLogs } from './useStudyLogs';

const PERIODS: readonly StudyPeriod[] = ['week', 'last_30_days', 'all'];

function trafficLightDotClass(light: TrafficLight): string {
  switch (light) {
    case 'vermelho':
      return 'bg-signal-red';
    case 'amarelo':
      return 'bg-signal-yellow';
    case 'verde':
      return 'bg-signal-green';
    case 'sem_dados':
      return 'bg-secondary/40';
  }
}

function trafficLightTextClass(light: TrafficLight): string {
  switch (light) {
    case 'vermelho':
      return 'text-signal-red';
    case 'amarelo':
      return 'text-signal-yellow';
    case 'verde':
      return 'text-signal-green';
    case 'sem_dados':
      return 'text-secondary';
  }
}

function trafficLightHint(light: TrafficLight): string | null {
  switch (light) {
    case 'vermelho':
      return 'Abaixo de 70%';
    case 'amarelo':
      return 'De 70% a 80%';
    case 'verde':
      return 'Acima de 80%';
    case 'sem_dados':
      return null;
  }
}

export function TimePage() {
  const [period, setPeriod] = useState<StudyPeriod>('week');
  const [logToDelete, setLogToDelete] = useState<StudyLogRecord | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const todayIso = useMemo(() => getTodayLocalIso(), []);
  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();
  const logsQuery = useStudyLogs();
  const deleteLogMutation = useDeleteStudyLog();

  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const allLogs = logsQuery.data ?? [];

  const subjectsById = useMemo(() => {
    const map = new Map<string, SubjectRecord>();
    for (const subject of subjects) {
      map.set(subject.id, subject);
    }
    return map;
  }, [subjects]);

  const topicsById = useMemo(() => {
    const map = new Map<string, TopicRecord>();
    for (const topic of topics) {
      map.set(topic.id, topic);
    }
    return map;
  }, [topics]);

  const filteredLogs = useMemo(
    () => filterLogsByPeriod(allLogs, period, todayIso),
    [allLogs, period, todayIso],
  );

  const summary = useMemo(
    () => summarizeStudyLogs(filteredLogs),
    [filteredLogs],
  );

  const overallLight = trafficLightForAccuracy(summary.accuracyPercent);

  const bySubject = useMemo(
    () => groupLogsBySubject(filteredLogs, subjects),
    [filteredLogs, subjects],
  );

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading ||
    logsQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Tempo" />
        <LoadingState message="Carregando seu histórico de estudos..." />
      </div>
    );
  }

  const loadError =
    examQuery.error ??
    subjectsQuery.error ??
    topicsQuery.error ??
    logsQuery.error;

  if (loadError) {
    return (
      <div>
        <PageHeader title="Tempo" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void topicsQuery.refetch();
            void logsQuery.refetch();
          }}
        />
      </div>
    );
  }

  async function handleConfirmDelete() {
    if (!logToDelete) {
      return;
    }

    setDeleteError(null);
    try {
      await deleteLogMutation.mutateAsync(logToDelete.id);
      setLogToDelete(null);
    } catch (error) {
      setLogToDelete(null);
      setDeleteError(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir este registro.',
      );
    }
  }

  return (
    <div>
      <PageHeader title="Tempo" />

      {/* Filtro de período */}
      <div
        role="tablist"
        aria-label="Filtro de período"
        className="mb-6 grid grid-cols-3 rounded-group border-[0.5px] border-accent bg-surface p-0.5"
      >
        {PERIODS.map((option) => {
          const active = period === option;
          return (
            <button
              key={option}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setPeriod(option)}
              className={`min-h-[38px] rounded-[8px] px-1.5 text-[13px] font-normal transition-colors sm:text-[14px] ${
                active
                  ? 'bg-accent text-white'
                  : 'text-accent hover:opacity-80'
              }`}
            >
              {STUDY_PERIOD_LABELS[option]}
            </button>
          );
        })}
      </div>

      {deleteError ? (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal text-signal-red">
            {deleteError}
          </p>
          <TextButton
            variant="secondary"
            className="shrink-0 text-[13px]"
            onClick={() => setDeleteError(null)}
          >
            Fechar
          </TextButton>
        </div>
      ) : null}

      {/* 3 cartões de resumo */}
      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-group bg-surface px-4 py-4">
          <p className="text-[13px] font-normal text-secondary">
            Tempo estudado
          </p>
          {summary.sessionCount === 0 ? (
            <p className="mt-2 text-[15px] font-normal text-secondary">
              Ainda sem dados
            </p>
          ) : (
            <>
              <p className="mt-1.5 text-[26px] font-light tracking-tight tabular-nums text-ink">
                {formatDurationHoursMinutes(summary.totalMinutes)}
              </p>
              <p className="mt-1 text-[12px] font-normal text-secondary">
                {summary.sessionCount === 1
                  ? '1 sessão'
                  : `${summary.sessionCount} sessões`}
              </p>
            </>
          )}
        </div>

        <div className="rounded-group bg-surface px-4 py-4">
          <p className="text-[13px] font-normal text-secondary">
            Questões resolvidas
          </p>
          {summary.sessionCount === 0 ? (
            <p className="mt-2 text-[15px] font-normal text-secondary">
              Ainda sem dados
            </p>
          ) : (
            <>
              <p className="mt-1.5 text-[26px] font-light tracking-tight tabular-nums text-ink">
                {summary.totalQuestions}
              </p>
              <p className="mt-1 text-[12px] font-normal text-secondary">
                {summary.totalQuestions === 0
                  ? 'Sem questões registradas'
                  : `${summary.totalCorrect} acertos`}
              </p>
            </>
          )}
        </div>

        <div className="rounded-group bg-surface px-4 py-4">
          <p className="text-[13px] font-normal text-secondary">% de acertos</p>
          {summary.accuracyPercent === null ? (
            <p className="mt-2 text-[15px] font-normal text-secondary">
              Ainda sem dados
            </p>
          ) : (
            <>
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${trafficLightDotClass(overallLight)}`}
                />
                <p className="text-[26px] font-light tracking-tight tabular-nums text-ink">
                  {formatAccuracyPercent(summary.accuracyPercent)}
                </p>
              </div>
              <p
                className={`mt-1 text-[12px] font-normal ${trafficLightTextClass(overallLight)}`}
              >
                {trafficLightHint(overallLight)}
              </p>
            </>
          )}
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div>
          <EmptyState
            heading="Ainda sem dados neste período"
            description="Inicie o cronômetro em Estudar ou registre uma sessão manualmente para acompanhar suas horas e seu desempenho."
          />
          <div className="mt-4 text-center">
            <Link
              to="/estudar"
              className="text-[15px] font-medium text-accent transition-opacity hover:opacity-75"
            >
              Ir para Estudar
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Agrupamento por disciplina */}
          <GroupedCard title="Por disciplina">
            {bySubject.map((item, index) => {
              const isLast = index === bySubject.length - 1;

              return (
                <div key={item.subjectId}>
                  <div className="flex min-h-[48px] items-center justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.subjectColor }}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[16px] font-normal text-ink">
                          {item.subjectName}
                        </p>
                        <p className="text-[13px] font-normal text-secondary">
                          {item.totalQuestions === 0
                            ? 'Sem questões'
                            : `${item.totalCorrect} de ${item.totalQuestions} questões`}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-[15px] font-normal tabular-nums text-ink">
                        {formatDurationHoursMinutes(item.totalMinutes)}
                      </p>
                      {item.accuracyPercent !== null ? (
                        <div className="mt-0.5 flex items-center justify-end gap-1.5">
                          <span
                            aria-hidden="true"
                            className={`h-2 w-2 rounded-full ${trafficLightDotClass(item.trafficLight)}`}
                          />
                          <span className="text-[13px] font-normal tabular-nums text-secondary">
                            {formatAccuracyPercent(item.accuracyPercent)}
                          </span>
                        </div>
                      ) : (
                        <p className="mt-0.5 text-[12px] font-normal text-secondary">
                          Ainda sem dados
                        </p>
                      )}
                    </div>
                  </div>

                  {!isLast ? (
                    <div
                      aria-hidden="true"
                      className="ml-10 h-[0.5px] bg-hairline"
                    />
                  ) : null}
                </div>
              );
            })}
          </GroupedCard>

          {/* Histórico cronológico */}
          <GroupedCard title={`Histórico (${filteredLogs.length})`}>
            {filteredLogs.map((log, index) => {
              const isLast = index === filteredLogs.length - 1;
              const subject = subjectsById.get(log.subject_id) ?? null;
              const topic = log.topic_id
                ? (topicsById.get(log.topic_id) ?? null)
                : null;
              const logSummary = summarizeStudyLogs([log]);
              const logLight = trafficLightForAccuracy(
                logSummary.accuracyPercent,
              );

              return (
                <div key={log.id}>
                  <div className="flex items-start justify-between gap-3 px-4 py-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: subject?.color ?? '#8E8E93',
                        }}
                      />

                      <div className="min-w-0">
                        <p className="text-[16px] font-normal leading-snug text-ink">
                          {subject?.name ?? 'Disciplina removida'}
                          {topic ? (
                            <span className="text-secondary">
                              {' '}
                              · {topic.title}
                            </span>
                          ) : null}
                        </p>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] font-normal text-secondary">
                          <span>{formatIsoDatePtBr(log.studied_date)}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatDurationHoursMinutes(log.duration_minutes)}
                          </span>

                          {log.questions_total > 0 &&
                          logSummary.accuracyPercent !== null ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <span
                                  aria-hidden="true"
                                  className={`h-2 w-2 rounded-full ${trafficLightDotClass(logLight)}`}
                                />
                                {log.questions_correct}/{log.questions_total} (
                                {formatAccuracyPercent(
                                  logSummary.accuracyPercent,
                                )}
                                )
                              </span>
                            </>
                          ) : null}
                        </div>

                        {log.notes ? (
                          <p className="mt-1.5 text-[14px] font-normal leading-relaxed text-secondary">
                            {log.notes}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <TextButton
                      variant="destructive"
                      onClick={() => setLogToDelete(log)}
                      className="min-h-[44px] shrink-0 px-1 text-[13px]"
                    >
                      Excluir
                    </TextButton>
                  </div>

                  {!isLast ? (
                    <div
                      aria-hidden="true"
                      className="ml-10 h-[0.5px] bg-hairline"
                    />
                  ) : null}
                </div>
              );
            })}
          </GroupedCard>
        </>
      )}

      <ConfirmDialog
        open={logToDelete !== null}
        title="Excluir sessão registrada?"
        description="Esta sessão será removida do seu histórico e das suas métricas de tempo."
        confirmLabel="Excluir"
        destructive
        busy={deleteLogMutation.isPending}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setLogToDelete(null)}
      />
    </div>
  );
}
