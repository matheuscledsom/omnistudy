import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ENEM_AREAS } from '../../domain/enemStructure';
import {
  MAX_IMPORT_LINES,
  MAX_TOPIC_TITLE_LENGTH,
  parseTopicList,
} from '../../domain/topicList';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { GroupedCard, GroupedRow } from '../../components/ui/GroupedCard';
import { IconChevronLeft } from '../../components/ui/Icons';
import { LoadingState } from '../../components/ui/LoadingState';
import { PageHeader } from '../../components/ui/PageHeader';
import { TextButton } from '../../components/ui/TextButton';
import { useMyExam } from '../exam/useExam';
import { useAllTopics, useImportTopics, useSubjects } from './useContent';

export function ImportTopicsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialSubjectParam = searchParams.get('disciplina') ?? '';

  const examQuery = useMyExam();
  const exam = examQuery.data ?? null;
  const subjectsQuery = useSubjects(exam?.id);
  const topicsQuery = useAllTopics();
  const importMutation = useImportTopics();

  const subjects = subjectsQuery.data ?? [];
  const allTopics = topicsQuery.data ?? [];

  const [selectedSubjectId, setSelectedSubjectId] = useState(
    initialSubjectParam,
  );
  const [rawText, setRawText] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (subjects.length === 0) {
      return;
    }

    const currentExists = subjects.some(
      (subject) => subject.id === selectedSubjectId,
    );
    if (!currentExists) {
      const fromParam = subjects.find(
        (subject) => subject.id === initialSubjectParam,
      );
      setSelectedSubjectId(fromParam?.id ?? subjects[0]?.id ?? '');
    }
  }, [subjects, selectedSubjectId, initialSubjectParam]);

  const selectedSubject = useMemo(
    () => subjects.find((item) => item.id === selectedSubjectId) ?? null,
    [subjects, selectedSubjectId],
  );

  const existingTopicsForSubject = useMemo(
    () => allTopics.filter((topic) => topic.subject_id === selectedSubjectId),
    [allTopics, selectedSubjectId],
  );

  const parsed = useMemo(() => {
    const existingTitles = existingTopicsForSubject.map((topic) => topic.title);
    return parseTopicList(rawText, existingTitles);
  }, [rawText, existingTopicsForSubject]);

  if (
    examQuery.isLoading ||
    subjectsQuery.isLoading ||
    topicsQuery.isLoading
  ) {
    return (
      <div>
        <PageHeader title="Importar lista" />
        <LoadingState message="Carregando suas disciplinas..." />
      </div>
    );
  }

  const loadError = examQuery.error ?? subjectsQuery.error ?? topicsQuery.error;
  if (loadError) {
    return (
      <div>
        <PageHeader title="Importar lista" />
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

  if (subjects.length === 0) {
    return (
      <div>
        <PageHeader title="Importar lista" />
        <EmptyState
          heading="Ainda sem disciplinas"
          description="Cadastre pelo menos uma disciplina antes de importar tópicos."
        />
      </div>
    );
  }

  const backTarget = initialSubjectParam
    ? `/conteudo/${initialSubjectParam}`
    : '/conteudo';

  async function handleConfirmImport() {
    if (!selectedSubject || parsed.novos.length === 0) {
      return;
    }

    setSubmitError(null);
    const startPosition =
      existingTopicsForSubject.reduce(
        (max, item) => Math.max(max, item.position),
        -1,
      ) + 1;

    try {
      await importMutation.mutateAsync({
        subjectId: selectedSubject.id,
        titles: parsed.novos,
        startPosition,
      });
      navigate(`/conteudo/${selectedSubject.id}`);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Não foi possível importar os tópicos agora.',
      );
    }
  }

  const hasPreview = rawText.trim().length > 0;

  return (
    <div>
      <Link
        to={backTarget}
        className="mb-3 inline-flex items-center gap-1 text-[15px] font-normal text-accent transition-opacity hover:opacity-75"
      >
        <IconChevronLeft className="h-4 w-4" />
        <span>Voltar</span>
      </Link>

      <PageHeader
        title="Importar lista"
        subtitle="Cole um tópico por linha. Nada é salvo antes da sua confirmação."
      />

      <GroupedCard title="Disciplina de destino">
        <GroupedRow>
          <label
            htmlFor="import-subject"
            className="w-28 shrink-0 text-[15px] font-normal text-ink"
          >
            Disciplina
          </label>
          <select
            id="import-subject"
            value={selectedSubjectId}
            onChange={(event) => {
              setSubmitError(null);
              setSelectedSubjectId(event.target.value);
            }}
            disabled={importMutation.isPending}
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
      </GroupedCard>

      <GroupedCard
        title="Cole sua lista"
        footer={`Limites: até ${MAX_IMPORT_LINES} linhas por colagem e ${MAX_TOPIC_TITLE_LENGTH} caracteres por tópico. Numeração (1., 1)) e marcadores (-, •) são removidos automaticamente.`}
      >
        <div className="p-4">
          <label htmlFor="import-textarea" className="sr-only">
            Lista de tópicos, um por linha
          </label>
          <textarea
            id="import-textarea"
            rows={8}
            value={rawText}
            onChange={(event) => {
              setSubmitError(null);
              setRawText(event.target.value);
            }}
            disabled={importMutation.isPending}
            placeholder={
              'Cole um tópico por linha.\nExemplo:\n1. Funções do 1º grau\n- Porcentagem\n• Regra de três'
            }
            className="w-full resize-y bg-transparent text-[15px] font-normal leading-relaxed text-ink placeholder:text-secondary focus:outline-none disabled:opacity-50"
          />
        </div>
      </GroupedCard>

      {hasPreview ? (
        <>
          <GroupedCard title="Prévia da importação">
            <GroupedRow showDivider>
              <span className="text-[15px] font-normal text-ink">Novos</span>
              <span className="text-[15px] font-medium text-accent">
                {parsed.novos.length}
              </span>
            </GroupedRow>

            <GroupedRow showDivider={parsed.invalidos.length > 0}>
              <span className="text-[15px] font-normal text-ink">
                Já existem (ignorados)
              </span>
              <span className="text-[15px] font-normal text-secondary">
                {parsed.duplicados.length}
              </span>
            </GroupedRow>

            {parsed.invalidos.length > 0 ? (
              <GroupedRow>
                <span className="text-[15px] font-normal text-ink">
                  Inválidos (ignorados)
                </span>
                <span className="text-[15px] font-normal text-signal-red">
                  {parsed.invalidos.length}
                </span>
              </GroupedRow>
            ) : null}
          </GroupedCard>

          {parsed.novos.length > 0 ? (
            <GroupedCard
              title={`Novos (${parsed.novos.length})`}
              footer="Os tópicos entram no final da disciplina mantendo exatamente esta ordem."
            >
              <ul className="max-h-64 overflow-y-auto">
                {parsed.novos.map((title, index) => (
                  <li key={`${title}-${index}`}>
                    <div className="flex min-h-[44px] items-center gap-3 px-4 py-2">
                      <span className="w-6 shrink-0 text-[13px] font-normal text-secondary">
                        {index + 1}.
                      </span>
                      <span className="text-[15px] font-normal text-ink">
                        {title}
                      </span>
                    </div>
                    {index < parsed.novos.length - 1 ? (
                      <div
                        aria-hidden="true"
                        className="ml-12 h-[0.5px] bg-hairline"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </GroupedCard>
          ) : null}

          {parsed.duplicados.length > 0 ? (
            <GroupedCard
              title={`Já existem — ignorados (${parsed.duplicados.length})`}
            >
              <ul className="max-h-48 overflow-y-auto">
                {parsed.duplicados.map((title, index) => (
                  <li key={`${title}-${index}`}>
                    <div className="flex min-h-[44px] items-center px-4 py-2 text-[15px] font-normal text-secondary">
                      {title}
                    </div>
                    {index < parsed.duplicados.length - 1 ? (
                      <div
                        aria-hidden="true"
                        className="ml-4 h-[0.5px] bg-hairline"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </GroupedCard>
          ) : null}

          {parsed.invalidos.length > 0 ? (
            <GroupedCard
              title={`Inválidos — ignorados (${parsed.invalidos.length})`}
            >
              <ul className="max-h-48 overflow-y-auto">
                {parsed.invalidos.map((item, index) => (
                  <li key={`${item.text}-${index}`}>
                    <div className="px-4 py-2.5">
                      <p className="truncate text-[14px] font-normal text-ink">
                        {item.text}
                      </p>
                      <p className="mt-0.5 text-[13px] font-normal text-signal-red">
                        {item.reason}
                      </p>
                    </div>
                    {index < parsed.invalidos.length - 1 ? (
                      <div
                        aria-hidden="true"
                        className="ml-4 h-[0.5px] bg-hairline"
                      />
                    ) : null}
                  </li>
                ))}
              </ul>
            </GroupedCard>
          ) : null}

          {submitError ? (
            <div
              role="alert"
              className="mb-4 rounded-group bg-surface px-4 py-3"
            >
              <p className="text-[14px] font-normal text-signal-red">
                {submitError}
              </p>
              <div className="mt-2">
                <TextButton
                  className="text-[14px] font-medium"
                  disabled={importMutation.isPending}
                  onClick={() => void handleConfirmImport()}
                >
                  Tentar de novo
                </TextButton>
              </div>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-group bg-surface">
            <TextButton
              disabled={
                parsed.novos.length === 0 ||
                !selectedSubject ||
                importMutation.isPending
              }
              onClick={() => void handleConfirmImport()}
              className="min-h-[48px] w-full font-medium"
            >
              {importMutation.isPending
                ? 'Importando...'
                : parsed.novos.length === 0
                  ? 'Nenhum tópico novo para importar'
                  : parsed.novos.length === 1
                    ? 'Confirmar e importar 1 tópico'
                    : `Confirmar e importar ${parsed.novos.length} tópicos`}
            </TextButton>
          </div>
        </>
      ) : null}
    </div>
  );
}
