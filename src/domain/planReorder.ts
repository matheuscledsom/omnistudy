import type { PlanBlockKind } from './planner';

export const PLAN_ITEM_STATUSES = [
  'pendente',
  'em_andamento',
  'concluido',
] as const;

export type PlanItemStatus = (typeof PLAN_ITEM_STATUSES)[number];

export const PLAN_ITEM_STATUS_LABELS: Record<PlanItemStatus, string> = {
  pendente: 'Pendente',
  em_andamento: 'Em andamento',
  concluido: 'Concluído',
};

export const PLAN_ITEM_KINDS = [
  'estudo',
  'redacao',
  'simulado',
  'revisao',
] as const;

export type PlanItemKind = (typeof PLAN_ITEM_KINDS)[number];

export const PLAN_ITEM_KIND_LABELS: Record<PlanItemKind, string> = {
  estudo: 'Estudo',
  redacao: 'Redação',
  simulado: 'Simulado',
  revisao: 'Revisão',
};

export const MAX_RECOMMENDED_SUBJECTS_PER_DAY = 3;

export interface ReorderablePlanItem {
  id: string;
  planned_date: string;
  subject_id: string | null;
  status: PlanItemStatus;
  position: number;
}

export interface PlanItemPatch {
  id: string;
  planned_date: string;
  status: PlanItemStatus;
  position: number;
}

export interface MovePlanItemParams {
  itemId: string;
  mode: 'day' | 'kanban';
  targetDate?: string;
  targetStatus?: PlanItemStatus;
  targetIndex?: number;
}

export interface MovePlanItemResult<T extends ReorderablePlanItem> {
  items: T[];
  changed: PlanItemPatch[];
  distinctSubjectsInTargetDay: number;
  exceedsDailySubjectLimit: boolean;
  warning: string | null;
}

export function mapPlannerBlockKindToPlanItemKind(
  kind: PlanBlockKind,
): PlanItemKind {
  switch (kind) {
    case 'estudo':
      return 'estudo';
    case 'redacao':
      return 'redacao';
    case 'reforco':
      return 'revisao';
    case 'simulado_revisao':
      return 'simulado';
  }
}

export function sortPlanItemsForDay<T extends ReorderablePlanItem>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.planned_date !== b.planned_date) {
      return a.planned_date.localeCompare(b.planned_date);
    }
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    return a.id.localeCompare(b.id);
  });
}

export function sortPlanItemsForKanban<T extends ReorderablePlanItem>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.position !== b.position) {
      return a.position - b.position;
    }
    if (a.planned_date !== b.planned_date) {
      return a.planned_date.localeCompare(b.planned_date);
    }
    return a.id.localeCompare(b.id);
  });
}

/**
 * Conta quantas disciplinas distintas (com subject_id preenchido) estão
 * planejadas em uma data específica.
 */
export function countDistinctSubjectsForDate(
  items: readonly Pick<ReorderablePlanItem, 'planned_date' | 'subject_id'>[],
  dateStr: string,
): number {
  const unique = new Set<string>();
  for (const item of items) {
    if (item.planned_date === dateStr && item.subject_id) {
      unique.add(item.subject_id);
    }
  }
  return unique.size;
}

export function getDaySubjectsWarning(
  items: readonly Pick<ReorderablePlanItem, 'planned_date' | 'subject_id'>[],
  dateStr: string,
): string | null {
  const count = countDistinctSubjectsForDate(items, dateStr);
  if (count > MAX_RECOMMENDED_SUBJECTS_PER_DAY) {
    return `Este dia ficou com ${count} disciplinas diferentes (o recomendado é até ${MAX_RECOMMENDED_SUBJECTS_PER_DAY} por dia).`;
  }
  return null;
}

function clampIndex(index: number | undefined, maxLength: number): number {
  if (typeof index !== 'number' || !Number.isFinite(index)) {
    return maxLength;
  }
  return Math.max(0, Math.min(Math.trunc(index), maxLength));
}

/**
 * Move ou reordena um bloco entre dias ("day") ou entre colunas do kanban ("kanban").
 * Sempre permite o movimento manual e devolve um aviso se o dia destino ultrapassar
 * 3 disciplinas distintas.
 */
export function movePlanItem<T extends ReorderablePlanItem>(
  items: readonly T[],
  params: MovePlanItemParams,
): MovePlanItemResult<T> {
  const original = items.find((item) => item.id === params.itemId);
  if (!original) {
    return {
      items: [...items],
      changed: [],
      distinctSubjectsInTargetDay: 0,
      exceedsDailySubjectLimit: false,
      warning: null,
    };
  }

  const originalById = new Map<string, T>();
  for (const item of items) {
    originalById.set(item.id, item);
  }

  const nextById = new Map<string, T>();
  for (const item of items) {
    nextById.set(item.id, { ...item });
  }

  const movedDate =
    params.mode === 'day'
      ? (params.targetDate ?? original.planned_date)
      : original.planned_date;
  const movedStatus =
    params.mode === 'kanban'
      ? (params.targetStatus ?? original.status)
      : original.status;

  if (params.mode === 'day') {
    const sourceDate = original.planned_date;
    const targetDate = movedDate;

    const sourceList = sortPlanItemsForDay(
      items.filter(
        (item) => item.planned_date === sourceDate && item.id !== original.id,
      ),
    );

    const movedItem: T = {
      ...original,
      planned_date: targetDate,
    };

    if (sourceDate === targetDate) {
      const insertAt = clampIndex(params.targetIndex, sourceList.length);
      sourceList.splice(insertAt, 0, movedItem);
      sourceList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, position: idx });
      });
    } else {
      sourceList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, position: idx });
      });

      const targetList = sortPlanItemsForDay(
        items.filter((item) => item.planned_date === targetDate),
      );
      const insertAt = clampIndex(params.targetIndex, targetList.length);
      targetList.splice(insertAt, 0, movedItem);
      targetList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, planned_date: targetDate, position: idx });
      });
    }
  } else {
    const sourceStatus = original.status;
    const targetStatus = movedStatus;

    const sourceList = sortPlanItemsForKanban(
      items.filter(
        (item) => item.status === sourceStatus && item.id !== original.id,
      ),
    );

    const movedItem: T = {
      ...original,
      status: targetStatus,
    };

    if (sourceStatus === targetStatus) {
      const insertAt = clampIndex(params.targetIndex, sourceList.length);
      sourceList.splice(insertAt, 0, movedItem);
      sourceList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, position: idx });
      });
    } else {
      sourceList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, position: idx });
      });

      const targetList = sortPlanItemsForKanban(
        items.filter((item) => item.status === targetStatus),
      );
      const insertAt = clampIndex(params.targetIndex, targetList.length);
      targetList.splice(insertAt, 0, movedItem);
      targetList.forEach((item, idx) => {
        nextById.set(item.id, { ...item, status: targetStatus, position: idx });
      });
    }
  }

  const nextItems = sortPlanItemsForDay(Array.from(nextById.values()));
  const changed: PlanItemPatch[] = [];

  for (const nextItem of nextItems) {
    const prev = originalById.get(nextItem.id);
    if (
      prev &&
      (prev.planned_date !== nextItem.planned_date ||
        prev.status !== nextItem.status ||
        prev.position !== nextItem.position)
    ) {
      changed.push({
        id: nextItem.id,
        planned_date: nextItem.planned_date,
        status: nextItem.status,
        position: nextItem.position,
      });
    }
  }

  const distinctSubjectsInTargetDay = countDistinctSubjectsForDate(
    nextItems,
    movedDate,
  );
  const warning = getDaySubjectsWarning(nextItems, movedDate);

  return {
    items: nextItems,
    changed,
    distinctSubjectsInTargetDay,
    exceedsDailySubjectLimit:
      distinctSubjectsInTargetDay > MAX_RECOMMENDED_SUBJECTS_PER_DAY,
    warning,
  };
}
