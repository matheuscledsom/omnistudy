import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  ENEM_AREAS,
  colorForIndex,
  type EnemAreaKey,
} from '../../domain/enemStructure';
import { subjectProgress } from '../../domain/progress';
import { normalizeTopicKey } from '../../domain/topicList';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconChevronRight } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useMyExam } from '../exam/useExam';
import type { SubjectRecord, TopicRecord } from './api';
import { useAllTopics, useCreateSubject, useSubjects } from './useContent';

export function ContentPage() {
  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();
  const createSubjectMutation = useCreateSubject(exam?.id);

  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newArea, setNewArea] = useState<EnemAreaKey>('linguagens');
  const [formError, setFormError] = useState<string | null>(null);

  const subjects = subjectsQuery.data ?? [];
  const topics = topicsQuery.data ?? [];

  const topicsBySubject = useMemo(() => {
    const map = new Map<string, TopicRecord[]>();
    for (const topic of topics) {
      const list = map.get(topic.subject_id);
      if (list) {
        list.push(topic);
      } else {
        map.set(topic.subject_id, [topic]);
      }
    }
    return map;
  }, [topics]);

  const groupedByArea = useMemo(() => {
    const groups: Array<{
      key: EnemAreaKey;
      label: string;
      items: SubjectRecord[];
    }> = [];

    for (const area of ENEM_AREAS) {
      const items = subjects.filter((subject) => subject.area === area.key);
      if (items.length > 0) {
        groups.push({ key: area.key, label: area.label, items });
      }
    }
    return groups;
  }, [subjects]);

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Conteúdo" />
        <LoadingState message="Carregando disciplinas e tópicos..." />
      </div>
    );
  }

  const loadError = examQuery.error ?? subjectsQuery.error ?? topicsQuery.error;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Conteúdo" />
        <ErrorState
          message={loadError.message}
          onRetry={() => {
            void examQuery.refetch();
            void subjectsQuery.refetch();
            void topicsQuery.refetch();
          }}
        />
      </div>
    );
  }

  async function handleAddSubject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const trimmed = newName.trim();
    if (!trimmed) {
      setFormError('Digite o nome da disciplina.');
      return;
    }

    const normalized = normalizeTopicKey(trimmed);
    const duplicate = subjects.some(
      (item) => normalizeTopicKey(item.name) === normalized,
    );
    if (duplicate) {
      setFormError('Já existe uma disciplina com esse nome.');
      return;
    }

    const nextPosition =
      subjects.reduce((max, item) => Math.max(max, item.position), -1) + 1;

    try {
      await createSubjectMutation.mutateAsync({
        name: trimmed,
        area: newArea,
        color: colorForIndex(subjects.length),
        position: nextPosition,
      });
      setNewName('');
      setShowAddForm(false);
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : 'Não foi possível adicionar a disciplina.',
      );
    }
  }

  return (
    <div>
      <PageHeader title="Conteúdo" />

      <div className="mb-6 flex flex-wrap items-center gap-5 px-1">
        <TextButton
          onClick={() => {
            setFormError(null);
            setShowAddForm((open) => !open);
          }}
          className="text-[15px] font-medium"
        >
          {showAddForm ? 'Fechar formulário' : 'Adicionar disciplina'}
        </TextButton>

        {subjects.length > 0 ? (
          <Link
            to="/conteudo/importar"
            className="text-[15px] font-normal text-accent transition-opacity hover:opacity-75"
          >
            Importar lista
          </Link>
        ) : null}
      </div>

      {showAddForm ? (
        <form onSubmit={handleAddSubject} noValidate className="mb-6">
          <GroupedCard title="Nova disciplina">
            <GroupedRow showDivider>
              <label
                htmlFor="new-subject-area"
                className="w-24 shrink-0 text-[15px] font-normal text-ink"
              >
                Área
              </label>
              <select
                id="new-subject-area"
                value={newArea}
                onChange={(event) =>
                  setNewArea(event.target.value as EnemAreaKey)
                }
                disabled={createSubjectMutation.isPending}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink focus:outline-none"
              >
                {ENEM_AREAS.map((area) => (
                  <option
                    key={area.key}
                    value={area.key}
                    className="bg-surface text-ink"
                  >
                    {area.label}
                  </option>
                ))}
              </select>
            </GroupedRow>

            <GroupedRow showDivider>
              <label
                htmlFor="new-subject-name"
                className="w-24 shrink-0 text-[15px] font-normal text-ink"
              >
                Nome
              </label>
              <input
                id="new-subject-name"
                type="text"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                placeholder="Ex.: Atualidades"
                disabled={createSubjectMutation.isPending}
                className="w-full bg-transparent text-right text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none"
              />
            </GroupedRow>

            <GroupedRow>
              <TextButton
                variant="secondary"
                disabled={createSubjectMutation.isPending}
                onClick={() => {
                  setShowAddForm(false);
                  setFormError(null);
                }}
                className="text-[15px]"
              >
                Cancelar
              </TextButton>
              <TextButton
                type="submit"
                disabled={createSubjectMutation.isPending}
                className="text-[15px] font-medium"
              >
                {createSubjectMutation.isPending ? 'Salvando...' : 'Salvar'}
              </TextButton>
            </GroupedRow>
          </GroupedCard>

          {formError ? (
            <p
              role="alert"
              className="-mt-4 px-4 text-[14px] font-normal text-signal-red"
            >
              {formError}
            </p>
          ) : null}
        </form>
      ) : null}

      {groupedByArea.length === 0 ? (
        <EmptyState
          heading="Ainda sem disciplinas"
          description="Adicione uma disciplina acima para começar a organizar seus tópicos do ENEM."
        />
      ) : (
        groupedByArea.map((group) => (
          <GroupedCard key={group.key} title={group.label}>
            {group.items.map((subject, index) => {
              const subjectTopics = topicsBySubject.get(subject.id) ?? [];
              const progress = subjectProgress(subjectTopics);
              const isLast = index === group.items.length - 1;

              return (
                <div key={subject.id}>
                  <Link
                    to={`/conteudo/${subject.id}`}
                    className="flex min-h-[48px] items-center justify-between px-4 py-2.5 transition-colors active:bg-pressed"
                  >
                    <span className="flex min-w-0 items-center gap-3 pr-3">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: subject.color }}
                      />
                      <span className="truncate text-[16px] font-normal text-ink">
                        {subject.name}
                      </span>
                    </span>

                    <span className="flex shrink-0 items-center gap-2">
                      <span className="text-[14px] font-normal text-secondary">
                        {progress.total === 0
                          ? 'ainda sem tópicos'
                          : `${progress.done} de ${progress.total} estudados`}
                      </span>
                      <IconChevronRight className="h-4 w-4 text-secondary" />
                    </span>
                  </Link>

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
        ))
      )}
    </div>
  );
}
