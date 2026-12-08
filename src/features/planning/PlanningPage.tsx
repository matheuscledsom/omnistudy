import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  getDaySubjectsWarning,
  movePlanItem,
  type PlanItemStatus,
} from '../../domain/planReorder';
import { generateWeeklyPlan } from '../../domain/planner';
import type { PlanItemDetailsUpdate } from '../../domain/validation';
import {
  addDays,
  formatWeekOfLabel,
  formatWeekRange,
  getMondayOfWeek,
  getWeekDays,
} from '../../domain/weekDates';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { IconChevronLeft, IconChevronRight } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import { useAllTopics, useSubjects } from '../content/useContent';
import { useMyExam } from '../exam/useExam';
import type { PlanItemRecord } from './api';
import { DayViewBoard } from './DayViewBoard';
import { KanbanViewBoard } from './KanbanViewBoard';
import { PlanItemModal } from './PlanItemModal';
import {
  useApplyGeneratedPlan,
  useCreatePlanItem,
  useDeletePlanItem,
  useMovePlanItem,
  useUpdatePlanItemDetails,
  useWeekPlanItems,
} from './usePlanning';

type ViewMode = 'day' | 'kanban';

export function PlanningPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('day');
  const [weekStart, setWeekStart] = useState<string>(() =>
    getMondayOfWeek(new Date()),
  );

  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();
  const planItemsQuery = useWeekPlanItems(weekStart);

  const applyPlanMutation = useApplyGeneratedPlan(weekStart);
  const createItemMutation = useCreatePlanItem(weekStart);
  const updateDetailsMutation = useUpdatePlanItemDetails(weekStart);
  const moveItemMutation = useMovePlanItem(weekStart);
  const deleteItemMutation = useDeletePlanItem(weekStart);

  const [actionError, setActionError] = useState<string | null>(null);
  const [limitWarning, setLimitWarning] = useState<string | null>(null);
  const [confirmReplaceOpen, setConfirmReplaceOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<PlanItemRecord | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [modalInitialDate, setModalInitialDate] = useState(weekStart);
  const [editingItem, setEditingItem] = useState<PlanItemRecord | null>(null);

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart]);
  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];
  const planItems = planItemsQuery.data ?? [];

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

  const topicCountBySubject = useMemo(() => {
    const map = new Map<string, number>();
    for (const topic of topics) {
      map.set(topic.subject_id, (map.get(topic.subject_id) ?? 0) + 1);
    }
    return map;
  }, [topics]);

  const dailyHours = exam?.daily_hours ?? 0;

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading ||
    planItemsQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Planejamento" />
        <LoadingState message="Carregando planejamento da semana..." />
      </div>
    );
  }

  const loadError =
    examQuery.error ??
    subjectsQuery.error ??
    topicsQuery.error ??
    planItemsQuery.error;

  if (loadError) {
    return (
      <div>
        <PageHeader title="Planejamento" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void topicsQuery.refetch();
            void planItemsQuery.refetch();
          }}
        />
      </div>
    );
  }

  if (subjects.length === 0) {
    return (
      <div>
        <PageHeader title="Planejamento" />
        <EmptyState
          heading="Ainda sem disciplinas"
          description="Cadastre suas disciplinas em Conteúdo para montar seu planejamento semanal."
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

  function handleNavigateWeek(deltaDays: number) {
    setActionError(null);
    setLimitWarning(null);
    setWeekStart((current) => addDays(current, deltaDays));
  }

  async function executeApplyGeneratedPlan() {
    setActionError(null);
    setLimitWarning(null);

    if (dailyHours <= 0) {
      setActionError(
        'Defina suas horas por dia em Ajustes antes de gerar o plano automático.',
      );
      setConfirmReplaceOpen(false);
      return;
    }

    const generated = generateWeeklyPlan({
      weekStart,
      dailyHours,
      areaWeights: exam?.area_weights ?? null,
      subjects,
      topics,
    });

    if (generated.totalBlocks === 0) {
      setActionError(
        'Não foi possível gerar blocos para esta semana. Confira suas disciplinas e horas diárias.',
      );
      setConfirmReplaceOpen(false);
      return;
    }

    try {
      await applyPlanMutation.mutateAsync({
        days: generated.days,
        existingItemIds: planItems.map((item) => item.id),
      });
      setConfirmReplaceOpen(false);
    } catch (error) {
      setConfirmReplaceOpen(false);
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar o plano gerado na semana.',
      );
    }
  }

  function handleRequestApplyGeneratedPlan() {
    if (planItems.length > 0) {
      setConfirmReplaceOpen(true);
    } else {
      void executeApplyGeneratedPlan();
    }
  }

  function openCreateModal(date?: string) {
    setActionError(null);
    setModalMode('create');
    setEditingItem(null);
    setModalInitialDate(date ?? weekStart);
    setModalOpen(true);
  }

  function openEditModal(item: PlanItemRecord) {
    setActionError(null);
    setModalMode('edit');
    setEditingItem(item);
    setModalInitialDate(item.planned_date);
    setModalOpen(true);
  }

  async function handleSubmitModal(details: PlanItemDetailsUpdate) {
    setActionError(null);
    setLimitWarning(null);

    if (modalMode === 'edit' && editingItem) {
      const updated = await updateDetailsMutation.mutateAsync({
        itemId: editingItem.id,
        details,
      });
      const previewList = planItems.map((item) =>
        item.id === updated.id ? updated : item,
      );
      setLimitWarning(getDaySubjectsWarning(previewList, updated.planned_date));
      setModalOpen(false);
      setEditingItem(null);
      return;
    }

    const sameDayItems = planItems.filter(
      (item) => item.planned_date === details.planned_date,
    );
    const nextPosition =
      sameDayItems.reduce((max, item) => Math.max(max, item.position), -1) + 1;

    const created = await createItemMutation.mutateAsync({
      week_start: weekStart,
      planned_date: details.planned_date,
      subject_id: details.subject_id,
      topic_id: details.topic_id,
      planned_minutes: details.planned_minutes,
      kind: details.kind,
      status: 'pendente',
      position: nextPosition,
    });

    setLimitWarning(
      getDaySubjectsWarning([...planItems, created], created.planned_date),
    );
    setModalOpen(false);
  }

  function dispatchMove(
    params: Parameters<typeof movePlanItem<PlanItemRecord>>[1],
  ) {
    setActionError(null);
    const result = movePlanItem(planItems, params);

    if (result.changed.length === 0) {
      return;
    }

    setLimitWarning(result.warning);

    moveItemMutation.mutate(
      { nextItems: result.items, changed: result.changed },
      {
        onError: (error) => {
          setLimitWarning(null);
          setActionError(
            `Não foi possível salvar a alteração. O bloco voltou para a posição anterior. (${error.message})`,
          );
        },
      },
    );
  }

  function handleDragMoveToDate(
    itemId: string,
    targetDate: string,
    targetIndex: number,
  ) {
    dispatchMove({
      itemId,
      mode: 'day',
      targetDate,
      targetIndex,
    });
  }

  function handleDragMoveToStatus(
    itemId: string,
    targetStatus: PlanItemStatus,
    targetIndex: number,
  ) {
    dispatchMove({
      itemId,
      mode: 'kanban',
      targetStatus,
      targetIndex,
    });
  }

  function handleQuickMoveStatus(
    item: PlanItemRecord,
    nextStatus: PlanItemStatus,
  ) {
    if (item.status === nextStatus) {
      return;
    }
    const targetCount = planItems.filter(
      (entry) => entry.status === nextStatus,
    ).length;
    dispatchMove({
      itemId: item.id,
      mode: 'kanban',
      targetStatus: nextStatus,
      targetIndex: targetCount,
    });
  }

  function handleQuickMoveDate(item: PlanItemRecord, nextDate: string) {
    if (item.planned_date === nextDate) {
      return;
    }
    const targetCount = planItems.filter(
      (entry) => entry.planned_date === nextDate,
    ).length;
    dispatchMove({
      itemId: item.id,
      mode: 'day',
      targetDate: nextDate,
      targetIndex: targetCount,
    });
  }

  async function handleConfirmDeleteItem() {
    if (!itemToDelete) {
      return;
    }
    setActionError(null);
    try {
      await deleteItemMutation.mutateAsync(itemToDelete.id);
      setItemToDelete(null);
    } catch (error) {
      setItemToDelete(null);
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir este bloco.',
      );
    }
  }

  const isMutatingPlan =
    applyPlanMutation.isPending ||
    createItemMutation.isPending ||
    updateDetailsMutation.isPending;

  return (
    <div>
      <PageHeader title="Planejamento" />

      {/* Controle segmentado estilo iOS 7: Por dia / Kanban */}
      <div
        role="tablist"
        aria-label="Modo de visualização do planejamento"
        className="mb-5 grid grid-cols-2 rounded-group border-[0.5px] border-accent bg-surface p-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'day'}
          onClick={() => setViewMode('day')}
          className={`min-h-[38px] rounded-[8px] text-[15px] font-normal transition-colors ${
            viewMode === 'day'
              ? 'bg-accent text-white'
              : 'text-accent hover:opacity-80'
          }`}
        >
          Por dia
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={viewMode === 'kanban'}
          onClick={() => setViewMode('kanban')}
          className={`min-h-[38px] rounded-[8px] text-[15px] font-normal transition-colors ${
            viewMode === 'kanban'
              ? 'bg-accent text-white'
              : 'text-accent hover:opacity-80'
          }`}
        >
          Kanban
        </button>
      </div>

      {/* Navegação entre semanas */}
      <div className="mb-5 flex items-center justify-between gap-2 rounded-group bg-surface px-2 py-1.5">
        <TextButton
          aria-label="Semana anterior"
          onClick={() => handleNavigateWeek(-7)}
          className="min-h-[44px] gap-1 px-2 text-[14px]"
        >
          <IconChevronLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Semana anterior</span>
          <span className="sm:hidden">Anterior</span>
        </TextButton>

        <div className="text-center">
          <p className="text-[15px] font-medium text-ink">
            {formatWeekOfLabel(weekStart)}
          </p>
          <p className="text-[12px] font-normal text-secondary">
            {formatWeekRange(weekStart)}
          </p>
        </div>

        <TextButton
          aria-label="Próxima semana"
          onClick={() => handleNavigateWeek(7)}
          className="min-h-[44px] gap-1 px-2 text-[14px]"
        >
          <span className="hidden sm:inline">Próxima semana</span>
          <span className="sm:hidden">Próxima</span>
          <IconChevronRight className="h-4 w-4" />
        </TextButton>
      </div>

      {/* Ações principais */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-1">
        <TextButton
          disabled={isMutatingPlan}
          onClick={() => openCreateModal(weekStart)}
          className="min-h-[44px] text-[15px] font-medium"
        >
          + Adicionar bloco
        </TextButton>

        <TextButton
          disabled={isMutatingPlan}
          onClick={handleRequestApplyGeneratedPlan}
          className="min-h-[44px] text-[15px]"
        >
          {applyPlanMutation.isPending
            ? 'Aplicando plano...'
            : 'Aplicar plano gerado na semana'}
        </TextButton>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal leading-relaxed text-signal-red">
            {actionError}
          </p>
          <TextButton
            variant="secondary"
            className="shrink-0 text-[13px]"
            onClick={() => setActionError(null)}
          >
            Fechar
          </TextButton>
        </div>
      ) : null}

      {limitWarning ? (
        <div
          role="status"
          className="mb-5 flex items-start justify-between gap-3 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal leading-relaxed text-ink">
            {limitWarning}
          </p>
          <TextButton
            variant="secondary"
            className="shrink-0 text-[13px]"
            onClick={() => setLimitWarning(null)}
          >
            Entendi
          </TextButton>
        </div>
      ) : null}

      {planItems.length === 0 ? (
        <div>
          <EmptyState
            heading="Nenhum bloco planejado para esta semana"
            description="Aplique o plano gerado automaticamente com suas disciplinas ou adicione blocos manualmente."
          />
          <div className="mt-4 flex flex-wrap items-center justify-center gap-6">
            <TextButton
              disabled={isMutatingPlan}
              onClick={handleRequestApplyGeneratedPlan}
              className="min-h-[44px] text-[15px] font-medium"
            >
              Aplicar plano gerado na semana
            </TextButton>
            <TextButton
              disabled={isMutatingPlan}
              onClick={() => openCreateModal(weekStart)}
              className="min-h-[44px] text-[15px]"
            >
              + Adicionar bloco
            </TextButton>
          </div>
        </div>
      ) : viewMode === 'day' ? (
        <DayViewBoard
          weekDays={weekDays}
          items={planItems}
          subjectsById={subjectsById}
          topicsById={topicsById}
          topicCountBySubject={topicCountBySubject}
          onDragMoveToDate={handleDragMoveToDate}
          onAddForDate={(date) => openCreateModal(date)}
          onQuickMoveStatus={handleQuickMoveStatus}
          onQuickMoveDate={handleQuickMoveDate}
          onEdit={openEditModal}
          onRequestDelete={setItemToDelete}
        />
      ) : (
        <KanbanViewBoard
          weekDays={weekDays}
          items={planItems}
          subjectsById={subjectsById}
          topicsById={topicsById}
          topicCountBySubject={topicCountBySubject}
          onDragMoveToStatus={handleDragMoveToStatus}
          onQuickMoveStatus={handleQuickMoveStatus}
          onQuickMoveDate={handleQuickMoveDate}
          onEdit={openEditModal}
          onRequestDelete={setItemToDelete}
        />
      )}

      <PlanItemModal
        open={modalOpen}
        mode={modalMode}
        initialDate={modalInitialDate}
        editingItem={editingItem}
        weekDays={weekDays}
        subjects={subjects}
        topics={topics}
        busy={createItemMutation.isPending || updateDetailsMutation.isPending}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        onSubmit={handleSubmitModal}
      />

      <ConfirmDialog
        open={confirmReplaceOpen}
        title="Substituir blocos desta semana?"
        description={`Esta semana já tem ${planItems.length} bloco(s) salvo(s). Aplicar o plano gerado vai substituir todos os blocos de ${formatWeekRange(weekStart)}.`}
        confirmLabel="Substituir"
        destructive
        busy={applyPlanMutation.isPending}
        onConfirm={() => void executeApplyGeneratedPlan()}
        onCancel={() => setConfirmReplaceOpen(false)}
      />

      <ConfirmDialog
        open={itemToDelete !== null}
        title="Excluir bloco"
        description="Tem certeza que deseja excluir este bloco do planejamento? Essa ação não pode ser desfeita."
        confirmLabel="Excluir"
        destructive
        busy={deleteItemMutation.isPending}
        onConfirm={() => void handleConfirmDeleteItem()}
        onCancel={() => setItemToDelete(null)}
      />
    </div>
  );
}
