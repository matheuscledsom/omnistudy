import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ENEM_AREAS } from '../../domain/enemStructure';
import { PLAN_ITEM_KIND_LABELS } from '../../domain/planReorder';
import {
  computeElapsedSeconds,
  elapsedSecondsToMinutes,
  formatTimerDisplay,
} from '../../domain/studyMetrics';
import type { StudyLogInput } from '../../domain/validation';
import { getTodayLocalIso } from '../../domain/weekDates';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconCheck } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useAuth } from '../auth/AuthProvider';
import type { SubjectRecord, TopicRecord } from '../content/api';
import { useAllTopics, useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';
import type { PlanItemRecord } from '../planning/api';
import { StudySessionModal } from './StudySessionModal';
import {
  clearPersistedTimer,
  loadPersistedTimer,
  savePersistedTimer,
  type PersistedTimerState,
} from './timerStorage';
import { useCreateStudyLog, useTodayPendingPlanItems } from './useStudyLogs';

export function StudyPage() {
  const { user } = useAuth();
  const todayIso = useMemo(() => getTodayLocalIso(), []);

  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();
  const todayBlocksQuery = useTodayPendingPlanItems(todayIso);
  const createLogMutation = useCreateStudyLog();

  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const todayBlocks = todayBlocksQuery.data ?? [];

  const [timer, setTimer] = useState<PersistedTimerState | null>(() =>
    loadPersistedTimer(user?.id),
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    () => loadPersistedTimer(user?.id)?.subjectId ?? '',
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    () => loadPersistedTimer(user?.id)?.topicId ?? '',
  );
  const [selectedPlanItemId, setSelectedPlanItemId] = useState<string | null>(
    () => loadPersistedTimer(user?.id)?.planItemId ?? null,
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'finish' | 'manual'>('finish');
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [feedbackInfo, setFeedbackInfo] = useState<string | null>(null);

  // Recarrega o estado salvo caso o usuário troque de conta
  useEffect(() => {
    const persisted = loadPersistedTimer(user?.id);
    setTimer(persisted);
    if (persisted) {
      setSelectedSubjectId(persisted.subjectId);
      setSelectedTopicId(persisted.topicId ?? '');
      setSelectedPlanItemId(persisted.planItemId);
    }
  }, [user?.id]);

  // Garante uma disciplina válida selecionada quando ainda não há cronômetro rodando
  useEffect(() => {
    if (timer || subjects.length === 0) {
      return;
    }
    const exists = subjects.some((subject) => subject.id === selectedSubjectId);
    if (!exists && subjects[0]) {
      setSelectedSubjectId(subjects[0].id);
      setSelectedTopicId('');
    }
  }, [timer, subjects, selectedSubjectId]);

  // Se o cronômetro foi restaurado mas a disciplina não existe mais, limpa com segurança
  useEffect(() => {
    if (!timer || subjectsQuery.isLoading || subjects.length === 0) {
      return;
    }
    const stillExists = subjects.some(
      (subject) => subject.id === timer.subjectId,
    );
    if (!stillExists) {
      clearPersistedTimer(user?.id);
      setTimer(null);
      setSelectedPlanItemId(null);
    }
  }, [timer, subjects, subjectsQuery.isLoading, user?.id]);

  // Atualização do relógio baseada em Date.now() + visibilidade da aba
  useEffect(() => {
    if (timer?.status !== 'running') {
      return;
    }

    setNowMs(Date.now());
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [timer?.status]);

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

  const subjectTopics = useMemo(
    () => topics.filter((topic) => topic.subject_id === selectedSubjectId),
    [topics, selectedSubjectId],
  );

  // Limpa o tópico selecionado caso a disciplina mude
  useEffect(() => {
    if (
      selectedTopicId &&
      !subjectTopics.some((topic) => topic.id === selectedTopicId)
    ) {
      setSelectedTopicId('');
    }
  }, [selectedTopicId, subjectTopics]);

  const elapsedSeconds = useMemo(() => {
    if (!timer) {
      return 0;
    }
    return computeElapsedSeconds({
      startedAtMs: timer.startedAtMs,
      pausedTotalMs: timer.pausedTotalMs,
      pausedAtMs: timer.pausedAtMs,
      nowMs,
    });
  }, [timer, nowMs]);

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading ||
    todayBlocksQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Estudar" />
        <LoadingState message="Preparando sua área de estudo..." />
      </div>
    );
  }

  const loadError =
    examQuery.error ??
    subjectsQuery.error ??
    topicsQuery.error ??
    todayBlocksQuery.error;

  if (loadError) {
    return (
      <div>
        <PageHeader title="Estudar" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void topicsQuery.refetch();
            void todayBlocksQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div>
        <PageHeader title="Estudar" />
        <EmptyState
          heading="Ainda sem disciplinas"
          description="Cadastre suas disciplinas em Conteúdo para iniciar o cronômetro e registrar suas sessões."
        />
        <div className="mt-4 text-center">
          <Link
            to="/conteudo"
            className="text-[15px] font-medium text-accent transition-opacity hover:opacity-75"
          >
            Ir para Conteúdo
          </Link>
        </div>
      </div>
    );
  }

  const isTimerActive = timer !== null;

  function handleSelectTodayBlock(block: PlanItemRecord) {
    if (isTimerActive) {
      return;
    }

    setFeedbackError(null);
    setFeedbackInfo(null);

    if (selectedPlanItemId === block.id) {
      setSelectedPlanItemId(null);
      return;
    }

    setSelectedPlanItemId(block.id);
    if (block.subject_id && subjectsById.has(block.subject_id)) {
      setSelectedSubjectId(block.subject_id);
      setSelectedTopicId(block.topic_id ?? '');
    } else {
      setFeedbackInfo(
        'Bloco geral vinculado. Escolha abaixo a disciplina que você vai estudar agora.',
      );
    }
  }

  function handleStart() {
    setFeedbackError(null);
    setFeedbackInfo(null);

    if (!selectedSubjectId) {
      setFeedbackError('Escolha uma disciplina antes de iniciar.');
      return;
    }

    const startNow = Date.now();
    const nextTimer: PersistedTimerState = {
      status: 'running',
      startedAtMs: startNow,
      pausedTotalMs: 0,
      pausedAtMs: null,
      subjectId: selectedSubjectId,
      topicId: selectedTopicId || null,
      planItemId: selectedPlanItemId,
    };

    setNowMs(startNow);
    setTimer(nextTimer);
    savePersistedTimer(user?.id, nextTimer);
  }

  function handlePause() {
    if (!timer || timer.status !== 'running') {
      return;
    }

    const pausedAt = Date.now();
    const nextTimer: PersistedTimerState = {
      ...timer,
      status: 'paused',
      pausedAtMs: pausedAt,
    };
    setNowMs(pausedAt);
    setTimer(nextTimer);
    savePersistedTimer(user?.id, nextTimer);
  }

  function handleResume() {
    if (!timer || timer.status !== 'paused') {
      return;
    }

    const resumedAt = Date.now();
    const additionalPause =
      timer.pausedAtMs !== null ? Math.max(0, resumedAt - timer.pausedAtMs) : 0;

    const nextTimer: PersistedTimerState = {
      ...timer,
      status: 'running',
      pausedTotalMs: timer.pausedTotalMs + additionalPause,
      pausedAtMs: null,
    };
    setNowMs(resumedAt);
    setTimer(nextTimer);
    savePersistedTimer(user?.id, nextTimer);
  }

  function handleOpenFinish() {
    if (!timer) {
      return;
    }

    setFeedbackError(null);
    // Pausa o cronômetro ao abrir a folha de finalização para congelar a contagem
    if (timer.status === 'running') {
      const pausedAt = Date.now();
      const pausedTimer: PersistedTimerState = {
        ...timer,
        status: 'paused',
        pausedAtMs: pausedAt,
      };
      setNowMs(pausedAt);
      setTimer(pausedTimer);
      savePersistedTimer(user?.id, pausedTimer);
    }

    setModalMode('finish');
    setModalOpen(true);
  }

  function handleOpenManual() {
    setFeedbackError(null);
    setModalMode('manual');
    setModalOpen(true);
  }

  function handleConfirmDiscard() {
    clearPersistedTimer(user?.id);
    setTimer(null);
    setSelectedPlanItemId(null);
    setDiscardDialogOpen(false);
    setFeedbackInfo('Cronômetro descartado. Nenhum registro foi salvo.');
  }

  async function handleSaveSession(
    input: StudyLogInput,
    options: { completePlanItem: boolean },
  ) {
    setFeedbackError(null);
    setFeedbackInfo(null);

    const result = await createLogMutation.mutateAsync({
      input,
      completePlanItem: options.completePlanItem,
    });

    if (modalMode === 'finish') {
      clearPersistedTimer(user?.id);
      setTimer(null);
      setSelectedPlanItemId(null);
    }

    setModalOpen(false);
    setFeedbackInfo(
      result.planItemCompletionWarning ??
        'Sessão salva com sucesso.',
    );
  }

  const timerStatusLabel = !timer
    ? 'Pronto para iniciar'
    : timer.status === 'running'
      ? 'Estudando agora'
      : 'Pausado';

  const modalMinutes =
    modalMode === 'finish' ? elapsedSecondsToMinutes(elapsedSeconds) : 30;

  return (
    <div>
      <PageHeader title="Estudar" />

      {feedbackInfo ? (
        <div
          role="status"
          className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal text-signal-green">
            {feedbackInfo}
          </p>
          <Link
            to="/tempo"
            className="text-[14px] font-medium text-accent transition-opacity hover:opacity-75"
          >
            Ver em Tempo
          </Link>
        </div>
      ) : null}

      {feedbackError ? (
        <p
          role="alert"
          className="mb-4 px-1 text-[14px] font-normal text-signal-red"
        >
          {feedbackError}
        </p>
      ) : null}

      {/* Cronômetro principal */}
      <GroupedCard>
        <div className="px-6 pt-9 pb-7 text-center">
          <p className="text-[13px] font-normal uppercase tracking-wide text-secondary">
            {timerStatusLabel}
          </p>
          <p
            aria-live="off"
            className="mt-3 text-[52px] font-light leading-none tracking-tight tabular-nums text-ink sm:text-[60px]"
          >
            {formatTimerDisplay(elapsedSeconds)}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-6">
            {!timer ? (
              <TextButton
                onClick={handleStart}
                className="min-h-[48px] px-6 text-[18px] font-medium"
              >
                Iniciar
              </TextButton>
            ) : timer.status === 'running' ? (
              <>
                <TextButton
                  onClick={handlePause}
                  className="min-h-[48px] px-4 text-[17px]"
                >
                  Pausar
                </TextButton>
                <TextButton
                  onClick={handleOpenFinish}
                  className="min-h-[48px] px-4 text-[17px] font-medium"
                >
                  Finalizar
                </TextButton>
              </>
            ) : (
              <>
                <TextButton
                  onClick={handleResume}
                  className="min-h-[48px] px-4 text-[17px]"
                >
                  Retomar
                </TextButton>
                <TextButton
                  onClick={handleOpenFinish}
                  className="min-h-[48px] px-4 text-[17px] font-medium"
                >
                  Finalizar
                </TextButton>
              </>
            )}
          </div>

          {timer?.status === 'paused' ? (
            <div className="mt-3">
              <TextButton
                variant="destructive"
                onClick={() => setDiscardDialogOpen(true)}
                className="min-h-[40px] text-[14px]"
              >
                Descartar cronômetro
              </TextButton>
            </div>
          ) : null}
        </div>
      </GroupedCard>

      {/* Seletor de disciplina e tópico */}
      <GroupedCard
        title="O que você vai estudar"
        footer={
          isTimerActive
            ? 'O cronômetro fica salvo neste aparelho mesmo se você atualizar a página.'
            : 'Disciplina obrigatória; tópico opcional.'
        }
      >
        <GroupedRow showDivider>
          <label
            htmlFor="study-subject"
            className="w-28 shrink-0 text-[15px] font-normal text-ink"
          >
            Disciplina
          </label>
          <select
            id="study-subject"
            value={selectedSubjectId}
            disabled={isTimerActive}
            onChange={(event) => {
              setSelectedSubjectId(event.target.value);
              setSelectedTopicId('');
              setSelectedPlanItemId(null);
            }}
            className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none disabled:opacity-60"
          >
            {ENEM_AREAS.map((area) => {
              const items = subjects.filter((s) => s.area === area.key);
              if (items.length === 0) {
                return null;
              }
              return (
                <optgroup key={area.key} label={area.label}>
                  {items.map((subject) => (
                    <option
                      key={subject.id}
                      value={subject.id}
                      className="bg-surface text-ink"
                    >
                      {subject.name}
                    </option>
                  ))}
                </optgroup>
              );
            })}
          </select>
        </GroupedRow>

        <GroupedRow>
          <label
            htmlFor="study-topic"
            className="w-28 shrink-0 text-[15px] font-normal text-ink"
          >
            Tópico
          </label>
          <select
            id="study-topic"
            value={selectedTopicId}
            disabled={isTimerActive}
            onChange={(event) => setSelectedTopicId(event.target.value)}
            className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none disabled:opacity-60"
          >
            <option value="" className="bg-surface text-ink">
              {subjectTopics.length === 0
                ? 'Ainda sem tópicos'
                : 'Sem tópico específico'}
            </option>
            {subjectTopics.map((topic) => (
              <option
                key={topic.id}
                value={topic.id}
                className="bg-surface text-ink"
              >
                {topic.title}
              </option>
            ))}
          </select>
        </GroupedRow>
      </GroupedCard>

      {/* Atalho: Blocos de hoje do planejamento */}
      {todayBlocks.length > 0 ? (
        <GroupedCard
          title="Blocos de hoje"
          footer="Toque em um bloco pendente de hoje para preencher disciplina e tópico automaticamente."
        >
          {todayBlocks.map((block, index) => {
            const subject = block.subject_id
              ? (subjectsById.get(block.subject_id) ?? null)
              : null;
            const topic = block.topic_id
              ? (topicsById.get(block.topic_id) ?? null)
              : null;
            const isSelected = selectedPlanItemId === block.id;
            const isLast = index === todayBlocks.length - 1;

            return (
              <div key={block.id}>
                <button
                  type="button"
                  disabled={isTimerActive}
                  onClick={() => handleSelectTodayBlock(block)}
                  className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors active:bg-pressed disabled:opacity-50"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    {subject ? (
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-accent"
                      />
                    )}
                    <span className="min-w-0">
                      <span className="block truncate text-[16px] font-normal text-ink">
                        {subject?.name ?? PLAN_ITEM_KIND_LABELS[block.kind]}
                      </span>
                      <span className="block truncate text-[13px] font-normal text-secondary">
                        {topic?.title ?? `${block.planned_minutes} min previstos`}
                      </span>
                    </span>
                  </span>

                  <span className="flex shrink-0 items-center gap-2">
                    <span className="text-[13px] font-normal tabular-nums text-secondary">
                      {block.planned_minutes} min
                    </span>
                    <span className="flex h-5 w-5 items-center justify-center text-accent">
                      {isSelected ? <IconCheck className="h-5 w-5" /> : null}
                    </span>
                  </span>
                </button>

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
      ) : null}

      {/* Opção secundária: registrar manualmente */}
      <div className="mt-2 text-center">
        <TextButton
          variant="secondary"
          disabled={createLogMutation.isPending}
          onClick={handleOpenManual}
          className="min-h-[44px] text-[15px]"
        >
          Registrar sessão manualmente
        </TextButton>
      </div>

      <StudySessionModal
        open={modalOpen}
        mode={modalMode}
        initialSubjectId={
          modalMode === 'finish' && timer ? timer.subjectId : selectedSubjectId
        }
        initialTopicId={
          modalMode === 'finish' && timer
            ? timer.topicId
            : selectedTopicId || null
        }
        initialPlanItemId={
          modalMode === 'finish' && timer
            ? timer.planItemId
            : selectedPlanItemId
        }
        initialMinutes={modalMinutes}
        todayBlocks={todayBlocks}
        subjects={subjects}
        topics={topics}
        busy={createLogMutation.isPending}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveSession}
      />

      <ConfirmDialog
        open={discardDialogOpen}
        title="Descartar cronômetro?"
        description="O tempo contado até agora será perdido e nenhuma sessão será salva."
        confirmLabel="Descartar"
        destructive
        onConfirm={handleConfirmDiscard}
        onCancel={() => setDiscardDialogOpen(false)}
      />
    </div>
  );
}
