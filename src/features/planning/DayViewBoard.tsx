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
  MAX_RECOMMENDED_SUBJECTS_PER_DAY,
  countDistinctSubjectsForDate,
  sortPlanItemsForDay,
  type PlanItemStatus,
} from '../../domain/planReorder';
import type { WeekDayInfo } from '../../domain/weekDates';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import type { PlanItemRecord } from './api';
import {
  PlanBlockCard,
  PlanBlockCardOverlay,
  resolveBlockDisplay,
  type ResolvedBlockDisplay,
} from './PlanBlockCard';

const DAY_CONTAINER_PREFIX = 'day:';

function formatDayMinutes(totalMinutes: number): string {
  if (totalMinutes <= 0) {
    return 'Sem blocos';
  }
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours === 0) {
    return `${minutes} min`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  return `${hours}h${String(minutes).padStart(2, '0')}`;
}

interface DayGroupDropZoneProps {
  day: WeekDayInfo;
  dayItems: readonly PlanItemRecord[];
  distinctSubjectsCount: number;
  weekDays: readonly WeekDayInfo[];
  getDisplay: (item: PlanItemRecord) => ResolvedBlockDisplay;
  onAddForDate: (date: string) => void;
  onQuickMoveStatus: (item: PlanItemRecord, nextStatus: PlanItemStatus) => void;
  onQuickMoveDate: (item: PlanItemRecord, nextDate: string) => void;
  onEdit: (item: PlanItemRecord) => void;
  onRequestDelete: (item: PlanItemRecord) => void;
}

function DayGroupDropZone({
  day,
  dayItems,
  distinctSubjectsCount,
  weekDays,
  getDisplay,
  onAddForDate,
  onQuickMoveStatus,
  onQuickMoveDate,
  onEdit,
  onRequestDelete,
}: DayGroupDropZoneProps) {
  const { setNodeRef, isOver } = useDroppable({
    id: `${DAY_CONTAINER_PREFIX}${day.date}`,
    data: { type: 'day', date: day.date },
  });

  const totalMinutes = dayItems.reduce(
    (sum, item) => sum + item.planned_minutes,
    0,
  );
  const isOverLimit = distinctSubjectsCount > MAX_RECOMMENDED_SUBJECTS_PER_DAY;

  return (
    <section className="mb-6">
      <div className="mb-2 flex items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-[13px] font-normal uppercase tracking-wide text-secondary">
            {day.label} · {formatDayMinutes(totalMinutes)}
          </h2>
          {isOverLimit ? (
            <p className="mt-0.5 text-[12px] font-normal text-signal-red">
              {distinctSubjectsCount} disciplinas diferentes (recomendado: até{' '}
              {MAX_RECOMMENDED_SUBJECTS_PER_DAY})
            </p>
          ) : null}
        </div>

        <TextButton
          onClick={() => onAddForDate(day.date)}
          className="min-h-[44px] px-2 text-[14px]"
        >
          + Bloco
        </TextButton>
      </div>

      <div
        ref={setNodeRef}
        className={`overflow-hidden rounded-group bg-surface transition-colors ${
          isOver ? 'ring-1 ring-accent' : ''
        }`}
      >
        <SortableContext
          items={dayItems.map((item) => item.id)}
          strategy={verticalListSortingStrategy}
        >
          {dayItems.length === 0 ? (
            <div className="flex min-h-[52px] items-center justify-center px-4 py-3 text-center">
              <p className="text-[14px] font-normal text-secondary">
                {isOver
                  ? 'Solte aqui para mover para este dia'
                  : 'Nenhum bloco neste dia'}
              </p>
            </div>
          ) : (
            dayItems.map((item, index) => (
              <div key={item.id}>
                <PlanBlockCard
                  item={item}
                  display={getDisplay(item)}
                  viewMode="day"
                  weekDays={weekDays}
                  onQuickMoveStatus={onQuickMoveStatus}
                  onQuickMoveDate={onQuickMoveDate}
                  onEdit={onEdit}
                  onRequestDelete={onRequestDelete}
                />
                {index < dayItems.length - 1 ? (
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

interface DayViewBoardProps {
  weekDays: readonly WeekDayInfo[];
  items: readonly PlanItemRecord[];
  subjectsById: Map<string, SubjectRecord>;
  topicsById: Map<string, TopicRecord>;
  topicCountBySubject: Map<string, number>;
  onDragMoveToDate: (
    itemId: string,
    targetDate: string,
    targetIndex: number,
  ) => void;
  onAddForDate: (date: string) => void;
  onQuickMoveStatus: (item: PlanItemRecord, nextStatus: PlanItemStatus) => void;
  onQuickMoveDate: (item: PlanItemRecord, nextDate: string) => void;
  onEdit: (item: PlanItemRecord) => void;
  onRequestDelete: (item: PlanItemRecord) => void;
}

export function DayViewBoard({
  weekDays,
  items,
  subjectsById,
  topicsById,
  topicCountBySubject,
  onDragMoveToDate,
  onAddForDate,
  onQuickMoveStatus,
  onQuickMoveDate,
  onEdit,
  onRequestDelete,
}: DayViewBoardProps) {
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

  const itemsByDate = useMemo(() => {
    const map = new Map<string, PlanItemRecord[]>();
    for (const day of weekDays) {
      map.set(day.date, []);
    }
    for (const item of sortPlanItemsForDay(items)) {
      const list = map.get(item.planned_date);
      if (list) {
        list.push(item);
      } else {
        map.set(item.planned_date, [item]);
      }
    }
    return map;
  }, [weekDays, items]);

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

    if (overId.startsWith(DAY_CONTAINER_PREFIX)) {
      const targetDate = overId.slice(DAY_CONTAINER_PREFIX.length);
      const targetItems = itemsByDate.get(targetDate) ?? [];
      onDragMoveToDate(draggedId, targetDate, targetItems.length);
      return;
    }

    const overItem = items.find((item) => item.id === overId);
    if (!overItem) {
      return;
    }

    const targetDate = overItem.planned_date;
    const targetItems = itemsByDate.get(targetDate) ?? [];
    const overIndex = targetItems.findIndex((item) => item.id === overId);
    onDragMoveToDate(
      draggedId,
      targetDate,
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
          onDragStart: () => 'Bloco selecionado para mover.',
          onDragOver: () => 'Bloco sobre nova posição.',
          onDragEnd: () => 'Bloco movido.',
          onDragCancel: () => 'Movimento cancelado.',
        },
      }}
    >
      <div>
        {weekDays.map((day) => {
          const dayItems = itemsByDate.get(day.date) ?? [];
          const distinctSubjectsCount = countDistinctSubjectsForDate(
            items,
            day.date,
          );

          return (
            <DayGroupDropZone
              key={day.date}
              day={day}
              dayItems={dayItems}
              distinctSubjectsCount={distinctSubjectsCount}
              weekDays={weekDays}
              getDisplay={getDisplay}
              onAddForDate={onAddForDate}
              onQuickMoveStatus={onQuickMoveStatus}
              onQuickMoveDate={onQuickMoveDate}
              onEdit={onEdit}
              onRequestDelete={onRequestDelete}
            />
          );
        })}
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
