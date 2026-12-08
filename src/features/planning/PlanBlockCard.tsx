import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  PLAN_ITEM_KIND_LABELS,
  PLAN_ITEM_STATUSES,
  PLAN_ITEM_STATUS_LABELS,
  type PlanItemStatus,
} from '../../domain/planReorder';
import {
  EMPTY_TOPICS_LABEL,
  SUNDAY_BLOCK_SUBTITLE,
  SUNDAY_BLOCK_TITLE,
} from '../../domain/planner';
import { formatDayLabel, type WeekDayInfo } from '../../domain/weekDates';
import { IconGrip } from '../../components/ui/Icons';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import type { PlanItemRecord } from './api';

export interface ResolvedBlockDisplay {
  title: string;
  subtitle: string;
  color: string | null;
  kindTag: string | null;
  dayTag: string;
}

export function resolveBlockDisplay(
  item: PlanItemRecord,
  subjectsById: Map<string, SubjectRecord>,
  topicsById: Map<string, TopicRecord>,
  topicCountBySubject: Map<string, number>,
): ResolvedBlockDisplay {
  const subject = item.subject_id
    ? (subjectsById.get(item.subject_id) ?? null)
    : null;
  const topic = item.topic_id ? (topicsById.get(item.topic_id) ?? null) : null;

  const title = subject
    ? subject.name
    : item.kind === 'simulado'
      ? SUNDAY_BLOCK_TITLE
      : PLAN_ITEM_KIND_LABELS[item.kind];

  let subtitle: string;
  if (topic) {
    subtitle = topic.title;
  } else if (!subject) {
    subtitle = SUNDAY_BLOCK_SUBTITLE;
  } else if ((topicCountBySubject.get(subject.id) ?? 0) === 0) {
    subtitle = EMPTY_TOPICS_LABEL;
  } else {
    subtitle = 'Sem tópico específico';
  }

  const kindTag =
    item.kind === 'estudo'
      ? null
      : !subject && item.kind === 'simulado'
        ? null
        : PLAN_ITEM_KIND_LABELS[item.kind];

  return {
    title,
    subtitle,
    color: subject?.color ?? null,
    kindTag,
    dayTag: formatDayLabel(item.planned_date),
  };
}

interface PlanBlockCardProps {
  item: PlanItemRecord;
  display: ResolvedBlockDisplay;
  viewMode: 'day' | 'kanban';
  weekDays: readonly WeekDayInfo[];
  onQuickMoveStatus: (item: PlanItemRecord, nextStatus: PlanItemStatus) => void;
  onQuickMoveDate: (item: PlanItemRecord, nextDate: string) => void;
  onEdit: (item: PlanItemRecord) => void;
  onRequestDelete: (item: PlanItemRecord) => void;
}

export function PlanBlockCard({
  item,
  display,
  viewMode,
  weekDays,
  onQuickMoveStatus,
  onQuickMoveDate,
  onEdit,
  onRequestDelete,
}: PlanBlockCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: item.id,
    data: {
      type: 'plan_item',
      item,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const isDone = item.status === 'concluido';

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`bg-surface transition-opacity ${
        isDragging ? 'opacity-35' : 'opacity-100'
      }`}
    >
      <div className="flex min-h-[52px] items-center gap-1 pr-3 pl-1 py-2">
        <button
          type="button"
          aria-label={`Arrastar ${display.title}`}
          {...attributes}
          {...listeners}
          className="flex h-11 w-11 shrink-0 touch-none cursor-grab items-center justify-center text-secondary hover:text-ink active:cursor-grabbing"
        >
          <IconGrip className="h-4 w-4" />
        </button>

        <div className="min-w-0 flex-1 py-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {display.color ? (
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: display.color }}
              />
            ) : (
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-accent"
              />
            )}

            <p
              className={`truncate text-[16px] font-normal leading-snug ${
                isDone ? 'text-secondary line-through' : 'text-ink'
              }`}
            >
              {display.title}
            </p>

            {display.kindTag ? (
              <span className="text-[12px] font-normal text-secondary">
                {display.kindTag}
              </span>
            ) : null}
          </div>

          <p className="mt-0.5 truncate text-[14px] font-normal leading-snug text-secondary">
            {display.subtitle}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px] font-normal text-secondary">
            <span className="tabular-nums">{item.planned_minutes} min</span>
            {viewMode === 'day' ? (
              <>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    item.status === 'concluido'
                      ? 'text-signal-green'
                      : item.status === 'em_andamento'
                        ? 'text-accent'
                        : 'text-secondary'
                  }
                >
                  {PLAN_ITEM_STATUS_LABELS[item.status]}
                </span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span>{display.dayTag}</span>
              </>
            )}
          </div>
        </div>

        <TextButton
          aria-expanded={menuOpen}
          aria-label={`Ações para ${display.title}`}
          onClick={() => setMenuOpen((open) => !open)}
          className="min-h-[44px] shrink-0 px-2 text-[14px]"
        >
          {menuOpen ? 'Fechar' : 'Opções'}
        </TextButton>
      </div>

      {menuOpen ? (
        <div className="border-t-[0.5px] border-hairline bg-canvas/60 px-4 py-3">
          <div className="mb-3">
            <p className="mb-1.5 text-[12px] font-normal uppercase tracking-wide text-secondary">
              Estado
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {PLAN_ITEM_STATUSES.map((status) => {
                const active = item.status === status;
                return (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      onQuickMoveStatus(item, status);
                      setMenuOpen(false);
                    }}
                    className={`min-h-[44px] rounded-[8px] border-[0.5px] px-2 text-[13px] font-normal transition-colors ${
                      active
                        ? 'border-accent bg-accent font-medium text-white'
                        : 'border-hairline bg-surface text-ink hover:bg-pressed'
                    }`}
                  >
                    {PLAN_ITEM_STATUS_LABELS[status]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-3 flex items-center justify-between gap-3">
            <label
              htmlFor={`move-day-${item.id}`}
              className="text-[13px] font-normal text-secondary"
            >
              Mover para o dia
            </label>
            <select
              id={`move-day-${item.id}`}
              value={item.planned_date}
              onChange={(event) => {
                const nextDate = event.target.value;
                if (nextDate !== item.planned_date) {
                  onQuickMoveDate(item, nextDate);
                  setMenuOpen(false);
                }
              }}
              className="min-h-[44px] rounded-[8px] border-[0.5px] border-hairline bg-surface px-3 text-[14px] font-normal text-ink focus:border-accent focus:outline-none"
            >
              {weekDays.map((day) => (
                <option
                  key={day.date}
                  value={day.date}
                  className="bg-surface text-ink"
                >
                  {day.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between border-t-[0.5px] border-hairline pt-2">
            <TextButton
              onClick={() => {
                setMenuOpen(false);
                onEdit(item);
              }}
              className="min-h-[44px] text-[14px]"
            >
              Editar bloco
            </TextButton>

            <TextButton
              variant="destructive"
              onClick={() => {
                setMenuOpen(false);
                onRequestDelete(item);
              }}
              className="min-h-[44px] text-[14px]"
            >
              Excluir
            </TextButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function PlanBlockCardOverlay({
  item,
  display,
}: {
  item: PlanItemRecord;
  display: ResolvedBlockDisplay;
}) {
  return (
    <div className="rounded-group border-[0.5px] border-accent bg-surface px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {display.color ? (
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: display.color }}
            />
          ) : (
            <span
              aria-hidden="true"
              className="h-2.5 w-2.5 shrink-0 rounded-full border border-accent"
            />
          )}
          <div className="min-w-0">
            <p className="truncate text-[16px] font-normal text-ink">
              {display.title}
            </p>
            <p className="truncate text-[13px] font-normal text-secondary">
              {display.subtitle}
            </p>
          </div>
        </div>
        <span className="shrink-0 text-[14px] font-normal tabular-nums text-secondary">
          {item.planned_minutes} min
        </span>
      </div>
    </div>
  );
}
