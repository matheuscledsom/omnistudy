import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ENEM_AREAS } from '../../domain/enemStructure';
import {
  firstZodError,
  studyLogInputSchema,
  type StudyLogInput,
} from '../../domain/validation';
import { getTodayLocalIso } from '../../domain/weekDates';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconClose } from '../../components/ui/Icons';
import { TextButton } from '../../components/ui/TextButton';
import type { SubjectRecord, TopicRecord } from '../content/api';
import type { PlanItemRecord } from '../planning/api';

const DURATION_PRESETS = [30, 45, 60, 90] as const;

interface StudySessionModalProps {
  open: boolean;
  mode: 'finish' | 'manual';
  initialSubjectId: string;
  initialTopicId: string | null;
  initialPlanItemId: string | null;
  initialMinutes: number;
  todayBlocks: readonly PlanItemRecord[];
  subjects: readonly SubjectRecord[];
  topics: readonly TopicRecord[];
  busy: boolean;
  onClose: () => void;
  onSubmit: (
    input: StudyLogInput,
    options: { completePlanItem: boolean },
  ) => Promise<void>;
}

export function StudySessionModal({
  open,
  mode,
  initialSubjectId,
  initialTopicId,
  initialPlanItemId,
  initialMinutes,
  todayBlocks,
  subjects,
  topics,
  busy,
  onClose,
  onSubmit,
}: StudySessionModalProps) {
  const [studiedDate, setStudiedDate] = useState(() => getTodayLocalIso());
  const [subjectId, setSubjectId] = useState(initialSubjectId);
  const [topicId, setTopicId] = useState(initialTopicId ?? '');
  const [planItemId, setPlanItemId] = useState(initialPlanItemId ?? '');
  const [completePlanItem, setCompletePlanItem] = useState(
    Boolean(initialPlanItemId),
  );
  const [minutesText, setMinutesText] = useState(String(initialMinutes));
  const [questionsTotalText, setQuestionsTotalText] = useState('0');
  const [questionsCorrectText, setQuestionsCorrectText] = useState('0');
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    setErrorMessage(null);
    setStudiedDate(getTodayLocalIso());
    setSubjectId(initialSubjectId || (subjects[0]?.id ?? ''));
    setTopicId(initialTopicId ?? '');
    setPlanItemId(initialPlanItemId ?? '');
    setCompletePlanItem(Boolean(initialPlanItemId));
    setMinutesText(String(Math.max(1, initialMinutes)));
    setQuestionsTotalText('0');
    setQuestionsCorrectText('0');
    setNotes('');
  }, [
    open,
    mode,
    initialSubjectId,
    initialTopicId,
    initialPlanItemId,
    initialMinutes,
    subjects,
  ]);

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

  useEffect(() => {
    if (topicId && !subjectTopics.some((topic) => topic.id === topicId)) {
      setTopicId('');
    }
  }, [topicId, subjectTopics]);

  const selectedSubject = useMemo(
    () => subjects.find((item) => item.id === subjectId) ?? null,
    [subjects, subjectId],
  );

  const selectedTopic = useMemo(
    () => topics.find((item) => item.id === topicId) ?? null,
    [topics, topicId],
  );

  if (!open) {
    return null;
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const parsedMinutes = Number(minutesText.trim());
    const parsedQuestions =
      questionsTotalText.trim() === '' ? 0 : Number(questionsTotalText.trim());
    const parsedCorrect =
      questionsCorrectText.trim() === ''
        ? 0
        : Number(questionsCorrectText.trim());

    if (!Number.isInteger(parsedMinutes)) {
      setErrorMessage('Informe a duração usando um número inteiro de minutos.');
      return;
    }
    if (!Number.isInteger(parsedQuestions) || !Number.isInteger(parsedCorrect)) {
      setErrorMessage('Use números inteiros em questões feitas e acertos.');
      return;
    }

    const parsed = studyLogInputSchema.safeParse({
      studied_date: studiedDate,
      subject_id: subjectId,
      topic_id: topicId || null,
      plan_item_id: planItemId || null,
      duration_minutes: parsedMinutes,
      questions_total: parsedQuestions,
      questions_correct: parsedCorrect,
      notes,
    });

    if (!parsed.success) {
      setErrorMessage(firstZodError(parsed.error));
      return;
    }

    try {
      await onSubmit(parsed.data, {
        completePlanItem: Boolean(planItemId) && completePlanItem,
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Não foi possível salvar esta sessão agora.',
      );
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="study-session-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4"
    >
      <button
        type="button"
        aria-label="Fechar formulário de sessão"
        disabled={busy}
        onClick={onClose}
        className="absolute inset-0 bg-black/45"
      />

      <div className="pb-safe relative z-10 max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[14px] border-t-[0.5px] border-hairline bg-canvas px-4 pt-4 pb-6 sm:rounded-[14px] sm:border-[0.5px]">
        <div className="mb-4 flex items-center justify-between px-1">
          <h2
            id="study-session-modal-title"
            className="text-[22px] font-light tracking-tight text-ink"
          >
            {mode === 'finish'
              ? 'Finalizar sessão'
              : 'Registrar sessão manualmente'}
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
          <GroupedCard title="Sessão">
            {mode === 'manual' ? (
              <>
                <GroupedRow showDivider>
                  <label
                    htmlFor="session-date"
                    className="w-28 shrink-0 text-[15px] font-normal text-ink"
                  >
                    Data
                  </label>
                  <input
                    id="session-date"
                    type="date"
                    value={studiedDate}
                    onChange={(event) => setStudiedDate(event.target.value)}
                    disabled={busy}
                    className="bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
                  />
                </GroupedRow>

                <GroupedRow showDivider>
                  <label
                    htmlFor="session-subject"
                    className="w-28 shrink-0 text-[15px] font-normal text-ink"
                  >
                    Disciplina
                  </label>
                  <select
                    id="session-subject"
                    value={subjectId}
                    onChange={(event) => {
                      setSubjectId(event.target.value);
                      setTopicId('');
                    }}
                    disabled={busy}
                    className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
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

                <GroupedRow showDivider>
                  <label
                    htmlFor="session-topic"
                    className="w-28 shrink-0 text-[15px] font-normal text-ink"
                  >
                    Tópico
                  </label>
                  <select
                    id="session-topic"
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

                {todayBlocks.length > 0 && studiedDate === getTodayLocalIso() ? (
                  <GroupedRow showDivider>
                    <label
                      htmlFor="session-plan-item"
                      className="w-32 shrink-0 text-[15px] font-normal text-ink"
                    >
                      Bloco de hoje
                    </label>
                    <select
                      id="session-plan-item"
                      value={planItemId}
                      onChange={(event) => {
                        const nextId = event.target.value;
                        setPlanItemId(nextId);
                        setCompletePlanItem(Boolean(nextId));
                      }}
                      disabled={busy}
                      className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
                    >
                      <option value="" className="bg-surface text-ink">
                        Nenhum vínculo
                      </option>
                      {todayBlocks.map((block) => {
                        const subj = subjects.find(
                          (s) => s.id === block.subject_id,
                        );
                        return (
                          <option
                            key={block.id}
                            value={block.id}
                            className="bg-surface text-ink"
                          >
                            {subj?.name ?? 'Bloco geral'} ({block.planned_minutes}{' '}
                            min)
                          </option>
                        );
                      })}
                    </select>
                  </GroupedRow>
                ) : null}
              </>
            ) : (
              <>
                <GroupedRow showDivider>
                  <span className="text-[15px] font-normal text-secondary">
                    Disciplina
                  </span>
                  <span className="flex items-center gap-2 text-[15px] font-normal text-ink">
                    {selectedSubject ? (
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: selectedSubject.color }}
                      />
                    ) : null}
                    <span>{selectedSubject?.name ?? '—'}</span>
                  </span>
                </GroupedRow>

                {selectedTopic ? (
                  <GroupedRow showDivider>
                    <span className="text-[15px] font-normal text-secondary">
                      Tópico
                    </span>
                    <span className="truncate pl-4 text-[15px] font-normal text-ink">
                      {selectedTopic.title}
                    </span>
                  </GroupedRow>
                ) : null}
              </>
            )}

            <GroupedRow>
              <label
                htmlFor="session-minutes"
                className="w-36 shrink-0 text-[15px] font-normal text-ink"
              >
                Duração (min)
              </label>
              <input
                id="session-minutes"
                type="number"
                inputMode="numeric"
                min={1}
                max={960}
                value={minutesText}
                onChange={(event) => setMinutesText(event.target.value)}
                disabled={busy}
                className="w-24 bg-transparent text-right text-[15px] font-normal tabular-nums text-ink focus:outline-none"
              />
            </GroupedRow>
          </GroupedCard>

          {mode === 'manual' ? (
            <div className="-mt-3 mb-5 flex flex-wrap gap-2 px-1">
              {DURATION_PRESETS.map((preset) => (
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
          ) : null}

          <GroupedCard
            title="Questões (opcional)"
            footer="Deixe 0 se esta sessão foi só teoria ou leitura."
          >
            <GroupedRow showDivider>
              <label
                htmlFor="session-questions-total"
                className="text-[15px] font-normal text-ink"
              >
                Questões feitas
              </label>
              <input
                id="session-questions-total"
                type="number"
                inputMode="numeric"
                min={0}
                value={questionsTotalText}
                onChange={(event) => setQuestionsTotalText(event.target.value)}
                disabled={busy}
                className="w-24 bg-transparent text-right text-[15px] font-normal tabular-nums text-ink focus:outline-none"
              />
            </GroupedRow>

            <GroupedRow>
              <label
                htmlFor="session-questions-correct"
                className="text-[15px] font-normal text-ink"
              >
                Acertos
              </label>
              <input
                id="session-questions-correct"
                type="number"
                inputMode="numeric"
                min={0}
                value={questionsCorrectText}
                onChange={(event) =>
                  setQuestionsCorrectText(event.target.value)
                }
                disabled={busy}
                className="w-24 bg-transparent text-right text-[15px] font-normal tabular-nums text-ink focus:outline-none"
              />
            </GroupedRow>
          </GroupedCard>

          <GroupedCard title="Observação curta (opcional)">
            <div className="p-3.5">
              <label htmlFor="session-notes" className="sr-only">
                Observação curta
              </label>
              <textarea
                id="session-notes"
                rows={2}
                maxLength={500}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={busy}
                placeholder="Ex.: revisei gráficos e resolvi lista da prova 2024"
                className="w-full resize-none bg-transparent text-[15px] font-normal leading-relaxed text-ink placeholder:text-secondary focus:outline-none"
              />
            </div>
          </GroupedCard>

          {planItemId ? (
            <GroupedCard>
              <GroupedRow>
                <label
                  htmlFor="session-complete-plan-item"
                  className="pr-3 text-[15px] font-normal text-ink"
                >
                  Marcar bloco do planejamento como concluído
                </label>
                <input
                  id="session-complete-plan-item"
                  type="checkbox"
                  checked={completePlanItem}
                  onChange={(event) =>
                    setCompletePlanItem(event.target.checked)
                  }
                  disabled={busy}
                  className="h-5 w-5 shrink-0 accent-accent"
                />
              </GroupedRow>
            </GroupedCard>
          ) : null}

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
              {busy ? 'Salvando...' : 'Salvar sessão'}
            </TextButton>
          </div>
        </form>
      </div>
    </div>
  );
}
