import { useMemo, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import {
  PLAN_ITEM_STATUSES,
  PLAN_ITEM_STATUS_LABELS,
  sortPlanItemsForKanban,
  type PlanItemStatus,
} from '../../domain/planReorder';
import type { WeekDayInfo } from '../../domain/weekDates';
import type { SubjectRecord, TopicRecord } from '../content/api';
import type { PlanItemRecord } from './api';
import {
  PlanBlockCard,
  PlanBlockCardOverlay,
  resolveBlockDisplay,
  type ResolvedBlockDisplay,
} from './PlanBlockCard';

const STATUS_CONTAINER_PREFIX = 'status:';

interface KanbanColumnProps {
  status: PlanItemStatus;
  columnItems: readonly PlanItemRecord[];
  weekDays: readonly WeekDayInfo[];
  getDisplay: (item: PlanItemRecord) => ResolvedBlockDisplay;
  onQuickMoveStatus: (item: PlanItemRecord, nextStatus: PlanItemStatus) => void;
  onQuickMoveDate: (item: PlanItemRecord, nextDate: string) => void;
  onEdit: (item: PlanItemRecord) => void;
  onRequestDelete: (item: PlanItemRecord) => void;
}

function KanbanColumn({
  status,
  columnItems,
  weekDays,
  getDisplay,
  onQuickMoveStatus,
  onQuickMoveDate,
  onEdit,
  onRequestDelete,
}: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${STATUS_CONTAINER_PREFIX}${status}`,
    data: { type: 'status', status },
  });

  const totalMinutes = columnItems.reduce(
    (sum, item) => sum + item.planned_minutes,
    0,
  );

  return (
    <section className="flex flex-col">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-[13px] font-normal uppercase tracking-wide text-secondary">
          {PLAN_ITEM_STATUS_LABELS[status]} ({columnItems.length})
        </h2>
        {totalMinutes > 0 ? (
          <span className="text-[12px] font-normal tabular-nums text-secondary">
            {totalMinutes} min
          </span>
        ) : null}
      </div>

      <div
        ref={setNodeRef}
        className={`min-h-[88px] overflow-hidden rounded-group bg-surface transition-colors ${
          isOver ? 'ring-1 ring-accent' : ''
        }`}
      >
        <SortableContext
          items={columnItems.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          {columnItems.length === 0 ? (
            <div className="flex min-h-[88px] items-center justify-center px-4 py-5 text-center">
              <p className="text-[14px] font-normal text-secondary">
                {isOver
                  ? 'Solte aqui'
                  : `Nenhum bloco em ${PLAN_ITEM_STATUS_LABELS[status].toLowerCase()}`}
              </p>
            </div>
          ) : (
            columnItems.map((item, index) => (
              <div key={item.id}>
                <PlanBlockCard
                  item={item}
                  display={getDisplay(item)}
                  viewMode="kanban"
                  weekDays={weekDays}
                  onQuickMoveStatus={onQuickMoveStatus}
                  onQuickMoveDate={onQuickMoveDate}
                  onEdit={onEdit}
                  onRequestDelete={onRequestDelete}
                />
                {index < columnItems.length - 1 ? (
                  <div
                    aria-hidden="true"
                    className="ml-12 h-[0.5px] bg-hairline"
                  />
                ) : null}
              </div>
            ))
          )}
        </SortableContext>
      </div>
    </section>
  );
}

interface KanbanViewBoardProps {
  weekDays: readonly WeekDayInfo[];
  items: readonly PlanItemRecord[];
  subjectsById: Map<string, SubjectRecord>;
  topicsById: Map<string, TopicRecord>;
  topicCountBySubject: Map<string, number>;
  onDragMoveToStatus: (
    itemId: string,
    targetStatus: PlanItemStatus,
    targetIndex: number,
  ) => void;
  onQuickMoveStatus: (item: PlanItemRecord, nextStatus: PlanItemStatus) => void;
  onQuickMoveDate: (item: PlanItemRecord, nextDate: string) => void;
  onEdit: (item: PlanItemRecord) => void;
  onRequestDelete: (item: PlanItemRecord) => void;
}

export function KanbanViewBoard({
  weekDays,
  items,
  subjectsById,
  topicsById,
  topicCountBySubject,
  onDragMoveToStatus,
  onQuickMoveStatus,
  onQuickMoveDate,
  onEdit,
  onRequestDelete,
}: KanbanViewBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 150, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  const itemsByStatus = useMemo(() => {
    const map = new Map<PlanItemStatus, PlanItemRecord[]>();
    for (const status of PLAN_ITEM_STATUSES) {
      map.set(status, []);
    }
    for (const item of sortPlanItemsForKanban(items)) {
      const list = map.get(item.status);
      if (list) {
        list.push(item);
      }
    }
    return map;
  }, [items]);

  const getDisplay = (item: PlanItemRecord) =>
    resolveBlockDisplay(item, subjectsById, topicsById, topicCountBySubject);

  const activeItem = activeId
    ? (items.find((item) => item.id === activeId) ?? null)
    : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(String(event.active.id));
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);

    if (!over) {
      return;
    }

    const draggedId = String(active.id);
    const overId = String(over.id);
    if (draggedId === overId) {
      return;
    }

    if (overId.startsWith(STATUS_CONTAINER_PREFIX)) {
      const targetStatus = overId.slice(
        STATUS_CONTAINER_PREFIX.length,
      ) as PlanItemStatus;
      const targetItems = itemsByStatus.get(targetStatus) ?? [];
      onDragMoveToStatus(draggedId, targetStatus, targetItems.length);
      return;
    }

    const overItem = items.find((item) => item.id === overId);
    if (!overItem) {
      return;
    }

    const targetStatus = overItem.status;
    const targetItems = itemsByStatus.get(targetStatus) ?? [];
    const overIndex = targetItems.findIndex((item) => item.id === overId);
    onDragMoveToStatus(
      draggedId,
      targetStatus,
      overIndex === -1 ? targetItems.length : overIndex,
    );
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
      accessibility={{
        announcements: {
          onDragStart: () => 'Bloco selecionado para mover no kanban.',
          onDragOver: () => 'Bloco sobre nova coluna.',
          onDragEnd: () => 'Bloco movido.',
          onDragCancel: () => 'Movimento cancelado.',
        },
      }}
    >
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3 lg:items-start">
        {PLAN_ITEM_STATUSES.map((status) => (
          <KanbanColumn
            key={status}
            status={status}
            columnItems={itemsByStatus.get(status) ?? []}
            weekDays={weekDays}
            getDisplay={getDisplay}
            onQuickMoveStatus={onQuickMoveStatus}
            onQuickMoveDate={onQuickMoveDate}
            onEdit={onEdit}
            onRequestDelete={onRequestDelete}
          />
        ))}
      </div>

      <DragOverlay>
        {activeItem ? (
          <PlanBlockCardOverlay
            item={activeItem}
            display={getDisplay(activeItem)}
          />
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
