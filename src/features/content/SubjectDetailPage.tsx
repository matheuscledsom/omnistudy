import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getAreaLabel } from '../../domain/enemStructure';
import {
  TOPIC_STATUSES,
  TOPIC_STATUS_LABELS,
  subjectProgress,
  type TopicStatus,
} from '../../domain/progress';
import { normalizeTopicKey } from '../../domain/topicList';
import { firstZodError, topicTitleSchema } from '../../domain/validation';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconChevronLeft } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { TextButton } from '../../components/ui/TextButton';
import { useMyExam } from '../exam/useExam';
import type { TopicRecord } from './api';
import {
  useAllTopics,
  useCreateTopic,
  useDeleteSubject,
  useDeleteTopic,
  useSubjects,
  useUpdateTopicStatus,
  useUpdateTopicTitle,
} from './useContent';

export function SubjectDetailPage() {
  const { subjectId } = useParams<{ subjectId: string }>();
  const navigate = useNavigate();

  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();

  const createTopicMutation = useCreateTopic();
  const updateTitleMutation = useUpdateTopicTitle();
  const updateStatusMutation = useUpdateTopicStatus();
  const deleteTopicMutation = useDeleteTopic();
  const deleteSubjectMutation = useDeleteSubject(exam?.id);

  const [newTitle, setNewTitle] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const [statusError, setStatusError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [topicToDelete, setTopicToDelete] = useState<TopicRecord | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState(false);

  const subjects = subjectsQuery.data ?? [];
  const allTopics = topicsQuery.data ?? [];

  const subject = useMemo(
    () => subjects.find((item) => item.id === subjectId) ?? null,
    [subjects, subjectId],
  );

  const subjectTopics = useMemo(
    () => allTopics.filter((topic) => topic.subject_id === subjectId),
    [allTopics, subjectId],
  );

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading
  ) {
    return <LoadingState message="Carregando disciplina..." />;
  }

  const loadError = examQuery.error ?? subjectsQuery.error ?? topicsQuery.error;
  if (loadError) {
    return (
      <ErrorState
        message={loadError.message}
        onRetry={() => {
          void examQuery.refetch();
          void subjectsQuery.refetch();
          void topicsQuery.refetch();
        }}
      />
    );
  }

  if (!subject) {
    return (
      <div>
        <Link
          to="/conteudo"
          className="mb-4 inline-flex items-center gap-1 text-[15px] font-normal text-accent"
        >
          <IconChevronLeft className="h-4 w-4" />
          <span>Conteúdo</span>
        </Link>
        <EmptyState
          heading="Disciplina não encontrada"
          description="Ela pode ter sido removida. Volte para a lista de conteúdos."
        />
      </div>
    );
  }

  const progress = subjectProgress(subjectTopics);
  const subtitle =
    progress.total === 0
      ? `${getAreaLabel(subject.area)} · ainda sem tópicos`
      : `${getAreaLabel(subject.area)} · ${progress.done} de ${progress.total} estudados`;

  async function handleAddTopic(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subject) {
      return;
    }

    setAddError(null);
    const parsed = topicTitleSchema.safeParse(newTitle);
    if (!parsed.success) {
      setAddError(firstZodError(parsed.error));
      return;
    }

    const normalized = normalizeTopicKey(parsed.data);
    const exists = subjectTopics.some(
      (item) => normalizeTopicKey(item.title) === normalized,
    );
    if (exists) {
      setAddError('Já existe um tópico com esse nome nesta disciplina.');
      return;
    }

    const nextPosition =
      subjectTopics.reduce((max, item) => Math.max(max, item.position), -1) + 1;

    try {
      await createTopicMutation.mutateAsync({
        subjectId: subject.id,
        title: parsed.data,
        position: nextPosition,
      });
      setNewTitle('');
    } catch (error) {
      setAddError(
        error instanceof Error
          ? error.message
          : 'Não foi possível adicionar o tópico.',
      );
    }
  }

  function startEdit(topic: TopicRecord) {
    setEditError(null);
    setEditingTopicId(topic.id);
    setEditingTitle(topic.title);
  }

  async function handleSaveEdit(topic: TopicRecord) {
    setEditError(null);

    const parsed = topicTitleSchema.safeParse(editingTitle);
    if (!parsed.success) {
      setEditError(firstZodError(parsed.error));
      return;
    }

    const normalized = normalizeTopicKey(parsed.data);
    const exists = subjectTopics.some(
      (item) =>
        item.id !== topic.id && normalizeTopicKey(item.title) === normalized,
    );
    if (exists) {
      setEditError('Já existe um tópico com esse nome nesta disciplina.');
      return;
    }

    try {
      await updateTitleMutation.mutateAsync({
        topicId: topic.id,
        title: parsed.data,
      });
      setEditingTopicId(null);
      setEditingTitle('');
    } catch (error) {
      setEditError(
        error instanceof Error
          ? error.message
          : 'Não foi possível renomear o tópico.',
      );
    }
  }

  function handleChangeStatus(topic: TopicRecord, nextStatus: TopicStatus) {
    if (topic.status === nextStatus) {
      return;
    }

    setStatusError(null);
    updateStatusMutation.mutate(
      { topicId: topic.id, status: nextStatus },
      {
        onError: (error) => {
          setStatusError(
            `Não foi possível salvar o estado de "${topic.title}". A alteração foi desfeita. (${error.message})`,
          );
        },
      },
    );
  }

  async function handleConfirmDeleteTopic() {
    if (!topicToDelete) {
      return;
    }

    setActionError(null);
    try {
      await deleteTopicMutation.mutateAsync(topicToDelete.id);
      setTopicToDelete(null);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível excluir o tópico.',
      );
      setTopicToDelete(null);
    }
  }

  async function handleConfirmDeleteSubject() {
    if (!subject) {
      return;
    }

    setActionError(null);
    try {
      await deleteSubjectMutation.mutateAsync(subject.id);
      setConfirmDeleteSubject(false);
      navigate('/conteudo', { replace: true });
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : 'Não foi possível remover a disciplina.',
      );
      setConfirmDeleteSubject(false);
    }
  }

  const subjectDeleteDescription = (() => {
    const count = subjectTopics.length;
    const topicPart =
      count === 0
        ? 'Esta disciplina ainda não tem tópicos.'
        : count === 1
          ? 'Esta disciplina tem 1 tópico, que será apagado junto.'
          : `Esta disciplina tem ${count} tópicos, que serão apagados junto.`;
    const lastPart =
      subjects.length === 1
        ? ' Como ela é sua única disciplina, o app pedirá para você escolher novas disciplinas.'
        : '';
    return `${topicPart}${lastPart}`;
  })();

  return (
    <div>
      <Link
        to="/conteudo"
        className="mb-3 inline-flex items-center gap-1 text-[15px] font-normal text-accent transition-opacity hover:opacity-75"
      >
        <IconChevronLeft className="h-4 w-4" />
        <span>Conteúdo</span>
      </Link>

      <header className="mb-5">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="h-3 w-3 shrink-0 rounded-full"
            style={{ backgroundColor: subject.color }}
          />
          <h1 className="text-[32px] font-light leading-tight tracking-tight text-ink sm:text-[34px]">
            {subject.name}
          </h1>
        </div>
        <p className="mt-1 text-[15px] font-normal text-secondary">{subtitle}</p>
      </header>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 px-1">
        <Link
          to={`/conteudo/importar?disciplina=${subject.id}`}
          className="text-[15px] font-medium text-accent transition-opacity hover:opacity-75"
        >
          Importar lista
        </Link>

        <TextButton
          variant="destructive"
          className="text-[14px]"
          onClick={() => setConfirmDeleteSubject(true)}
        >
          Remover disciplina
        </TextButton>
      </div>

      {actionError ? (
        <div
          role="alert"
          className="mb-5 rounded-group bg-surface px-4 py-3 text-[14px] font-normal text-signal-red"
        >
          {actionError}
        </div>
      ) : null}

      {statusError ? (
        <div
          role="alert"
          className="mb-5 flex items-start justify-between gap-3 rounded-group bg-surface px-4 py-3"
        >
          <p className="text-[14px] font-normal leading-relaxed text-signal-red">
            {statusError}
          </p>
          <TextButton
            variant="secondary"
            className="shrink-0 text-[13px]"
            onClick={() => setStatusError(null)}
          >
            Fechar
          </TextButton>
        </div>
      ) : null}

      <form onSubmit={handleAddTopic} noValidate>
        <GroupedCard title="Adicionar tópico">
          <GroupedRow>
            <label htmlFor="new-topic-title" className="sr-only">
              Nome do tópico
            </label>
            <input
              id="new-topic-title"
              type="text"
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="Digite um tópico e toque em Adicionar"
              disabled={createTopicMutation.isPending}
              className="w-full bg-transparent text-[15px] font-normal text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
            />
            <TextButton
              type="submit"
              disabled={createTopicMutation.isPending}
              className="ml-3 shrink-0 text-[15px] font-medium"
            >
              {createTopicMutation.isPending ? 'Salvando...' : 'Adicionar'}
            </TextButton>
          </GroupedRow>
        </GroupedCard>

        {addError ? (
          <p
            role="alert"
            className="-mt-4 mb-5 px-4 text-[14px] font-normal text-signal-red"
          >
            {addError}
          </p>
        ) : null}
      </form>

      {subjectTopics.length === 0 ? (
        <EmptyState
          heading="Ainda sem tópicos"
          description="Adicione um tópico acima ou use Importar lista para colar vários de uma vez."
        />
      ) : (
        <GroupedCard title={`Tópicos (${subjectTopics.length})`}>
          {subjectTopics.map((topic, index) => {
            const isLast = index === subjectTopics.length - 1;
            const isEditing = editingTopicId === topic.id;

            return (
              <div key={topic.id}>
                <div className="px-4 py-3.5">
                  {isEditing ? (
                    <div>
                      <input
                        type="text"
                        aria-label="Editar nome do tópico"
                        value={editingTitle}
                        onChange={(event) =>
                          setEditingTitle(event.target.value)
                        }
                        onKeyDown={(event) => {
                          if (event.key === 'Escape') {
                            setEditingTopicId(null);
                            setEditError(null);
                          }
                        }}
                        disabled={updateTitleMutation.isPending}
                        className="w-full rounded-[8px] border-[0.5px] border-hairline bg-canvas px-3 py-2 text-[15px] font-normal text-ink focus:border-accent focus:outline-none"
                      />
                      {editError ? (
                        <p
                          role="alert"
                          className="mt-2 text-[13px] font-normal text-signal-red"
                        >
                          {editError}
                        </p>
                      ) : null}
                      <div className="mt-2.5 flex items-center gap-4">
                        <TextButton
                          disabled={updateTitleMutation.isPending}
                          onClick={() => void handleSaveEdit(topic)}
                          className="text-[14px] font-medium"
                        >
                          {updateTitleMutation.isPending
                            ? 'Salvando...'
                            : 'Salvar'}
                        </TextButton>
                        <TextButton
                          variant="secondary"
                          disabled={updateTitleMutation.isPending}
                          onClick={() => {
                            setEditingTopicId(null);
                            setEditError(null);
                          }}
                          className="text-[14px]"
                        >
                          Cancelar
                        </TextButton>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-[16px] font-normal leading-snug text-ink">
                          {topic.title}
                        </p>
                        <div className="flex shrink-0 items-center gap-3 pt-0.5">
                          <TextButton
                            className="text-[13px]"
                            onClick={() => startEdit(topic)}
                          >
                            Editar
                          </TextButton>
                          <TextButton
                            variant="destructive"
                            className="text-[13px]"
                            onClick={() => setTopicToDelete(topic)}
                          >
                            Excluir
                          </TextButton>
                        </div>
                      </div>

                      <div
                        role="radiogroup"
                        aria-label={`Estado de ${topic.title}`}
                        className="mt-3 grid grid-cols-2 overflow-hidden rounded-[8px] border-[0.5px] border-hairline bg-canvas p-0.5 sm:grid-cols-4"
                      >
                        {TOPIC_STATUSES.map((status) => {
                          const active = topic.status === status;
                          return (
                            <button
                              key={status}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => handleChangeStatus(topic, status)}
                              className={`min-h-[32px] rounded-[6px] px-2 text-[13px] font-normal transition-colors ${
                                active
                                  ? 'bg-accent font-medium text-white'
                                  : 'text-secondary hover:text-ink'
                              }`}
                            >
                              {TOPIC_STATUS_LABELS[status]}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {!isLast ? (
                  <div
                    aria-hidden="true"
                    className="ml-4 h-[0.5px] bg-hairline"
                  />
                ) : null}
              </div>
            );
          })}
        </GroupedCard>
      )}

      <ConfirmDialog
        open={topicToDelete !== null}
        title="Excluir tópico"
        description={
          topicToDelete
            ? `Tem certeza que deseja excluir "${topicToDelete.title}"? Essa ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="Excluir"
        busy={deleteTopicMutation.isPending}
        onConfirm={() => void handleConfirmDeleteTopic()}
        onCancel={() => setTopicToDelete(null)}
      />

      <ConfirmDialog
        open={confirmDeleteSubject}
        title={`Remover ${subject.name}`}
        description={subjectDeleteDescription}
        confirmLabel="Remover"
        busy={deleteSubjectMutation.isPending}
        onConfirm={() => void handleConfirmDeleteSubject()}
        onCancel={() => setConfirmDeleteSubject(false)}
      />
    </div>
  );
}
