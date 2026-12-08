import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ENEM_AREAS } from '../../domain/enemStructure';
import {
  PLAN_ITEM_KINDS,
  PLAN_ITEM_KIND_LABELS,
  type PlanItemKind,
} from '../../domain/planReorder';
import {
  firstZodError,
  planItemDetailsUpdateSchema,
  type PlanItemDetailsUpdate,
} from '../../domain/validation';
import type { WeekDayInfo } from '../../domain/weekDates';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconClose } from '../../components/ui/Icons';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import type { PlanItemRecord } from './api';

const MINUTE_PRESETS = [30, 45, 60, 90, 120] as const;

interface PlanItemModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialDate: string;
  editingItem: PlanItemRecord | null;
  weekDays: readonly WeekDayInfo[];
  subjects: readonly SubjectRecord[];
  topics: readonly TopicRecord[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (details: PlanItemDetailsUpdate) => Promise<void>;
}

export function PlanItemModal({
  open,
  mode,
  initialDate,
  editingItem,
  weekDays,
  subjects,
  topics,
  busy,
  onClose,
  onSubmit,
}: PlanItemModalProps) {
  const [plannedDate, setPlannedDate] = useState(initialDate);
  const [kind, setKind] = useState<PlanItemKind>('estudo');
  const [subjectId, setSubjectId] = useState<string>('');
  const [topicId, setTopicId] = useState<string>('');
  const [minutesText, setMinutesText] = useState('60');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setErrorMessage(null);
    if (mode === 'edit' && editingItem) {
      setPlannedDate(editingItem.planned_date);
      setKind(editingItem.kind);
      setSubjectId(editingItem.subject_id ?? '');
      setTopicId(editingItem.topic_id ?? '');
      setMinutesText(String(editingItem.planned_minutes));
    } else {
      setPlannedDate(initialDate || (weekDays[0]?.date ?? ''));
      setKind('estudo');
      setSubjectId(subjects[0]?.id ?? '');
      setTopicId('');
      setMinutesText('60');
    }
  }, [open, mode, editingItem, initialDate, weekDays, subjects]);

  useEffect(() => {
    if (!open) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, busy, onClose]);

  const subjectTopics = useMemo(
    () => topics.filter((topic) => topic.subject_id === subjectId),
    [topics, subjectId],
  );

  // Limpa o tópico selecionado caso não pertença mais à disciplina escolhida
  useEffect(() => {
    if (topicId && !subjectTopics.some((topic) => topic.id === topicId)) {
      setTopicId('');
    }
  }, [topicId, subjectTopics]);

  if (!open) {
    return null;
  }

  const allowsGeneralSubject = kind === 'simulado' || kind === 'revisao';

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsedMinutes = Number(minutesText.trim());
    if (!Number.isFinite(parsedMinutes) || !Number.isInteger(parsedMinutes)) {
      setErrorMessage('Informe a duração usando um número inteiro de minutos.');
      return;
    }

    const parsed = planItemDetailsUpdateSchema.safeParse({
      planned_date: plannedDate,
      kind,
      subject_id: subjectId || null,
      topic_id: subjectId && topicId ? topicId : null,
      planned_minutes: parsedMinutes,
    });

    if (!parsed.success) {
      setErrorMessage(firstZodError(parsed.error));
      return;
    }

    try {
      await onSubmit(parsed.data);
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar este bloco agora.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-item-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <button
        type="button"
        aria-label="Fechar formulário do bloco"
        disabled={busy}
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
      />

      <div className="pb-safe relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[14px] border-t-[0.5px] border-hairline bg-canvas px-4 pt-4 pb-6 sm:rounded-[14px] sm:border-[0.5px]">
        <div className="mb-4 flex items-center justify-between px-1">
          <h2
            id="plan-item-modal-title"
            className="text-[22px] font-light tracking-tight text-ink"
          >
            {mode === 'create' ? 'Adicionar bloco' : 'Editar bloco'}
          </h2>
          <button
            type="button"
            aria-label="Fechar"
            disabled={busy}
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center text-secondary hover:text-ink"
          >
            <IconClose className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate>
          <GroupedCard>
            <GroupedRow showDivider>
              <label
                htmlFor="plan-modal-date"
                className="w-28 shrink-0 text-[15px] font-normal text-ink"
              >
                Dia
              </label>
              <select
                id="plan-modal-date"
                value={plannedDate}
                onChange={(event) => setPlannedDate(event.target.value)}
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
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
            </GroupedRow>

            <GroupedRow showDivider>
              <label
                htmlFor="plan-modal-kind"
                className="w-28 shrink-0 text-[15px] font-normal text-ink"
              >
                Tipo
              </label>
              <select
                id="plan-modal-kind"
                value={kind}
                onChange={(event) => {
                  const nextKind = event.target.value as PlanItemKind;
                  setKind(nextKind);
                  if (
                    (nextKind === 'estudo' || nextKind === 'redacao') &&
                    !subjectId &&
                    subjects[0]
                  ) {
                    setSubjectId(subjects[0].id);
                  }
                }}
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
              >
                {PLAN_ITEM_KINDS.map((entry) => (
                  <option
                    key={entry}
                    value={entry}
                    className="bg-surface text-ink"
                  >
                    {PLAN_ITEM_KIND_LABELS[entry]}
                  </option>
                ))}
              </select>
            </GroupedRow>

            <GroupedRow showDivider>
              <label
                htmlFor="plan-modal-subject"
                className="w-28 shrink-0 text-[15px] font-normal text-ink"
              >
                Disciplina
              </label>
              <select
                id="plan-modal-subject"
                value={subjectId}
                onChange={(event) => {
                  setSubjectId(event.target.value);
                  setTopicId('');
                }}
                disabled={busy}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
              >
                {allowsGeneralSubject ? (
                  <option value="" className="bg-surface text-ink">
                    Geral (sem disciplina)
                  </option>
                ) : null}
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

            {subjectId ? (
              <GroupedRow showDivider>
                <label
                  htmlFor="plan-modal-topic"
                  className="w-28 shrink-0 text-[15px] font-normal text-ink"
                >
                  Tópico
                </label>
                <select
                  id="plan-modal-topic"
                  value={topicId}
                  onChange={(event) => setTopicId(event.target.value)}
                  disabled={busy}
                  className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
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
            ) : null}

            <GroupedRow>
              <label
                htmlFor="plan-modal-minutes"
                className="w-36 shrink-0 text-[15px] font-normal text-ink"
              >
                Duração (min)
              </label>
              <input
                id="plan-modal-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={960}
                step={5}
                value={minutesText}
                onChange={(event) => setMinutesText(event.target.value)}
                disabled={busy}
                className="w-24 bg-transparent text-right text-[15px] font-normal tabular-nums text-ink focus:outline-none"
              />
            </GroupedRow>
          </GroupedCard>

          <div className="mb-5 flex flex-wrap gap-2 px-1">
            {MINUTE_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={busy}
                onClick={() => setMinutesText(String(preset))}
                className={`min-h-[36px] rounded-[8px] border-[0.5px] px-3 text-[13px] font-normal transition-colors ${
                  minutesText === String(preset)
                    ? 'border-accent bg-accent text-white'
                    : 'border-hairline bg-surface text-ink hover:bg-pressed'
                }`}
              >
                {preset} min
              </button>
            ))}
          </div>

          {errorMessage ? (
            <p
              role="alert"
              className="mb-4 px-1 text-[14px] font-normal text-signal-red"
            >
              {errorMessage}
            </p>
          ) : null}

          <div className="overflow-hidden rounded-group bg-surface">
            <TextButton
              type="submit"
              disabled={busy}
              className="min-h-[48px] w-full font-medium"
            >
              {busy
                ? 'Salvando...'
                : mode === 'create'
                  ? 'Adicionar bloco'
                  : 'Salvar alterações'}
            </TextButton>
          </div>
        </form>
      </div>
    </div>
  );
}
